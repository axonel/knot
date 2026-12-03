import React, { useEffect, useRef } from 'react';
import type { Message, AntigravityToolCall } from '../../../shared/types.js';
import {
  User,
  Sparkles,
  Bot,
  Terminal,
  FileCode,
  AlertTriangle,
  CheckCircle,
  Activity,
  Layers,
} from 'lucide-react';
import { MarkdownContent } from '../ui';

export interface ActiveToolEvent {
  tool: AntigravityToolCall;
  stepIndex: number;
}

interface ConversationTimelineProps {
  messages: Message[];
  streamingText: string;
  activeTools: ActiveToolEvent[];
  isThinking: boolean;
}

export const ConversationTimeline: React.FC<ConversationTimelineProps> = ({
  messages,
  streamingText,
  activeTools,
  isThinking,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, streamingText, activeTools]);

  const getSenderBadge = (sender: string) => {
    switch (sender) {
      case 'user':
        return (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F4F5]">
            <User size={13} />
            <span>You</span>
          </div>
        );
      case 'antigravity':
        return (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FF6E42]">
            <Sparkles size={13} />
            <span>Antigravity</span>
          </div>
        );
      case 'chatgpt':
        return (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#22C55E]">
            <Bot size={13} />
            <span>ChatGPT (Bridge)</span>
          </div>
        );
      default:
        return (
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A1A1AA]">
            <Layers size={13} />
            <span className="capitalize">{sender}</span>
          </div>
        );
    }
  };

  const renderToolIcon = (name: string) => {
    if (name.includes('command') || name.includes('bash') || name.includes('terminal')) {
      return <Terminal size={14} className="text-[#A1A1AA]" />;
    }
    return <FileCode size={14} className="text-[#A1A1AA]" />;
  };

  return (
    <div className="flex-1 flex flex-col rounded-xl border border-white/[0.06] bg-[#111113] overflow-hidden min-h-[400px]">
      <div className="p-3 border-b border-white/[0.06] bg-[#16161A] flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity size={15} className="text-[#A1A1AA]" />
          <h3 className="text-xs font-semibold text-[#F4F4F5]">Session Conversation Timeline</h3>
        </div>
        <span className="text-[11px] font-mono text-[#71717A] tabular-nums">
          {messages.length} messages
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 font-sans text-xs">
        {messages.length === 0 && !isThinking && streamingText.length === 0 && activeTools.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-center p-8 text-[#71717A] space-y-2">
            <Sparkles size={24} className="text-[#A1A1AA]" />
            <p className="text-xs text-[#A1A1AA]">No conversation history in this session yet.</p>
            <p className="text-[11px] text-[#71717A]">
              Type an instruction below to prompt the Antigravity agent.
            </p>
          </div>
        )}

        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div
              key={msg.id}
              className={`flex flex-col space-y-1.5 ${
                isUser ? 'items-end' : 'items-start'
              }`}
            >
              <div className="flex items-center gap-2">
                {getSenderBadge(msg.sender)}
                <span className="text-[10px] font-mono text-[#71717A] tabular-nums">
                  {new Date(msg.createdAt).toLocaleTimeString()}
                </span>
              </div>

              <div
                className={`max-w-[74ch] rounded-xl p-3.5 leading-relaxed break-words border ${
                  isUser
                    ? 'bg-[#1E1E24] border-white/[0.11] text-[#F4F4F5]'
                    : 'bg-[#16161A] border-white/[0.06] text-[#F4F4F5]'
                }`}
              >
                <MarkdownContent content={msg.contentMarkdown} />
              </div>
            </div>
          );
        })}

        {/* Active Tool Calls */}
        {activeTools.length > 0 && (
          <div className="space-y-2 pt-2">
            {activeTools.map((t, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-white/[0.06] bg-[#16161A] p-3 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 font-mono text-xs font-medium text-[#F4F4F5]">
                    {renderToolIcon(t.tool.name)}
                    <span>{t.tool.name}</span>
                  </div>
                  <div>
                    {t.tool.status === 'done' ? (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded border border-[#22C55E]/25">
                        <CheckCircle size={10} /> completed
                      </span>
                    ) : t.tool.status === 'denied' ? (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-[#EF4444] bg-[#EF4444]/10 px-2 py-0.5 rounded border border-[#EF4444]/25">
                        <AlertTriangle size={10} /> denied
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-[#F59E0B] bg-[#F59E0B]/10 px-2 py-0.5 rounded border border-[#F59E0B]/25">
                        <Activity size={10} className="animate-spin" /> executing...
                      </span>
                    )}
                  </div>
                </div>

                {t.tool.parameters && Object.keys(t.tool.parameters).length > 0 && (
                  <pre className="text-[11px] font-mono bg-[#09090B] p-2 rounded border border-white/[0.06] text-[#A1A1AA] overflow-x-auto max-h-32">
                    {JSON.stringify(t.tool.parameters, null, 2)}
                  </pre>
                )}

                {t.tool.output && (
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
                      Output:
                    </span>
                    <pre className="text-[11px] font-mono bg-[#09090B] p-2 rounded border border-white/[0.06] text-[#F4F4F5]/90 overflow-x-auto max-h-36">
                      {t.tool.output}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Live Streaming Delta / Thinking Box */}
        {(isThinking || streamingText.length > 0) && (
          <div className="flex flex-col space-y-1.5 items-start">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FF6E42]">
                <Sparkles size={13} className="animate-spin" />
                <span>Antigravity (Streaming)</span>
              </div>
              <span className="text-[10px] font-mono text-[#F59E0B] animate-pulse">
                Thinking...
              </span>
            </div>

            <div className="max-w-[74ch] rounded-xl p-3.5 bg-[#16161A] border border-white/[0.11] text-[#F4F4F5] space-y-2">
              <div className="whitespace-pre-wrap font-sans text-xs">
                {streamingText}
                <span className="inline-block w-1.5 h-3 ml-1 bg-[#FF6E42] animate-pulse" />
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
};
