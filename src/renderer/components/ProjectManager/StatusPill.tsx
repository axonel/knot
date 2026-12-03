import React from 'react';
import type { SessionStatus, TaskStatus } from '../../../shared/types.js';

interface StatusPillProps {
  status: SessionStatus | TaskStatus | string;
  type?: 'session' | 'task';
}

export const StatusPill: React.FC<StatusPillProps> = ({ status, type = 'session' }) => {
  let badgeClass = 'bg-[#71717A]/[0.12] border-[#71717A]/25 text-[#A1A1AA]';
  let dotClass = 'bg-[#71717A]';
  let label = status;

  if (type === 'session') {
    switch (status) {
      case 'active':
        badgeClass = 'bg-[#22C55E]/[0.12] border-[#22C55E]/30 text-[#22C55E] font-semibold';
        dotClass = 'bg-[#22C55E]';
        label = 'Active';
        break;
      case 'paused':
        badgeClass = 'bg-[#F59E0B]/[0.12] border-[#F59E0B]/30 text-[#F59E0B] font-semibold';
        dotClass = 'bg-[#F59E0B]';
        label = 'Paused';
        break;
      case 'completed':
        badgeClass = 'bg-[#22C55E]/[0.10] border-[#22C55E]/25 text-[#22C55E]';
        dotClass = 'bg-[#22C55E]';
        label = 'Completed';
        break;
      case 'archived':
        badgeClass = 'bg-[#71717A]/[0.12] border-[#71717A]/25 text-[#71717A]';
        dotClass = 'bg-[#71717A]';
        label = 'Archived';
        break;
    }
  } else {
    switch (status) {
      case 'running':
        badgeClass = 'bg-[#22C55E]/[0.12] border-[#22C55E]/30 text-[#22C55E] font-semibold';
        dotClass = 'bg-[#22C55E]';
        label = 'Running';
        break;
      case 'queued':
        badgeClass = 'bg-[#F59E0B]/[0.12] border-[#F59E0B]/30 text-[#F59E0B]';
        dotClass = 'bg-[#F59E0B]';
        label = 'Queued';
        break;
      case 'succeeded':
        badgeClass = 'bg-[#22C55E]/[0.12] border-[#22C55E]/30 text-[#22C55E]';
        dotClass = 'bg-[#22C55E]';
        label = 'Succeeded';
        break;
      case 'failed':
        badgeClass = 'bg-[#EF4444]/[0.14] border-[#EF4444]/35 text-[#EF4444] font-semibold';
        dotClass = 'bg-[#EF4444]';
        label = 'Failed';
        break;
      case 'cancelled':
        badgeClass = 'bg-[#71717A]/[0.12] border-[#71717A]/25 text-[#71717A]';
        dotClass = 'bg-[#71717A]';
        label = 'Cancelled';
        break;
      case 'awaiting_approval':
      case 'needs_attention':
        badgeClass = 'bg-[#F59E0B]/[0.12] border-[#F59E0B]/30 text-[#F59E0B] font-semibold';
        dotClass = 'bg-[#F59E0B]';
        label = status === 'awaiting_approval' ? 'Approval' : 'Attention';
        break;
      case 'approved':
        badgeClass = 'bg-[#22C55E]/[0.12] border-[#22C55E]/30 text-[#22C55E]';
        dotClass = 'bg-[#22C55E]';
        label = 'Approved';
        break;
    }
  }

  return (
    <span
      data-testid="status-pill"
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono tracking-wide border ${badgeClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
