import React, { useState } from 'react';
import {
  Send,
  MessageSquare,
  ArrowDownLeft,
  ArrowUpRight,
  AlertTriangle,
  FileText,
  Clock,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Copy,
  Check,
  Code2,
} from 'lucide-react';
import type { Message, BridgeEvent } from '../../../shared/types.js';
import { MarkdownContent, StatusBadge, CopyableMonoChip } from '../ui';

interface BridgeMessagesPanelProps {
  projectId: string;
  sessionId: string;
  messages: Message[];
  onRefresh: () => void;
  recentBridgeEvents: BridgeEvent[];
}

export const BridgeMessagesPanel: React.FC<BridgeMessagesPanelProps> = ({
  projectId,
  sessionId,
  messages,
  onRefresh,
  recentBridgeEvents,
}) => {
  const [activeFilter, setActiveFilter] = useState<'all' | 'inbound' | 'outbound' | 'rejected' | 'canonical'>('all');
  const [outboundText, setOutboundText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [expandedMessageIds, setExpandedMessageIds] = useState<Set<string>>(new Set());
  const [expandedDetailsIds, setExpandedDetailsIds] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const filteredMessages = messages.filter((m) => {
    if (activeFilter === 'inbound') return m.sender === 'chatgpt';
    if (activeFilter === 'outbound') return m.sender === 'knot' || m.sender === 'system' || m.sender === 'user';
    return true;
  });

  const rejectedEvents = recentBridgeEvents.filter((e) => e.type === 'message-rejected');

  const toggleExpand = (id: string) => {
    setExpandedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleDetails = (id: string) => {
    setExpandedDetailsIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (err) {
      console.error('Failed to copy message:', err);
    }
  };

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!outboundText.trim() || isSending) return;

    try {
      setIsSending(true);
      setFeedback(null);
      if (window.knotApi?.bridge?.sendMessage) {
        await window.knotApi.bridge.sendMessage(
          projectId,
          sessionId,
          outboundText.trim()
        );
        setOutboundText('');
        setFeedback({
          type: 'success',
          message: 'Message written atomically to outbox.',
        });
        setTimeout(() => setFeedback(null), 4000);
        onRefresh();
      } else {
        throw new Error('Bridge API unavailable');
      }
    } catch (err) {
      console.error('Failed to send bridge message:', err);
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to write message to outbox.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getTypeBadge = (type: string) => {
    switch (type) {
      case 'handshake':
        return 'bg-[#F59E0B]/[0.10] text-[#F59E0B] border-[#F59E0B]/25';
      case 'task_proposal':
        return 'bg-[#FF6E42]/[0.10] text-[#FF6E42] border-[#FF6E42]/25';
      default:
        return 'bg-[#111113] text-[#A1A1AA] border-white/[0.06]';
    }
  };

  const inboundCount = messages.filter((m) => m.sender === 'chatgpt').length;
  const outboundCount = messages.filter((m) => m.sender !== 'chatgpt').length;

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-5 space-y-4 select-none flex flex-col">
      {/* Stream Header & Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <MessageSquare size={15} className="text-[#A1A1AA]" />
          <h2 className="text-sm font-semibold text-[#F4F4F5]">Bridge Message Stream</h2>
          <span className="text-xs font-mono text-[#71717A] tabular-nums">
            ({messages.length} total)
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex p-0.5 rounded-lg bg-[#16161A] border border-white/[0.06] text-xs">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              data-testid="filter-all-btn"
              className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer tabular-nums ${
                activeFilter === 'all'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              All ({messages.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('inbound')}
              data-testid="filter-inbound-btn"
              className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer tabular-nums ${
                activeFilter === 'inbound'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <ArrowDownLeft size={12} className="text-[#22C55E]" />
              <span>Inbound ({inboundCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveFilter('outbound')}
              data-testid="filter-outbound-btn"
              className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer tabular-nums ${
                activeFilter === 'outbound'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <ArrowUpRight size={12} className="text-[#A1A1AA]" />
              <span>Outbound ({outboundCount})</span>
            </button>
            {rejectedEvents.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveFilter('rejected')}
                data-testid="filter-rejected-btn"
                className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer tabular-nums ${
                  activeFilter === 'rejected'
                    ? 'bg-[#EF4444]/[0.18] text-[#EF4444] font-semibold'
                    : 'text-[#EF4444] hover:bg-[#EF4444]/[0.10]'
                }`}
              >
                <span>Rejected ({rejectedEvents.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveFilter('canonical')}
              data-testid="filter-canonical-btn"
              className={`px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 cursor-pointer ${
                activeFilter === 'canonical'
                  ? 'bg-[#1E1E24] text-[#F4F4F5] font-semibold'
                  : 'text-[#A1A1AA] hover:text-[#F4F4F5]'
              }`}
            >
              <FileText size={12} />
              <span>Conversation View</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            title="Refresh Messages"
            aria-label="Refresh Messages"
            data-testid="refresh-messages-btn"
            className="p-1.5 rounded-lg bg-[#16161A] border border-white/[0.11] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
          >
            <RefreshCw size={13} />
          </button>
        </div>
      </div>

      {/* Message List Stream Area */}
      <div
        data-testid="bridge-messages-container"
        className="space-y-3 min-h-[220px] max-h-[480px] overflow-y-auto pr-1 select-text"
      >
        {activeFilter === 'rejected' ? (
          rejectedEvents.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#71717A] font-mono">
              No rejected messages. All inbound files adhered to protocol v1.
            </div>
          ) : (
            <div className="space-y-2.5">
              {rejectedEvents.map((evt, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-lg bg-[#EF4444]/[0.08] border border-[#EF4444]/30 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between text-[#EF4444] font-semibold">
                    <span className="flex items-center gap-1.5">
                      <AlertTriangle size={14} />
                      Rejected File: {(evt.data?.filename as string) || 'Unknown'}
                    </span>
                    <span className="text-[11px] font-mono text-[#A1A1AA] tabular-nums">
                      {new Date(evt.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-[#F4F4F5] bg-[#16161A] p-2.5 rounded border border-white/[0.06]">
                    Reason: {String(evt.data?.reason || 'Validation error')}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : activeFilter === 'canonical' ? (
          /* Canonical Single-Writer View rendered with MarkdownContent */
          <div className="p-4 rounded-xl bg-[#09090B] border border-white/[0.06] space-y-3">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5 text-xs text-[#A1A1AA]">
              <span className="flex items-center gap-1.5 font-semibold text-[#F4F4F5] font-mono">
                <FileText size={14} className="text-[#A1A1AA]" />
                conversation.md (Canonical Single-Writer View)
              </span>
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                Knot Exclusive Writer
              </span>
            </div>
            {messages.length === 0 ? (
              <div className="text-xs text-[#71717A] py-8 text-center">
                No conversation history yet. Send a message to ChatGPT or run a connection test.
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-lg bg-[#16161A] border border-white/[0.06] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA] border-b border-white/[0.06] pb-1.5">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="text-[#71717A] tabular-nums">#{m.sequence}</span>
                        <span className="font-semibold text-[#F4F4F5]">
                          {m.sender.toUpperCase()}
                        </span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded border ${getTypeBadge(m.messageType)}`}>
                          {m.messageType}
                        </span>
                      </div>
                      <span className="font-mono text-[#71717A] tabular-nums">
                        {new Date(m.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <div className="max-w-[74ch]">
                      <MarkdownContent content={m.contentMarkdown} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : filteredMessages.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#71717A] space-y-1.5">
            <div className="text-[#F4F4F5] font-semibold">No messages in this view.</div>
            <div className="text-[11px]">
              Use the composer below to send an outbound message, or trigger a handshake test.
            </div>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const isExpanded = expandedMessageIds.has(msg.id);
            const isDetailsExpanded = expandedDetailsIds.has(msg.id);
            const isChatGPT = msg.sender === 'chatgpt';
            const isLong = msg.contentMarkdown.length > 220;
            const visibleContent =
              isExpanded || !isLong
                ? msg.contentMarkdown
                : `${msg.contentMarkdown.slice(0, 220)}...`;

            return (
              <div
                key={msg.id}
                data-testid={`message-item-${msg.id}`}
                className={`p-3.5 rounded-xl border transition-colors ${
                  isChatGPT
                    ? 'bg-[#16161A] border-white/[0.11]'
                    : 'bg-[#111113] border-white/[0.06]'
                }`}
              >
                {/* Header row */}
                <div className="flex items-center justify-between gap-2 text-xs flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-[11px] text-[#71717A] font-semibold tabular-nums">
                      #{msg.sequence}
                    </span>

                    <StatusBadge
                      status={isChatGPT ? 'ready' : 'idle'}
                      label={
                        isChatGPT
                          ? 'ChatGPT (Inbound)'
                          : msg.sender === 'knot'
                          ? 'Knot (Outbound)'
                          : `${msg.sender} (Outbound)`
                      }
                      size="sm"
                    />

                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getTypeBadge(
                        msg.messageType
                      )}`}
                    >
                      type: {msg.messageType}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-[#71717A] flex items-center gap-1 tabular-nums">
                      <Clock size={11} />
                      {new Date(msg.createdAt).toLocaleTimeString()}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleCopyMessage(msg.id, msg.contentMarkdown)}
                      title="Copy Message Text"
                      aria-label="Copy Message Text"
                      className="p-1 rounded text-[#71717A] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                    >
                      {copiedId === msg.id ? (
                        <Check size={13} className="text-[#22C55E]" />
                      ) : (
                        <Copy size={13} />
                      )}
                    </button>

                    {isLong && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(msg.id)}
                        data-testid={`toggle-expand-${msg.id}`}
                        className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
                        title={isExpanded ? 'Collapse Message' : 'Expand Message'}
                      >
                        {isExpanded ? (
                          <>
                            <span>Show Less</span>
                            <ChevronDown size={12} />
                          </>
                        ) : (
                          <>
                            <span>Show More</span>
                            <ChevronRight size={12} />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Rendered Markdown Content */}
                <div className="mt-2.5 max-w-[74ch] select-text">
                  <MarkdownContent content={visibleContent} />
                </div>

                {/* Technical Protocol Inspector Disclosure */}
                <div className="mt-2.5 pt-2 border-t border-white/[0.06] flex flex-col gap-1.5 text-[11px] font-mono">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => toggleDetails(msg.id)}
                      className="text-[#A1A1AA] hover:text-[#F4F4F5] flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Code2 size={12} />
                      <span>{isDetailsExpanded ? 'Hide Details' : 'Show Technical Details'}</span>
                    </button>
                    {msg.correlationId && !isDetailsExpanded && (
                      <CopyableMonoChip
                        label="Corr"
                        value={msg.correlationId}
                        maxWidthClass="max-w-[200px]"
                      />
                    )}
                  </div>

                  {isDetailsExpanded && (
                    <div className="p-2.5 rounded-lg bg-[#09090B] border border-white/[0.06] space-y-1.5 text-[#A1A1AA] text-[11px]">
                      <div className="flex items-center gap-2 flex-wrap">
                        <CopyableMonoChip label="Message ID" value={msg.id} maxWidthClass="max-w-full" />
                        {msg.correlationId && (
                          <CopyableMonoChip
                            label="Correlation ID"
                            value={msg.correlationId}
                            maxWidthClass="max-w-full"
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#71717A] tabular-nums">
                        <span>
                          <strong className="text-[#A1A1AA]">Timestamp:</strong> {msg.createdAt}
                        </span>
                        <span>
                          <strong className="text-[#A1A1AA]">Sender:</strong> {msg.sender}
                        </span>
                        <span>
                          <strong className="text-[#A1A1AA]">Direction:</strong>{' '}
                          {isChatGPT ? 'Inbound' : 'Outbound'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Outbound Message Composer */}
      <form
        onSubmit={handleSendMessage}
        data-testid="outbound-composer-form"
        className="pt-3.5 border-t border-white/[0.06] space-y-3"
      >
        <div className="flex items-center justify-between text-xs text-[#A1A1AA] flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ArrowUpRight size={14} className="text-[#A1A1AA]" />
            <span className="font-semibold text-[#F4F4F5]">Send Message to ChatGPT</span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono">
            <span className="bg-[#16161A] px-2 py-0.5 rounded border border-white/[0.06] text-[#A1A1AA]">
              type: message
            </span>
            <span className="bg-[#16161A] px-2 py-0.5 rounded border border-white/[0.06] text-[#A1A1AA]">
              Atomic write: outbox/*.json
            </span>
          </div>
        </div>

        <div className="relative">
          <textarea
            value={outboundText}
            onChange={(e) => setOutboundText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your markdown instruction or task for ChatGPT..."
            rows={3}
            data-testid="outbound-message-input"
            className="w-full bg-[#16161A] border border-white/[0.11] rounded-lg p-3 text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FF6E42] font-mono resize-none transition-colors"
          />
        </div>

        {feedback && (
          <div
            data-testid="composer-feedback"
            className={`p-2 rounded-lg text-xs font-mono flex items-center gap-2 border ${
              feedback.type === 'success'
                ? 'bg-[#22C55E]/[0.10] text-[#22C55E] border-[#22C55E]/25'
                : 'bg-[#EF4444]/[0.10] text-[#EF4444] border-[#EF4444]/30'
            }`}
          >
            {feedback.type === 'success' ? (
              <Check size={14} className="text-[#22C55E]" />
            ) : (
              <AlertTriangle size={14} className="text-[#EF4444]" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] text-[#A1A1AA] flex-wrap gap-2">
          <div className="leading-tight font-mono text-[10px]">
            Atomic write to outbox; single-writer sync to <code className="text-[#F4F4F5]">conversation.md</code>.
          </div>
          <button
            type="submit"
            disabled={!outboundText.trim() || isSending}
            data-testid="send-outbox-btn"
            className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              outboundText.trim() && !isSending
                ? 'bg-[#FF6E42] hover:bg-[#ff825c] text-[#09090B] cursor-pointer'
                : 'bg-[#16161A] text-[#71717A] border border-white/[0.06] cursor-not-allowed'
            }`}
          >
            <Send size={13} />
            <span>{isSending ? 'Writing to Outbox...' : 'Send to Outbox'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
