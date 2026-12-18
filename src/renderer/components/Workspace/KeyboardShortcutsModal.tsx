import React, { useEffect, useRef } from 'react';
import { Keyboard, X, ShieldAlert, Sparkles, Compass, Clock, BookOpen, MessageSquare } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  description: string;
  note?: string;
  icon?: React.ReactNode;
}

interface ShortcutCategory {
  title: string;
  items: ShortcutItem[];
}

const SHORTCUT_CATEGORIES: ShortcutCategory[] = [
  {
    title: 'Shell & Navigation',
    items: [
      {
        keys: ['Ctrl', 'B'],
        description: 'Toggle project & session sidebar',
        note: 'Collapses or expands the left sidebar',
        icon: <Compass size={13} className="text-accent" />,
      },
      {
        keys: ['Ctrl', 'I'],
        description: 'Toggle Execution Inspector',
        note: 'Also bound to Ctrl+J',
        icon: <BookOpen size={13} className="text-fg-secondary" />,
      },
      {
        keys: ['Ctrl', 'K'],
        description: 'Search projects and sessions',
        note: 'Opens and focuses sidebar filter input',
        icon: <MessageSquare size={13} className="text-fg-secondary" />,
      },
      {
        keys: ['Ctrl', ','],
        description: 'Open Settings',
        note: 'Projects, Antigravity, Desktop Commander, Bridge',
        icon: <Clock size={13} className="text-fg-secondary" />,
      },
    ],
  },
  {
    title: 'Execution Inspector Tabs',
    items: [
      {
        keys: ['Ctrl', '1'],
        description: 'Open Tasks tab in Inspector',
      },
      {
        keys: ['Ctrl', '2'],
        description: 'Open Changes tab in Inspector',
      },
      {
        keys: ['Ctrl', '3'],
        description: 'Open Context Vault tab in Inspector',
      },
      {
        keys: ['Ctrl', '4'],
        description: 'Open Activity tab in Inspector',
      },
    ],
  },
  {
    title: 'Composer & Security Guardrails',
    items: [
      {
        keys: ['Enter'],
        description: 'Send instruction in focused composer',
        note: 'Shift+Enter inserts a newline',
      },
      {
        keys: ['Ctrl', 'Enter'],
        description: 'Approve & dispatch selected task awaiting approval',
        note: 'Strictly active only when a task is awaiting user approval',
        icon: <Sparkles size={13} className="text-success" />,
      },
      {
        keys: ['Esc'],
        description: 'Close top modal, diff viewer, or inspector',
        note: 'Dismisses active overlays before the inspector drawer',
      },
      {
        keys: ['?'],
        description: 'Open or close keyboard shortcuts reference',
        note: 'Shift + / outside text inputs',
        icon: <Keyboard size={13} className="text-fg-secondary" />,
      },
    ],
  },
];

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({ isOpen, onClose }) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousActiveElementRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      previousActiveElementRef.current = document.activeElement as HTMLElement | null;
      const timer = setTimeout(() => {
        closeBtnRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else if (previousActiveElementRef.current) {
      previousActiveElementRef.current.focus();
      previousActiveElementRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 animate-in fade-in duration-150 select-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
    >
      <div
        className="w-full max-w-2xl bg-sidebar border border-border rounded-[6px] flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-surface border-b border-border-subtle flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-[6px] bg-hover text-accent border border-border-subtle">
              <Keyboard size={16} />
            </div>
            <div>
              <h2
                id="shortcuts-dialog-title"
                className="text-xs font-bold font-mono tracking-wider uppercase text-fg"
              >
                Keyboard Shortcuts Reference
              </h2>
              <p className="text-[11px] text-fg-secondary font-mono">
                Desktop developer ergonomics &bull; Local Workspace
              </p>
            </div>
          </div>

          <button
            type="button"
            ref={closeBtnRef}
            onClick={onClose}
            aria-label="Close shortcuts reference"
            title="Close (Esc)"
            className="p-1.5 rounded-[6px] text-fg-secondary hover:text-fg hover:bg-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {SHORTCUT_CATEGORIES.map((category) => (
            <div key={category.title} className="space-y-2">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-fg-secondary flex items-center gap-1.5">
                <span>{category.title}</span>
              </h3>

              <div className="bg-surface rounded-[6px] border border-border-subtle divide-y divide-border-subtle overflow-hidden">
                {category.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-4 hover:bg-hover transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.icon && <div className="shrink-0">{item.icon}</div>}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-fg truncate">
                          {item.description}
                        </div>
                        {item.note && (
                          <div className="text-[10px] font-mono text-fg-muted truncate">
                            {item.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, kIdx) => (
                        <React.Fragment key={kIdx}>
                          {kIdx > 0 && <span className="text-xs text-fg-muted font-mono">+</span>}
                          <kbd className="inline-flex items-center justify-center min-w-[24px] px-2 py-1 text-[11px] font-mono font-bold text-fg bg-sidebar border border-border rounded">
                            {k}
                          </kbd>
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}

          {/* Safety Guardrail Note */}
          <div className="p-3 rounded-[6px] bg-surface border border-border-subtle flex items-start gap-2.5 text-xs">
            <ShieldAlert size={15} className="text-warning shrink-0 mt-0.5" />
            <div className="space-y-1 text-fg-secondary text-[11px] leading-relaxed">
              <span className="font-semibold text-fg block">Typing &amp; Approval Safety Guardrails:</span>
              <p>
                Navigation and approval shortcuts are suspended while typing inside inputs, textareas, code editors, or
                dialogs. Task approval with <kbd className="px-1 py-0.5 rounded bg-canvas border border-border text-fg font-mono text-[10px]">Ctrl+Enter</kbd> strictly executes only when an active task is in the awaiting-approval state.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-surface border-t border-border-subtle flex items-center justify-between shrink-0">
          <span className="text-[11px] text-fg-muted font-mono">
            Press <kbd className="px-1.5 py-0.5 rounded bg-sidebar text-fg border border-border text-[10px]">Esc</kbd> anytime to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-[6px] bg-accent hover:bg-accent-hover text-accent-fg text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
