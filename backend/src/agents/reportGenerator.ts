import type {
  IdentifiedCompany,
  ReportClaimCitation,
  ReportSectionContent,
  ReportSectionName,
  StructuredResearchReport,
  UsageMetrics,
} from '../types/index.js';
import type { VerifiedClaim } from '../verification/claimVerifier.js';

const ALL_SECTIONS: ReportSectionName[] = [
  'Company overview',
  'Products and services',
  'Business model and customers',
  'Founders and leadership',
  'Funding and financials',
  'Recent news',
  'Competitors',
  'Risks or red flags',
];

export interface SourceSummaryInput {
  url: string;
  title: string;
  domain: string;
  publishedAt: string | null;
  retrievedAt: Date;
  sourceType: string;
  fetchStatus: string;
}

export function generateStructuredAndMarkdownReport(params: {
  runId: string;
  company: IdentifiedCompany;
  claims: VerifiedClaim[];
  sources: SourceSummaryInput[];
  usage: UsageMetrics;
  reportStatus: 'COMPLETE' | 'PARTIAL';
  partialReason?: string;
}): { structuredReport: StructuredResearchReport; markdown: string } {
  const { runId, company, claims, sources, usage, reportStatus, partialReason } = params;
  const generatedAt = new Date().toISOString();

  const claimById = new Map(claims.map((c) => [c.claimId, c]));

  // Only include non-REJECTED claims in the final report sections
  const reportableClaims = claims.filter((c) => c.verificationStatus !== 'REJECTED');

  const sections: ReportSectionContent[] = ALL_SECTIONS.map((sectionName) => {
    const sectionClaims = reportableClaims.filter((c) => c.section === sectionName);

    const mappedClaims: ReportClaimCitation[] = sectionClaims.map((c) => {
      const conflicts = (c.conflictsWithClaimIds || [])
        .map((id) => claimById.get(id))
        .filter((other): other is VerifiedClaim => Boolean(other))
        .map((other) => ({
          claim: other.claim,
          sourceUrl: other.sourceUrl,
          sourceTitle: other.sourceTitle,
          publishedAt: other.publishedAt,
        }));

      return {
        claimId: c.claimId,
        claim: c.claim,
        status: c.verificationStatus,
        sourceUrl: c.sourceUrl,
        sourceTitle: c.sourceTitle,
        evidenceText: c.evidenceText,
        publishedAt: c.publishedAt,
        retrievedAt: c.retrievedAt,
        verificationNotes: c.verificationReason,
        conflictingClaims: conflicts.length > 0 ? conflicts : undefined,
      };
    });

    const verifiedCount = mappedClaims.filter((c) => c.status === 'VERIFIED').length;
    const conflictingCount = mappedClaims.filter((c) => c.status === 'CONFLICTING').length;
    const unverifiedCount = mappedClaims.filter((c) => c.status === 'UNVERIFIED').length;

    let availability: ReportSectionContent['availability'] = 'NOT_PUBLICLY_AVAILABLE';
    let summary = 'No verified public information was retrieved for this section.';

    if (mappedClaims.length > 0) {
      availability = verifiedCount > 0 ? 'AVAILABLE' : 'PARTIAL';
      summary = `${verifiedCount} verified, ${conflictingCount} conflicting, and ${unverifiedCount} unverified claims extracted from retrieved sources.`;
    }

    return {
      section: sectionName,
      summary,
      availability,
      claims: mappedClaims,
    };
  });

  const successfulSources = sources.filter((s) => s.fetchStatus === 'SUCCESS');

  const verificationSummary = {
    totalClaims: claims.length,
    verified: claims.filter((c) => c.verificationStatus === 'VERIFIED').length,
    conflicting: claims.filter((c) => c.verificationStatus === 'CONFLICTING').length,
    unverified: claims.filter((c) => c.verificationStatus === 'UNVERIFIED').length,
    rejected: claims.filter((c) => c.verificationStatus === 'REJECTED').length,
  };

  const structuredReport: StructuredResearchReport = {
    schemaVersion: '1.0.0',
    runId,
    generatedAt,
    reportStatus,
    partialReason,
    company,
    sections,
    sources: successfulSources.map((s) => ({
      url: s.url,
      title: s.title,
      domain: s.domain,
      publishedAt: s.publishedAt,
      retrievedAt: s.retrievedAt.toISOString(),
      sourceType: s.sourceType,
    })),
    verificationSummary,
    usage,
  };

  const markdown = renderMarkdownReport(structuredReport);
  return { structuredReport, markdown };
}

export function renderMarkdownReport(report: StructuredResearchReport): string {
  const lines: string[] = [];

  lines.push(`# Company Research Brief: ${report.company.officialName}`);
  lines.push('');
  if (report.reportStatus === 'PARTIAL') {
    lines.push(
      `> **PARTIAL REPORT**: ${report.partialReason || 'Execution limits were reached before all research tasks completed.'}`
    );
    lines.push('');
  }

  lines.push(`- **Website**: ${report.company.website || 'Not available'}`);
  if (report.company.country) lines.push(`- **Country**: ${report.company.country}`);
  if (report.company.industry) lines.push(`- **Industry**: ${report.company.industry}`);
  lines.push(`- **Generated At**: ${report.generatedAt}`);
  lines.push(`- **Run ID**: \`${report.runId}\``);
  lines.push(
    `- **Verification Summary**: ${report.verificationSummary.verified} Verified | ${report.verificationSummary.conflicting} Conflicting | ${report.verificationSummary.unverified} Unverified | ${report.verificationSummary.rejected} Rejected`
  );
  lines.push('');

  for (const sec of report.sections) {
    lines.push(`## ${sec.section}`);
    lines.push('');
    if (sec.availability === 'NOT_PUBLICLY_AVAILABLE' || sec.claims.length === 0) {
      lines.push('*Information not publicly available or could not be verified from retrieved sources.*');
      lines.push('');
      continue;
    }

    for (const c of sec.claims) {
      const badge =
        c.status === 'VERIFIED'
          ? '[VERIFIED]'
          : c.status === 'CONFLICTING'
            ? '[CONFLICTING]'
            : '[UNVERIFIED]';
      const dateStr = c.publishedAt ? ` (${c.publishedAt.slice(0, 10)})` : '';
      lines.push(`- **${badge}** ${c.claim} — [${c.sourceTitle}](${c.sourceUrl})${dateStr}`);

      if (c.conflictingClaims && c.conflictingClaims.length > 0) {
        for (const conflict of c.conflictingClaims) {
          const cDate = conflict.publishedAt ? ` (${conflict.publishedAt.slice(0, 10)})` : '';
          lines.push(
            `  - *Conflicting source*: ${conflict.claim} — [${conflict.sourceTitle}](${conflict.sourceUrl})${cDate}`
          );
        }
      }
    }
    lines.push('');
  }

  lines.push('## Sources Consulted');
  lines.push('');
  if (report.sources.length === 0) {
    lines.push('No sources were successfully retrieved.');
  } else {
    report.sources.forEach((s, idx) => {
      const pub = s.publishedAt ? ` | Published: ${s.publishedAt.slice(0, 10)}` : '';
      lines.push(`${idx + 1}. [${s.title}](${s.url}) (${s.sourceType}${pub})`);
    });
  }
  lines.push('');

  return lines.join('\n');
}
