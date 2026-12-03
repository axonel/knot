import React, { useState, useEffect, useRef } from 'react';
import {
  FileText,
  FolderOpen,
  RefreshCw,
  User,
  Bot,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type { Message, Project, Session, SessionBridgePaths } from '../../../shared/types.js';
import { MarkdownContent } from '../ui/MarkdownContent.js';
import { CopyableMonoChip } from '../ui/CopyableMonoChip.js';

interface SharedConversationPanelProps {
  project: Project | null;
  session: Session | null;
  sessionPaths?: SessionBridgePaths | null;
  onRefresh?: () => void;
}

export const SharedConversationPanel: React.FC<SharedConversationPanelProps> = ({
  project,
  session,
  sessionPaths,
  onRefresh,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const loadMessages = async () => {
    if (!session || !window.knotApi) {
      setMessages([]);
      return;
    }
    setLoading(true);
    try {
      const msgs = await window.knotApi.messages.list(session.id, { limit: 200 });
      setMessages(msgs);
    } catch (err) {
      console.error('[SharedConversationPanel] Failed to load messages:', err);
    } finally {
      setLoading(false);
    }
  };

  const msgDebounceTimer = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    loadMessages();

    if (!window.knotApi) return;

    const debouncedLoad = () => {
      if (msgDebounceTimer.current) {
        clearTimeout(msgDebounceTimer.current);
      }
      msgDebounceTimer.current = setTimeout(() => {
        loadMessages();
      }, 150);
    };

    const unBridge = window.knotApi.bridge.onEvent((evt) => {
      if (
        evt.type === 'message-received' ||
        evt.type === 'message-published' ||
        evt.type === 'workspace-ready'
      ) {
        debouncedLoad();
      }
    });

    const unOrch = window.knotApi.orchestration.onEvent(() => {
      debouncedLoad();
    });

    return () => {
      if (msgDebounceTimer.current) {
        clearTimeout(msgDebounceTimer.current);
      }
      unBridge();
      unOrch();
    };
  }, [session?.id]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleOpenFolder = () => {
    if (sessionPaths?.sessionDir && window.knotApi) {
      window.knotApi.bridge.openDirectory(sessionPaths.sessionDir);
    }
  };

  const renderSenderIdentity = (sender: string) => {
    switch (sender.toLowerCase()) {
      case 'user':
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F4F4F5]">
            <User size={12} className="text-[#A1A1AA]" />
            <span>User</span>
          </span>
        );
      case 'chatgpt':
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F4F4F5]">
            <Bot size={12} className="text-[#22C55E]" />
            <span>ChatGPT (Orchestrator)</span>
          </span>
        );
      case 'antigravity':
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#F4F4F5]">
            <Sparkles size={12} className="text-[#FF6E42]" />
            <span>Antigravity (Executor)</span>
          </span>
        );
      case 'knot':
      case 'system':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#A1A1AA]">
            <Terminal size={12} className="text-[#71717A]" />
            <span>Knot</span>
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#09090B] overflow-hidden">
      {/* Panel Header */}
      <div className="px-5 py-2.5 bg-[#09090B] border-b border-white/[0.06] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileText size={15} className="text-[#A1A1AA] shrink-0" />
          <div className="min-w-0 flex items-center gap-2 flex-wrap">
            <h2 className="text-xs font-semibold text-[#F4F4F5] truncate font-sans">
              {session ? session.title : 'Select a Session'}
            </h2>
            {project && (
              <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-[#16161A] text-[#A1A1AA] border border-white/[0.06] shrink-0">
                {project.name}
              </span>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {sessionPaths?.conversationFile && (
            <CopyableMonoChip
              value={sessionPaths.conversationFile}
              displayValue="conversation.md"
              maxWidthClass="max-w-[160px]"
            />
          )}

          {sessionPaths?.sessionDir && (
            <button
              type="button"
              onClick={handleOpenFolder}
              title="Open session directory in file manager"
              className="p-1.5 rounded-md bg-[#16161A] border border-white/[0.06] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors text-xs flex items-center gap-1 cursor-pointer"
            >
              <FolderOpen size={12} />
              <span className="text-[11px] hidden sm:inline">Folder</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              loadMessages();
              onRefresh?.();
            }}
            disabled={loading}
            title="Reload conversation"
            className="p-1.5 rounded-md bg-[#16161A] border border-white/[0.06] text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors text-xs cursor-pointer"
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-6 py-5 bg-[#09090B]">
        {!session ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#71717A]">
            <FileText size={28} className="mb-2 text-[#71717A]/60" />
            <p className="text-xs font-medium text-[#A1A1AA]">
              Select a project and session to inspect collaboration.
            </p>
          </div>
        ) : messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#A1A1AA]">
            <Sparkles size={28} className="mb-2 text-[#FF6E42]/70" />
            <p className="text-xs font-semibold text-[#F4F4F5]">No messages recorded yet</p>
            <p className="text-[11px] mt-1 max-w-sm text-[#71717A]">
              ChatGPT can write to the inbox via Desktop Commander MCP, or you can send a message using Knot.
            </p>
          </div>
        ) : (
          <div className="max-w-[74ch] mx-auto w-full space-y-3">
            {messages.map((msg) => {
              const isSystem = msg.sender === 'knot' || msg.sender === 'system';

              return (
                <article
                  key={msg.id}
                  className={`px-4 py-3.5 rounded-lg transition-colors ${
                    isSystem
                      ? 'bg-[#111113] border border-white/[0.06]'
                      : 'bg-[#16161A] border border-white/[0.06]'
                  }`}
                >
                  {/* Clean Message Header */}
                  <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {renderSenderIdentity(msg.sender)}
                      {msg.recipient && (
                        <span className="text-[11px] text-[#71717A] font-mono">
                          &rarr; {msg.recipient}
                        </span>
                      )}
                      <span className="font-mono text-[#71717A] text-[10px] tabular-nums">
                        #{msg.sequence}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[#71717A] tabular-nums shrink-0 whitespace-nowrap">
                      {msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString() : ''}
                    </span>
                  </div>

                  {/* Rendered Markdown Message Body */}
                  <MarkdownContent content={msg.contentMarkdown} />
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
