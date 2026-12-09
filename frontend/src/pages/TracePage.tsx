import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { api } from '../services/api';
import { ClaimStatusBadge, RunStatusBadge } from '../components/StatusBadge';

type TraceTab = 'timeline' | 'plan' | 'sources' | 'claims';

export function TracePage() {
  const { id: runId } = useParams<{ id: string }>();
  const [tab, setTab] = useState<TraceTab>('timeline');

  const { data, isLoading, error } = useQuery({
    queryKey: ['research-trace', runId],
    queryFn: () => api.getResearchTrace(runId!),
    enabled: Boolean(runId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading execution trace...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {(error as Error)?.message || 'Execution trace not found.'}
      </div>
    );
  }

  const { run, plan, traces, sources, claims, checkpoint } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to={`/research/${runId}`}
            className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-slate-100 mb-1"
          >
            <ArrowLeft className="h-3 w-3" /> Back to Live Run
          </Link>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-white">
              Execution Trace: {run.identifiedCompany?.officialName || run.input.companyName}
            </h1>
            <RunStatusBadge status={run.status} />
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Run ID: <code>{run.runId}</code> · Duration: {((run.usage?.elapsedMs ?? 0) / 1000).toFixed(2)}s ·
            Tokens: {(run.usage?.totalTokens ?? 0).toLocaleString()} · Cost: $
            {(run.usage?.estimatedCost ?? 0).toFixed(4)}
          </p>
        </div>
      </div>

      {/* Checkpoint Summary */}
      {checkpoint && (
        <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-4 text-xs text-slate-200 flex flex-wrap gap-6">
          <span>
            <strong className="text-slate-300">Checkpoint Stage:</strong> {checkpoint.stage}
          </span>
          <span>
            <strong className="text-slate-300">Completed Queries:</strong>{' '}
            {checkpoint.completedQueries.length}
          </span>
          <span>
            <strong className="text-slate-300">Retrieved URLs:</strong>{' '}
            {checkpoint.retrievedUrls.length}
          </span>
          <span>
            <strong className="text-slate-300">Saved At:</strong>{' '}
            {new Date(checkpoint.savedAt).toLocaleString()}
          </span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10">
        {(
          [
            { id: 'timeline', label: `Trace Events (${traces.length})` },
            { id: 'plan', label: `Research Plan (${plan?.questions.length ?? 0})` },
            { id: 'sources', label: `Retrieved Sources (${sources.length})` },
            { id: 'claims', label: `All Claims (${claims.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              tab === t.id
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-300 hover:text-slate-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'timeline' && (
        <div className="space-y-2.5">
          {traces.map((tr) => (
            <div
              key={tr.sequence}
              className={`rounded-lg border p-3.5 text-xs ${
                tr.error
                  ? 'border-rose-500/30 bg-rose-500/10'
                  : 'border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-slate-400">#{tr.sequence}</span>
                  <span className="rounded bg-white/10 px-2 py-0.5 font-medium text-indigo-300">
                    {tr.eventType}
                  </span>
                  <span className="text-slate-300">{tr.stage}</span>
                </div>
                <span className="text-slate-400">
                  {new Date(tr.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="mt-1.5 text-slate-100">{tr.summary}</p>
              {tr.error && <p className="mt-1 text-rose-300">Error: {tr.error}</p>}
              {tr.details && Object.keys(tr.details).length > 0 && (
                <pre className="mt-2 rounded bg-slate-950/65 p-2 text-[11px] text-slate-300 overflow-x-auto">
                  {JSON.stringify(tr.details, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === 'plan' && (
        <div className="space-y-3">
          {plan?.questions.map((q) => (
            <div
              key={q.id}
              className="rounded-lg border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-4 text-xs space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-indigo-300">{q.section}</span>
                <span
                  className={`rounded px-2 py-0.5 ${
                    q.completed
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {q.completed ? 'Completed' : 'Pending'}
                </span>
              </div>
              <p className="text-sm text-slate-100">{q.question}</p>
              <div className="flex flex-wrap gap-1.5">
                {q.searchQueries.map((sq) => (
                  <code
                    key={sq}
                    className="rounded border border-white/10 bg-slate-950/65 px-2 py-0.5 text-[11px] text-slate-300"
                  >
                    {sq}
                  </code>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'sources' && (
        <div className="space-y-3">
          {sources.map((s) => (
            <div
              key={s.sourceId}
              className="rounded-lg border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-4 text-xs space-y-1.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-indigo-400 hover:underline"
                >
                  {s.title} <ExternalLink className="h-3 w-3" />
                </a>
                <span
                  className={`rounded px-2 py-0.5 font-medium ${
                    s.fetchStatus === 'SUCCESS'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'bg-rose-500/15 text-rose-300'
                  }`}
                >
                  {s.fetchStatus}
                </span>
              </div>
              <div className="text-slate-300">
                Domain: {s.domain} · Type: {s.sourceType} · Words: {s.wordCount}
                {s.errorReason ? ` · Reason: ${s.errorReason}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'claims' && (
        <div className="space-y-3">
          {claims.map((c) => (
            <div
              key={c.claimId}
              className="rounded-lg border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-4 text-xs space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm text-white">{c.claim}</p>
                <ClaimStatusBadge status={c.verificationStatus as 'VERIFIED' | 'CONFLICTING' | 'UNVERIFIED' | 'REJECTED'} />
              </div>
              <div className="text-slate-300">Section: {c.section}</div>
              <div className="rounded bg-slate-950/65 p-2.5 text-slate-200 italic">
                Evidence: "{c.evidenceText}"
              </div>
              <div className="text-slate-300">
                Verification Reason: <span className="text-slate-100">{c.verificationReason}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
