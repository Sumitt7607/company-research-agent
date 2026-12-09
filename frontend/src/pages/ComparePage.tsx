import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  GitCompare,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import type { ResearchReportResponse } from '../types';

function verificationPct(report: ResearchReportResponse): number {
  const vs = report.structuredReport.verificationSummary;
  const denom = Math.max(1, vs.totalClaims - vs.rejected);
  return Math.round((vs.verified / denom) * 100);
}

export function ComparePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [runIdA, setRunIdA] = useState<string>(searchParams.get('a') ?? '');
  const [runIdB, setRunIdB] = useState<string>(searchParams.get('b') ?? '');

  const { data: history, isLoading: historyLoading } = useQuery({
    queryKey: ['research-runs'],
    queryFn: api.listResearch,
  });

  const eligibleRuns = (history?.runs ?? []).filter(
    (r) => r.status === 'COMPLETED' || r.status === 'PARTIAL'
  );

  useEffect(() => {
    if (eligibleRuns.length === 0) return;
    if (!runIdA) {
      setRunIdA(eligibleRuns[0].runId);
    }
    if (!runIdB && eligibleRuns.length > 1) {
      const second = eligibleRuns.find((r) => r.runId !== (runIdA || eligibleRuns[0].runId));
      if (second) setRunIdB(second.runId);
    }
  }, [eligibleRuns, runIdA, runIdB]);

  useEffect(() => {
    const next = new URLSearchParams();
    if (runIdA) next.set('a', runIdA);
    if (runIdB) next.set('b', runIdB);
    setSearchParams(next, { replace: true });
  }, [runIdA, runIdB, setSearchParams]);

  const { data: reportA, isLoading: loadingA } = useQuery({
    queryKey: ['research-report', runIdA],
    queryFn: () => api.getResearchReport(runIdA),
    enabled: Boolean(runIdA),
  });

  const { data: reportB, isLoading: loadingB } = useQuery({
    queryKey: ['research-report', runIdB],
    queryFn: () => api.getResearchReport(runIdB),
    enabled: Boolean(runIdB),
  });

  if (historyLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-slate-300 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading researched companies...
      </div>
    );
  }

  if (eligibleRuns.length < 2) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
          <GitCompare className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-white">
          Compare Companies Side-by-Side
        </h1>
        <p className="text-sm text-slate-300">
          You need at least 2 completed or partial company research runs to compare them.
          Currently you have {eligibleRuns.length}.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Research Another Company <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  const sections = reportA?.structuredReport.sections ?? reportB?.structuredReport.sections ?? [];

  const maxSectionClaims = Math.max(
    1,
    ...sections.map((sec) => {
      const aCount =
        reportA?.structuredReport.sections
          .find((s) => s.section === sec.section)
          ?.claims.filter((c) => c.status === 'VERIFIED').length ?? 0;
      const bCount =
        reportB?.structuredReport.sections
          .find((s) => s.section === sec.section)
          ?.claims.filter((c) => c.status === 'VERIFIED').length ?? 0;
      return Math.max(aCount, bCount);
    })
  );

  return (
    <div className="space-y-6">
      {/* Header & Selectors */}
      <div className="flex flex-col gap-2">
        <div className="inline-flex w-fit items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
          <Sparkles className="h-3 w-3" />
          Competitive Intelligence Comparison
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-white drop-shadow-xs">
          Compare Researched Companies
        </h1>
        <p className="text-sm text-slate-300">
          Compare verified claims, evidence density, business models, leadership, and financials side-by-side.
        </p>
      </div>

      {/* Company Pickers */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-indigo-500/30 bg-slate-900/70 backdrop-blur-xl p-4 space-y-2">
          <label className="block text-xs font-medium text-indigo-300">
            Company A
          </label>
          <select
            value={runIdA}
            onChange={(e) => setRunIdA(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            {eligibleRuns.map((r) => (
              <option key={r.runId} value={r.runId}>
                {r.identifiedCompany?.officialName || r.input.companyName} ({r.status})
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-xl border border-emerald-500/30 bg-slate-900/70 backdrop-blur-xl p-4 space-y-2">
          <label className="block text-xs font-medium text-emerald-300">
            Company B
          </label>
          <select
            value={runIdB}
            onChange={(e) => setRunIdB(e.target.value)}
            className="w-full rounded-lg border border-white/10 bg-slate-950/65 px-3 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
          >
            {eligibleRuns.map((r) => (
              <option key={r.runId} value={r.runId}>
                {r.identifiedCompany?.officialName || r.input.companyName} ({r.status})
              </option>
            ))}
          </select>
        </div>
      </div>

      {(loadingA || loadingB) && (
        <div className="flex items-center justify-center py-12 text-slate-300 gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          Loading comparison reports...
        </div>
      )}

      {reportA && reportB && (
        <>
          {/* Side-by-Side Scorecards */}
          <div className="grid gap-4 md:grid-cols-2">
            <CompanyScorecard report={reportA} accent="indigo" />
            <CompanyScorecard report={reportB} accent="emerald" />
          </div>

          {/* Section Evidence Comparison Chart */}
          <div className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-medium text-white">
                Verified Evidence Depth by Section
              </h2>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                  {reportA.structuredReport.company.officialName}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-200">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  {reportB.structuredReport.company.officialName}
                </span>
              </div>
            </div>

            <div className="space-y-3.5">
              {sections.map((sec) => {
                const countA =
                  reportA.structuredReport.sections
                    .find((s) => s.section === sec.section)
                    ?.claims.filter((c) => c.status === 'VERIFIED').length ?? 0;
                const countB =
                  reportB.structuredReport.sections
                    .find((s) => s.section === sec.section)
                    ?.claims.filter((c) => c.status === 'VERIFIED').length ?? 0;

                return (
                  <div key={sec.section} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-200 font-medium">{sec.section}</span>
                      <span className="font-mono text-slate-300">
                        {countA} vs {countB} verified
                      </span>
                    </div>
                    <div className="space-y-1">
                      <div className="h-2 w-full rounded-full bg-slate-950/65 overflow-hidden">
                        <div
                          style={{ width: `${(countA / maxSectionClaims) * 100}%` }}
                          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                        />
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-950/65 overflow-hidden">
                        <div
                          style={{ width: `${(countB / maxSectionClaims) * 100}%` }}
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section-by-Section Intelligence Matrix */}
          <div className="space-y-5">
            {sections.map((sec) => {
              const secA = reportA.structuredReport.sections.find(
                (s) => s.section === sec.section
              );
              const secB = reportB.structuredReport.sections.find(
                (s) => s.section === sec.section
              );

              return (
                <section
                  key={sec.section}
                  className="rounded-xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-5 space-y-4"
                >
                  <h3 className="text-base font-medium text-white border-b border-white/10 pb-2.5">
                    {sec.section}
                  </h3>

                  <div className="grid gap-4 md:grid-cols-2">
                    <SectionColumn
                      companyName={reportA.structuredReport.company.officialName}
                      claims={secA?.claims ?? []}
                      accent="indigo"
                    />
                    <SectionColumn
                      companyName={reportB.structuredReport.company.officialName}
                      claims={secB?.claims ?? []}
                      accent="emerald"
                    />
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function CompanyScorecard({
  report,
  accent,
}: {
  report: ResearchReportResponse;
  accent: 'indigo' | 'emerald';
}) {
  const s = report.structuredReport;
  const pct = verificationPct(report);
  const borderClass =
    accent === 'indigo' ? 'border-indigo-500/30' : 'border-emerald-500/30';
  const badgeClass =
    accent === 'indigo'
      ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';

  return (
    <div className={`rounded-xl border ${borderClass} bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 p-5 space-y-3`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            to={`/research/${report.runId}/report`}
            className="text-lg font-semibold text-white hover:underline"
          >
            {s.company.officialName}
          </Link>
          <p className="text-xs text-slate-300 mt-0.5">
            {[s.company.industry, s.company.country].filter(Boolean).join(' · ') || 'Company Profile'}
          </p>
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}>
          {pct}% Verified
        </span>
      </div>

      {s.company.description && (
        <p className="text-xs leading-relaxed text-slate-200 line-clamp-3">
          {s.company.description}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 text-xs">
        <div>
          <span className="text-slate-400 block">Verified Claims</span>
          <span className="font-semibold text-white">
            {s.verificationSummary.verified} / {s.verificationSummary.totalClaims}
          </span>
        </div>
        <div>
          <span className="text-slate-400 block">Sources</span>
          <span className="font-semibold text-white">{s.sources.length}</span>
        </div>
        <div>
          <span className="text-slate-400 block">Runtime</span>
          <span className="font-semibold text-white">
            {(s.usage.elapsedMs / 1000).toFixed(1)}s
          </span>
        </div>
      </div>
    </div>
  );
}

function SectionColumn({
  companyName,
  claims,
  accent,
}: {
  companyName: string;
  claims: ResearchReportResponse['structuredReport']['sections'][number]['claims'];
  accent: 'indigo' | 'emerald';
}) {
  const verified = claims.filter((c) => c.status === 'VERIFIED');
  const display = (verified.length > 0 ? verified : claims).slice(0, 4);
  const labelColor = accent === 'indigo' ? 'text-indigo-300' : 'text-emerald-300';

  return (
    <div className="rounded-lg border border-white/10 bg-slate-950/65 p-4 space-y-2.5">
      <p className={`text-xs font-semibold uppercase tracking-wider ${labelColor}`}>
        {companyName}
      </p>
      {display.length === 0 ? (
        <p className="text-xs italic text-slate-400">No verified information available.</p>
      ) : (
        <ul className="space-y-2 text-xs text-slate-100">
          {display.map((c) => (
            <li key={c.claimId} className="flex items-start gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="leading-relaxed">{c.claim}</p>
                <a
                  href={c.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-indigo-300"
                >
                  {c.sourceTitle} <ExternalLink className="h-2.5 w-2.5" />
                </a>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
