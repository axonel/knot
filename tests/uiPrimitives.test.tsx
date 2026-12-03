import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  PageShell,
  StatusBadge,
  SessionSelector,
  Checkbox,
  MarkdownContent,
  CopyableMonoChip,
} from '../src/renderer/components/ui/index.js';
import { Header } from '../src/renderer/components/Header.js';
import type { Project, Session } from '../src/shared/types.js';

describe('Phase 1 UI Primitives & App Shell', () => {
  beforeEach(() => {
    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  describe('PageShell', () => {
    it('renders consistent max-w-5xl container with title, subtitle, status, actions, and children', () => {
      const { container } = render(
        <PageShell
          title="Desktop Commander"
          subtitle="Manage runtime processes."
          status={<StatusBadge status="ready" />}
          actions={<button type="button">Restart</button>}
        >
          <div>Body Content</div>
        </PageShell>
      );

      expect(container.firstChild).toHaveClass('max-w-5xl', 'w-full', 'mx-auto', 'px-8', 'py-6');
      expect(screen.getByRole('heading', { level: 1, name: 'Desktop Commander' })).toBeInTheDocument();
      expect(screen.getByText('Manage runtime processes.')).toBeInTheDocument();
      expect(screen.getByText('Ready')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Restart' })).toBeInTheDocument();
      expect(screen.getByText('Body Content')).toBeInTheDocument();
    });
  });

  describe('StatusBadge', () => {
    it('applies strict semantic colors for every variant', () => {
      const { rerender } = render(<StatusBadge status="safe" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#22C55E]');

      rerender(<StatusBadge status="live" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#22C55E]');

      rerender(<StatusBadge status="ready" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#22C55E]');

      rerender(<StatusBadge status="idle" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#F59E0B]');

      rerender(<StatusBadge status="warning" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#F59E0B]');

      rerender(<StatusBadge status="error" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#EF4444]');

      rerender(<StatusBadge status="stopped" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#71717A]');

      rerender(<StatusBadge status="cancelled" />);
      expect(screen.getByTestId('status-badge')).toHaveClass('text-[#71717A]');
    });
  });

  describe('SessionSelector', () => {
    const projects: Project[] = [
      {
        id: 'proj-1',
        name: 'Knot Core',
        repositoryPath: '/home/user/knot',
        repositoryRemote: null,
        trustPolicy: 'approval_required',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        archivedAt: null,
      },
      {
        id: 'proj-2',
        name: 'Bridge Service',
        repositoryPath: '/home/user/bridge',
        repositoryRemote: null,
        trustPolicy: 'trusted',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        archivedAt: null,
      },
    ];

    const sessions: Session[] = [
      {
        id: '12345678-aaaa-bbbb-cccc-1234567890ab',
        projectId: 'proj-1',
        title: 'Live Handoff Test',
        status: 'active',
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
        lastActivityAt: '2026-01-01T00:00:00Z',
        startedAt: null,
        endedAt: null,
      },
    ];

    it('renders project and session selectors and emits selection changes', () => {
      const onSelectProject = vi.fn();
      const onSelectSession = vi.fn();

      render(
        <SessionSelector
          projects={projects}
          sessions={sessions}
          selectedProjectId="proj-1"
          selectedSessionId="12345678-aaaa-bbbb-cccc-1234567890ab"
          onSelectProject={onSelectProject}
          onSelectSession={onSelectSession}
        />
      );

      const projectSelect = screen.getByTestId('project-selector');
      fireEvent.change(projectSelect, { target: { value: 'proj-2' } });
      expect(onSelectProject).toHaveBeenCalledWith('proj-2');

      const sessionSelect = screen.getByTestId('session-selector');
      expect(sessionSelect).toHaveTextContent('Live Handoff Test (12345678)');
    });
  });

  describe('Checkbox', () => {
    it('renders styled dark checkbox and fires onCheckedChange', () => {
      const onCheckedChange = vi.fn();
      render(
        <Checkbox
          checked={false}
          onCheckedChange={onCheckedChange}
          label="Show archived projects"
        />
      );

      const input = screen.getByRole('checkbox');
      expect(input).not.toBeChecked();

      fireEvent.click(input);
      expect(onCheckedChange).toHaveBeenCalledWith(true);
    });
  });

  describe('MarkdownContent', () => {
    it('renders headings, bold text, inline code, and fenced code blocks with copy button', async () => {
      const md = `## Architecture\n\nUse \`StatusBadge\` for **live** states.\n\n\`\`\`ts\nconst ok = true;\n\`\`\``;
      render(<MarkdownContent content={md} />);

      expect(screen.getByRole('heading', { level: 2, name: 'Architecture' })).toBeInTheDocument();
      expect(screen.getByText('live').tagName).toBe('STRONG');
      expect(screen.getByText('StatusBadge').tagName).toBe('CODE');

      const copyBtn = screen.getByRole('button', { name: 'Copy code block' });
      fireEvent.click(copyBtn);
      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith('const ok = true;');
      });
    });
  });

  describe('CopyableMonoChip', () => {
    it('displays truncated label with full value tooltip and copies on click', async () => {
      const fullPath = '/home/roonakyadav/.config/knot/bridge/v1/projects/12345678-aaaa-bbbb-cccc';
      render(
        <CopyableMonoChip
          value={fullPath}
          displayValue=".../bridge/v1/projects/12345678"
        />
      );

      const chip = screen.getByRole('button');
      expect(chip).toHaveAttribute('title', fullPath);
      expect(chip).toHaveTextContent('.../bridge/v1/projects/12345678');

      fireEvent.click(chip);
      await waitFor(() => {
        expect(navigator.clipboard.writeText).toHaveBeenCalledWith(fullPath);
      });
    });
  });

  describe('Global Header', () => {
    it('uses 44px height (h-11), hides Wayland/Hyprland label, and displays Offline badge when no backend is connected', () => {
      const { container } = render(<Header currentTab="workspace" />);
      const header = container.querySelector('header');
      expect(header).toHaveClass('h-11');
      expect(screen.queryByText(/Wayland/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/Hyprland/i)).not.toBeInTheDocument();
      expect(screen.getByText('Offline')).toBeInTheDocument();
      expect(screen.getByTestId('global-connection-badge')).toHaveClass('text-[#71717A]');
    });
  });
});
