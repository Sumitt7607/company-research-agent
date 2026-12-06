import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Check,
  Code,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { ClaimStatusBadge } from '../components/StatusBadge';
import type { ReportClaimCitation } from '../types';

type ViewMode = 'structured' | 'markdown' | 'json';

export function ReportPage() {
  const { id: runId } = useParams<{ id: string }>();
  const [viewMode, setViewMode] = useState<ViewMode>('structured');
  const [copied, setCopied] = useState(false);
  const [evidenceModal, setEvidenceModal] = useState<ReportClaimCitation | null>(null);

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['research-report', runId],
    queryFn: () => api.getResearchReport(runId!),
    enabled: Boolean(runId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-zinc-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading research report...
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {(error as Error)?.message || 'Research report not found.'}
      </div>
    );
  }

  const structured = report.structuredReport;

  const handleCopy = async () => {
    const content =
      viewMode === 'json'
        ? JSON.stringify(structured, null, 2)
        : report.markdown;
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (format: 'md' | 'json') => {
    const content =
      format === 'json'
        ? JSON.stringify(structured, null, 2)
        : report.markdown;
    const blob = new Blob([content], {
      type: format === 'json' ? 'application/json' : 'text/markdown',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = structured.company.officialName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    a.download = `${slug}-research-brief.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold text-zinc-100">
              {structured.company.officialName}
            </h1>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                report.reportStatus === 'COMPLETE'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}
            >
              {report.reportStatus}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-zinc-400">
            {structured.company.website && (
              <a
                href={structured.company.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
              >
                {structured.company.website} <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {structured.company.country && <span>· {structured.company.country}</span>}
            {structured.company.industry && <span>· {structured.company.industry}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
            <button
              onClick={() => setViewMode('structured')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'structured'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Structured
            </button>
            <button
              onClick={() => setViewMode('markdown')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'markdown'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <FileText className="h-3 w-3" /> Markdown
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'json'
                  ? 'bg-zinc-800 text-zinc-100'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Code className="h-3 w-3" /> JSON
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            onClick={() => handleDownload('md')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" /> .MD
          </button>

          <button
            onClick={() => handleDownload('json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5" /> .JSON
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            <Printer className="h-3.5 w-3.5" /> PDF
          </button>

          <Link
            to={`/research/${runId}/trace`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs text-indigo-300 hover:bg-indigo-500/25"
          >
            <GitBranch className="h-3.5 w-3.5" /> Trace
          </Link>
        </div>
      </div>

      {report.reportStatus === 'PARTIAL' && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0" />
          <div className="text-xs text-amber-200">
            <p className="font-semibold">Partial Research Report</p>
            <p className="mt-0.5 text-amber-300/80">
              {structured.partialReason ||
                'Execution limits were reached before all sections could be completed.'}
            </p>
          </div>
        </div>
      )}

      {/* Verification Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <SummaryTile label="Total Extracted" value={structured.verificationSummary.totalClaims} />
        <SummaryTile label="Verified" value={structured.verificationSummary.verified} color="text-emerald-400" />
        <SummaryTile label="Conflicting" value={structured.verificationSummary.conflicting} color="text-amber-400" />
        <SummaryTile label="Unverified" value={structured.verificationSummary.unverified} color="text-zinc-300" />
        <SummaryTile label="Rejected (Excluded)" value={structured.verificationSummary.rejected} color="text-rose-400" />
      </div>

      {/* View Modes */}
      {viewMode === 'markdown' ? (
        <pre className="whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 text-xs leading-relaxed text-zinc-200 font-mono overflow-x-auto">
          {report.markdown}
        </pre>
      ) : viewMode === 'json' ? (
        <pre className="whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-900/70 p-6 text-xs leading-relaxed text-indigo-200 font-mono overflow-x-auto">
          {JSON.stringify(structured, null, 2)}
        </pre>
      ) : (
        <div className="space-y-6">
          {structured.sections.map((sec) => (
            <section
              key={sec.section}
              className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-zinc-800/70 pb-3">
                <h2 className="text-lg font-medium text-zinc-100">{sec.section}</h2>
                <span className="text-xs text-zinc-400">{sec.summary}</span>
              </div>

              {sec.availability === 'NOT_PUBLICLY_AVAILABLE' || sec.claims.length === 0 ? (
                <p className="text-sm italic text-zinc-500">
                  Information not publicly available or could not be verified from retrieved sources.
                </p>
              ) : (
                <div className="space-y-3">
                  {sec.claims.map((claim) => (
                    <div
                      key={claim.claimId}
                      className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm text-zinc-100 leading-relaxed">{claim.claim}</p>
                        <ClaimStatusBadge status={claim.status} />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-zinc-400">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={claim.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
                          >
                            {claim.sourceTitle} <ExternalLink className="h-3 w-3" />
                          </a>
                          {claim.publishedAt && (
                            <span>· Published: {claim.publishedAt.slice(0, 10)}</span>
                          )}
                        </div>

                        <button
                          onClick={() => setEvidenceModal(claim)}
                          className="no-print inline-flex items-center gap-1 text-xs text-zinc-300 hover:text-indigo-300"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Evidence
                        </button>
                      </div>

                      {claim.conflictingClaims && claim.conflictingClaims.length > 0 && (
                        <div className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs space-y-1">
                          <p className="font-medium text-amber-300">Conflicting Source(s):</p>
                          {claim.conflictingClaims.map((cf, idx) => (
                            <p key={idx} className="text-amber-200/90">
                              {cf.claim} —{' '}
                              <a
                                href={cf.sourceUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline text-amber-300"
                              >
                                {cf.sourceTitle}
                              </a>
                              {cf.publishedAt ? ` (${cf.publishedAt.slice(0, 10)})` : ''}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}

          {/* Sources Consulted */}
          <section className="rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-6 space-y-3">
            <h2 className="text-lg font-medium text-zinc-100">Sources Consulted</h2>
            {structured.sources.length === 0 ? (
              <p className="text-sm text-zinc-500">No sources retrieved.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {structured.sources.map((src, idx) => (
                  <li
                    key={src.url}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-800/70 bg-zinc-950/60 px-3.5 py-2.5"
                  >
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-indigo-400 hover:underline font-medium"
                    >
                      <span>{idx + 1}.</span>
                      <span>{src.title}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <span className="text-zinc-500">
                      {src.sourceType}
                      {src.publishedAt ? ` · ${src.publishedAt.slice(0, 10)}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* Evidence Drawer/Modal */}
      {evidenceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-zinc-950 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-zinc-100">Source Evidence & Verification</h3>
              <button
                onClick={() => setEvidenceModal(null)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-zinc-400">Claim:</span>
                <p className="mt-1 text-sm text-zinc-100">{evidenceModal.claim}</p>
              </div>
              <div>
                <span className="text-zinc-400">Extracted Supporting Quote:</span>
                <blockquote className="mt-1 rounded-lg border border-zinc-800 bg-zinc-900 p-3 text-zinc-200 italic">
                  "{evidenceModal.evidenceText}"
                </blockquote>
              </div>
              {evidenceModal.verificationNotes && (
                <div>
                  <span className="text-zinc-400">Verifier Notes:</span>
                  <p className="mt-1 text-zinc-300">{evidenceModal.verificationNotes}</p>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                <a
                  href={evidenceModal.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
                >
                  Open Source Page <ExternalLink className="h-3 w-3" />
                </a>
                <span className="text-zinc-500">
                  Retrieved: {new Date(evidenceModal.retrievedAt).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryTile({
  label,
  value,
  color = 'text-zinc-100',
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-zinc-800/80 bg-zinc-900/50 p-3.5">
      <div className="text-[11px] text-zinc-400">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}
