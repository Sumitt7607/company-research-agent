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
      navigate(`/research/${data.runId}`);
    },
    onError: (err: Error) => {
      setSubmitError(err.message);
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
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-100">
          Company Research Agent
        </h1>
        <p className="max-w-2xl text-sm text-zinc-400">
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
            <p className="mt-1 text-amber-300/80">
              Missing: {health.missingIntegrations.join(', ')}. Update your{' '}
              <code className="rounded bg-zinc-900 px-1.5 py-0.5 text-xs">.env</code> file or
              switch active providers in{' '}
              <Link to="/settings" className="underline hover:text-amber-100">
                Settings
              </Link>
              .
            </p>
          </div>
        </div>
      )}

      {/* Main Grid: Research Input + Real DB Stats */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-6">
          <div className="mb-5 flex items-center gap-2">
            <Search className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-medium text-zinc-100">Start New Company Research</h2>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Company Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Stripe, Razorpay, Linear, Anthropic"
                {...register('companyName')}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
              />
              {errors.companyName && (
                <p className="mt-1 text-xs text-rose-400">{errors.companyName.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                  <Globe className="h-3.5 w-3.5 text-zinc-500" />
                  Website (Optional)
                </label>
                <input
                  type="text"
                  placeholder="https://example.com"
                  {...register('website')}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
                {errors.website && (
                  <p className="mt-1 text-xs text-rose-400">{errors.website.message}</p>
                )}
              </div>

              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                  <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                  Country (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. India, United States, UK"
                  {...register('country')}
                  className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {submitError && (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {submitError}
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-zinc-500">
                Runs multi-stage search, page extraction, and claim verification.
              </p>
              <button
                type="submit"
                disabled={startMutation.isPending}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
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

        {/* Real Database Metrics */}
        <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-base font-medium text-zinc-100">Database Metrics</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Calculated directly from MongoDB records
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-xs text-zinc-400">Completed Runs</p>
              <p className="mt-1 text-2xl font-semibold text-emerald-400">
                {stats ? stats.totalCompleted : '—'}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-xs text-zinc-400">Total Runs</p>
              <p className="mt-1 text-2xl font-semibold text-zinc-100">
                {stats ? stats.totalRuns : '—'}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-xs text-zinc-400">Partial Runs</p>
              <p className="mt-1 text-2xl font-semibold text-amber-400">
                {stats ? stats.totalPartial : '—'}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="text-xs text-zinc-400">Failed Runs</p>
              <p className="mt-1 text-2xl font-semibold text-rose-400">
                {stats ? stats.totalFailed : '—'}
              </p>
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3.5">
            <p className="text-xs text-zinc-400 mb-1.5">Recent Execution Status</p>
            {latestRun ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-sm font-medium text-zinc-200">
                  {latestRun.identifiedCompany?.officialName || latestRun.input.companyName}
                </span>
                <RunStatusBadge status={latestRun.status} />
              </div>
            ) : (
              <p className="text-xs text-zinc-500">No research runs recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Research History */}
      <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 overflow-hidden">
        <div className="border-b border-zinc-800/80 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-medium text-zinc-100">Previous Research History</h2>
            <p className="text-xs text-zinc-500">
              Persistent research runs stored in MongoDB Atlas
            </p>
          </div>
        </div>

        {historyLoading ? (
          <div className="p-8 text-center text-sm text-zinc-400 flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading research history...
          </div>
        ) : historyError ? (
          <div className="p-6 text-sm text-rose-400">
            {(historyError as Error).message}
          </div>
        ) : runs.length === 0 ? (
          <div className="p-10 text-center text-sm text-zinc-500">
            No research runs yet. Enter a company name above to start your first research brief.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800/80 bg-zinc-950/50 text-xs uppercase text-zinc-400">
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
                    <tr key={run.runId} className="hover:bg-zinc-900/80 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-zinc-100">
                          {run.identifiedCompany?.officialName || run.input.companyName}
                        </div>
                        <div className="text-xs text-zinc-500">
                          {run.aiProvider}/{run.aiModel} · {run.searchProvider}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <RunStatusBadge status={run.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-300">
                        <span className="text-emerald-400">{run.usage?.claimsVerified ?? 0}</span> /{' '}
                        <span className="text-zinc-400">{run.usage?.claimsUnverified ?? 0}</span> /{' '}
                        <span className="text-rose-400">{run.usage?.claimsRejected ?? 0}</span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-400">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {((run.usage?.elapsedMs ?? 0) / 1000).toFixed(1)}s
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-300">
                        ${(run.usage?.estimatedCost ?? 0).toFixed(4)}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center justify-end gap-2">
                          <Link
                            to={`/research/${run.runId}`}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-800"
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
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-800"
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
                            className="inline-flex items-center rounded-md border border-zinc-800 p-1 text-zinc-500 hover:border-rose-500/40 hover:text-rose-400"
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
