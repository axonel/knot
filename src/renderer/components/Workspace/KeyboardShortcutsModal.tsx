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
    title: 'Workspace Navigation',
    items: [
      {
        keys: ['1'],
        description: 'Switch to Shared Conversation',
        note: 'Center canvas',
        icon: <MessageSquare size={13} className="text-[#A1A1AA]" />,
      },
      {
        keys: ['2'],
        description: 'Switch to Context Vault',
        note: 'Project knowledge & decisions',
        icon: <BookOpen size={13} className="text-[#A1A1AA]" />,
      },
      {
        keys: ['3'],
        description: 'Switch to Unified Timeline',
        note: 'Chronological events & traces',
        icon: <Clock size={13} className="text-[#A1A1AA]" />,
      },
    ],
  },
  {
    title: 'Panels & Slide-Over Drawers',
    items: [
      {
        keys: ['Ctrl', 'B'],
        description: 'Toggle ChatGPT Activity / Planner Panel',
        note: 'Toggles sidebar in wide view or drawer in tiled/compact view',
        icon: <Compass size={13} className="text-[#FF6E42]" />,
      },
      {
        keys: ['Esc'],
        description: 'Close highest-priority open modal, diff viewer or drawer',
        note: 'Dismisses active overlays without modifying state',
      },
    ],
  },
  {
    title: 'Task Execution & Guardrails',
    items: [
      {
        keys: ['Ctrl', 'Enter'],
        description: 'Approve & dispatch selected task awaiting approval',
        note: 'Strictly active only when a task is awaiting user approval',
        icon: <Sparkles size={13} className="text-[#22C55E]" />,
      },
    ],
  },
  {
    title: 'Help & Reference',
    items: [
      {
        keys: ['?'],
        description: 'Open / close this keyboard shortcuts reference',
        note: 'Shift + /',
        icon: <Keyboard size={13} className="text-[#A1A1AA]" />,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#09090B]/80 backdrop-blur-xs p-4 animate-in fade-in duration-150 select-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-dialog-title"
    >
      <div
        className="w-full max-w-2xl bg-[#111113] border border-white/[0.11] rounded-xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#16161A] border-b border-white/[0.06] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-[#1E1E24] text-[#FF6E42] border border-white/[0.06]">
              <Keyboard size={16} />
            </div>
            <div>
              <h2
                id="shortcuts-dialog-title"
                className="text-xs font-bold font-mono tracking-wider uppercase text-[#F4F4F5]"
              >
                Keyboard Shortcuts Reference
              </h2>
              <p className="text-[11px] text-[#A1A1AA] font-mono">
                Desktop developer ergonomics &bull; Omarchy Linux
              </p>
            </div>
          </div>

          <button
            type="button"
            ref={closeBtnRef}
            onClick={onClose}
            aria-label="Close shortcuts reference"
            title="Close (Esc)"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#1E1E24] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {SHORTCUT_CATEGORIES.map((category) => (
            <div key={category.title} className="space-y-2">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#A1A1AA] flex items-center gap-1.5">
                <span>{category.title}</span>
              </h3>

              <div className="bg-[#16161A] rounded-lg border border-white/[0.06] divide-y divide-white/[0.06] overflow-hidden">
                {category.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-4 hover:bg-[#1E1E24] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.icon && <div className="shrink-0">{item.icon}</div>}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F4F4F5] truncate">
                          {item.description}
                        </div>
                        {item.note && (
                          <div className="text-[10px] font-mono text-[#71717A] truncate">
                            {item.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, kIdx) => (
                        <React.Fragment key={kIdx}>
                          {kIdx > 0 && <span className="text-xs text-[#71717A] font-mono">+</span>}
                          <kbd className="inline-flex items-center justify-center min-w-[24px] px-2 py-1 text-[11px] font-mono font-bold text-[#F4F4F5] bg-[#111113] border border-white/[0.11] rounded">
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
          <div className="p-3 rounded-lg bg-[#16161A] border border-white/[0.06] flex items-start gap-2.5 text-xs">
            <ShieldAlert size={15} className="text-[#F59E0B] shrink-0 mt-0.5" />
            <div className="space-y-1 text-[#A1A1AA] text-[11px] leading-relaxed">
              <span className="font-semibold text-[#F4F4F5] block">Typing &amp; Approval Safety Guardrails:</span>
              <p>
                Navigation and approval shortcuts are suspended while typing inside inputs, textareas, code editors, or
                dialogs. Task approval with <kbd className="px-1 py-0.5 rounded bg-[#09090B] border border-white/[0.11] text-[#F4F4F5] font-mono text-[10px]">Ctrl+Enter</kbd> strictly executes only when an active task is in the awaiting-approval state.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#16161A] border-t border-white/[0.06] flex items-center justify-between shrink-0">
          <span className="text-[11px] text-[#71717A] font-mono">
            Press <kbd className="px-1.5 py-0.5 rounded bg-[#111113] text-[#F4F4F5] border border-white/[0.11] text-[10px]">Esc</kbd> anytime to close
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#FF6E42] hover:bg-[#ff825c] text-[#09090B] text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF6E42] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
