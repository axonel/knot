import React from 'react';
import { ProcessState } from '../../../shared/types.js';
import { StatusBadge as SharedStatusBadge } from '../ui/StatusBadge.js';
import { deriveDesktopCommanderHealth } from '../../hooks/useSystemStatus.js';

interface StatusBadgeProps {
  state: ProcessState;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ state, className = '' }) => {
  const health = deriveDesktopCommanderHealth({
    state,
    connectionState: 'disconnected',
    connectionVerified: false,
    pid: null,
    startedAt: null,
    stoppedAt: null,
    exitCode: null,
    errorMessage: null,
  });

  return (
    <SharedStatusBadge
      status={health.badgeVariant}
      label={state}
      pulse={health.pulse}
      className={className}
      data-testid="status-badge"
    />
  );
};
