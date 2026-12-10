import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { getRuntimeSettings } from '../config/env.js';
import { getActiveAIProvider, type AIUsage } from '../providers/aiProvider.js';
import { getActiveSearchProvider, type SearchResultItem } from '../providers/searchProvider.js';
import { fetchAndExtractWebPage } from '../research/webExtractor.js';
import { identifyCompany } from '../agents/companyIdentifier.js';
import { createResearchPlan } from '../agents/researchPlanner.js';
import { extractClaimsFromSource, type ExtractedClaimDraft } from '../agents/claimExtractor.js';
import { verifyClaimsAgainstSources, type VerifiedClaim } from '../verification/claimVerifier.js';
import { generateStructuredAndMarkdownReport } from '../agents/reportGenerator.js';
import { ResearchRunModel, type IResearchRun } from '../models/ResearchRun.js';
import { ResearchPlanModel } from '../models/ResearchPlan.js';
import { SourceModel } from '../models/Source.js';
import { ClaimModel } from '../models/Claim.js';
import { ResearchReportModel } from '../models/ResearchReport.js';
import { ExecutionTraceModel, type TraceEventType } from '../models/ExecutionTrace.js';
import { CheckpointModel } from '../models/Checkpoint.js';
import type {
  BudgetLimits,
  CompanyCandidate,
  IdentifiedCompany,
  ProgressEvent,
  ReportSectionName,
  ResearchQuestion,
  ResearchStatus,
  UsageMetrics,
} from '../types/index.js';

export const researchEventBus = new EventEmitter();
researchEventBus.setMaxListeners(100);

const activeRunControls = new Map<string, { cancelled: boolean; running: boolean }>();

export function isRunActive(runId: string): boolean {
  return Boolean(activeRunControls.get(runId)?.running);
}

export function requestCancelRun(runId: string): boolean {
  const ctrl = activeRunControls.get(runId);
  if (ctrl && ctrl.running) {
    ctrl.cancelled = true;
    return true;
  }
  return false;
}

function emptyUsage(): UsageMetrics {
  return {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    estimatedCost: 0,
    costIsEstimated: true,
    tokenUsageAvailable: true,
    searchCalls: 0,
    llmCalls: 0,
    pagesAttempted: 0,
    pagesRetrieved: 0,
    claimsExtracted: 0,
    claimsVerified: 0,
    claimsConflicting: 0,
    claimsUnverified: 0,
    claimsRejected: 0,
    elapsedMs: 0,
  };
}

function addAIUsage(metrics: UsageMetrics, usage: AIUsage): void {
  metrics.inputTokens += usage.inputTokens;
  metrics.outputTokens += usage.outputTokens;
  metrics.totalTokens += usage.totalTokens;
  metrics.estimatedCost = Number((metrics.estimatedCost + usage.estimatedCost).toFixed(6));
  if (!usage.tokenUsageAvailable) {
    metrics.tokenUsageAvailable = false;
  }
  metrics.llmCalls += 1;
}

function sectionToStageLabel(section: ReportSectionName): string {
  switch (section) {
    case 'Company overview':
      return 'Searching official company information';
    case 'Products and services':
      return 'Searching products and services';
    case 'Business model and customers':
      return 'Searching products and services';
    case 'Founders and leadership':
      return 'Researching leadership';
    case 'Funding and financials':
      return 'Researching funding and financials';
    case 'Recent news':
      return 'Searching recent news';
    case 'Competitors':
      return 'Searching competitors and market landscape';
    case 'Risks or red flags':
      return 'Searching risks and red flags';
  }
}

