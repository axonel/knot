import React from 'react';
import { Keyboard, Sparkles } from 'lucide-react';
import { Button, Select, Switch } from '../ui';
import type { AppPreferences, RecipientPref } from '../../hooks/useAppPreferences.js';

export interface GeneralSettingsSectionProps {
  preferences: AppPreferences;
  onUpdatePreference: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => void;
  onReplayOnboarding: () => void;
  onOpenShortcuts: () => void;
}

export const GeneralSettingsSection: React.FC<GeneralSettingsSectionProps> = ({
  preferences,
  onUpdatePreference,
  onReplayOnboarding,
  onOpenShortcuts,
}) => (
  <div className="space-y-6" data-testid="settings-section-general">
    <div>
      <h2 className="text-[18px] font-semibold text-fg leading-snug">General</h2>
      <p className="text-[13px] text-fg-secondary mt-1">
        Configure startup workflow, composer defaults, and safety prompts.
      </p>
    </div>

    <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
      {/* Default message recipient */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Default recipient</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Agent selected by default when opening a new workspace session.
          </p>
        </div>
        <Select
          aria-label="Default message recipient"
          value={preferences.defaultRecipient}
          onChange={(e) => onUpdatePreference('defaultRecipient', e.target.value as RecipientPref)}
          containerClassName="w-40 shrink-0"
          data-testid="pref-default-recipient"
        >
          <option value="chatgpt">ChatGPT</option>
          <option value="antigravity">Antigravity</option>
        </Select>
      </div>

      {/* Confirm before stopping processes */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Confirm before stopping running agents</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Show a confirmation prompt before terminating Desktop Commander or Antigravity processes.
          </p>
        </div>
        <Switch
          checked={preferences.confirmBeforeStoppingAgents}
          onCheckedChange={(v) => onUpdatePreference('confirmBeforeStoppingAgents', v)}
          aria-label="Confirm before stopping running agents"
          data-testid="pref-confirm-stop"
        />
      </div>

      {/* Setup guide / First-run onboarding */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Workspace setup guide</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Re-run environment checks, agent connection steps, and project setup without deleting data.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Sparkles size={13} />}
          onClick={onReplayOnboarding}
          data-testid="replay-onboarding-btn"
        >
          Open setup guide
        </Button>
      </div>

      {/* Keyboard shortcuts */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Keyboard shortcuts</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Inspect workspace navigation, inspector tab switching, and approval shortcuts.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Keyboard size={13} />}
          onClick={onOpenShortcuts}
          data-testid="general-open-shortcuts-btn"
        >
          View shortcuts
        </Button>
      </div>
    </div>
  </div>
);
