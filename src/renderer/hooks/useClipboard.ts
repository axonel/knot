import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Shared clipboard helper with safe error handling and automatic timer cleanup on unmount.
 */
export function useClipboard(resetDelayMs = 2000) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copy = useCallback(
    async (text: string, key = 'default'): Promise<boolean> => {
      if (!text) return false;
      try {
        await navigator.clipboard?.writeText(text);
        setCopiedKey(key);
        if (timerRef.current) {
          clearTimeout(timerRef.current);
        }
        timerRef.current = setTimeout(() => {
          setCopiedKey(null);
          timerRef.current = null;
        }, resetDelayMs);
        return true;
      } catch {
        return false;
      }
    },
    [resetDelayMs]
  );

  return {
    copiedKey,
    copied: copiedKey !== null,
    copy,
  };
}
