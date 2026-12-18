import { useState, useEffect, useCallback } from 'react';

export type InterfaceDensity = 'comfortable' | 'compact';
export type FontScale = 'default' | 'large';
export type MotionPreference = 'system' | 'reduce';
export type RecipientPref = 'chatgpt' | 'antigravity';

export interface AppPreferences {
  onboardingCompleted: boolean;
  onboardingStep: number;
  defaultRecipient: RecipientPref;
  confirmBeforeStoppingAgents: boolean;
  density: InterfaceDensity;
  fontScale: FontScale;
  reducedMotion: MotionPreference;
}

export const PREF_STORAGE_KEYS = {
  onboardingCompleted: 'knot.prefs.onboardingCompleted',
  onboardingStep: 'knot.prefs.onboardingStep',
  defaultRecipient: 'knot.prefs.defaultRecipient',
  confirmStop: 'knot.prefs.confirmBeforeStoppingAgents',
  density: 'knot.prefs.density',
  fontScale: 'knot.prefs.fontScale',
  reducedMotion: 'knot.prefs.reducedMotion',
} as const;

const DEFAULT_PREFS: AppPreferences = {
  onboardingCompleted: false,
  onboardingStep: 0,
  defaultRecipient: 'chatgpt',
  confirmBeforeStoppingAgents: true,
  density: 'comfortable',
  fontScale: 'default',
  reducedMotion: 'system',
};

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // ignore storage errors
  }
}

export function hasStoredOnboardingDecision(): boolean {
  return readRaw(PREF_STORAGE_KEYS.onboardingCompleted) !== null;
}

export function loadAppPreferences(): AppPreferences {
  const onboardingRaw = readRaw(PREF_STORAGE_KEYS.onboardingCompleted);
  const stepRaw = Number(readRaw(PREF_STORAGE_KEYS.onboardingStep));
  const recipientRaw = readRaw(PREF_STORAGE_KEYS.defaultRecipient);
  const confirmRaw = readRaw(PREF_STORAGE_KEYS.confirmStop);
  const densityRaw = readRaw(PREF_STORAGE_KEYS.density);
  const fontRaw = readRaw(PREF_STORAGE_KEYS.fontScale);
  const motionRaw = readRaw(PREF_STORAGE_KEYS.reducedMotion);

  return {
    onboardingCompleted: onboardingRaw === 'true',
    onboardingStep:
      Number.isInteger(stepRaw) && stepRaw >= 0 && stepRaw <= 4
        ? stepRaw
        : DEFAULT_PREFS.onboardingStep,
    defaultRecipient:
      recipientRaw === 'chatgpt' || recipientRaw === 'antigravity'
        ? recipientRaw
        : DEFAULT_PREFS.defaultRecipient,
    confirmBeforeStoppingAgents:
      confirmRaw === 'false' ? false : DEFAULT_PREFS.confirmBeforeStoppingAgents,
    density:
      densityRaw === 'compact' || densityRaw === 'comfortable'
        ? densityRaw
        : DEFAULT_PREFS.density,
    fontScale:
      fontRaw === 'large' || fontRaw === 'default'
        ? fontRaw
        : DEFAULT_PREFS.fontScale,
    reducedMotion:
      motionRaw === 'reduce' || motionRaw === 'system'
        ? motionRaw
        : DEFAULT_PREFS.reducedMotion,
  };
}

export function applyPreferencesToDocument(prefs: AppPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-density', prefs.density);
  root.setAttribute('data-font-scale', prefs.fontScale);
  if (prefs.reducedMotion === 'reduce') {
    root.classList.add('reduce-motion');
  } else {
    root.classList.remove('reduce-motion');
  }
}

/**
 * Persistent application preferences synced across Settings, Onboarding, and DOM root.
 */
export function useAppPreferences() {
  const [preferences, setPreferences] = useState<AppPreferences>(loadAppPreferences);

  useEffect(() => {
    applyPreferencesToDocument(preferences);
  }, [preferences]);

  const updatePreference = useCallback(
    <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => {
      setPreferences((prev) => {
        const next = { ...prev, [key]: value };
        const storageMap: Record<keyof AppPreferences, string> = {
          onboardingCompleted: PREF_STORAGE_KEYS.onboardingCompleted,
          onboardingStep: PREF_STORAGE_KEYS.onboardingStep,
          defaultRecipient: PREF_STORAGE_KEYS.defaultRecipient,
          confirmBeforeStoppingAgents: PREF_STORAGE_KEYS.confirmStop,
          density: PREF_STORAGE_KEYS.density,
          fontScale: PREF_STORAGE_KEYS.fontScale,
          reducedMotion: PREF_STORAGE_KEYS.reducedMotion,
        };
        writeRaw(storageMap[key], String(value));
        return next;
      });
    },
    []
  );

  const resetOnboarding = useCallback(() => {
    writeRaw(PREF_STORAGE_KEYS.onboardingCompleted, 'false');
    writeRaw(PREF_STORAGE_KEYS.onboardingStep, '0');
    setPreferences((prev) => ({
      ...prev,
      onboardingCompleted: false,
      onboardingStep: 0,
    }));
  }, []);

  return {
    preferences,
    updatePreference,
    resetOnboarding,
  };
}
