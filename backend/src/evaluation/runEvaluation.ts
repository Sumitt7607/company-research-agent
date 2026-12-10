import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../database/connection.js';
import { getProviderStatus, getRuntimeSettings } from '../config/env.js';
import { createResearchRun, executeResearchRun } from '../services/researchEngine.js';
import { ResearchRunModel } from '../models/ResearchRun.js';
import { ClaimModel } from '../models/Claim.js';
import { ResearchReportModel } from '../models/ResearchReport.js';
import { EvaluationResultModel, type IEvaluationCaseResult } from '../models/EvaluationResult.js';

interface EvalCase {
  caseId: string;
  companyName: string;
  website?: string;
  country?: string;
  category: string;
  expectedOutcome: 'COMPLETED' | 'NEEDS_DISAMBIGUATION' | 'NOT_FOUND';
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const status = getProviderStatus();
  const aiReady =
    (status.ai.activeProvider === 'openai' && status.ai.openaiConfigured) ||
    (status.ai.activeProvider === 'gemini' && status.ai.geminiConfigured);
  const searchReady =
    (status.search.activeProvider === 'tavily' && status.search.tavilyConfigured) ||
    (status.search.activeProvider === 'serper' && status.search.serperConfigured);

  if (!status.database.configured) {
    console.error('[Eval] ERROR: MONGODB_URI is not configured. Cannot persist evaluation results.');
    process.exit(1);
  }
  if (!aiReady || !searchReady) {
    console.error(
      '[Eval] ERROR: Active AI or Search provider API key is missing. Configure .env before running evaluation.'
    );
    process.exit(1);
  }

  const connected = await connectDatabase();
  if (!connected) {
    console.error('[Eval] ERROR: Failed to connect to MongoDB.');
    process.exit(1);
  }

  const datasetPath = path.resolve(__dirname, '../../../evaluation/datasets/companies.json');
  const raw = await fs.readFile(datasetPath, 'utf-8');
  const cases = JSON.parse(raw) as EvalCase[];

  const limitArg = process.argv.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Number(limitArg.split('=')[1]) : cases.length;
  const selectedCases = cases.slice(0, limit);

  const settings = getRuntimeSettings();
  const evaluationId = `eval_${Date.now()}_${crypto.randomUUID().slice(0, 6)}`;
  console.log(
    `[Eval] Starting ${evaluationId} with ${selectedCases.length} cases (${settings.aiProvider}/${settings.aiModel}, ${settings.searchProvider})`
  );

  const caseResults: IEvaluationCaseResult[] = [];

  for (const c of selectedCases) {
    console.log(`\n[Eval] Running case ${c.caseId}: ${c.companyName} (${c.category})`);
    try {
      const run = await createResearchRun({
        companyName: c.companyName,
        website: c.website,
        country: c.country,
      });

      await executeResearchRun(run.runId);

      const finalRun = await ResearchRunModel.findOne({ runId: run.runId }).lean();
      const claims = await ClaimModel.find({ runId: run.runId }).lean();
      const report = await ResearchReportModel.findOne({ runId: run.runId }).lean();

      const totalClaims = claims.length;
      const verifiedClaims = claims.filter((cl) => cl.verificationStatus === 'VERIFIED').length;
      const unsupportedClaimsInFinalReport = report
        ? report.structuredReport.sections.reduce(
            (acc, sec) =>
              acc +
              sec.claims.filter(
                (cl) => cl.status === 'UNVERIFIED' || cl.status === 'REJECTED'
              ).length,
            0
          )
        : 0;

      const citationSupportRate = totalClaims > 0 ? verifiedClaims / totalClaims : 0;
      const sectionsCovered = report
        ? report.structuredReport.sections
            .filter((s) => s.availability !== 'NOT_PUBLICLY_AVAILABLE')
            .map((s) => s.section)
        : [];
      const sectionCoverageRate = sectionsCovered.length / 8;

      const passed =
        finalRun?.status === c.expectedOutcome ||
        (c.expectedOutcome === 'COMPLETED' && finalRun?.status === 'PARTIAL');

      caseResults.push({
        caseId: c.caseId,
        companyName: c.companyName,
        category: c.category,
        runId: run.runId,
        status: passed ? 'PASS' : 'FAIL',
        runStatus: finalRun?.status,
        totalClaims,
        verifiedClaims,
        unsupportedClaimsInFinalReport,
        citationSupportRate,
        sectionCoverageRate,
        sectionsCovered,
        estimatedCost: finalRun?.usage?.estimatedCost ?? 0,
        elapsedMs: finalRun?.usage?.elapsedMs ?? 0,
      });
    } catch (err) {
      caseResults.push({
        caseId: c.caseId,
        companyName: c.companyName,
        category: c.category,
        status: 'ERROR',
        totalClaims: 0,
        verifiedClaims: 0,
        unsupportedClaimsInFinalReport: 0,
        citationSupportRate: 0,
        sectionCoverageRate: 0,
        sectionsCovered: [],
        estimatedCost: 0,
        elapsedMs: 0,
        error: err instanceof Error ? err.message : 'Unknown evaluation error',
      });
    }
  }

  const completedCases = caseResults.filter((r) => r.status === 'PASS').length;
  const failedCases = caseResults.length - completedCases;
  const withClaims = caseResults.filter((r) => r.totalClaims > 0);
  const citationSupportPercentage =
    withClaims.length > 0
      ? (withClaims.reduce((s, r) => s + r.citationSupportRate, 0) / withClaims.length) * 100
      : 0;
  const totalUnsupportedClaimsInReports = caseResults.reduce(
    (s, r) => s + r.unsupportedClaimsInFinalReport,
    0
  );
  const averageSectionCoveragePercentage =
    caseResults.length > 0
      ? (caseResults.reduce((s, r) => s + r.sectionCoverageRate, 0) / caseResults.length) * 100
      : 0;
  const averageCostPerBrief =
    caseResults.length > 0
      ? caseResults.reduce((s, r) => s + r.estimatedCost, 0) / caseResults.length
      : 0;
  const averageTimePerBriefMs =
    caseResults.length > 0
      ? caseResults.reduce((s, r) => s + r.elapsedMs, 0) / caseResults.length
      : 0;

  await EvaluationResultModel.create({
    evaluationId,
    executedAt: new Date(),
    aiProvider: settings.aiProvider,
    aiModel: settings.aiModel,
    searchProvider: settings.searchProvider,
    totalCases: caseResults.length,
    completedCases,
    failedCases,
    aggregateMetrics: {
      citationSupportPercentage,
      totalUnsupportedClaimsInReports,
      averageSectionCoveragePercentage,
      averageCostPerBrief,
      averageTimePerBriefMs,
    },
    caseResults,
  });

  console.log('\n=== Evaluation Summary ===');
  console.log(`Evaluation ID: ${evaluationId}`);
  console.log(`Passed: ${completedCases}/${caseResults.length}`);
  console.log(`Citation Support: ${citationSupportPercentage.toFixed(1)}%`);
  console.log(`Unsupported Claims in Reports: ${totalUnsupportedClaimsInReports}`);
  console.log(`Avg Section Coverage: ${averageSectionCoveragePercentage.toFixed(1)}%`);
  console.log(`Avg Cost per Brief: $${averageCostPerBrief.toFixed(4)}`);
  console.log(`Avg Time per Brief: ${(averageTimePerBriefMs / 1000).toFixed(1)}s`);

  await disconnectDatabase();
}

main().catch(async (err) => {
  console.error('[Eval] Fatal error:', err);
  await disconnectDatabase();
  process.exit(1);
});
