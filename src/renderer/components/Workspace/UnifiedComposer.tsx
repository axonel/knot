import React, { useState, useRef, useEffect } from 'react';
import { ArrowUp, ChevronDown, Square } from 'lucide-react';
import { ErrorBanner, Spinner } from '../ui';
import { cn } from '@/renderer/utils/cn.js';

export type ComposerRecipient = 'chatgpt' | 'antigravity';

export interface UnifiedComposerProps {
  disabled?: boolean;
  disabledReason?: string | null;
  recipient: ComposerRecipient;
  onRecipientChange: (recipient: ComposerRecipient) => void;
  recipientStatusHint?: string | null;
  isSending?: boolean;
  hasActiveExecution?: boolean;
  error?: string | null;
  onDismissError?: () => void;
  onSend: (text: string, recipient: ComposerRecipient) => Promise<boolean>;
  onCancelExecution?: () => void;
}

/**
 * Single canonical message composer for instructing ChatGPT or Antigravity.
 * Retains draft text if sending fails and prevents duplicate submissions.
 */
export const UnifiedComposer: React.FC<UnifiedComposerProps> = ({
  disabled = false,
  disabledReason = null,
  recipient,
  onRecipientChange,
  recipientStatusHint = null,
  isSending = false,
  hasActiveExecution = false,
  error = null,
  onDismissError,
  onSend,
  onCancelExecution,
}) => {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [text]);

  const canSubmit = !disabled && !isSending && text.trim().length > 0;

  const submit = async () => {
    if (!canSubmit) return;
    const payload = text.trim();
    const ok = await onSend(payload, recipient);
    if (ok) {
      setText('');
      if (textareaRef.current) {
        textareaRef.current.style.height = 'auto';
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <div className="px-6 pb-4 pt-2 shrink-0">
      <div className="max-w-3xl mx-auto space-y-2">
        {error && (
          <ErrorBanner
            compact
            message={error}
            onDismiss={onDismissError}
            className="rounded-[6px] border"
          />
        )}

        <form
          data-testid="unified-composer"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className={cn(
            'rounded-[8px] bg-surface border border-border px-3.5 pt-3 pb-2.5 flex flex-col gap-2 focus-within:border-border-strong',
            disabled && 'opacity-65'
          )}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={disabled || isSending}
            aria-label="Message instruction"
            data-testid="composer-input"
            placeholder={
              disabled && disabledReason
                ? disabledReason
                : recipient === 'chatgpt'
                ? 'Send an instruction…'
                : 'Send an instruction to Antigravity…'
            }
            className="w-full bg-transparent text-[13.5px] text-fg placeholder:text-fg-muted resize-none focus:outline-none leading-relaxed min-h-[24px] max-h-[180px] disabled:cursor-not-allowed"
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <label className="relative inline-flex items-center text-[12px] text-fg-secondary hover:text-fg cursor-pointer shrink-0">
                <select
                  value={recipient}
                  onChange={(e) => onRecipientChange(e.target.value as ComposerRecipient)}
                  disabled={disabled || isSending}
                  aria-label="Message recipient"
                  data-testid="composer-recipient"
                  className="appearance-none bg-transparent pr-5 py-0.5 text-[12px] font-medium text-fg-secondary hover:text-fg focus:outline-none cursor-pointer disabled:cursor-not-allowed"
                >
                  <option value="chatgpt" className="bg-surface text-fg">
                    ChatGPT
                  </option>
                  <option value="antigravity" className="bg-surface text-fg">
                    Antigravity
                  </option>
                </select>
                <ChevronDown
                  size={12}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-0.5 text-fg-muted"
                />
              </label>

              {recipientStatusHint && (
                <span
                  data-testid="composer-status-hint"
                  className="text-[11px] text-fg-muted truncate"
                >
                  {recipientStatusHint}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {hasActiveExecution && onCancelExecution && (
                <button
                  type="button"
                  onClick={onCancelExecution}
                  aria-label="Cancel active execution"
                  title="Cancel active execution"
                  data-testid="composer-cancel-btn"
                  className="h-7 px-2 rounded-[5px] border border-border bg-canvas hover:bg-hover text-[12px] text-fg-secondary hover:text-fg inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square size={10} fill="currentColor" />
                  <span>Stop</span>
                </button>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                aria-label={`Send to ${recipient === 'chatgpt' ? 'ChatGPT' : 'Antigravity'}`}
                title="Send (Enter)"
                data-testid="composer-send-btn"
                className={cn(
                  'h-7 w-7 rounded-[6px] inline-flex items-center justify-center shrink-0 cursor-pointer',
                  canSubmit
                    ? 'bg-accent text-accent-fg hover:bg-accent-hover'
                    : 'bg-hover text-fg-muted cursor-not-allowed'
                )}
              >
                {isSending ? <Spinner size={13} className="text-accent-fg" /> : <ArrowUp size={15} strokeWidth={2.25} />}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
