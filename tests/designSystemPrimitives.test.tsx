import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  Button,
  IconButton,
  Input,
  Textarea,
  Select,
  SearchInput,
  Switch,
  Dialog,
  DropdownMenu,
  Tabs,
  Separator,
  StatusIndicator,
  Badge,
  EmptyState,
  LoadingState,
  ErrorState,
  Toast,
  KeyboardShortcut,
  CodeBlock,
  Toolbar,
  PanelHeader,
} from '../src/renderer/components/ui/index.js';

describe('Phase 4 Canonical Design System Primitives', () => {
  it('supports Button variants, loading state, and IconButton aria-label', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onClick={onClick}>
        New session
      </Button>
    );
    const btn = screen.getByRole('button', { name: 'New session' });
    expect(btn).toHaveClass('bg-accent', 'text-accent-fg');
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button variant="danger" loading>
        Stop
      </Button>
    );
    const loadingBtn = screen.getByRole('button', { name: /Stop/ });
    expect(loadingBtn).toBeDisabled();
    expect(loadingBtn).toHaveAttribute('aria-busy', 'true');

    render(<IconButton label="Close panel">×</IconButton>);
    expect(screen.getByRole('button', { name: 'Close panel' })).toHaveAttribute(
      'title',
      'Close panel'
    );
  });

  it('supports Input, Textarea, Select, and SearchInput with clear and shortcut', () => {
    const onClear = vi.fn();
    render(
      <div>
        <Input aria-label="Name" error />
        <Textarea aria-label="Notes" />
        <Select aria-label="Mode">
          <option value="safe">Safe</option>
        </Select>
        <SearchInput
          aria-label="Search sessions"
          placeholder="Search sessions..."
          shortcut="Ctrl K"
          value=""
          onChange={vi.fn()}
        />
      </div>
    );
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Notes')).toBeInTheDocument();
    expect(screen.getByLabelText('Mode')).toBeInTheDocument();
    expect(screen.getByText('Ctrl K')).toBeInTheDocument();

    render(
      <SearchInput
        aria-label="Filter"
        value="auth"
        onChange={vi.fn()}
        onClear={onClear}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it('handles Switch toggling and Dialog Escape dismissal', () => {
    const onCheckedChange = vi.fn();
    render(<Switch checked={false} onCheckedChange={onCheckedChange} label="Auto-approve" />);
    const sw = screen.getByRole('switch', { name: 'Auto-approve' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    const onClose = vi.fn();
    render(
      <Dialog open={true} onClose={onClose} title="Confirm action" description="Check carefully.">
        <p>Dialog body</p>
      </Dialog>
    );
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('handles DropdownMenu selection and Escape close', () => {
    const onSelect = vi.fn();
    render(
      <DropdownMenu
        trigger={({ toggle, ...props }) => (
          <button type="button" {...props} onClick={toggle}>
            More
          </button>
        )}
        items={[{ id: 'refresh', label: 'Refresh', onSelect }]}
      />
    );
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Refresh' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('switches Tabs cleanly with aria-selected state', () => {
    const onChange = vi.fn();
    render(
      <Tabs
        aria-label="Inspector tabs"
        value="tasks"
        onChange={onChange}
        items={[
          { id: 'tasks', label: 'Tasks', count: 2 },
          { id: 'changes', label: 'Changes' },
        ]}
      />
    );
    expect(screen.getByRole('tab', { name: /Tasks/ })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Changes' }));
    expect(onChange).toHaveBeenCalledWith('changes');
  });

  it('renders unified StatusIndicator tones, Badge, States, Toast, CodeBlock, and Layout helpers', () => {
    const onRetry = vi.fn();
    render(
      <div>
        <StatusIndicator status="connected" data-testid="st-conn" />
        <StatusIndicator status="awaiting_approval" data-testid="st-wait" />
        <StatusIndicator status="failed" data-testid="st-fail" />
        <StatusIndicator status="cancelled" data-testid="st-cancel" />
        <Badge>Draft</Badge>
        <Separator />
        <KeyboardShortcut keys="Esc" />
        <EmptyState title="No items" />
        <LoadingState label="Syncing…" />
        <ErrorState message="Disk offline" onRetry={onRetry} />
        <Toast message="Saved" tone="success" />
        <CodeBlock code="npm run test" language="bash" />
        <Toolbar>
          <PanelHeader title="Inspector" subtitle="Session details" />
        </Toolbar>
      </div>
    );

    expect(screen.getByTestId('st-conn')).toHaveAttribute('data-tone', 'success');
    expect(screen.getByTestId('st-wait')).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByTestId('st-fail')).toHaveAttribute('data-tone', 'error');
    expect(screen.getByTestId('st-cancel')).toHaveAttribute('data-tone', 'neutral');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Esc')).toBeInTheDocument();
    expect(screen.getByText('npm run test')).toBeInTheDocument();
  });
});
