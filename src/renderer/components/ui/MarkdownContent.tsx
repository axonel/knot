import React, { useState } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Copy, Check } from 'lucide-react';
import { cn } from '@/renderer/utils/cn.js';

export interface MarkdownContentProps {
  content: string;
  className?: string;
}

interface CodeBlockWrapperProps {
  children: React.ReactNode;
}

function extractTextContent(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join('');
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractTextContent(node.props.children);
  }
  return '';
}

function extractLanguage(node: React.ReactNode): string | null {
  if (React.isValidElement<{ className?: string }>(node)) {
    const match = /language-([^\s]+)/.exec(node.props.className || '');
    return match ? match[1] : null;
  }
  return null;
}

const CodeBlockWrapper: React.FC<CodeBlockWrapperProps> = ({ children }) => {
  const [copied, setCopied] = useState(false);
  const rawCode = extractTextContent(children).replace(/\n$/, '');
  const language = extractLanguage(children);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(rawCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted environment
    }
  };

  return (
    <div className="my-2.5 rounded-lg border border-white/[0.06] bg-[#09090B] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#111113] border-b border-white/[0.06]">
        <span className="text-[10px] font-mono uppercase tracking-wider text-[#71717A]">
          {language ?? 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code block"
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-mono text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check size={11} className="text-[#22C55E]" />
              <span className="text-[#22C55E]">Copied</span>
            </>
          ) : (
            <>
              <Copy size={11} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono text-[#F4F4F5]">
        {children}
      </pre>
    </div>
  );
};

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
  className,
}) => {
  return (
    <div
      className={cn(
        'text-[13px] leading-relaxed text-[#F4F4F5] break-words space-y-2',
        className
      )}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="text-[16px] font-semibold text-[#F4F4F5] tracking-tight mt-3 mb-1.5 first:mt-0">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="text-[14px] font-semibold text-[#F4F4F5] tracking-tight mt-3 mb-1.5 first:mt-0">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="text-[13px] font-semibold text-[#F4F4F5] mt-2.5 mb-1 first:mt-0">
              {children}
            </h3>
          ),
          p: ({ children }) => (
            <p className="text-[#F4F4F5] leading-relaxed my-1.5 first:mt-0 last:mb-0">
              {children}
            </p>
          ),
          ul: ({ children }) => (
            <ul className="list-disc pl-5 space-y-1 text-[#F4F4F5] my-1.5">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal pl-5 space-y-1 text-[#F4F4F5] my-1.5">
              {children}
            </ol>
          ),
          li: ({ children }) => (
            <li className="text-[13px] leading-relaxed marker:text-[#71717A]">
              {children}
            </li>
          ),
          blockquote: ({ children }) => (
            <blockquote className="border-l-2 border-[#FF6E42]/50 bg-[#16161A] px-3 py-2 rounded-r text-[#A1A1AA] my-2">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="border-0 border-t border-white/[0.06] my-3" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#FF6E42] hover:underline underline-offset-2"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-2.5 overflow-x-auto rounded-lg border border-white/[0.06]">
              <table className="w-full text-left border-collapse text-[12px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-[#16161A] border-b border-white/[0.06] text-[#A1A1AA]">
              {children}
            </thead>
          ),
          th: ({ children }) => (
            <th className="px-3 py-1.5 font-medium">{children}</th>
          ),
          td: ({ children }) => (
            <td className="px-3 py-1.5 border-t border-white/[0.06] text-[#F4F4F5]">
              {children}
            </td>
          ),
          pre: ({ children }) => <CodeBlockWrapper>{children}</CodeBlockWrapper>,
          code: ({ className: codeClassName, children }) => {
            const isBlock = Boolean(codeClassName && /language-/.test(codeClassName));
            if (isBlock) {
              return (
                <code className={cn('font-mono text-[12px] text-[#F4F4F5]', codeClassName)}>
                  {children}
                </code>
              );
            }
            return (
              <code className="font-mono text-[12px] px-1.5 py-0.5 rounded bg-[#1E1E24] text-[#F4F4F5] border border-white/[0.06]">
                {children}
              </code>
            );
          },
          strong: ({ children }) => (
            <strong className="font-semibold text-[#F4F4F5]">{children}</strong>
          ),
        }}
      >
        {content}
      </Markdown>
    </div>
  );
};