function checkBudgetExceeded(
  metrics: UsageMetrics,
  budgets: BudgetLimits,
  startTimeMs: number
): string | null {
  const elapsedMs = Date.now() - startTimeMs;
  metrics.elapsedMs = elapsedMs;

  if (elapsedMs >= budgets.maxResearchTimeSeconds * 1000) {
    return `Maximum research time limit (${budgets.maxResearchTimeSeconds}s) reached.`;
  }
  if (metrics.totalTokens >= budgets.maxTokenBudget) {
    return `Maximum token budget (${budgets.maxTokenBudget} tokens) reached.`;
  }
  if (metrics.estimatedCost >= budgets.maxEstimatedCost) {
    return `Maximum estimated cost limit ($${budgets.maxEstimatedCost.toFixed(2)}) reached.`;
  }
  if (metrics.searchCalls >= budgets.maxSearchCalls) {
    return `Maximum search call limit (${budgets.maxSearchCalls}) reached.`;
  }
  if (metrics.pagesRetrieved >= budgets.maxPagesPerRun) {
    return `Maximum retrieved pages limit (${budgets.maxPagesPerRun}) reached.`;
  }
  return null;
}

function normalizeUrlKey(rawUrl: string): string {
  try {
    const u = new URL(rawUrl.trim());
    u.hash = '';
    return u.toString().replace(/\/+$/, '');
  } catch {
    return rawUrl.trim();
  }
}

function prioritizeSearchResults(
  results: SearchResultItem[],
  officialWebsite?: string
): SearchResultItem[] {
  let officialHost = '';
  try {
    if (officialWebsite) {
      officialHost = new URL(officialWebsite).hostname.toLowerCase().replace(/^www\./, '');
    }
  } catch {
    officialHost = '';
  }

  return [...results].sort((a, b) => {
    const scoreUrl = (u: string) => {
      try {
        const host = new URL(u).hostname.toLowerCase().replace(/^www\./, '');
        if (officialHost && (host === officialHost || host.endsWith(`.${officialHost}`))) return 100;
        if (host.endsWith('.gov') || host.endsWith('.gov.in') || host.includes('sec.gov')) return 90;
        if (
          ['reuters.com', 'bloomberg.com', 'techcrunch.com', 'cnbc.com', 'forbes.com', 'wsj.com'].some(
            (d) => host.includes(d)
          )
        ) {
          return 75;
        }
        if (['wikipedia.org', 'crunchbase.com', 'yahoo.com'].some((d) => host.includes(d))) return 60;
        return 30;
      } catch {
        return 0;
      }
    };
    return scoreUrl(b.url) - scoreUrl(a.url);
  });
}

async function createTraceLogger(runId: string) {
  const existingCount = await ExecutionTraceModel.countDocuments({ runId });
  let seq = existingCount;

  return async function logTrace(
    stage: string,
    eventType: TraceEventType,
    summary: string,
    details: Record<string, unknown> = {},
    extra?: {
      durationMs?: number;
      tokensUsed?: { input: number; output: number; total: number };
      estimatedCost?: number;
      error?: string;
    }
  ) {
    seq += 1;
    await ExecutionTraceModel.create({
      runId,
      sequence: seq,
      timestamp: new Date(),
      stage,
      eventType,
      summary,
      details,
      durationMs: extra?.durationMs,
      tokensUsed: extra?.tokensUsed,
      estimatedCost: extra?.estimatedCost,
      error: extra?.error,
    });
  };
}

async function emitProgress(
  runId: string,
  status: ResearchStatus,
  stage: string,
  message: string,
  metrics: UsageMetrics,
  extra?: { partialReason?: string; candidates?: CompanyCandidate[] }
) {
  await ResearchRunModel.updateOne(
    { runId },
    {
      $set: {
        status,
        currentStage: stage,
        usage: metrics,
        ...(extra?.partialReason ? { partialReason: extra.partialReason } : {}),
        ...(extra?.candidates ? { candidates: extra.candidates } : {}),
      },
    }
  );

  const event: ProgressEvent = {
    runId,
    status,
    stage,
    message,
    timestamp: new Date().toISOString(),
    metrics: { ...metrics },
    partialReason: extra?.partialReason,
    candidates: extra?.candidates,
  };
  researchEventBus.emit(`progress:${runId}`, event);
}

