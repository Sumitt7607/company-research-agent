import { useState } from 'react';
import type { StructuredResearchReport } from '../types';

export function TrustScoreGauge({
  verified,
  total,
}: {
  verified: number;
  total: number;
}) {
  const pct = total > 0 ? Math.round((verified / total) * 100) : 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;

  const strokeColor =
    pct >= 75 ? '#10b981' : pct >= 45 ? '#f59e0b' : '#f43f5e';
  const labelText =
    pct >= 75 ? 'High Confidence' : pct >= 45 ? 'Moderate' : 'Low Coverage';

  return (
    <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-slate-950/65 px-4 py-3">
      <div className="relative h-22 w-22 shrink-0 flex items-center justify-center">
        <svg className="h-22 w-22 -rotate-90" viewBox="0 0 96 96">
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="8"
          />
          <circle
            cx="48"
            cy="48"
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold text-white">{pct}%</span>
        </div>
      </div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-300">
          Verification Score
        </p>
        <p className="text-sm font-semibold text-white mt-0.5">{labelText}</p>
        <p className="text-xs text-slate-400 mt-0.5">
          {verified} of {total} claims verified
        </p>
      </div>
    </div>
  );
}

export function ClaimVerificationDonut({
  summary,
}: {
  summary: StructuredResearchReport['verificationSummary'];
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  const segments = [
    { key: 'Verified', value: summary.verified, color: '#10b981', text: 'text-emerald-400' },
    { key: 'Conflicting', value: summary.conflicting, color: '#f59e0b', text: 'text-amber-400' },
    { key: 'Unverified', value: summary.unverified, color: '#71717a', text: 'text-slate-200' },
    { key: 'Rejected', value: summary.rejected, color: '#f43f5e', text: 'text-rose-400' },
  ];

  const total = Math.max(
    1,
    segments.reduce((acc, s) => acc + s.value, 0)
  );

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const activeSegment = segments.find((s) => s.key === hovered);

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 hover:shadow-md transition-shadow p-5 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-white">Claim Verification Breakdown</h3>
        <span className="text-xs text-slate-400">{summary.totalClaims} total</span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
        <div className="relative h-36 w-36 shrink-0 flex items-center justify-center">
          <svg className="h-36 w-36 -rotate-90" viewBox="0 0 140 140">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="18"
            />
            {segments.map((seg) => {
              if (seg.value === 0) return null;
              const segLen = (seg.value / total) * circumference;
              const dashOffset = -cumulative;
              cumulative += segLen;
              const isActive = hovered === seg.key;

              return (
                <circle
                  key={seg.key}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? 22 : 18}
                  strokeDasharray={`${segLen} ${circumference - segLen}`}
                  strokeDashoffset={dashOffset}
                  onMouseEnter={() => setHovered(seg.key)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-all duration-200"
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="text-xl font-bold text-white">
              {activeSegment ? activeSegment.value : summary.totalClaims}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-300">
              {activeSegment ? activeSegment.key : 'Claims'}
            </span>
          </div>
        </div>

        <div className="w-full space-y-2">
          {segments.map((seg) => {
            const pct =
              summary.totalClaims > 0
                ? Math.round((seg.value / summary.totalClaims) * 100)
                : 0;
            return (
              <div
                key={seg.key}
                onMouseEnter={() => setHovered(seg.key)}
                onMouseLeave={() => setHovered(null)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-default ${
                  hovered === seg.key ? 'bg-white/10' : 'bg-slate-950/65/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="text-slate-200">{seg.key}</span>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className={`font-semibold ${seg.text}`}>{seg.value}</span>
                  <span className="text-slate-400 w-9 text-right">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function SectionCoverageChart({
  sections,
}: {
  sections: StructuredResearchReport['sections'];
}) {
  const rows = sections.map((sec) => {
    const verified = sec.claims.filter((c) => c.status === 'VERIFIED').length;
    const conflicting = sec.claims.filter((c) => c.status === 'CONFLICTING').length;
    const unverified = sec.claims.filter((c) => c.status === 'UNVERIFIED').length;
    const total = verified + conflicting + unverified;
    return {
      section: sec.section,
      availability: sec.availability,
      verified,
      conflicting,
      unverified,
      total,
    };
  });

  const maxClaims = Math.max(1, ...rows.map((r) => r.total));

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 hover:shadow-md transition-shadow p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white">Section Evidence Density</h3>
        <span className="text-xs text-slate-400">
          {rows.filter((r) => r.total > 0).length}/{rows.length} sections covered
        </span>
      </div>

      <div className="space-y-3">
        {rows.map((row) => {
          const vPct = (row.verified / maxClaims) * 100;
          const cPct = (row.conflicting / maxClaims) * 100;
          const uPct = (row.unverified / maxClaims) * 100;

          return (
            <div key={row.section} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-200 truncate pr-2">{row.section}</span>
                <span className="font-mono text-slate-300 shrink-0">
                  {row.total} {row.total === 1 ? 'claim' : 'claims'}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-950/65 border border-white/10 overflow-hidden flex">
                {vPct > 0 && (
                  <div
                    style={{ width: `${vPct}%` }}
                    className="h-full bg-emerald-500 transition-all duration-500"
                    title={`Verified: ${row.verified}`}
                  />
                )}
                {cPct > 0 && (
                  <div
                    style={{ width: `${cPct}%` }}
                    className="h-full bg-amber-500 transition-all duration-500"
                    title={`Conflicting: ${row.conflicting}`}
                  />
                )}
                {uPct > 0 && (
                  <div
                    style={{ width: `${uPct}%` }}
                    className="h-full bg-zinc-500 transition-all duration-500"
                    title={`Unverified: ${row.unverified}`}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SourceDistributionChart({
  sources,
}: {
  sources: StructuredResearchReport['sources'];
}) {
  const counts = new Map<string, number>();
  for (const s of sources) {
    const type = (s.sourceType || 'other').toLowerCase();
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }

  const entries = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const maxCount = Math.max(1, ...entries.map((e) => e[1]));

  const barColors: Record<string, string> = {
    official: 'bg-indigo-500',
    news: 'bg-sky-500',
    financial: 'bg-emerald-500',
    regulatory: 'bg-purple-500',
    blog: 'bg-amber-500',
    social: 'bg-pink-500',
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/75 backdrop-blur-xl shadow-xl shadow-black/25 hover:shadow-md transition-shadow p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white">Source Intelligence Mix</h3>
        <span className="text-xs text-slate-400">{sources.length} sources</span>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-slate-400 py-8 text-center">No source breakdown available.</p>
      ) : (
        <div className="space-y-3">
          {entries.map(([type, count]) => {
            const widthPct = Math.round((count / maxCount) * 100);
            const colorClass = barColors[type] ?? 'bg-zinc-400';
            return (
              <div key={type} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="capitalize text-slate-200">{type}</span>
                  <span className="font-mono text-slate-300">{count}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-950/65 border border-white/10 overflow-hidden">
                  <div
                    style={{ width: `${widthPct}%` }}
                    className={`h-full rounded-full ${colorClass} transition-all duration-500`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
