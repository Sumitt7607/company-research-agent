import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { BarChart3, Loader2 } from 'lucide-react';
import { api } from '../services/api';

export function EvaluationPage() {
  const { data: results, isLoading, error } = useQuery({
    queryKey: ['evaluation-results'],
    queryFn: api.getEvaluationResults,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading evaluation results...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {(error as Error).message}
      </div>
    );
  }

  const latest = results?.[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-2">
          <BarChart3 className="h-6 w-6 text-indigo-400" />
          Automated Evaluation Results
        </h1>
        <p className="mt-1 text-sm text-slate-300">
          Metrics calculated from actual evaluation runs executed against the 15+ company benchmark dataset.
        </p>
      </div>

      {!latest ? (
        <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-8 text-sm text-slate-300 space-y-2">
          <p className="font-medium text-slate-100">No evaluation runs recorded in MongoDB yet.</p>
          <p>
            Run <code className="rounded bg-slate-950/65 px-2 py-0.5 text-xs">npm run eval</code> with
            configured API keys and <code className="rounded bg-slate-950/65 px-2 py-0.5 text-xs">MONGODB_URI</code> to
            execute the evaluation suite and persist real metrics here.
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <MetricBox
              label="Citation Support"
              value={`${latest.aggregateMetrics.citationSupportPercentage.toFixed(1)}%`}
              accent="text-emerald-400"
            />
            <MetricBox
              label="Unsupported in Reports"
              value={String(latest.aggregateMetrics.totalUnsupportedClaimsInReports)}
              accent="text-amber-400"
            />
            <MetricBox
              label="Avg Section Coverage"
              value={`${latest.aggregateMetrics.averageSectionCoveragePercentage.toFixed(1)}%`}
            />
            <MetricBox
              label="Avg Cost / Brief"
              value={`$${latest.aggregateMetrics.averageCostPerBrief.toFixed(4)}`}
              accent="text-indigo-400"
            />
            <MetricBox
              label="Avg Time / Brief"
              value={`${(latest.aggregateMetrics.averageTimePerBriefMs / 1000).toFixed(1)}s`}
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 overflow-hidden">
            <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between text-xs text-slate-300">
              <span>
                Evaluation ID: <code className="text-slate-100">{latest.evaluationId}</code>
              </span>
              <span>
                {latest.aiProvider}/{latest.aiModel} · {latest.searchProvider} ·{' '}
                {new Date(latest.executedAt).toLocaleString()}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-slate-950/65 uppercase text-slate-300">
                  <tr>
                    <th className="px-6 py-3">Company</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Outcome</th>
                    <th className="px-4 py-3">Support Rate</th>
                    <th className="px-4 py-3">Coverage</th>
                    <th className="px-4 py-3">Cost</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-6 py-3 text-right">Run</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {latest.caseResults.map((c) => (
                    <tr key={c.caseId} className="hover:bg-slate-900/70 backdrop-blur-xl">
                      <td className="px-6 py-3 font-medium text-white">{c.companyName}</td>
                      <td className="px-4 py-3 text-slate-300">{c.category}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            c.status === 'PASS'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/15 text-rose-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-100">
                        {(c.citationSupportRate * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3 text-slate-100">
                        {(c.sectionCoverageRate * 100).toFixed(0)}%
                      </td>
                      <td className="px-4 py-3 text-slate-200">${c.estimatedCost.toFixed(4)}</td>
                      <td className="px-4 py-3 text-slate-300">{(c.elapsedMs / 1000).toFixed(1)}s</td>
                      <td className="px-6 py-3 text-right">
                        {c.runId ? (
                          <Link
                            to={`/research/${c.runId}/trace`}
                            className="text-indigo-400 hover:underline"
                          >
                            Inspect
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MetricBox({
  label,
  value,
  accent = 'text-white',
}: {
  label: string;
  value: string;
  accent?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-4">
      <div className="text-xs text-slate-300">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${accent}`}>{value}</div>
    </div>
  );
}
