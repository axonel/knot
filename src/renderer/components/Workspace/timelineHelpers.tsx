import React from 'react';
import { Bot, FolderGit2, Layers, Sparkles, User } from 'lucide-react';
import type { EventActor, EventProvenance, EventSeverity } from '../../../shared/types.js';

export function renderProvenanceBadge(provenance: EventProvenance | string): React.ReactNode {
  switch (provenance) {
    case 'chatgpt_reported':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-success-bg text-success border border-success/25">
          <Bot size={10} />
          ChatGPT Reported
        </span>
      );
    case 'antigravity_reported':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-accent-muted text-accent border border-accent/30">
          <Sparkles size={10} />
          Antigravity Reported
        </span>
      );
    case 'git_verified':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-hover text-fg border border-border">
          <FolderGit2 size={10} className="text-success" />
          Git Verified
        </span>
      );
    case 'user_recorded':
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-surface text-fg border border-border">
          <User size={10} />
          User Action
        </span>
      );
    case 'knot_observed':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-surface text-fg-secondary border border-border-subtle">
          <Layers size={10} />
          Knot Observed
        </span>
      );
  }
}

export function renderActorBadge(actor: EventActor | string): React.ReactNode {
  switch (actor) {
    case 'chatgpt':
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-success-bg text-success border border-success/25">
          ChatGPT
        </span>
      );
    case 'antigravity':
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-accent-muted text-accent border border-accent/30">
          Antigravity
        </span>
      );
    case 'knot':
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-hover text-fg border border-border">
          Knot
        </span>
      );
    case 'git':
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-surface text-fg-secondary border border-border">
          Git
        </span>
      );
    case 'user':
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-hover text-fg">
          User
        </span>
      );
    default:
      return (
        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface text-fg-secondary">
          {actor}
        </span>
      );
  }
}

export function renderSeverityDot(severity?: EventSeverity): React.ReactNode {
  switch (severity) {
    case 'error':
      return <div className="w-2 h-2 rounded-full bg-destructive shrink-0" title="Error" />;
    case 'warning':
    case 'warn':
      return <div className="w-2 h-2 rounded-full bg-warning shrink-0" title="Warning" />;
    case 'success':
      return <div className="w-2 h-2 rounded-full bg-success shrink-0" title="Success" />;
    case 'info':
    default:
      return <div className="w-1.5 h-1.5 rounded-full bg-neutral-status shrink-0" />;
  }
}

export function formatTimelineTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatDurationMs(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const mins = Math.floor(ms / 60000);
  const remSecs = ((ms % 60000) / 1000).toFixed(0);
  return `${mins}m ${remSecs}s`;
}
