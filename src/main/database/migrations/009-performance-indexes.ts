import type { DatabaseSync } from 'node:sqlite';

export const migration009 = {
  version: 9,
  name: '009-performance-indexes',
  up: (db: DatabaseSync): void => {
    db.exec(`
      -- Eliminate temp B-tree sorts on session & project timeline queries (supports both ASC and reversed DESC scan)
      CREATE INDEX IF NOT EXISTS idx_events_session_order
        ON events(session_id, event_timestamp ASC, created_at ASC, id ASC);

      CREATE INDEX IF NOT EXISTS idx_events_project_order
        ON events(project_id, event_timestamp ASC, created_at ASC, id ASC);

      -- Speed up latest result lookup in BridgeService.getStatus()
      CREATE INDEX IF NOT EXISTS idx_events_session_type_created
        ON events(session_id, event_type, created_at DESC);

      -- Narrow fallback scan in getTaskTrace() to unlinked events only
      CREATE INDEX IF NOT EXISTS idx_events_unlinked_type
        ON events(event_type, id) WHERE task_id IS NULL;

      -- Eliminate temp B-tree sort on session task listing & latest dispatched lookup
      CREATE INDEX IF NOT EXISTS idx_tasks_session_created
        ON tasks(session_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_tasks_session_dispatched
        ON tasks(session_id, dispatched_at DESC) WHERE dispatched_at IS NOT NULL;
    `);
  },
};