export async function createResearchRun(input: {
  companyName: string;
  website?: string;
  country?: string;
  budgets?: Partial<BudgetLimits>;
  userId?: string;
  userEmail?: string;
  guestId?: string;
}): Promise<IResearchRun> {
  const settings = getRuntimeSettings();
  const runId = `run_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  const budgets: BudgetLimits = {
    maxResearchTimeSeconds: input.budgets?.maxResearchTimeSeconds ?? settings.maxResearchTimeSeconds,
    maxTokenBudget: input.budgets?.maxTokenBudget ?? settings.maxTokenBudget,
    maxEstimatedCost: input.budgets?.maxEstimatedCost ?? settings.maxEstimatedCost,
    maxSearchCalls: input.budgets?.maxSearchCalls ?? settings.maxSearchCalls,
    maxPagesPerRun: input.budgets?.maxPagesPerRun ?? settings.maxPagesPerRun,
  };

  const run = await ResearchRunModel.create({
    runId,
    userId: input.userId,
    userEmail: input.userEmail,
    guestId: input.guestId,
    input: {
      companyName: input.companyName.trim(),
      website: input.website?.trim() || undefined,
      country: input.country?.trim() || undefined,
    },
    status: 'PENDING',
    currentStage: 'Queued',
    aiProvider: settings.aiProvider,
    aiModel: settings.aiModel,
    searchProvider: settings.searchProvider,
    budgets,
    usage: emptyUsage(),
    startedAt: new Date(),
  });

  await CheckpointModel.create({
    runId,
    stage: 'PENDING',
    completedQueries: [],
    retrievedUrls: [],
    extractedSourceIds: [],
    verifiedClaimIds: [],
    remainingQuestionIds: [],
    iteration: 0,
    savedAt: new Date(),
  });

  return run;
}

export async function selectCandidateAndResume(
  runId: string,
  candidateId: string
): Promise<void> {
  const run = await ResearchRunModel.findOne({ runId });
  if (!run) throw new Error(`Research run ${runId} not found`);
  if (run.status !== 'NEEDS_DISAMBIGUATION') {
    throw new Error(`Run ${runId} is not awaiting disambiguation (status: ${run.status})`);
  }

  const chosen = run.candidates?.find((c) => c.id === candidateId);
  if (!chosen) {
    throw new Error(`Candidate ${candidateId} not found for run ${runId}`);
  }

  const identifiedCompany: IdentifiedCompany = {
    officialName: chosen.officialName,
    website: chosen.website || run.input.website || '',
    country: chosen.country || run.input.country,
    industry: chosen.industry,
    description: chosen.description,
    identificationEvidence: [
      {
        url: chosen.evidenceUrl,
        title: chosen.evidenceTitle,
        snippet: chosen.description,
      },
    ],
  };

  await ResearchRunModel.updateOne(
    { runId },
    {
      $set: {
        identifiedCompany,
        status: 'PLANNING',
        currentStage: 'Creating research plan',
      },
    }
  );

  await CheckpointModel.updateOne(
    { runId },
    { $set: { stage: 'PLANNING', savedAt: new Date() } }
  );

  void executeResearchRun(runId);
}

export async function executeResearchRun(runId: string): Promise<void> {
  const existingControl = activeRunControls.get(runId);
  if (existingControl?.running) {
    return; // Safe against accidental duplicate execution
  }

  const control = { cancelled: false, running: true };
  activeRunControls.set(runId, control);

  const run = await ResearchRunModel.findOne({ runId });
  if (!run) {
    activeRunControls.delete(runId);
    return;
  }

  const logTrace = await createTraceLogger(runId);
  const metrics: UsageMetrics = { ...emptyUsage(), ...(run.usage || {}) };
  const startTimeMs = Date.now() - (metrics.elapsedMs || 0);

  const saveCheckpoint = async (
    stage: ResearchStatus,
    patch: Partial<{
      completedQueries: string[];
      retrievedUrls: string[];
      extractedSourceIds: string[];
      verifiedClaimIds: string[];
      remainingQuestionIds: string[];
      iteration: number;
    }>
  ) => {
    await CheckpointModel.updateOne(
      { runId },
      {
        $set: {
          stage,
          ...patch,
          savedAt: new Date(),
        },
      },
      { upsert: true }
    );
    await logTrace(stage, 'CHECKPOINT_SAVED', `Saved checkpoint at stage ${stage}`, patch);
  };

  try {
    const aiProvider = getActiveAIProvider(run.aiProvider, run.aiModel);
    const searchProvider = getActiveSearchProvider(run.searchProvider);

    const checkpoint = await CheckpointModel.findOne({ runId });
    const completedQueries = new Set<string>(checkpoint?.completedQueries ?? []);
    const retrievedUrlSet = new Set<string>(checkpoint?.retrievedUrls ?? []);
    const extractedSourceIds = new Set<string>(checkpoint?.extractedSourceIds ?? []);

    let identifiedCompany = run.identifiedCompany;
    let partialReason: string | undefined;

    // ====================================================
    // STAGE 1: COMPANY IDENTIFICATION
    // ====================================================
    if (!identifiedCompany) {
      await emitProgress(
        runId,
        'IDENTIFYING_COMPANY',
        'Identifying company',
        `Searching web to identify "${run.input.companyName}"...`,
        metrics
      );

      const idResult = await identifyCompany(run.input, searchProvider, aiProvider);
      metrics.searchCalls += idResult.searchQueries.length;
      addAIUsage(metrics, idResult.usage);
      metrics.elapsedMs = Date.now() - startTimeMs;

      await logTrace('Identifying company', 'COMPANY_IDENTIFICATION', idResult.reason, {
        outcome: idResult.outcome,
        queries: idResult.searchQueries,
      });

      if (idResult.outcome === 'AMBIGUOUS' && idResult.candidates) {
        await emitProgress(
          runId,
          'NEEDS_DISAMBIGUATION',
          'Awaiting company selection',
          idResult.reason,
          metrics,
          { candidates: idResult.candidates }
        );
        await saveCheckpoint('NEEDS_DISAMBIGUATION', {
          completedQueries: Array.from(completedQueries),
        });
        return;
      }

      if (idResult.outcome === 'NOT_FOUND' || !idResult.identifiedCompany) {
        await ResearchRunModel.updateOne(
          { runId },
          {
            $set: {
              status: 'NOT_FOUND',
              currentStage: 'Company not found',
              errorMessage: idResult.reason,
              usage: metrics,
              completedAt: new Date(),
            },
          }
        );
        await emitProgress(runId, 'NOT_FOUND', 'Company not found', idResult.reason, metrics);
        return;
      }

      identifiedCompany = idResult.identifiedCompany;
      await ResearchRunModel.updateOne({ runId }, { $set: { identifiedCompany } });
      await saveCheckpoint('PLANNING', { completedQueries: Array.from(completedQueries) });
    }

    // ====================================================
    // STAGE 2: RESEARCH PLANNING
    // ====================================================
    let planDoc = await ResearchPlanModel.findOne({ runId });
    let questions: ResearchQuestion[] = planDoc?.questions ?? [];

    if (!planDoc || questions.length === 0) {
      await emitProgress(
        runId,
        'PLANNING',
        'Creating research plan',
        `Building structured research plan for ${identifiedCompany.officialName}...`,
        metrics
      );

      const planResult = await createResearchPlan(identifiedCompany, aiProvider);
      addAIUsage(metrics, planResult.usage);
      metrics.elapsedMs = Date.now() - startTimeMs;
      questions = planResult.questions;

      planDoc = await ResearchPlanModel.create({
        runId,
        companyName: identifiedCompany.officialName,
        questions,
        iterationCount: 0,
      });

      await logTrace('Creating research plan', 'RESEARCH_PLAN', `Created ${questions.length} research questions`, {
        questionsCount: questions.length,
        sections: [...new Set(questions.map((q) => q.section))],
      });

      await saveCheckpoint('SEARCHING', {
        remainingQuestionIds: questions.map((q) => q.id),
      });
    }

    // ====================================================
    // STAGE 3 & 4: BOUNDED RESEARCH LOOP (SEARCH -> FETCH -> EXTRACT)
    // ====================================================
    const maxIterations = 2;
    let iteration = checkpoint?.iteration ?? 0;

    while (iteration < maxIterations) {
      if (control.cancelled) {
        partialReason = 'Research run was cancelled by user.';
        break;
      }

      const budgetLimitMsg = checkBudgetExceeded(metrics, run.budgets, startTimeMs);
      if (budgetLimitMsg) {
        partialReason = budgetLimitMsg;
        await logTrace('Budget check', 'BUDGET_CHECK', budgetLimitMsg, { metrics });
        break;
      }

      const pendingQuestions = questions.filter((q) => !q.completed);
      if (pendingQuestions.length === 0) break;

      for (const q of pendingQuestions) {
        if (control.cancelled) {
          partialReason = 'Research run was cancelled by user.';
          break;
        }
        const limitMsg = checkBudgetExceeded(metrics, run.budgets, startTimeMs);
        if (limitMsg) {
          partialReason = limitMsg;
          await logTrace('Budget check', 'BUDGET_CHECK', limitMsg, { metrics });
          break;
        }

        const stageLabel = sectionToStageLabel(q.section);
        await emitProgress(
          runId,
          'SEARCHING',
          stageLabel,
          `Researching: ${q.question}`,
          metrics
        );

        const candidateResults: SearchResultItem[] = [];
        for (const query of q.searchQueries) {
          if (completedQueries.has(query)) continue;
          const qLimit = checkBudgetExceeded(metrics, run.budgets, startTimeMs);
          if (qLimit) {
            partialReason = qLimit;
            break;
          }

          try {
            const sRes = await searchProvider.search(query, 5);
            metrics.searchCalls += 1;
            completedQueries.add(query);
            candidateResults.push(...sRes.results);

            await logTrace(stageLabel, 'SEARCH_QUERY', `Executed search: "${query}"`, {
              query,
              resultCount: sRes.results.length,
              latencyMs: sRes.latencyMs,
            });
          } catch (err) {
            await logTrace(
              stageLabel,
              'ERROR',
              `Search failed for "${query}"`,
              { query },
              { error: err instanceof Error ? err.message : 'Search error' }
            );
          }
        }

        const prioritized = prioritizeSearchResults(
          candidateResults,
          identifiedCompany.website
        ).slice(0, 3);

        for (const item of prioritized) {
          if (control.cancelled) {
            partialReason = 'Research run was cancelled by user.';
            break;
          }
          const pLimit = checkBudgetExceeded(metrics, run.budgets, startTimeMs);
          if (pLimit) {
            partialReason = pLimit;
            break;
          }

          const normUrl = normalizeUrlKey(item.url);
          if (retrievedUrlSet.has(normUrl)) continue;
          retrievedUrlSet.add(normUrl);

          await emitProgress(
            runId,
            'EXTRACTING',
            'Extracting source content',
            `Fetching & extracting ${item.url}...`,
            metrics
          );

          metrics.pagesAttempted += 1;
          const page = await fetchAndExtractWebPage(item.url, {
            officialWebsite: identifiedCompany.website,
            timeoutMs: 10000,
          });

          const sourceId = `src_${crypto.randomUUID().slice(0, 8)}`;
          await SourceModel.updateOne(
            { runId, normalizedUrl: page.normalizedUrl },
            {
              $setOnInsert: {
                runId,
                sourceId,
                url: page.url,
                normalizedUrl: page.normalizedUrl,
                domain: page.domain,
                title: page.title || item.title,
                snippet: item.snippet,
                extractedText: page.extractedText,
                publishedAt: page.publishedAt ?? item.publishedAt,
                retrievedAt: page.retrievedAt,
                sourceType: page.sourceType,
                fetchStatus: page.fetchStatus,
                httpStatus: page.httpStatus,
                errorReason: page.errorReason,
                contentHash: page.contentHash,
                wordCount: page.wordCount,
              },
            },
            { upsert: true }
          );

          if (page.injectionDetected) {
            await logTrace(
              'Extracting source content',
              'SECURITY_FILTER',
              `Prompt injection pattern detected and neutralized in ${page.url}`,
              { url: page.url, matchedPatterns: page.matchedInjectionPatterns }
            );
          }

          await logTrace('Extracting source content', 'PAGE_FETCH', `Fetch ${page.fetchStatus}: ${page.url}`, {
            url: page.url,
            fetchStatus: page.fetchStatus,
            wordCount: page.wordCount,
            errorReason: page.errorReason,
          });

          if (page.fetchStatus === 'SUCCESS') {
            metrics.pagesRetrieved += 1;

            try {
              const extraction = await extractClaimsFromSource(
                {
                  url: page.url,
                  title: page.title || item.title,
                  extractedText: page.extractedText,
                  publishedAt: page.publishedAt ?? item.publishedAt,
                  retrievedAt: page.retrievedAt,
                },
                identifiedCompany,
                aiProvider
              );
              addAIUsage(metrics, extraction.usage);
              extractedSourceIds.add(sourceId);

              if (extraction.isRelevant && extraction.claims.length > 0) {
                for (const clm of extraction.claims) {
                  await ClaimModel.create({
                    runId,
                    ...clm,
                    verificationStatus: 'UNVERIFIED',
                    verificationReason: 'Pending verification',
                    conflictsWithClaimIds: [],
                  });
                }
                metrics.claimsExtracted += extraction.claims.length;
              }

              await logTrace(
                'Extracting source content',
                'CLAIM_EXTRACTION',
                `Extracted ${extraction.claims.length} claims from ${page.domain}`,
                { url: page.url, isRelevant: extraction.isRelevant, count: extraction.claims.length }
              );
            } catch (err) {
              await logTrace(
                'Extracting source content',
                'ERROR',
                `Claim extraction failed for ${page.url}`,
                { url: page.url },
                { error: err instanceof Error ? err.message : 'Extraction error' }
              );
            }
          }
        }

        q.completed = true;
        await ResearchPlanModel.updateOne({ runId }, { $set: { questions } });
        await saveCheckpoint('EXTRACTING', {
          completedQueries: Array.from(completedQueries),
          retrievedUrls: Array.from(retrievedUrlSet),
          extractedSourceIds: Array.from(extractedSourceIds),
          remainingQuestionIds: questions.filter((x) => !x.completed).map((x) => x.id),
          iteration,
        });

        if (partialReason) break;
      }

      if (partialReason) break;

      // Check if any required sections still have 0 extracted claims and we have budget for 1 follow-up pass
      iteration += 1;
      await ResearchPlanModel.updateOne({ runId }, { $set: { iterationCount: iteration } });
      if (iteration >= maxIterations) break;

      const currentClaims = await ClaimModel.find({ runId }).lean();
      const coveredSections = new Set(currentClaims.map((c) => c.section));
      const requiredSections: ReportSectionName[] = [
        'Company overview',
        'Products and services',
        'Business model and customers',
        'Founders and leadership',
        'Funding and financials',
        'Recent news',
        'Competitors',
        'Risks or red flags',
      ];
      const missingSections = requiredSections.filter((s) => !coveredSections.has(s));
      if (missingSections.length === 0) break;

      for (const sec of missingSections) {
        questions.push({
          id: `q-followup-${iteration}-${questions.length + 1}`,
          section: sec,
          question: `Follow-up search for missing section: ${sec} of ${identifiedCompany.officialName}`,
          searchQueries: [`"${identifiedCompany.officialName}" ${sec.toLowerCase()} overview`],
          priority: 'medium',
          completed: false,
        });
      }
      await ResearchPlanModel.updateOne({ runId }, { $set: { questions } });
    }

    // ====================================================
    // STAGE 5: CLAIM VERIFICATION
    // ====================================================
    await emitProgress(
      runId,
      'VERIFYING',
      'Verifying factual claims',
      'Verifying all extracted claims against retrieved source evidence...',
      metrics
    );

    const allStoredClaims = await ClaimModel.find({ runId }).lean();
    const allStoredSources = await SourceModel.find({ runId }).lean();
    const sourceTextByUrl = new Map<string, string>();
    for (const s of allStoredSources) {
      if (s.fetchStatus === 'SUCCESS' && s.extractedText) {
        sourceTextByUrl.set(s.url, s.extractedText);
      }
    }

    const drafts: ExtractedClaimDraft[] = allStoredClaims.map((c) => ({
      claimId: c.claimId,
      claim: c.claim,
      section: c.section,
      sourceUrl: c.sourceUrl,
      sourceTitle: c.sourceTitle,
      evidenceText: c.evidenceText,
      publishedAt: c.publishedAt,
      retrievedAt: c.retrievedAt,
    }));

    const verificationResult = await verifyClaimsAgainstSources(
      drafts,
      sourceTextByUrl,
      identifiedCompany,
      aiProvider
    );
    addAIUsage(metrics, verificationResult.usage);
    metrics.elapsedMs = Date.now() - startTimeMs;

    for (const vc of verificationResult.verifiedClaims) {
      await ClaimModel.updateOne(
        { runId, claimId: vc.claimId },
        {
          $set: {
            verificationStatus: vc.verificationStatus,
            verificationReason: vc.verificationReason,
            conflictsWithClaimIds: vc.conflictsWithClaimIds,
          },
        }
      );
    }

    metrics.claimsVerified = verificationResult.verifiedClaims.filter(
      (c) => c.verificationStatus === 'VERIFIED'
    ).length;
    metrics.claimsConflicting = verificationResult.verifiedClaims.filter(
      (c) => c.verificationStatus === 'CONFLICTING'
    ).length;
    metrics.claimsUnverified = verificationResult.verifiedClaims.filter(
      (c) => c.verificationStatus === 'UNVERIFIED'
    ).length;
    metrics.claimsRejected = verificationResult.verifiedClaims.filter(
      (c) => c.verificationStatus === 'REJECTED'
    ).length;

    await logTrace('Verifying factual claims', 'CLAIM_VERIFICATION', 'Completed claim verification', {
      verified: metrics.claimsVerified,
      conflicting: metrics.claimsConflicting,
      unverified: metrics.claimsUnverified,
      rejected: metrics.claimsRejected,
    });

    // ====================================================
    // STAGE 6: REPORT GENERATION
    // ====================================================
    await emitProgress(
      runId,
      'GENERATING_REPORT',
      'Generating final report',
      'Compiling Markdown and JSON research brief...',
      metrics
    );

    const reportStatus: 'COMPLETE' | 'PARTIAL' = partialReason ? 'PARTIAL' : 'COMPLETE';
    const finalStatus: ResearchStatus = partialReason
      ? control.cancelled
        ? 'CANCELLED'
        : 'PARTIAL'
      : 'COMPLETED';

    const { structuredReport, markdown } = generateStructuredAndMarkdownReport({
      runId,
      company: identifiedCompany,
      claims: verificationResult.verifiedClaims as VerifiedClaim[],
      sources: allStoredSources,
      usage: metrics,
      reportStatus,
      partialReason,
    });

    await ResearchReportModel.updateOne(
      { runId },
      {
        $set: {
          runId,
          companyName: identifiedCompany.officialName,
          reportStatus,
          markdown,
          structuredReport,
        },
      },
      { upsert: true }
    );

    metrics.elapsedMs = Date.now() - startTimeMs;
    await ResearchRunModel.updateOne(
      { runId },
      {
        $set: {
          status: finalStatus,
          currentStage: finalStatus === 'COMPLETED' ? 'Completed' : 'Partial report generated',
          usage: metrics,
          partialReason,
          completedAt: new Date(),
        },
      }
    );

    await saveCheckpoint(finalStatus, {
      verifiedClaimIds: verificationResult.verifiedClaims.map((c) => c.claimId),
    });

    await emitProgress(
      runId,
      finalStatus,
      finalStatus === 'COMPLETED' ? 'Completed' : 'Partial report generated',
      partialReason || 'Company research brief completed successfully.',
      metrics,
      { partialReason }
    );
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : 'Unexpected research execution error';
    metrics.elapsedMs = Date.now() - startTimeMs;
    await logTrace('Execution error', 'ERROR', errorMsg, {}, { error: errorMsg });
    await ResearchRunModel.updateOne(
      { runId },
      {
        $set: {
          status: 'FAILED',
          currentStage: 'Failed',
          errorMessage: errorMsg,
          usage: metrics,
          completedAt: new Date(),
        },
      }
    );
    await emitProgress(runId, 'FAILED', 'Failed', errorMsg, metrics);
  } finally {
    control.running = false;
    activeRunControls.delete(runId);
  }
}
