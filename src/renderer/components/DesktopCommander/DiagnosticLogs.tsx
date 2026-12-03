import React, { useState, useRef, useEffect } from 'react';
import { LogEntry, LogLevel } from '../../../shared/types.js';
import {
  Terminal,
  Copy,
  Check,
  Trash2,
  Download,
  ArrowDown,
  MoreHorizontal,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';

interface DiagnosticLogsProps {
  logs: LogEntry[];
  onClear: () => void;
  defaultExpanded?: boolean;
}

export const DiagnosticLogs: React.FC<DiagnosticLogsProps> = ({
  logs,
  onClear,
  defaultExpanded = true,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const [filter, setFilter] = useState<LogLevel | 'all'>('all');
  const [copied, setCopied] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const logContainerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const filteredLogs = logs.filter((log) => {
    if (filter === 'all') return true;
    return log.level === filter;
  });

  useEffect(() => {
    if (autoScroll && isExpanded && logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [filteredLogs, autoScroll, isExpanded]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleClickOutside);
    return () => window.removeEventListener('mousedown', handleClickOutside);
  }, [isMenuOpen]);

  const handleCopy = async () => {
    if (logs.length === 0) return;
    const text = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (logs.length === 0) return;
    const text = logs
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] ${l.message}`)
      .join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `desktop-commander-${new Date().toISOString().replace(/[:.]/g, '-')}.log`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setIsMenuOpen(false);
  };

  const handleClear = () => {
    onClear();
    setIsMenuOpen(false);
  };

  const getLogLevelBadge = (level: LogLevel) => {
    switch (level) {
      case 'stderr':
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EF4444]/[0.14] border border-[#EF4444]/30 text-[#EF4444] shrink-0 select-none">
            stderr
          </span>
        );
      case 'system':
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1E1E24] border border-white/[0.06] text-[#F4F4F5] shrink-0 select-none">
            system
          </span>
        );
      case 'stdout':
      default:
        return (
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#16161A] border border-white/[0.06] text-[#A1A1AA] shrink-0 select-none">
            stdout
          </span>
        );
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111113] overflow-hidden flex flex-col flex-1">
      {/* Action Toolbar Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 bg-[#16161A] border-b border-white/[0.06] select-none">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-xs font-semibold text-[#F4F4F5] hover:text-white transition-colors cursor-pointer text-left self-start sm:self-auto"
          data-testid="toggle-logs-btn"
          aria-expanded={isExpanded}
          aria-label="Toggle diagnostic logs expansion"
        >
          {isExpanded ? (
            <ChevronDown size={14} className="text-[#A1A1AA]" />
          ) : (
            <ChevronRight size={14} className="text-[#A1A1AA]" />
          )}
          <span className="flex items-center gap-1.5">
            <Terminal size={14} className="text-[#A1A1AA]" />
            <span>Diagnostic Logs</span>
          </span>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#111113] text-[#A1A1AA] border border-white/[0.06] tabular-nums">
            {logs.length}
          </span>
        </button>

        {isExpanded && (
          <div className="flex items-center gap-2 self-end sm:self-auto flex-wrap">
            {/* Segmented Filter Control matching Workspace */}
            <div
              className="flex items-center rounded-lg bg-[#111113] p-0.5 border border-white/[0.06]"
              data-testid="log-filter-segmented"
            >
              {(['all', 'stdout', 'stderr', 'system'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setFilter(level)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer capitalize ${
                    filter === level
                      ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                      : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
                  }`}
                  aria-pressed={filter === level}
                >
                  {level}
                </button>
              ))}
            </div>

            {/* Auto-scroll toggle */}
            <button
              type="button"
              onClick={() => setAutoScroll(!autoScroll)}
              title={autoScroll ? 'Auto-scroll enabled' : 'Auto-scroll disabled'}
              aria-label={autoScroll ? 'Auto-scroll enabled' : 'Auto-scroll disabled'}
              className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                autoScroll
                  ? 'bg-[#1E1E24] border-white/[0.11] text-[#F4F4F5]'
                  : 'bg-[#111113] border-white/[0.06] text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <ArrowDown size={13} />
            </button>

            {/* Copy Logs */}
            <button
              type="button"
              onClick={handleCopy}
              disabled={logs.length === 0}
              title="Copy visible logs to clipboard"
              aria-label="Copy visible logs to clipboard"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111113] border border-white/[0.11] text-xs text-[#F4F4F5] hover:bg-[#1E1E24] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {copied ? <Check size={12} className="text-[#22C55E]" /> : <Copy size={12} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {/* Contextual Actions Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                disabled={logs.length === 0}
                title="More log actions"
                aria-label="More log actions"
                className="p-1.5 rounded-lg bg-[#111113] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] disabled:opacity-40 transition-colors cursor-pointer"
              >
                <MoreHorizontal size={13} />
              </button>

              {isMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-44 rounded-lg bg-[#16161A] border border-white/[0.11] shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#F4F4F5] hover:bg-[#1E1E24] text-left transition-colors cursor-pointer"
                  >
                    <Download size={13} className="text-[#A1A1AA]" />
                    <span>Download Logs</span>
                  </button>
                  <div className="my-1 border-t border-white/[0.06]" />
                  <button
                    type="button"
                    onClick={handleClear}
                    className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-[#EF4444] hover:bg-[#EF4444]/[0.10] text-left transition-colors cursor-pointer"
                  >
                    <Trash2 size={13} />
                    <span>Clear Buffer</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Log Viewport — primary vertical focus */}
      {isExpanded && (
        <div
          ref={logContainerRef}
          className="p-4 bg-[#09090B] min-h-[340px] max-h-[560px] overflow-y-auto font-mono text-[11px] leading-relaxed select-text space-y-1.5 flex-1"
          data-testid="log-container"
        >
          {logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center select-none space-y-2.5 h-full">
              <div className="w-10 h-10 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-center justify-center text-[#A1A1AA]">
                <Terminal size={18} />
              </div>
              <span className="text-xs font-semibold text-[#F4F4F5]">No diagnostic output yet</span>
              <p className="text-[11px] text-[#A1A1AA] max-w-sm leading-normal font-sans">
                Diagnostic events, tool execution traces, and output will appear here in real time when Desktop Commander Remote runs.
              </p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-[#A1A1AA] text-xs font-sans select-none">
              <span>No log entries match the &apos;{filter}&apos; filter.</span>
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className={`py-1 px-2 rounded-sm transition-colors flex items-start gap-2 break-all ${
                  log.level === 'stderr'
                    ? 'bg-[#EF4444]/[0.06] text-[#EF4444]'
                    : log.level === 'system'
                    ? 'bg-[#16161A] text-[#A1A1AA]'
                    : 'text-[#F4F4F5]/90'
                }`}
              >
                <span className="text-[#71717A] shrink-0 select-none tabular-nums">
                  {log.timestamp.slice(11, 19)}
                </span>
                {getLogLevelBadge(log.level)}
                <span className="whitespace-pre-wrap flex-1 leading-snug">{log.message}</span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
