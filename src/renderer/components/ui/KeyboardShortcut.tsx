import React from 'react';
import { cn } from '@/renderer/utils/cn.js';

export interface KeyboardShortcutProps {
  keys: string;
  className?: string;
}

export const KeyboardShortcut: React.FC<KeyboardShortcutProps> = ({ keys, className }) => (
  <kbd
    className={cn(
      'inline-flex items-center justify-center px-1.5 h-[18px] rounded-[4px] border border-border bg-surface text-[10px] font-sans font-medium text-fg-muted whitespace-nowrap select-none shrink-0',
      className
    )}
  >
    {keys}
  </kbd>
);
