import type { DatabaseSync } from 'node:sqlite';
import { migration001 } from './001-initial-schema.js';
import { migration002 } from './002-agent-sessions.js';
import { migration003 } from './003-orchestration-enhancements.js';
import { migration004 } from './004-task-git-boundary.js';
import { migration005 } from './005-context-vault.js';
import { migration006 } from './006-unified-timeline.js';
import { migration007 } from './007-reliability-hardening.js';
import { migration008 } from './008-security-trust-policy.js';
import { migration009 } from './009-performance-indexes.js';

import type { Migration } from './types.js';
export type { Migration };

const allMigrations: Migration[] = [
  migration001,
  migration002,
  migration003,
  migration004,
  migration005,
  migration006,
  migration007,
  migration008,
  migration009,
];

export function runMigrations(db: DatabaseSync, migrations: Migration[] = allMigrations): void {
  // Ensure schema_migrations table exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  const appliedRows = db
    .prepare('SELECT version FROM schema_migrations ORDER BY version ASC')
    .all() as { version: number }[];

  const appliedVersions = new Set(appliedRows.map((r) => r.version));

  for (const migration of migrations) {
    if (!appliedVersions.has(migration.version)) {
      db.exec('BEGIN TRANSACTION;');
      try {
        migration.up(db);
        const insertStmt = db.prepare(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
        );
        insertStmt.run(migration.version, migration.name, new Date().toISOString());
        db.exec('COMMIT;');
      } catch (err) {
        try {
          db.exec('ROLLBACK;');
        } catch {
          // Preserve original migration error if SQLite already rolled back
        }
        throw new Error(
          `Failed to execute migration ${migration.version} (${migration.name}): ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    }
  }
}
