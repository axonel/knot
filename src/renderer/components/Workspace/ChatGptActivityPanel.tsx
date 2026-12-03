import React, { useState, useEffect } from 'react';
import {
  Compass,
  FileCode2,
  GitPullRequest,
  CheckCircle2,
  Lightbulb,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
} from 'lucide-react';
import type { EventItem, Session } from '../../../shared/types.js';
import { MarkdownContent } from '../ui/MarkdownContent.js';

interface ChatGptActivityPanelProps {
  session: Session | null;
  onRefresh?: () => void;
}

export const ChatGptActivityPanel: React.FC<ChatGptActivityPanelProps> = ({ session }) => {
  const [activities, setActivities] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadActivities = async () => {
    if (!session || !window.knotApi) {
      setActivities([]);
      return;
    }
    setLoading(true);
    try {
      const events = await window.knotApi.events.list(session.id, {
        eventType: 'chatgpt_activity',
        limit: 100,
      });
      setActivities(events);
    } catch (err) {
      console.error('[ChatGptActivityPanel] Failed to load activities:', err);
    } finally {
      setLoading(false);
    }
  };

  const actDebounceTimer = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadActivities();

    if (!window.knotApi) return;

    const unlisten = window.knotApi.bridge.onEvent((evt) => {
      if (evt.type === 'activity-received') {
        if (actDebounceTimer.current) {
          clearTimeout(actDebounceTimer.current);
        }
        actDebounceTimer.current = setTimeout(() => {
          loadActivities();
        }, 150);
      }
    });

    return () => {
      if (actDebounceTimer.current) {
        clearTimeout(actDebounceTimer.current);
      }
      unlisten();
    };
  }, [session?.id]);

  const getCategoryBadge = (category?: string) => {
    switch (category?.toLowerCase()) {
      case 'repo_inspection':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06] shrink-0">
            <Compass size={10} className="text-[#A1A1AA]" /> Repo Inspection
          </span>
        );
      case 'code_review':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06] shrink-0">
            <FileCode2 size={10} className="text-[#A1A1AA]" /> Code Review
          </span>
        );
      case 'pr_review':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06] shrink-0">
            <GitPullRequest size={10} className="text-[#A1A1AA]" /> PR Review
          </span>
        );
      case 'planning':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#F59E0B]/[0.12] text-[#F59E0B] border border-[#F59E0B]/20 shrink-0">
            <Lightbulb size={10} /> Planning
          </span>
        );
      case 'verification':
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#22C55E]/[0.12] text-[#22C55E] border border-[#22C55E]/20 shrink-0">
            <CheckCircle2 size={10} /> Verification
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-medium bg-[#1E1E24] text-[#A1A1AA] border border-white/[0.06] shrink-0">
            Activity
          </span>
        );
    }
  };

  const filteredActivities = activities.filter((act) => {
    const data = act.data as Record<string, unknown> | undefined;
    const cat = String(data?.category || 'other').toLowerCase();
    if (selectedCategory !== 'all' && cat !== selectedCategory.toLowerCase()) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const summary = String(data?.summary || '').toLowerCase();
      const ref = String(data?.reference || '').toLowerCase();
      return summary.includes(q) || ref.includes(q);
    }
    return true;
  });

  return (
    <div className="flex flex-col h-full bg-[#111113] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[#111113] border-b border-white/[0.06] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Compass size={15} className="text-[#A1A1AA] shrink-0" />
          <div className="min-w-0">
            <h3 className="text-xs font-semibold text-[#F4F4F5] truncate">
              ChatGPT-Reported Activity
            </h3>
            <div className="text-[10px] text-[#71717A] font-mono truncate">
              Orchestrator inspection &amp; planning
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={loadActivities}
          disabled={loading}
          title="Reload activities"
          aria-label="Reload activities"
          className="p-1.5 rounded-md bg-[#16161A] border border-white/[0.06] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors text-xs cursor-pointer shrink-0"
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* Search & Compact Category Filter Dropdown (prevents mid-word chip clipping) */}
      <div className="p-2.5 bg-[#111113] border-b border-white/[0.06] space-y-2 shrink-0">
        <div className="relative">
          <Search size={12} className="absolute left-2.5 top-2 text-[#71717A]" />
          <input
            type="text"
            placeholder="Search activities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-[#16161A] border border-white/[0.11] rounded-md pl-7 pr-2.5 py-1 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FF6E42] font-sans"
          />
        </div>

        <label className="flex items-center gap-2 px-2.5 py-1 rounded-md bg-[#16161A] border border-white/[0.11] text-xs">
          <Filter size={11} className="text-[#71717A] shrink-0" />
          <span className="text-[11px] font-mono text-[#71717A] shrink-0">Filter:</span>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter activities by category"
            data-testid="activity-category-filter"
            className="flex-1 min-w-0 bg-transparent text-xs text-[#F4F4F5] font-sans focus:outline-none cursor-pointer"
          >
            <option value="all" className="bg-[#16161A] text-[#F4F4F5]">All Categories</option>
            <option value="repo_inspection" className="bg-[#16161A] text-[#F4F4F5]">Inspection</option>
            <option value="code_review" className="bg-[#16161A] text-[#F4F4F5]">Code Review</option>
            <option value="pr_review" className="bg-[#16161A] text-[#F4F4F5]">PR Review</option>
            <option value="planning" className="bg-[#16161A] text-[#F4F4F5]">Planning</option>
            <option value="verification" className="bg-[#16161A] text-[#F4F4F5]">Verification</option>
          </select>
        </label>
      </div>

      {/* Activity List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-[#111113]">
        {!session ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#71717A] text-xs">
            Select a session to view activity.
          </div>
        ) : filteredActivities.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#A1A1AA] text-xs">
            <Compass size={22} className="mb-2 text-[#71717A]" />
            <p className="font-semibold text-[#F4F4F5]">No activity reports yet</p>
            <p className="text-[11px] mt-1 max-w-xs text-[#71717A]">
              When ChatGPT inspects repositories, reviews PRs or drafts plans, it writes activity reports here.
            </p>
          </div>
        ) : (
          filteredActivities.map((act) => {
            const data = (act.data || {}) as Record<string, unknown>;
            const category = String(data.category || 'other');
            const reference = data.reference ? String(data.reference) : null;
            const summary = String(data.summary || '');

            return (
              <div
                key={act.id}
                className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-2 transition-colors hover:border-white/[0.11]"
              >
                {/* Dedicated Top Header Row: Category Badge + tabular-nums Timestamp */}
                <div className="flex items-center justify-between gap-2 whitespace-nowrap">
                  <div className="min-w-0 flex items-center gap-1.5">
                    {getCategoryBadge(category)}
                  </div>
                  <span className="text-[10px] font-mono text-[#71717A] tabular-nums shrink-0 whitespace-nowrap">
                    {act.createdAt ? new Date(act.createdAt).toLocaleTimeString() : ''}
                  </span>
                </div>

                {/* Optional File/Ref Pill on its own row so it never collides with timestamp */}
                {reference && (
                  <div className="flex items-center">
                    <span
                      title={reference}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-[#111113] text-[#A1A1AA] border border-white/[0.06] max-w-full truncate"
                    >
                      <ExternalLink size={9} className="text-[#71717A] shrink-0" />
                      <span className="truncate">{reference}</span>
                    </span>
                  </div>
                )}

                {/* Rendered Markdown Body */}
                <MarkdownContent content={summary} className="text-[12px]" />
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
