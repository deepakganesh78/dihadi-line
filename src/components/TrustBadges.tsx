import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FlaskConical,
  UserCheck,
} from 'lucide-react';
import { EmployerConfirmationStatus } from '../types/dihadi';

export function DealStatusBadge({
  status,
  compact = false,
}: {
  status: EmployerConfirmationStatus;
  compact?: boolean;
}) {
  if (status === 'employer_confirmed') {
    return (
      <span
        data-testid="badge-employer-confirmed"
        className="inline-flex items-center gap-1.5 rounded-full bg-ok-soft border border-ok-line px-3 py-1 text-sm font-semibold leading-snug text-ok-text"
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-ok-text" />
        {compact
          ? 'Employer confirmed (deal only)'
          : 'Employer confirmed: deal terms only (simulated)'}
      </span>
    );
  }

  if (status === 'employer_declined') {
    return (
      <span
        data-testid="badge-employer-declined"
        className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft border border-dashed border-danger-line px-3 py-1 text-sm font-semibold leading-snug text-danger-text"
      >
        <AlertTriangle className="w-4 h-4 shrink-0 text-danger-text" />
        {compact
          ? 'Worker claim only (declined)'
          : 'Worker claim only: employer declined'}
      </span>
    );
  }

  return (
    <span
      data-testid="badge-employer-pending"
      className="inline-flex items-center gap-1.5 rounded-full bg-claim-soft border border-dashed border-claim-line px-3 py-1 text-sm font-semibold leading-snug text-claim-text"
    >
      <Clock className="w-4 h-4 shrink-0 text-claim-text" />
      {compact
        ? 'Employer confirmation pending'
        : 'Worker claim only: employer confirmation pending'}
    </span>
  );
}

export function WorkerClaimTag({ label = 'Worker-recorded' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 max-w-full rounded-full bg-claim-soft border border-dashed border-claim-line px-2.5 py-0.5 text-xs font-semibold leading-snug text-claim-text">
      <UserCheck className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}

export function SimulationBadge({ label = 'Simulation' }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-sunken border border-dashed border-line-strong px-2.5 py-0.5 text-xs font-semibold text-ink-2 whitespace-nowrap">
      <FlaskConical className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}
