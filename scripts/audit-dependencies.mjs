#!/usr/bin/env node

/**
 * Dependency Security Audit Automation
 *
 * Runs `npm audit --json` and inspects vulnerability advisories.
 * Determines actual production vs. development-tooling reachability directly
 * from `package-lock.json` instead of relying on incomplete `audit.effects` links.
 *
 * Fails if:
 * 1. `npm audit` fails to return valid audit data.
 * 2. ANY production vulnerability is detected (never eligible for exceptions).
 * 3. ANY unknown/unreviewed devDependency vulnerability is detected.
 * 4. An accepted dev-only vulnerability has passed its review expiry date.
 *
 * Exceptions are matched strictly by BOTH packageName AND exact advisory ID
 * (never by packageName alone), so newly disclosed advisories in an already-
 * excepted package cannot be silently suppressed.
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

// Documented, reviewed exceptions for development/build tooling ONLY.
// Production dependencies are NEVER eligible for exceptions.
const DOCUMENTED_AUDIT_EXCEPTIONS = [
  {
    id: 'GHSA-c6wh-w8c3-cv3g',
    packageName: 'glob',
    severity: 'moderate',
    allowedNodes: ['node_modules/glob'],
    affectedPaths: [
      'electron-builder > app-builder-lib > electron-builder-squirrel-windows > electron-winstaller > temp > rimraf > glob',
    ],
    scope: 'devDependency',
    toolingContext:
      'Windows Squirrel installer packaging chain (electron-winstaller > temp@0.9.4 > rimraf@2.6.3); never bundled into runtime app.asar and never executed on Linux builds',
    remediationBlocker:
      'temp@0.9.4 uses callback-based rimraf v2 APIs (rimrafSync / rimraf cb), incompatible with glob >= 9; waiting on upstream electron-builder v27 removal/upgrade of electron-winstaller',
    expiryDate: '2027-06-18',
  },
];

function extractGhsaId(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/GHSA-[0-9a-z]{4}-[0-9a-z]{4}-[0-9a-z]{4}/i);
  return match ? match[0] : null;
}

/**
 * Resolves a dependency name from a package-lock node path according to
 * Node.js module resolution (walking up parent node_modules directories).
 */
function resolveDepNode(lockPackages, fromNodePath, depName) {
  let current = fromNodePath;
  while (true) {
    const candidate = current ? `${current}/node_modules/${depName}` : `node_modules/${depName}`;
    if (Object.prototype.hasOwnProperty.call(lockPackages, candidate)) {
      return candidate;
    }
    const idx = current.lastIndexOf('/node_modules/');
    if (idx === -1) {
      const rootCandidate = `node_modules/${depName}`;
      return Object.prototype.hasOwnProperty.call(lockPackages, rootCandidate) ? rootCandidate : null;
    }
    current = current.slice(0, idx);
  }
}

/**
 * Computes the exact set of lockfile node paths reachable from root dependencies
 * vs root devDependencies.
 */
function computeReachableSets(lockJson, pkgJson) {
  const lockPackages = lockJson.packages || {};
  const prodReachable = new Set();
  const devReachable = new Set();

  function walk(rootNames, targetSet) {
    const queue = [];
    for (const name of rootNames) {
      const node = resolveDepNode(lockPackages, '', name);
      if (node) queue.push(node);
    }

    while (queue.length > 0) {
      const nodePath = queue.shift();
      if (targetSet.has(nodePath)) continue;
      targetSet.add(nodePath);

      const entry = lockPackages[nodePath];
      if (!entry) continue;

      const depNames = [
        ...Object.keys(entry.dependencies || {}),
        ...Object.keys(entry.optionalDependencies || {}),
        ...Object.keys(entry.peerDependencies || {}),
      ];
      for (const dep of depNames) {
        const resolved = resolveDepNode(lockPackages, nodePath, dep);
        if (resolved && !targetSet.has(resolved)) {
          queue.push(resolved);
        }
      }
    }
  }

  walk(Object.keys(pkgJson.dependencies || {}), prodReachable);
  walk(Object.keys(pkgJson.optionalDependencies || {}), prodReachable);
  walk(Object.keys(pkgJson.devDependencies || {}), devReachable);

  return { prodReachable, devReachable };
}

function classifyPackageScope(vulnData, prodReachable, devReachable) {
  const nodes = vulnData.nodes || [];
  let hitsProd = false;
  let hitsDev = false;

  for (const node of nodes) {
    if (prodReachable.has(node)) {
      hitsProd = true;
    }
    if (devReachable.has(node)) {
      hitsDev = true;
    }
  }

  // Conservative rule: if ANY path is reachable from production dependencies,
  // or if no node could be classified, treat as production.
  if (hitsProd) return { isDev: false, scopeSource: 'lockfile-prod' };
  if (hitsDev) return { isDev: true, scopeSource: 'lockfile-dev-only' };
  if (vulnData.dev === true) return { isDev: true, scopeSource: 'audit-dev-flag' };
  return { isDev: false, scopeSource: 'unclassified-fail-safe-prod' };
}

console.log('🔍 Running automated dependency security audit (npm audit)...');

