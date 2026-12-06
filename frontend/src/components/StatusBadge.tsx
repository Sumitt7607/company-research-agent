import type { ClaimVerificationStatus, ResearchStatus } from '../types';

export function RunStatusBadge({ status }: { status: ResearchStatus }) {
  const styles: Record<ResearchStatus, string> = {
    PENDING: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    IDENTIFYING_COMPANY: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    NEEDS_DISAMBIGUATION: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    NOT_FOUND: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    PLANNING: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
    SEARCHING: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    EXTRACTING: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    VERIFYING: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    GENERATING_REPORT: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    COMPLETED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    PARTIAL: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    FAILED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
    CANCELLED: 'bg-zinc-800 text-zinc-400 border-zinc-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium tracking-tight ${styles[status]}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function ClaimStatusBadge({ status }: { status: ClaimVerificationStatus }) {
  const styles: Record<ClaimVerificationStatus, string> = {
    VERIFIED: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    CONFLICTING: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    UNVERIFIED: 'bg-zinc-800 text-zinc-300 border-zinc-700',
    REJECTED: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
}
