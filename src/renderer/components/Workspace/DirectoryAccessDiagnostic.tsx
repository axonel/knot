import React, { useState } from 'react';
import { ShieldCheck, AlertCircle, Copy, Check, FolderGit2, HardDrive, Radio, Activity, CheckCircle2 } from 'lucide-react';
import type { Project, BridgeStatusInfo } from '../../../shared/types.js';

interface DirectoryAccessDiagnosticProps {
  project: Project | null;
  bridgeStatus: BridgeStatusInfo | null;
}

export const DirectoryAccessDiagnostic: React.FC<DirectoryAccessDiagnosticProps> = ({
  project,
  bridgeStatus,
}) => {
  const [copied, setCopied] = useState(false);

  const bridgeRoot = bridgeStatus?.bridgeRoot || '';
  const repoPath = project?.repositoryPath || '';

  const allowedDirs = [bridgeRoot];
  if (repoPath && !allowedDirs.includes(repoPath)) {
    allowedDirs.push(repoPath);
  }

  const configSnippet = JSON.stringify(
    {
      allowedDirectories: allowedDirs,
    },
    null,
    2
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(configSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const bridgeExists = bridgeStatus?.exists ?? bridgeStatus?.workspaceInitialized ?? false;
  const bridgeReadable = bridgeStatus?.readable ?? bridgeStatus?.mcpPermissionConfigured ?? false;
  const bridgeWritable = bridgeStatus?.writable ?? bridgeStatus?.mcpPermissionConfigured ?? false;
  const bridgeAccessOk = bridgeExists && bridgeReadable && bridgeWritable;
  const repoConfigured = Boolean(repoPath);
  const watcherActive = bridgeStatus?.watcherActive ?? false;
  const watchedSessionsCount = bridgeStatus?.watchedSessionsCount ?? 0;
  const unreadResults = bridgeStatus?.unreadResultsCount ?? 0;

  return (
    <div className="p-3.5 rounded-xl border border-white/[0.06] bg-[#111113] space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-[#A1A1AA]" />
          <h3 className="text-xs font-semibold text-[#F4F4F5]">Desktop Commander Access Diagnostic</h3>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors text-[11px] font-mono flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check size={12} className="text-[#22C55E]" /> : <Copy size={12} />}
          <span>{copied ? 'Copied' : 'Copy allowedDirectories'}</span>
        </button>
      </div>

      {/* Directory & Watcher Status Indicators */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
        {/* Bridge Directory Status */}
        <div className="p-2.5 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-start gap-2">
          <HardDrive size={14} className="text-[#A1A1AA] mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F4F4F5] text-[11px]">Bridge Directory</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold ${
                  bridgeAccessOk
                    ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                    : !bridgeExists
                    ? 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/25'
                    : 'bg-[#EF4444]/[0.12] text-[#EF4444] border-[#EF4444]/30'
                }`}
              >
                {bridgeAccessOk
                  ? 'Accessible'
                  : !bridgeExists
                  ? 'Missing Root'
                  : !bridgeWritable
                  ? 'Read Only'
                  : 'Permission Error'}
              </span>
            </div>
            <div className="text-[10px] text-[#71717A] font-mono truncate mt-0.5" title={bridgeRoot}>
              {bridgeRoot || 'Not initialized'}
            </div>
          </div>
        </div>

        {/* Project Repository Status */}
        <div className="p-2.5 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-start gap-2">
          <FolderGit2 size={14} className="text-[#A1A1AA] mt-0.5 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F4F4F5] text-[11px]">Project Repository</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold ${
                  repoConfigured
                    ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                    : 'bg-[#EF4444]/[0.12] text-[#EF4444] border-[#EF4444]/30'
                }`}
              >
                {repoConfigured ? 'Configured' : 'Missing Path'}
              </span>
            </div>
            <div className="text-[10px] text-[#71717A] font-mono truncate mt-0.5" title={repoPath}>
              {repoPath || 'No repository path set in project'}
            </div>
          </div>
        </div>

        {/* Inbox Watcher & Multi-Session Status */}
        <div className="p-2.5 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-start gap-2">
          <Radio size={14} className={`mt-0.5 shrink-0 ${watcherActive ? 'text-[#22C55E]' : 'text-[#F59E0B]'}`} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#F4F4F5] text-[11px]">Inbox Watcher</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.5 rounded border font-semibold tabular-nums ${
                  watcherActive
                    ? 'bg-[#22C55E]/[0.12] text-[#22C55E] border-[#22C55E]/25'
                    : 'bg-[#F59E0B]/[0.12] text-[#F59E0B] border-[#F59E0B]/25'
                }`}
              >
                {watcherActive ? `${watchedSessionsCount} Sessions Active` : 'Inactive'}
              </span>
            </div>
            <div className="text-[10px] text-[#71717A] font-mono truncate mt-0.5 tabular-nums">
              {unreadResults > 0 ? `${unreadResults} results in outbox` : 'Outbox clear'}
            </div>
          </div>
        </div>
      </div>

      {/* Execution Telemetry Summary */}
      {(bridgeStatus?.latestDispatchedTask || bridgeStatus?.latestPublishedResult) && (
        <div className="flex flex-wrap items-center gap-3 p-2 rounded-lg bg-[#16161A] border border-white/[0.06] text-[10px] font-mono text-[#A1A1AA]">
          {bridgeStatus.latestDispatchedTask && (
            <div className="flex items-center gap-1.5 truncate">
              <Activity size={12} className="text-[#FF6E42] shrink-0" />
              <span>
                Latest Dispatched: <strong className="text-[#F4F4F5]">{bridgeStatus.latestDispatchedTask.title}</strong>
              </span>
            </div>
          )}
          {bridgeStatus.latestPublishedResult && (
            <div className="flex items-center gap-1.5 truncate ml-auto">
              <CheckCircle2 size={12} className="text-[#22C55E] shrink-0" />
              <span>
                Latest Result: <strong className="text-[#F4F4F5]">{bridgeStatus.latestPublishedResult.taskId.slice(0, 8)}</strong>
              </span>
            </div>
          )}
        </div>
      )}

      {!repoConfigured && (
        <div className="flex items-center gap-2 p-2.5 rounded-lg bg-[#F59E0B]/[0.10] border border-[#F59E0B]/25 text-[11px] text-[#F59E0B]">
          <AlertCircle size={14} className="shrink-0" />
          <span>Configure a repository path in Project Settings so ChatGPT and Antigravity can inspect and modify code.</span>
        </div>
      )}
    </div>
  );
};
