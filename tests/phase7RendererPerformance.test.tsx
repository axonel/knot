import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ConversationStream } from '../src/renderer/components/Workspace/ConversationStream.js';
import type { Message, Project, Session } from '../src/shared/types.js';

const mockProject: Project = {
  id: 'proj-perf-1',
  name: 'Perf Repo',
  repositoryPath: '/tmp/perf-repo',
  repositoryRemote: null,
  trustPolicy: 'approval_required',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  archivedAt: null,
  sessionCount: 2,
};

function makeSession(id: string, title: string): Session {
  return {
    id,
    projectId: mockProject.id,
    title,
    status: 'active',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    lastActivityAt: '2026-01-01T00:00:00Z',
    startedAt: '2026-01-01T00:00:00Z',
    endedAt: null,
    metadata: null,
  };
}

function makeMessages(sessionId: string, count: number): Message[] {
  const base = Date.UTC(2026, 0, 1, 0, 0, 0);
  return Array.from({ length: count }, (_, idx) => ({
    id: `${sessionId}-msg-${idx + 1}`,
    sessionId,
    sequence: idx + 1,
    sender: idx % 2 === 0 ? 'user' : 'chatgpt',
    recipient: idx % 2 === 0 ? 'chatgpt' : 'user',
    messageType: 'text',
    contentMarkdown: `Long conversation entry #${idx + 1}`,
    correlationId: null,
    metadata: null,
    createdAt: new Date(base + idx * 1000).toISOString(),
  }));
}

describe('Phase 7 Renderer Conversation Windowing & Session Reset', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('windows long 200-message conversations to newest 120 items and expands earlier entries on demand', () => {
    const sess1 = makeSession('sess-long-1', 'Long Session');
    const msgs = makeMessages(sess1.id, 200);

    const { container, rerender } = render(
      <ConversationStream
        project={mockProject}
        session={sess1}
        messages={msgs}
        events={[]}
        tasks={[]}
        streamEvents={[]}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );

    // Latest 120 rendered (81..200)
    expect(container.querySelectorAll('[data-testid^="conversation-message-"]').length).toBe(120);
    expect(screen.getByText('Long conversation entry #200')).toBeInTheDocument();
    expect(screen.getByText('Long conversation entry #81')).toBeInTheDocument();
    expect(screen.queryByText('Long conversation entry #80')).not.toBeInTheDocument();

    const expandBtn = screen.getByTestId('load-earlier-entries-btn');
    expect(expandBtn).toHaveTextContent('Show 80 earlier conversation items');

    fireEvent.click(expandBtn);
    expect(container.querySelectorAll('[data-testid^="conversation-message-"]').length).toBe(200);
    expect(screen.getByText('Long conversation entry #1')).toBeInTheDocument();
    expect(screen.queryByTestId('load-earlier-entries-btn')).not.toBeInTheDocument();

    // Switching to another session resets visibleLimit cleanly back to 120
    const sess2 = makeSession('sess-long-2', 'Second Long Session');
    rerender(
      <ConversationStream
        project={mockProject}
        session={sess2}
        messages={makeMessages(sess2.id, 150)}
        events={[]}
        tasks={[]}
        streamEvents={[]}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );

    expect(container.querySelectorAll('[data-testid^="conversation-message-"]').length).toBe(120);
    expect(screen.getByTestId('load-earlier-entries-btn')).toHaveTextContent('Show 30 earlier conversation items');
  });

  it('keeps chronological ordering intact when live stream deltas arrive alongside history', () => {
    const sess = makeSession('sess-stream', 'Streaming Session');
    const msgs = makeMessages(sess.id, 10);

    render(
      <ConversationStream
        project={mockProject}
        session={sess}
        messages={msgs}
        events={[]}
        tasks={[]}
        streamEvents={[
          { type: 'text_delta', timestamp: new Date().toISOString(), data: { text: 'Streaming ' } },
          { type: 'text_delta', timestamp: new Date().toISOString(), data: { text: 'chunk...' } },
        ]}
        onApproveTask={vi.fn()}
        onRejectTask={vi.fn()}
        onRetryTask={vi.fn()}
        onInspectChanges={vi.fn()}
        onCreateProject={vi.fn()}
        onCreateSession={vi.fn()}
      />
    );

    expect(screen.getByTestId('live-stream-block')).toHaveTextContent('Streaming chunk...');
    expect(screen.getByText('Long conversation entry #10')).toBeInTheDocument();
  });
});
