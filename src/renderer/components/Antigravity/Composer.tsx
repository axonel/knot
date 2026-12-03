import React, { useState, KeyboardEvent } from 'react';
import { Send, AlertTriangle, Folder } from 'lucide-react';
import { CopyableMonoChip } from '../ui';

interface ComposerProps {
  onSendMessage: (prompt: string) => void;
  onInterrupt: () => void;
  isThinking: boolean;
  workingDirectory?: string | null;
  disabled?: boolean;
}

export const Composer: React.FC<ComposerProps> = ({
  onSendMessage,
  onInterrupt,
  isThinking,
  workingDirectory,
  disabled = false,
}) => {
  const [prompt, setPrompt] = useState('');

  const handleSend = () => {
    const trimmed = prompt.trim();
    if (!trimmed || isThinking || disabled) return;
    onSendMessage(trimmed);
    setPrompt('');
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="rounded-xl border border-white/[0.06] bg-[#111113] p-3.5 space-y-2.5">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 text-[11px] text-[#71717A]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Folder size={12} className="text-[#71717A] shrink-0" />
          {workingDirectory ? (
            <CopyableMonoChip value={workingDirectory} maxWidthClass="max-w-[320px]" />
          ) : (
            <span className="font-mono truncate">No project directory selected</span>
          )}
        </div>
        <span className="text-[10px] font-mono shrink-0">
          Enter to send · Shift+Enter for newline
        </span>
      </div>

      {/* Input area */}
      <div className="relative flex items-end gap-2 bg-[#16161A] rounded-lg border border-white/[0.06] p-2.5 focus-within:border-[#FF6E42] transition-colors">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={
            disabled
              ? 'Select or create a project session to prompt Antigravity...'
              : isThinking
              ? 'Agent is thinking... you can send after completion or interrupt.'
              : 'Send instruction to Antigravity (e.g. Inspect tests, run build, check issues)...'
          }
          rows={2}
          className="flex-1 bg-transparent text-xs text-[#F4F4F5] placeholder-[#71717A] resize-none focus:outline-none font-sans leading-relaxed disabled:cursor-not-allowed"
        />

        <div className="flex items-center gap-1.5 pb-0.5">
          {isThinking ? (
            <button
              type="button"
              onClick={onInterrupt}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EF4444]/[0.14] border border-[#EF4444]/30 text-[#EF4444] text-xs font-medium hover:bg-[#EF4444]/25 transition-colors cursor-pointer"
              title="Interrupt agent execution"
            >
              <AlertTriangle size={13} />
              <span>Interrupt</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSend}
              disabled={!prompt.trim() || disabled}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FF6E42] text-[#09090B] text-xs font-semibold hover:bg-[#ff825c] transition-colors disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              title="Send prompt"
            >
              <Send size={13} />
              <span>Send</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
