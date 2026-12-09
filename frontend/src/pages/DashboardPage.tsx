import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  FileText,
  GitBranch,
  Globe,
  Loader2,
  MapPin,
  Play,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { RunStatusBadge } from '../components/StatusBadge';

const formSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, 'Company name must be at least 2 characters')
    .max(150),
  website: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const parsed = new URL(v.startsWith('http') ? v : `https://${v}`);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Enter a valid website URL (e.g. https://stripe.com)' }
    ),
  country: z.string().trim().max(80).optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, quota, refreshAuth } = useAuth();
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { data: health } = useQuery({
    queryKey: ['health'],
    queryFn: api.getHealth,
  });

  const {
    data: history,
    isLoading: historyLoading,
    error: historyError,
  } = useQuery({
    queryKey: ['research-runs'],
    queryFn: api.listResearch,
    refetchInterval: 10000,
  });

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      companyName: '',
      website: '',
      country: '',
    },
  });

  const startMutation = useMutation({
    mutationFn: api.startResearch,
    onSuccess: (data) => {
      setSubmitError(null);
      void queryClient.invalidateQueries({ queryKey: ['research-runs'] });
      void refreshAuth();
      navigate(`/research/${data.runId}`);
    },
    onError: (err: Error) => {
      setSubmitError(err.message);
      void refreshAuth();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteResearch,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['research-runs'] });
    },
  });

  const resumeMutation = useMutation({
    mutationFn: api.resumeResearch,
    onSuccess: (_data, runId) => {
      void queryClient.invalidateQueries({ queryKey: ['research-runs'] });
      navigate(`/research/${runId}`);
    },
  });

  const onSubmit = (values: FormValues) => {
    setSubmitError(null);
    startMutation.mutate({
      companyName: values.companyName,
      website: values.website || undefined,
      country: values.country || undefined,
    });
  };

  const stats = history?.stats;
  const runs = history?.runs ?? [];
  const latestRun = runs[0];

  return (
    <div className="space-y-8">
      {/* Header & Configuration Warning */}
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-xs">
          Company Research Agent
        </h1>
        <p className="max-w-2xl text-sm text-slate-300">
          Autonomous corporate intelligence powered by live web search, content extraction,
          independent claim verification, and persistent execution traces. Every factual claim
          is grounded in a retrieved source URL.
        </p>
      </div>

      {health && health.missingIntegrations.length > 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-medium text-amber-200">
              Integration configuration required before running live research
            </p>
            <p className="mt-1 text-amber-200">
              Missing: {health.missingIntegrations.join(', ')}. Update your{' '}
              <code className="rounded bg-slate-900/70 backdrop-blur-xl px-1.5 py-0.5 text-xs">.env</code> file or
              switch active providers in{' '}
              <Link to="/settings" className="underline hover:text-amber-950">
                Settings
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      {/* Main Grid: Research Input + Real DB Stats */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/30 overflow-hidden">
          <div className="h-1 w-full bg-gradient-to-r from-indigo-500 via-violet-500 to-emerald-500" />
          <div className="p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 border border-indigo-400/30 text-indigo-400">
                <Search className="h-4 w-4" />
              </div>
              <h2 className="text-base font-semibold text-white">Start New Company Research</h2>
            </div>
            {quota && (
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-300">
                  {user ? (
                    <>
                      <span className="text-emerald-400 font-medium">{user.email}</span> ·{' '}
                    </>
                  ) : (
                    <>Guest · </>
                  )}
                  <span
                    className={
                      quota.remaining > 0 ? 'text-slate-100 font-medium' : 'text-rose-400 font-medium'
                    }
                  >
                    {quota.remaining} / {quota.limit} searches left today
                  </span>
                </span>
                {!user && (
                  <Link
                    to="/login"
                    className="rounded-md border border-indigo-500/40 bg-indigo-600/15 px-2 py-0.5 text-xs font-medium text-indigo-300 hover:bg-indigo-600/25 transition-colors"
                  >
                    Sign in for {quota.authenticatedLimit}/day
                  </Link>
                )}
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-200 mb-1.5">
                Company Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Stripe, Razorpay, Linear, Anthropic"
                {...register('companyName')}
                className="w-full rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-rose-400">{errors.companyName.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-1.5">
                  <Globe className="h-3.5 w-3.5 text-slate-400" />
                  Website (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://example.com"
                  {...register('website')}
                  className="w-full rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                />
                {errors.website && (
                  <p className="mt-1 text-xs text-rose-400">{errors.website.message}</p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-slate-200 mb-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  Country (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. India, United States, UK"
                  {...register('country')}
                  className="w-full rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none transition-all"
                />
              </div>
            </div>

            {submitError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300 flex items-center justify-between gap-3">
                <span>{submitError}</span>
                {!user && (
                  <Link
                    to="/login"
                    className="shrink-0 rounded-md bg-indigo-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-indigo-500"
                  >
                    Sign In
                  </Link>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-400">
                Runs multi-stage search, page extraction, and claim verification.
              </p>
              <button
                type="submit"
                disabled={startMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 hover:shadow-lg disabled:opacity-50"
              >
                {startMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4" />
                    Start Research
                  </>
                )}
              </button>
            </div>
          </form>
          </div>
        </div>

        {/* Real Database Metrics */}
        <div className="rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/30 p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-semibold text-white">Database Metrics</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Calculated directly from MongoDB records
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/15 p-3.5">
              <p className="text-xs font-medium text-emerald-200">Completed Runs</p>
              <p className="mt-1 text-2xl font-bold text-emerald-400">
                {stats ? stats.totalCompleted : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-indigo-400/25 bg-indigo-50/70 p-3.5">
              <p className="text-xs font-medium text-indigo-800">Total Runs</p>
              <p className="mt-1 text-2xl font-bold text-indigo-300">
                {stats ? stats.totalRuns : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-amber-500/15 p-3.5">
              <p className="text-xs font-medium text-amber-200">Partial Runs</p>
              <p className="mt-1 text-2xl font-bold text-amber-400">
                {stats ? stats.totalPartial : '—'}
              </p>
            </div>
            <div className="rounded-xl border border-rose-400/25 bg-rose-500/15 p-3.5">
              <p className="text-xs font-medium text-rose-200">Failed Runs</p>
              <p className="mt-1 text-2xl font-bold text-rose-400">
                {stats ? stats.totalFailed : '—'}
              </p>
            </div>
          </div>

          {stats && stats.totalRuns > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span>Run Outcome Distribution</span>
                <span>
                  {Math.round((stats.totalCompleted / stats.totalRuns) * 100)}% success
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-950/65 border border-white/10 overflow-hidden flex">
                {stats.totalCompleted > 0 && (
                  <div
                    style={{ width: `${(stats.totalCompleted / stats.totalRuns) * 100}%` }}
                    className="h-full bg-emerald-500"
                    title={`Completed: ${stats.totalCompleted}`}
                  />
                )}
                {stats.totalPartial > 0 && (
                  <div
                    style={{ width: `${(stats.totalPartial / stats.totalRuns) * 100}%` }}
                    className="h-full bg-amber-500"
                    title={`Partial: ${stats.totalPartial}`}
                  />
                )}
                {stats.totalFailed > 0 && (
                  <div
                    style={{ width: `${(stats.totalFailed / stats.totalRuns) * 100}%` }}
                    className="h-full bg-rose-500"
                    title={`Failed: ${stats.totalFailed}`}
                  />
                )}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-white/10 bg-slate-950/65 p-3.5">
            <p className="text-xs text-slate-300 mb-1.5">Recent Execution Status</p>
            {latestRun ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-slate-100">
                  {latestRun.identifiedCompany?.officialName || latestRun.input.companyName}
                </span>
                <RunStatusBadge status={latestRun.status} />
              </div>
            ) : (
              <p className="text-xs text-slate-400">No research runs recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Research History */}
      <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 overflow-hidden">
        <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-medium text-white">Previous Research History</h2>
            <p className="text-xs text-slate-400">
              Persistent research runs stored in MongoDB Atlas
            </p>
          </div>
        </div>

        {historyLoading ? (
          <div className="p-8 text-center text-sm text-slate-300 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading research history...
          </div>
        ) : historyError ? (
          <div className="p-6 text-sm text-rose-400">
            {(historyError as Error).message}
          </div>
        ) : runs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No research runs yet. Enter a company name above to start your first research brief.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-slate-950/65/50 text-xs uppercase text-slate-300">
                <tr>
                  <th className="px-6 py-3 font-medium">Company</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Claims (V/U/R)</th>
                  <th className="px-4 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Est. Cost</th>
                  <th className="px-6 py-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {runs.map((run) => {
                  const canResume =
                    run.status === 'PARTIAL' ||
                    run.status === 'FAILED' ||
                    run.status === 'CANCELLED' ||
                    run.status === 'PENDING';
                  const hasReport =
                    run.status === 'COMPLETED' || run.status === 'PARTIAL';

                  return (
                    <tr key={run.runId} className="hover:bg-slate-900/70 backdrop-blur-xl/80 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-white">
                          {run.identifiedCompany?.officialName || run.input.companyName}
                        </div>
                        <div className="text-xs text-slate-400">
                          {run.aiProvider}/{run.aiModel} · {run.searchProvider}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-200">
                        <span className="text-emerald-400">{run.usage?.claimsVerified ?? 0}</span> /{' '}
                        <span className="text-slate-300">{run.usage?.claimsUnverified ?? 0}</span> /{' '}
                        <span className="text-rose-400">{run.usage?.claimsRejected ?? 0}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-300">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {((run.usage?.elapsedMs ?? 0) / 1000).toFixed(1)}s
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-200">
                        ${(run.usage?.estimatedCost ?? 0).toFixed(4)}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/research/${run.runId}`}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-900/70 backdrop-blur-xl px-2.5 py-1 text-xs text-slate-100 hover:bg-white/10"
                          >
                            Live <ArrowRight className="h-3 w-3" />
                          </Link>
                          {hasReport && (
                            <Link
                              to={`/research/${run.runId}/report`}
                              className="inline-flex items-center gap-1 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-1 text-xs text-indigo-300 hover:bg-indigo-500/25"
                            >
                              <FileText className="h-3 w-3" />
                              Report
                            </Link>
                          )}
                          <Link
                            to={`/research/${run.runId}/trace`}
                            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-slate-900/70 backdrop-blur-xl px-2.5 py-1 text-xs text-slate-200 hover:bg-white/10"
                          >
                            <GitBranch className="h-3 w-3" />
                            Trace
                          </Link>
                          {canResume && (
                            <button
                              onClick={() => resumeMutation.mutate(run.runId)}
                              title="Resume from checkpoint"
                              className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-xs text-amber-300 hover:bg-amber-500/20"
                            >
                              <RotateCcw className="h-3 w-3" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteMutation.mutate(run.runId)}
                            title="Delete run"
                            className="inline-flex items-center rounded-md border border-white/10 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
