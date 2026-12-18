import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Button, Select, Switch, Tabs } from '../ui';
import type { AppPreferences, FontScale, InterfaceDensity, MotionPreference } from '../../hooks/useAppPreferences.js';

export interface AppearanceSettingsSectionProps {
  preferences: AppPreferences;
  isSidebarCollapsed: boolean;
  isInspectorOpen: boolean;
  onUpdatePreference: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => void;
  onToggleSidebarDefault: (show: boolean) => void;
  onToggleInspectorDefault: (open: boolean) => void;
  onResetLayout: () => void;
}

export const AppearanceSettingsSection: React.FC<AppearanceSettingsSectionProps> = ({
  preferences,
  isSidebarCollapsed,
  isInspectorOpen,
  onUpdatePreference,
  onToggleSidebarDefault,
  onToggleInspectorDefault,
  onResetLayout,
}) => (
  <div className="space-y-6" data-testid="settings-section-appearance">
    <div>
      <h2 className="text-[18px] font-semibold text-fg leading-snug">Appearance</h2>
      <p className="text-[13px] text-fg-secondary mt-1">
        Adjust workspace density, typography sizing, motion, and panel layout preferences.
      </p>
    </div>

    <div className="border-t border-b border-border-subtle divide-y divide-border-subtle">
      {/* Density */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Interface density</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Choose comfortable spacing or tighter rows for dense lists.
          </p>
        </div>
        <Tabs<InterfaceDensity>
          variant="segmented"
          aria-label="Interface density"
          value={preferences.density}
          onChange={(v) => onUpdatePreference('density', v)}
          items={[
            { id: 'comfortable', label: 'Comfortable', testId: 'pref-density-comfortable' },
            { id: 'compact', label: 'Compact', testId: 'pref-density-compact' },
          ]}
        />
      </div>

      {/* Text size */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Interface text size</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Adjust base text scaling across labels and panels.
          </p>
        </div>
        <Select
          aria-label="Interface text size"
          value={preferences.fontScale}
          onChange={(e) => onUpdatePreference('fontScale', e.target.value as FontScale)}
          containerClassName="w-40 shrink-0"
          data-testid="pref-font-scale"
        >
          <option value="default">Standard (13px)</option>
          <option value="large">Large (14px)</option>
        </Select>
      </div>

      {/* Reduced motion */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Motion &amp; transitions</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Minimize interface transitions or follow your desktop compositor setting.
          </p>
        </div>
        <Select
          aria-label="Motion preference"
          value={preferences.reducedMotion}
          onChange={(e) => onUpdatePreference('reducedMotion', e.target.value as MotionPreference)}
          containerClassName="w-40 shrink-0"
          data-testid="pref-reduced-motion"
        >
          <option value="system">Follow system</option>
          <option value="reduce">Reduce motion</option>
        </Select>
      </div>

      {/* Sidebar visibility */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Show project sidebar</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Display the left project and session navigation tree when viewing the workspace.
          </p>
        </div>
        <Switch
          checked={!isSidebarCollapsed}
          onCheckedChange={onToggleSidebarDefault}
          aria-label="Show project sidebar"
          data-testid="pref-show-sidebar"
        />
      </div>

      {/* Inspector visibility */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Open execution inspector</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Keep the right-side Tasks, Changes, Context, and Activity inspector open by default.
          </p>
        </div>
        <Switch
          checked={isInspectorOpen}
          onCheckedChange={onToggleInspectorDefault}
          aria-label="Open execution inspector"
          data-testid="pref-open-inspector"
        />
      </div>

      {/* Reset layout */}
      <div className="py-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-fg">Workspace layout</div>
          <p className="text-[12px] text-fg-secondary mt-0.5">
            Restore default sidebar width (232px) and collapse the execution inspector.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<RotateCcw size={13} />}
          onClick={onResetLayout}
          data-testid="pref-reset-layout"
        >
          Reset layout
        </Button>
      </div>
    </div>
  </div>
);
