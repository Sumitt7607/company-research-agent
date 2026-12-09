import type { ClaimVerificationStatus, ResearchStatus } from '../types';

export function RunStatusBadge({ status }: { status: ResearchStatus }) {
  const styles: Record<ResearchStatus, string> = {
    PENDING: 'bg-white/10 text-slate-300 border-white/15',
    IDENTIFYING_COMPANY: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    NEEDS_DISAMBIGUATION: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    NOT_FOUND: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    PLANNING: 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30',
    SEARCHING: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    EXTRACTING: 'bg-sky-500/20 text-sky-300 border-sky-400/30',
    VERIFYING: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
    GENERATING_REPORT: 'bg-violet-500/20 text-violet-300 border-violet-400/30',
    COMPLETED: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    PARTIAL: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    FAILED: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
    CANCELLED: 'bg-white/10 text-slate-400 border-white/15',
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
    VERIFIED: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30',
    CONFLICTING: 'bg-amber-500/20 text-amber-300 border-amber-400/30',
    UNVERIFIED: 'bg-white/10 text-slate-300 border-white/15',
    REJECTED: 'bg-rose-500/20 text-rose-300 border-rose-400/30',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${styles[status]}`}
    >
      {status}
    </span>
  );
}
