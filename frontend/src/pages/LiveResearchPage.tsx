import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GitBranch,
  Loader2,
  RotateCcw,
  StopCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { RunStatusBadge } from '../components/StatusBadge';
import type { ProgressEvent } from '../types';

const PIPELINE_STEPS = [
  'Identifying company',
  'Creating research plan',
  'Searching official company information',
  'Searching products and services',
  'Researching leadership',
  'Researching funding and financials',
  'Searching recent news',
  'Searching competitors and market landscape',
  'Searching risks and red flags',
  'Extracting source content',
  'Verifying factual claims',
  'Generating final report',
];

export function LiveResearchPage() {
  const { id: runId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [liveEvents, setLiveEvents] = useState<ProgressEvent[]>([]);
  const [latestEvent, setLatestEvent] = useState<ProgressEvent | null>(null);

  const { data: progress, isLoading, error } = useQuery({
    queryKey: ['research-progress', runId],
    queryFn: () => api.getResearchProgress(runId!),
    enabled: Boolean(runId),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (
        status === 'COMPLETED' ||
        status === 'PARTIAL' ||
        status === 'FAILED' ||
        status === 'CANCELLED' ||
        status === 'NOT_FOUND'
      ) {
        return false;
      }
      return 4000;
    },
  });

  useEffect(() => {
    if (!runId) return;
    const es = new EventSource(`/api/research/${encodeURIComponent(runId)}/events`);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data) as ProgressEvent;
        setLatestEvent(parsed);
        setLiveEvents((prev) => {
          const last = prev[prev.length - 1];
          if (last && last.stage === parsed.stage && last.message === parsed.message) {
            return prev;
          }
          return [...prev.slice(-24), parsed];
        });
        if (
          parsed.status === 'COMPLETED' ||
          parsed.status === 'PARTIAL' ||
          parsed.status === 'FAILED' ||
          parsed.status === 'NEEDS_DISAMBIGUATION' ||
          parsed.status === 'NOT_FOUND'
        ) {
          void queryClient.invalidateQueries({ queryKey: ['research-progress', runId] });
        }
      } catch {
        // Ignore malformed SSE keepalive
      }
    };
    return () => es.close();
  }, [runId, queryClient]);

  const selectCandidateMutation = useMutation({
    mutationFn: (candidateId: string) => api.selectCandidate(runId!, candidateId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['research-progress', runId] });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: () => api.cancelResearch(runId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['research-progress', runId] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: () => api.resumeResearch(runId!),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['research-progress', runId] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading research run...
      </div>
    );
  }

  if (error || !progress) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {(error as Error)?.message || 'Could not load research run.'}
      </div>
    );
  }

  const currentStatus = latestEvent?.status ?? progress.status;
  const currentStage = latestEvent?.stage ?? progress.currentStage;
  const metrics = latestEvent?.metrics ?? progress.usage;
  const candidates = latestEvent?.candidates ?? progress.candidates;

  const isFinished =
    currentStatus === 'COMPLETED' ||
    currentStatus === 'PARTIAL' ||
    currentStatus === 'FAILED' ||
    currentStatus === 'CANCELLED' ||
    currentStatus === 'NOT_FOUND';

  const seenStages = new Set(liveEvents.map((e) => e.stage));
  seenStages.add(currentStage);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-semibold text-white">
              {progress.identifiedCompany?.officialName || `Run ${progress.runId}`}
            </h1>
            <RunStatusBadge status={currentStatus} />
          </div>
          <p className="mt-1 text-xs text-slate-300">
            Current Step: <span className="text-slate-100 font-medium">{currentStage}</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!isFinished && currentStatus !== 'NEEDS_DISAMBIGUATION' && (
            <button
              onClick={() => cancelMutation.mutate()}
              disabled={cancelMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20"
            >
              <StopCircle className="h-3.5 w-3.5" />
              Cancel Run
            </button>
          )}
          {(currentStatus === 'PARTIAL' ||
            currentStatus === 'FAILED' ||
            currentStatus === 'CANCELLED') && (
            <button
              onClick={() => resumeMutation.mutate()}
              disabled={resumeMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Resume
            </button>
          )}
          {(currentStatus === 'COMPLETED' || currentStatus === 'PARTIAL') && (
            <Link
              to={`/research/${runId}/report`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
            >
              <FileText className="h-3.5 w-3.5" />
              View Report
            </Link>
          )}
          <Link
            to={`/research/${runId}/trace`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3.5 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Execution Trace
          </Link>
        </div>
      </div>

      {/* Disambiguation Prompt */}
      {currentStatus === 'NEEDS_DISAMBIGUATION' && candidates && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-medium text-amber-200">
                Multiple companies matched — please select the intended company
              </h2>
              <p className="text-xs text-amber-200 mt-0.5">
                To avoid researching the wrong entity, select one candidate below to continue.
              </p>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {candidates.map((cand) => (
              <div
                key={cand.id}
                className="rounded-lg border border-white/10 bg-slate-950/65 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="font-medium text-white">{cand.officialName}</div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {[cand.country, cand.industry, cand.website].filter(Boolean).join(' · ')}
                  </div>
                  <p className="text-xs text-slate-200 mt-2">{cand.description}</p>
                  {cand.evidenceUrl && (
                    <a
                      href={cand.evidenceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-2 inline-flex items-center gap-1 text-[11px] text-indigo-400 hover:underline"
                    >
                      {cand.evidenceTitle} <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <button
                  onClick={() => selectCandidateMutation.mutate(cand.id)}
                  disabled={selectCandidateMutation.isPending}
                  className="w-full rounded-md bg-indigo-600 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
                >
                  Select This Company
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Not Found Notice */}
      {currentStatus === 'NOT_FOUND' && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6">
          <h2 className="text-base font-medium text-rose-200">Company Could Not Be Identified</h2>
          <p className="mt-1 text-sm text-rose-300/90">
            {progress.errorMessage ||
              'No verifiable public records were found for this company. Research was halted to prevent fabrication.'}
          </p>
        </div>
      )}

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <MetricCard label="Elapsed Time" value={`${((metrics?.elapsedMs ?? 0) / 1000).toFixed(1)}s`} icon={<Clock className="h-3.5 w-3.5" />} />
        <MetricCard label="Search Count" value={String(metrics?.searchCalls ?? 0)} />
        <MetricCard label="Pages Retrieved" value={`${metrics?.pagesRetrieved ?? 0}/${metrics?.pagesAttempted ?? 0}`} />
        <MetricCard label="Claims Verified" value={String(metrics?.claimsVerified ?? 0)} accent="text-emerald-400" />
        <MetricCard
          label="Rejected / Unverified"
          value={`${metrics?.claimsRejected ?? 0} / ${metrics?.claimsUnverified ?? 0}`}
          accent="text-amber-400"
        />
        <MetricCard
          label="Token Usage"
          value={metrics?.tokenUsageAvailable ? (metrics?.totalTokens ?? 0).toLocaleString() : 'Unavailable'}
        />
        <MetricCard
          label="Est. API Cost"
          value={`$${(metrics?.estimatedCost ?? 0).toFixed(4)}`}
          accent="text-indigo-400"
        />
      </div>

      {/* Stage Checklist & Real-time Activity Log */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-5">
          <h2 className="text-sm font-medium text-slate-100 mb-4">Research Pipeline Stages</h2>
          <div className="space-y-2.5">
            {PIPELINE_STEPS.map((step) => {
              const isCurrent = currentStage === step && !isFinished;
              const isVisited = seenStages.has(step) || currentStatus === 'COMPLETED';
              return (
                <div
                  key={step}
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2 text-xs ${
                    isCurrent
                      ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-300'
                      : isVisited
                        ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300'
                        : 'border-white/10 bg-slate-950/65/50 text-slate-400'
                  }`}
                >
                  <span>{step}</span>
                  {isCurrent ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-400" />
                  ) : isVisited ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <span className="h-2 w-2 rounded-full bg-zinc-700" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-5 flex flex-col">
          <h2 className="text-sm font-medium text-slate-100 mb-4">Live Backend Event Stream</h2>
          <div className="flex-1 space-y-2 max-h-96 overflow-y-auto pr-1">
            {liveEvents.length === 0 ? (
              <p className="text-xs text-slate-400">Waiting for backend SSE events...</p>
            ) : (
              liveEvents.map((ev, i) => (
                <div
                  key={`${ev.timestamp}-${i}`}
                  className="rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between text-slate-300 mb-0.5">
                    <span className="font-medium text-indigo-300">{ev.stage}</span>
                    <span>{new Date(ev.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <p className="text-slate-100">{ev.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  accent = 'text-white',
  icon,
}: {
  label: string;
  value: string;
  accent?: string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-3.5">
      <div className="flex items-center gap-1 text-[11px] text-slate-300">
        {icon}
        <span>{label}</span>
      </div>
      <div className={`mt-1 text-lg font-semibold ${accent}`}>{value}</div>
    </div>
  );
}
