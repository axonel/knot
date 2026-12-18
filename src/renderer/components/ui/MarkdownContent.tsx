import React from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/renderer/utils/cn.js';
import { CodeBlock } from './CodeBlock.js';

export interface MarkdownContentProps {
  content: string;
  className?: string;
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

const REMARK_PLUGINS = [remarkGfm];

const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="text-[16px] font-semibold text-fg tracking-tight mt-3 mb-1.5 first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="text-[14px] font-semibold text-fg tracking-tight mt-3 mb-1.5 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="text-[13px] font-semibold text-fg mt-2.5 mb-1 first:mt-0">
      {children}
    </h3>
  ),
  p: ({ children }) => (
    <p className="text-fg leading-relaxed my-1.5 first:mt-0 last:mb-0">{children}</p>
  ),
  ul: ({ children }) => (
    <ul className="list-disc pl-5 space-y-1 text-fg my-1.5">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="list-decimal pl-5 space-y-1 text-fg my-1.5">{children}</ol>
  ),
  li: ({ children }) => (
    <li className="text-[13px] leading-relaxed marker:text-fg-muted">{children}</li>
  ),
  blockquote: ({ children }) => (
    <blockquote className="rounded-[6px] border border-border-subtle bg-surface px-3 py-2 text-fg-secondary my-2">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-0 border-t border-border-subtle my-3" />,
  a: ({ href, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent hover:underline underline-offset-2"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-2 overflow-x-auto rounded-[6px] border border-border-subtle">
      <table className="w-full text-left border-collapse text-[12px]">{children}</table>
    </div>
  ),
  thead: ({ children }) => (
    <thead className="bg-sidebar border-b border-border-subtle text-fg-secondary">
      {children}
    </thead>
  ),
  th: ({ children }) => <th className="px-3 py-1.5 font-medium">{children}</th>,
  td: ({ children }) => (
    <td className="px-3 py-1.5 border-t border-border-subtle text-fg">{children}</td>
  ),
  pre: ({ children }) => (
    <CodeBlock
      code={extractTextContent(children).replace(/\n$/, '')}
      language={extractLanguage(children)}
    >
      {children}
    </CodeBlock>
  ),
  code: ({ className: codeClassName, children }) => {
    const isBlock = Boolean(codeClassName && /language-/.test(codeClassName));
    if (isBlock) {
      return (
        <code className={cn('font-mono text-[12px] text-fg', codeClassName)}>
          {children}
        </code>
      );
    }
    return (
      <code className="font-mono text-[12px] px-1 py-0.5 rounded-[4px] bg-hover text-fg border border-border-subtle">
        {children}
      </code>
    );
  },
  strong: ({ children }) => <strong className="font-semibold text-fg">{children}</strong>,
};

export const MarkdownContent: React.FC<MarkdownContentProps> = React.memo(({
  content,
  className,
}) => (
  <div className={cn('text-[13px] leading-relaxed text-fg break-words space-y-2', className)}>
    <Markdown remarkPlugins={REMARK_PLUGINS} components={MARKDOWN_COMPONENTS}>
      {content}
    </Markdown>
  </div>
));
MarkdownContent.displayName = 'MarkdownContent';
