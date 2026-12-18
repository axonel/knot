import React from 'react';
import {
  ArrowLeft,
  Bot,
  Folder,
  Info,
  Monitor,
  Plug,
  Shield,
  SlidersHorizontal,
  Terminal,
  X,
} from 'lucide-react';
import type { Project, Session, SessionStatus } from '../../../shared/types.js';
import type { AppPreferences } from '../../hooks/useAppPreferences.js';
import { IconButton } from '../ui';
import { GeneralSettingsSection } from './GeneralSettingsSection.js';
import { AgentsSettingsSection } from './AgentsSettingsSection.js';
import { ConnectionsSettingsSection } from './ConnectionsSettingsSection.js';
import { ProjectsSettingsSection } from './ProjectsSettingsSection.js';
import { AppearanceSettingsSection } from './AppearanceSettingsSection.js';
import { SecuritySettingsSection } from './SecuritySettingsSection.js';
import { DiagnosticsSettingsSection } from './DiagnosticsSettingsSection.js';
import { AboutSettingsSection } from './AboutSettingsSection.js';
import { cn } from '@/renderer/utils/cn.js';

export type SettingsSection =
  | 'general'
  | 'agents'
  | 'connections'
  | 'projects'
  | 'appearance'
  | 'security'
  | 'diagnostics'
  | 'about';

export const SETTINGS_SECTIONS: ReadonlyArray<{
  id: SettingsSection;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
}> = [
  { id: 'general', label: 'General', icon: SlidersHorizontal },
  { id: 'agents', label: 'Agents', icon: Bot },
  { id: 'connections', label: 'Connections', icon: Plug },
  { id: 'projects', label: 'Projects', icon: Folder },
  { id: 'appearance', label: 'Appearance', icon: Monitor },
  { id: 'security', label: 'Security', icon: Shield },
  { id: 'diagnostics', label: 'Diagnostics', icon: Terminal },
  { id: 'about', label: 'About', icon: Info },
];

export interface SettingsViewProps {
  section: SettingsSection;
  onSelectSection: (section: SettingsSection) => void;
  onClose: () => void;
  preferences: AppPreferences;
  onUpdatePreference: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => void;
  onReplayOnboarding: () => void;
  onOpenShortcutsModal: () => void;
  projects: Project[];
  sessionsByProject: Map<string, Session[]>;
  selectedProject: Project | null;
  selectedSession: Session | null;
  onSelectSession: (project: Project, session: Session) => void;
  onProjectUpdated: (project: Project) => void;
  onNewProject: () => void;
  onEditProject: (project: Project) => void;
  onArchiveProject: (project: Project) => void;
  onUnarchiveProject: (project: Project) => Promise<void>;
  onNewSession: (project: Project) => void;
  onRenameSession: (project: Project, session: Session) => void;
  onUpdateSessionStatus: (session: Session, nextStatus: SessionStatus) => Promise<void>;
  isSidebarCollapsed: boolean;
  isInspectorOpen: boolean;
  onToggleSidebarDefault: (show: boolean) => void;
  onToggleInspectorDefault: (open: boolean) => void;
  onResetLayout: () => void;
}

/**
 * Single centralized desktop Settings surface matching Phase 6 target architecture.
 */
