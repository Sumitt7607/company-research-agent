import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  Building2,
  Check,
  Clock,
  Code,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Filter,
  GitBranch,
  GitCompare,
  Globe,
  Loader2,
  Printer,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { ClaimStatusBadge } from '../components/StatusBadge';
import {
  ClaimVerificationDonut,
  SectionCoverageChart,
  SourceDistributionChart,
  TrustScoreGauge,
} from '../components/ReportCharts';
import type { ClaimVerificationStatus, ReportClaimCitation } from '../types';

type ViewMode = 'structured' | 'markdown' | 'json';
type ClaimFilter = 'ALL' | ClaimVerificationStatus;

export function ReportPage() {
  const { id: runId } = useParams<{ id: string }>();
  const [viewMode, setViewMode] = useState<ViewMode>('structured');
  const [claimFilter, setClaimFilter] = useState<ClaimFilter>('ALL');
  const [copied, setCopied] = useState(false);
  const [evidenceModal, setEvidenceModal] = useState<ReportClaimCitation | null>(null);

  const { data: report, isLoading, error } = useQuery({
    queryKey: ['research-report', runId],
    queryFn: () => api.getResearchReport(runId!),
    enabled: Boolean(runId),
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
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
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-3xl font-bold text-white drop-shadow-xs">
              {structured.company.officialName}
            </h1>
            <span
              className={`rounded-md border px-2 py-0.5 text-xs font-medium ${
                report.reportStatus === 'COMPLETE'
                  ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/40 bg-amber-500/20 text-amber-200'
              }`}
            >
              {report.reportStatus}
            </span>
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-300">
            {structured.company.website && (
              <a
                href={structured.company.website}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-indigo-300 hover:underline"
              >
                {structured.company.website} <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {structured.company.country && <span>· {structured.company.country}</span>}
            {structured.company.industry && <span>· {structured.company.industry}</span>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-white/10 bg-slate-900/70 backdrop-blur-xl p-0.5 text-xs">
            <button
              onClick={() => setViewMode('structured')}
              className={`rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'structured'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              Structured
            </button>
            <button
              onClick={() => setViewMode('markdown')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'markdown'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <FileText className="h-3 w-3" /> Markdown
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-medium ${
                viewMode === 'json'
                  ? 'bg-white/10 text-white'
                  : 'text-slate-300 hover:text-slate-100'
              }`}
            >
              <Code className="h-3 w-3" /> JSON
            </button>
          </div>

          <button
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            onClick={() => handleDownload('md')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" /> .MD
          </button>

          <button
            onClick={() => handleDownload('json')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10"
          >
            <Download className="h-3.5 w-3.5" /> .JSON
          </button>

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-900/70 backdrop-blur-xl px-3 py-1.5 text-xs text-slate-100 hover:bg-white/10"
          >
            <Printer className="h-3.5 w-3.5" /> PDF
          </button>

          <Link
            to={`/compare?a=${encodeURIComponent(runId!)}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/25"
          >
            <GitCompare className="h-3.5 w-3.5" /> Compare
          </Link>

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
            <p className="mt-0.5 text-amber-200">
              {structured.partialReason ||
                'Execution limits were reached before all sections could be completed.'}
            </p>
          </div>
        </div>
      )}

      {/* Executive Profile Hero */}
      <div className="rounded-2xl border border-indigo-400/25 bg-gradient-to-br from-slate-900/85 via-indigo-950/60 to-emerald-950/40 backdrop-blur-xl shadow-xl shadow-black/30 p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-medium text-indigo-300">
              <Sparkles className="h-3 w-3" />
              Executive Intelligence Brief
            </div>
            <p className="text-sm leading-relaxed text-slate-100">
              {structured.company.description ||
                `Verified corporate intelligence brief for ${structured.company.officialName}, compiled from ${structured.sources.length} retrieved sources across ${structured.sections.length} research dimensions.`}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {(structured.usage.elapsedMs / 1000).toFixed(1)}s runtime
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Search className="h-3.5 w-3.5 text-slate-400" />
                {structured.usage.searchCalls} search queries
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Globe className="h-3.5 w-3.5 text-slate-400" />
                {structured.usage.pagesRetrieved} pages analyzed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-slate-400" />
                Est. cost ${structured.usage.estimatedCost.toFixed(4)}
              </span>
            </div>
          </div>

          <TrustScoreGauge
            verified={structured.verificationSummary.verified}
            total={Math.max(
              1,
              structured.verificationSummary.totalClaims -
                structured.verificationSummary.rejected
            )}
          />
        </div>
      </div>

      {/* Verification Summary Bar */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <SummaryTile label="Total Extracted" value={structured.verificationSummary.totalClaims} />
        <SummaryTile label="Verified" value={structured.verificationSummary.verified} color="text-emerald-400" />
        <SummaryTile label="Conflicting" value={structured.verificationSummary.conflicting} color="text-amber-400" />
        <SummaryTile label="Unverified" value={structured.verificationSummary.unverified} color="text-slate-200" />
        <SummaryTile label="Rejected (Excluded)" value={structured.verificationSummary.rejected} color="text-rose-400" />
      </div>

      {/* Interactive Visual Analytics */}
      <div className="grid gap-4 lg:grid-cols-3">
        <ClaimVerificationDonut summary={structured.verificationSummary} />
        <SectionCoverageChart sections={structured.sections} />
        <SourceDistributionChart sources={structured.sources} />
      </div>

      {/* View Modes */}
      {viewMode === 'markdown' ? (
        <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-slate-900/70 backdrop-blur-xl p-6 text-xs leading-relaxed text-slate-100 font-mono overflow-x-auto">
          {report.markdown}
        </pre>
      ) : viewMode === 'json' ? (
        <pre className="whitespace-pre-wrap rounded-xl border border-white/10 bg-slate-900/70 backdrop-blur-xl p-6 text-xs leading-relaxed text-indigo-300 font-mono overflow-x-auto">
          {JSON.stringify(structured, null, 2)}
        </pre>
      ) : (
        <div className="space-y-6">
          {/* Section Jump & Claim Filter Toolbar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 px-4 py-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {structured.sections.map((sec) => (
                <a
                  key={sec.section}
                  href={`#sec-${sec.section.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                  className="rounded-md border border-white/10 bg-slate-950/65 px-2.5 py-1 text-xs text-slate-200 hover:border-indigo-500/40 hover:text-indigo-300 transition-colors"
                >
                  {sec.section}
                </a>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              {(['ALL', 'VERIFIED', 'CONFLICTING', 'UNVERIFIED'] as ClaimFilter[]).map(
                (status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setClaimFilter(status)}
                    className={`rounded-md px-2 py-1 font-medium transition-colors ${
                      claimFilter === status
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-950/65 text-slate-300 hover:text-slate-100'
                    }`}
                  >
                    {status === 'ALL' ? 'All' : status.charAt(0) + status.slice(1).toLowerCase()}
                  </button>
                )
              )}
            </div>
          </div>

          {structured.sections.map((sec) => {
            const filteredClaims =
              claimFilter === 'ALL'
                ? sec.claims
                : sec.claims.filter((c) => c.status === claimFilter);
            const verifiedProse = sec.claims
              .filter((c) => c.status === 'VERIFIED')
              .slice(0, 3)
              .map((c) => c.claim.replace(/\.$/, ''))
              .join('. ');

            return (
              <section
                id={`sec-${sec.section.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                key={sec.section}
                className="rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-6 space-y-4 scroll-mt-20"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <h2 className="text-lg font-medium text-white">{sec.section}</h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        sec.availability === 'AVAILABLE'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : sec.availability === 'PARTIAL'
                            ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                            : 'border-white/15 bg-white/10 text-slate-300'
                      }`}
                    >
                      {sec.availability.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <span className="text-xs text-slate-300">{sec.summary}</span>
                </div>

                {sec.section === 'Company overview' && (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-white/10 bg-slate-950/65 p-3">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        Official Name
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-white truncate">
                        {structured.company.officialName}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/65 p-3">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        Website
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-indigo-400 truncate">
                        {structured.company.website ? (
                          <a
                            href={structured.company.website}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:underline"
                          >
                            {structured.company.website.replace(/^https?:\/\/(www\.)?/, '')}
                          </a>
                        ) : (
                          '—'
                        )}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/65 p-3">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        Country / HQ
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-white truncate">
                        {structured.company.country || 'Not specified'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/10 bg-slate-950/65 p-3">
                      <span className="text-[10px] uppercase tracking-wider text-slate-400">
                        Industry / Sector
                      </span>
                      <p className="mt-0.5 text-sm font-medium text-white truncate">
                        {structured.company.industry || 'General'}
                      </p>
                    </div>
                  </div>
                )}

                {verifiedProse && (
                  <div className="rounded-lg border border-indigo-500/20 bg-indigo-500/5 px-4 py-3 text-sm leading-relaxed text-slate-100 space-y-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400 block">
                      Key Synthesis
                    </span>
                    <p>{verifiedProse}.</p>
                    {sec.section === 'Company overview' &&
                      sec.claims.filter((c) => c.status === 'VERIFIED').length > 1 && (
                        <ul className="pt-1 space-y-1.5 border-t border-indigo-500/15 text-xs text-slate-200">
                          {sec.claims
                            .filter((c) => c.status === 'VERIFIED')
                            .slice(0, 4)
                            .map((c) => (
                              <li key={c.claimId} className="flex items-start gap-2">
                                <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                                <span>{c.claim}</span>
                              </li>
                            ))}
                        </ul>
                      )}
                  </div>
                )}

                {sec.availability === 'NOT_PUBLICLY_AVAILABLE' || sec.claims.length === 0 ? (
                  <p className="text-sm italic text-slate-400">
                    Information not publicly available or could not be verified from retrieved sources.
                  </p>
                ) : filteredClaims.length === 0 ? (
                  <p className="text-xs italic text-slate-400">
                    No claims match the selected filter ({claimFilter}).
                  </p>
                ) : (
                  <div className="space-y-3">
                    {filteredClaims.map((claim) => (
                      <div
                        key={claim.claimId}
                        className="rounded-lg border border-white/10 bg-slate-950/65 p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm text-white leading-relaxed">{claim.claim}</p>
                          <ClaimStatusBadge status={claim.status} />
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-300">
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
                            className="no-print inline-flex items-center gap-1 text-xs text-slate-200 hover:text-indigo-300"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Evidence
                          </button>
                        </div>

                        {claim.conflictingClaims && claim.conflictingClaims.length > 0 && (
                          <div className="mt-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs space-y-1">
                            <p className="font-medium text-amber-300">Conflicting Source(s):</p>
                            {claim.conflictingClaims.map((cf, idx) => (
                              <p key={idx} className="text-amber-200">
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
            );
          })}

          {/* Sources Consulted */}
          <section className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-6 space-y-3">
            <h2 className="text-lg font-medium text-white">Sources Consulted</h2>
            {structured.sources.length === 0 ? (
              <p className="text-sm text-slate-400">No sources retrieved.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {structured.sources.map((src, idx) => (
                  <li
                    key={src.url}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-slate-950/65 px-3.5 py-2.5"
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
                    <span className="text-slate-400">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-2xl rounded-xl border border-white/10 bg-slate-950/65 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Source Evidence & Verification</h3>
              <button
                onClick={() => setEvidenceModal(null)}
                className="rounded-md p-1 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-300">Claim:</span>
                <p className="mt-1 text-sm text-white">{evidenceModal.claim}</p>
              </div>
              <div>
                <span className="text-slate-300">Extracted Supporting Quote:</span>
                <blockquote className="mt-1 rounded-lg border border-white/10 bg-slate-900/70 backdrop-blur-xl p-3 text-slate-100 italic">
                  "{evidenceModal.evidenceText}"
                </blockquote>
              </div>
              {evidenceModal.verificationNotes && (
                <div>
                  <span className="text-slate-300">Verifier Notes:</span>
                  <p className="mt-1 text-slate-200">{evidenceModal.verificationNotes}</p>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <a
                  href={evidenceModal.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-indigo-400 hover:underline"
                >
                  Open Source Page <ExternalLink className="h-3 w-3" />
                </a>
                <span className="text-slate-400">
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
  color = 'text-white',
}: {
  label: string;
  value: number;
  color?: string;
}) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-lg shadow-black/25 hover:shadow-md transition-shadow p-3.5">
      <div className="text-[11px] text-slate-300">{label}</div>
      <div className={`mt-1 text-xl font-semibold ${color}`}>{value}</div>
    </div>
  );
}