let auditOutput = '';
try {
  auditOutput = execSync('npm audit --json', { encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err) {
  // npm audit exits with code 1 when vulnerabilities are present
  if (err.stdout) {
    auditOutput = err.stdout.toString();
  } else {
    console.error('❌ Failed to execute npm audit:', err.message);
    process.exit(1);
  }
}

let auditJson;
try {
  auditJson = JSON.parse(auditOutput);
} catch (err) {
  console.error('❌ Failed to parse npm audit JSON output:', err.message);
  process.exit(1);
}

if (!auditJson || typeof auditJson !== 'object' || auditJson.error || !auditJson.vulnerabilities) {
  console.error('❌ npm audit returned an error or invalid report:', JSON.stringify(auditJson?.error || auditJson));
  process.exit(1);
}

const pkgJson = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf-8'));
const lockJson = JSON.parse(fs.readFileSync(path.resolve('package-lock.json'), 'utf-8'));
const { prodReachable, devReachable } = computeReachableSets(lockJson, pkgJson);

const vulnerabilities = auditJson.vulnerabilities || {};
const vulnCount = Object.keys(vulnerabilities).length;

console.log(`📋 Found ${vulnCount} advisory report entries in dependency tree.`);
console.log(
  `📦 Lockfile graph reachability: ${prodReachable.size} production node(s), ${devReachable.size} dev-only/tooling node(s).`
);

const unhandledVulns = [];
const acceptedVulns = [];
const today = new Date().toISOString().split('T')[0];

for (const [pkgName, vulnData] of Object.entries(vulnerabilities)) {
  const { isDev, scopeSource } = classifyPackageScope(vulnData, prodReachable, devReachable);
  const viaList = vulnData.via || [];

  for (const via of viaList) {
    if (typeof via === 'string') {
      // Named reference to another vulnerable package in the tree
      continue;
    }

    const numericId = via.source ? String(via.source) : null;
    const ghsaId = extractGhsaId(via.url);
    const advisoryId = ghsaId || numericId || (via.url ? path.basename(via.url) : 'N/A');
    const severity = (via.severity || vulnData.severity || 'unknown').toUpperCase();
    const title = via.title || via.name || 'Unknown vulnerability';

    // Strict match: packageName, exact advisory ID, AND narrowly scoped allowedNodes (if configured)
    const nodes = Array.isArray(vulnData.nodes) ? vulnData.nodes : [];
    const matchedException = DOCUMENTED_AUDIT_EXCEPTIONS.find(
      (exc) =>
        exc.packageName === pkgName &&
        (exc.id === ghsaId || exc.id === numericId) &&
        (!Array.isArray(exc.allowedNodes) ||
          (nodes.length > 0 && nodes.every((node) => exc.allowedNodes.includes(node))))
    );

    if (matchedException) {
      if (!isDev) {
        unhandledVulns.push({
          packageName: pkgName,
          advisoryId: matchedException.id,
          severity,
          title,
          isDev: false,
          scopeSource,
          error: 'EXCEPTION_NOT_ALLOWED: Documented exceptions are strictly disallowed for production dependencies!',
        });
      } else if (matchedException.expiryDate < today) {
        unhandledVulns.push({
          packageName: pkgName,
          advisoryId: matchedException.id,
          severity,
          title,
          isDev: true,
          scopeSource,
          error: `EXPIRED_EXCEPTION: Exception expired on ${matchedException.expiryDate}. Must be re-audited and updated.`,
        });
      } else {
        acceptedVulns.push({
          packageName: pkgName,
          advisoryId: matchedException.id,
          severity,
          title,
          scope: matchedException.scope,
          context: matchedException.toolingContext,
          expires: matchedException.expiryDate,
        });
      }
    } else {
      unhandledVulns.push({
        packageName: pkgName,
        advisoryId,
        severity,
        title,
        isDev,
        scopeSource,
        error: isDev ? 'UNREVIEWED_DEV_VULNERABILITY' : 'PRODUCTION_VULNERABILITY',
      });
    }
  }
}

const prodUnhandledCount = unhandledVulns.filter((v) => !v.isDev).length;
const devUnhandledCount = unhandledVulns.filter((v) => v.isDev).length;

console.log('\n--- Dependency Audit Summary ---');
console.log(`Production runtime advisories (unhandled): ${prodUnhandledCount}`);
console.log(`Dev/build-tooling advisories (unhandled):  ${devUnhandledCount}`);
console.log(`Dev/build-tooling advisories (accepted):   ${acceptedVulns.length}`);

if (acceptedVulns.length > 0) {
  console.log(`\n⚠️  Accepted Dev-Tooling Exceptions (${acceptedVulns.length}):`);
  for (const acc of acceptedVulns) {
    console.log(`   - [${acc.severity}] ${acc.packageName} (${acc.advisoryId}): ${acc.title}`);
    console.log(`     Context: ${acc.context} (Expires: ${acc.expires})`);
  }
}

if (unhandledVulns.length > 0) {
  console.error(`\n❌ Unhandled or Production Vulnerabilities (${unhandledVulns.length}):`);
  for (const v of unhandledVulns) {
    console.error(`   - [${v.severity}] ${v.packageName} (${v.advisoryId}): ${v.title}`);
    console.error(`     Error: ${v.error} (Dev dependency: ${v.isDev}, Source: ${v.scopeSource})`);
  }
  console.error('\n🚫 Dependency security audit FAILED. Please remediate or review vulnerabilities.');
  process.exit(1);
}

console.log('\n✅ Dependency security audit PASSED. No production or unreviewed vulnerabilities found.');
process.exit(0);