export const SettingsView: React.FC<SettingsViewProps> = ({
  section,
  onSelectSection,
  onClose,
  preferences,
  onUpdatePreference,
  onReplayOnboarding,
  onOpenShortcutsModal,
  projects,
  sessionsByProject,
  selectedProject,
  selectedSession,
  onSelectSession,
  onProjectUpdated,
  onNewProject,
  onEditProject,
  onArchiveProject,
  onUnarchiveProject,
  onNewSession,
  onRenameSession,
  onUpdateSessionStatus,
  isSidebarCollapsed,
  isInspectorOpen,
  onToggleSidebarDefault,
  onToggleInspectorDefault,
  onResetLayout,
}) => {
  return (
    <div
      data-testid="settings-view"
      className="flex flex-col flex-1 min-h-0 overflow-hidden bg-canvas"
    >
      {/* Clean Dedicated Settings Header Bar */}
      <header className="h-11 bg-sidebar border-b border-border-subtle px-4 flex items-center justify-between shrink-0 select-none">
        <button
          type="button"
          onClick={onClose}
          data-testid="settings-return-btn"
          className="inline-flex items-center gap-2 text-[14px] font-semibold text-fg hover:text-accent-hover cursor-pointer"
        >
          <ArrowLeft size={15} className="text-fg-secondary" />
          <span>Settings</span>
        </button>

        <IconButton
          label="Close settings (Esc)"
          size="sm"
          onClick={onClose}
          data-testid="settings-close-btn"
        >
          <X size={15} />
        </IconButton>
      </header>

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Category Rail */}
        <nav
          aria-label="Settings sections"
          className="w-52 bg-sidebar border-r border-border-subtle p-2.5 space-y-0.5 shrink-0 overflow-y-auto"
        >
          {SETTINGS_SECTIONS.map((item) => {
            const Icon = item.icon;
            const isActive = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`settings-nav-${item.id}`}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onSelectSection(item.id)}
                className={cn(
                  'w-full h-8 px-2.5 rounded-[6px] flex items-center gap-2.5 text-[13px] cursor-pointer text-left',
                  isActive
                    ? 'bg-selected text-fg font-medium'
                    : 'text-fg-secondary hover:bg-hover hover:text-fg'
                )}
              >
                <Icon
                  size={14}
                  className={cn('shrink-0', isActive ? 'text-accent' : 'text-fg-muted')}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Settings Body */}
        <div className="flex-1 overflow-y-auto min-w-0 px-8 py-6">
          <div className="max-w-3xl">
            {section === 'general' && (
              <GeneralSettingsSection
                preferences={preferences}
                onUpdatePreference={onUpdatePreference}
                onReplayOnboarding={onReplayOnboarding}
                onOpenShortcuts={onOpenShortcutsModal}
              />
            )}

            {section === 'agents' && (
              <AgentsSettingsSection
                projects={projects}
                sessionsByProject={sessionsByProject}
                selectedProject={selectedProject}
                selectedSession={selectedSession}
                confirmBeforeStop={preferences.confirmBeforeStoppingAgents}
                onSelectSession={onSelectSession}
                onNavigateConnections={() => onSelectSection('connections')}
              />
            )}

            {section === 'connections' && (
              <ConnectionsSettingsSection
                projects={projects}
                sessionsByProject={sessionsByProject}
                selectedProject={selectedProject}
                selectedSession={selectedSession}
                confirmBeforeStop={preferences.confirmBeforeStoppingAgents}
                onSelectSession={onSelectSession}
                onOpenAgents={() => onSelectSection('agents')}
                onOpenDiagnostics={() => onSelectSection('diagnostics')}
              />
            )}

            {section === 'projects' && (
              <ProjectsSettingsSection
                selectedProjectId={selectedProject?.id ?? null}
                selectedSessionId={selectedSession?.id ?? null}
                onOpenSession={(p, s) => {
                  onSelectSession(p, s);
                  onClose();
                }}
                onNewProject={onNewProject}
                onEditProject={onEditProject}
                onArchiveProject={onArchiveProject}
                onUnarchiveProject={onUnarchiveProject}
                onNewSession={onNewSession}
                onRenameSession={onRenameSession}
                onUpdateSessionStatus={onUpdateSessionStatus}
              />
            )}

            {section === 'appearance' && (
              <AppearanceSettingsSection
                preferences={preferences}
                isSidebarCollapsed={isSidebarCollapsed}
                isInspectorOpen={isInspectorOpen}
                onUpdatePreference={onUpdatePreference}
                onToggleSidebarDefault={onToggleSidebarDefault}
                onToggleInspectorDefault={onToggleInspectorDefault}
                onResetLayout={onResetLayout}
              />
            )}

            {section === 'security' && (
              <SecuritySettingsSection
                project={selectedProject}
                onProjectUpdated={onProjectUpdated}
              />
            )}

            {section === 'diagnostics' && <DiagnosticsSettingsSection />}

            {section === 'about' && <AboutSettingsSection />}
          </div>
        </div>
      </div>
    </div>
  );
};
