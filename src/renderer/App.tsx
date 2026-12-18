import React from 'react';
import { CollaborationWorkspace } from './components/Workspace/CollaborationWorkspace.js';
import { SystemStatusProvider } from './hooks/useSystemStatus.js';

export const App: React.FC = () => (
  <SystemStatusProvider discoverInitialSession={false}>
    <CollaborationWorkspace />
  </SystemStatusProvider>
);

export default App;
