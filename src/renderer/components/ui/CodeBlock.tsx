import React from 'react';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';
import { useClipboard } from '@/renderer/hooks/useClipboard.js';

export interface CodeBlockProps {
  code: string;
  language?: string | null;
  children?: React.ReactNode;
  className?: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  language,
  children,
  className,
}) => {
  const { copied, copy } = useClipboard(1800);

  return (
    <div
      className={cn(
        'my-2 rounded-[6px] border border-border-subtle bg-canvas overflow-hidden',
        className
      )}
    >
      <div className="flex items-center justify-between px-3 h-7 bg-sidebar border-b border-border-subtle">
        <span className="text-[11px] font-mono text-fg-muted">
          {language ?? 'code'}
        </span>
        <button
          type="button"
          onClick={() => void copy(code)}
          aria-label="Copy code block"
          className="inline-flex items-center gap-1 text-[11px] text-fg-secondary hover:text-fg cursor-pointer px-1.5 py-0.5 rounded-[4px] hover:bg-hover"
        >
          {copied ? (
            <>
              <Check size={12} className="text-success" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] font-mono leading-relaxed text-fg m-0">
        {children ?? <code>{code}</code>}
      </pre>
    </div>
  );
};
