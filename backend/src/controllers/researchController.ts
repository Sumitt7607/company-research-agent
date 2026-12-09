import type { Request, Response, NextFunction } from 'express';
import { getProviderStatus } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { extractGuestId, getSearchQuotaForRequest } from '../middleware/auth.js';
import { ResearchRunModel } from '../models/ResearchRun.js';
import { ResearchPlanModel } from '../models/ResearchPlan.js';
import { SourceModel } from '../models/Source.js';
import { ClaimModel } from '../models/Claim.js';
import { ResearchReportModel } from '../models/ResearchReport.js';
import { ExecutionTraceModel } from '../models/ExecutionTrace.js';
import { CheckpointModel } from '../models/Checkpoint.js';
import {
  createResearchRun,
  executeResearchRun,
  isRunActive,
  requestCancelRun,
  researchEventBus,
  selectCandidateAndResume,
} from '../services/researchEngine.js';
import type { ProgressEvent } from '../types/index.js';

function assertProvidersConfigured(): void {
  const status = getProviderStatus();
  const aiReady =
    (status.ai.activeProvider === 'openai' && status.ai.openaiConfigured) ||
    (status.ai.activeProvider === 'gemini' && status.ai.geminiConfigured);
  if (!aiReady) {
    throw new AppError(
      `AI provider "${status.ai.activeProvider}" is not configured. Set ${
        status.ai.activeProvider === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY'
      } in .env or switch AI provider in Settings.`,
      400,
      'AI_PROVIDER_NOT_CONFIGURED'
    );
  }

  const searchReady =
    (status.search.activeProvider === 'tavily' && status.search.tavilyConfigured) ||
    (status.search.activeProvider === 'serper' && status.search.serperConfigured);
  if (!searchReady) {
    throw new AppError(
      `Search provider "${status.search.activeProvider}" is not configured. Set ${
        status.search.activeProvider === 'tavily' ? 'TAVILY_API_KEY' : 'SERPER_API_KEY'
      } in .env or switch Search provider in Settings.`,
      400,
      'SEARCH_PROVIDER_NOT_CONFIGURED'
    );
  }
}

export async function startResearch(req: Request, res: Response, next: NextFunction) {
  try {
    assertProvidersConfigured();

    const quota = await getSearchQuotaForRequest(req);
    if (quota.remaining <= 0) {
      const msg =
        quota.tier === 'guest'
          ? `Guest daily search limit reached (${quota.used}/${quota.limit}). Sign in with your email to unlock up to ${quota.authenticatedLimit} searches per day.`
          : `Daily search limit reached (${quota.used}/${quota.limit}). Your quota resets at ${quota.resetsAt}.`;
      throw new AppError(msg, 429, 'SEARCH_LIMIT_REACHED');
    }

    const run = await createResearchRun({
      ...req.body,
      userId: req.authUser?.id,
      userEmail: req.authUser?.email,
      guestId: req.authUser ? undefined : req.guestId || extractGuestId(req),
    });
    void executeResearchRun(run.runId);

    res.status(201).json({
      success: true,
      data: {
        runId: run.runId,
        status: run.status,
        currentStage: run.currentStage,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listResearchRuns(_req: Request, res: Response, next: NextFunction) {
  try {
    const runs = await ResearchRunModel.find({})
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    const [totalRuns, totalCompleted, totalPartial, totalFailed] = await Promise.all([
      ResearchRunModel.countDocuments({}),
      ResearchRunModel.countDocuments({ status: 'COMPLETED' }),
      ResearchRunModel.countDocuments({ status: 'PARTIAL' }),
      ResearchRunModel.countDocuments({ status: 'FAILED' }),
    ]);

    res.json({
      success: true,
      data: {
        stats: {
          totalRuns,
          totalCompleted,
          totalPartial,
          totalFailed,
        },
        runs,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getResearchById(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }
    res.json({ success: true, data: run });
  } catch (err) {
    next(err);
  }
}

export async function getResearchProgress(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }
    res.json({
      success: true,
      data: {
        runId: run.runId,
        status: run.status,
        currentStage: run.currentStage,
        usage: run.usage,
        budgets: run.budgets,
        identifiedCompany: run.identifiedCompany,
        candidates: run.candidates,
        partialReason: run.partialReason,
        errorMessage: run.errorMessage,
        isActive: isRunActive(run.runId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function streamResearchEvents(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const initialEvent: ProgressEvent = {
      runId: run.runId,
      status: run.status,
      stage: run.currentStage,
      message: `Connected to stream (${run.currentStage})`,
      timestamp: new Date().toISOString(),
      metrics: run.usage,
      partialReason: run.partialReason,
      candidates: run.candidates,
    };
    res.write(`data: ${JSON.stringify(initialEvent)}\n\n`);

    const onProgress = (evt: ProgressEvent) => {
      res.write(`data: ${JSON.stringify(evt)}\n\n`);
    };

    const channel = `progress:${runId}`;
    researchEventBus.on(channel, onProgress);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15000);

    req.on('close', () => {
      clearInterval(heartbeat);
      researchEventBus.off(channel, onProgress);
      res.end();
    });
  } catch (err) {
    next(err);
  }
}

export async function getResearchReport(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const report = await ResearchReportModel.findOne({ runId }).lean();
    if (!report) {
      throw new AppError(`Report for run ${runId} is not available yet`, 404, 'REPORT_NOT_FOUND');
    }
    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
}

export async function getResearchTrace(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }

    const [plan, traces, sources, claims, checkpoint] = await Promise.all([
      ResearchPlanModel.findOne({ runId }).lean(),
      ExecutionTraceModel.find({ runId }).sort({ sequence: 1 }).lean(),
      SourceModel.find({ runId }).sort({ retrievedAt: 1 }).lean(),
      ClaimModel.find({ runId }).sort({ createdAt: 1 }).lean(),
      CheckpointModel.findOne({ runId }).lean(),
    ]);

    res.json({
      success: true,
      data: {
        run,
        plan,
        traces,
        sources,
        claims,
        checkpoint,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function selectCandidate(req: Request, res: Response, next: NextFunction) {
  try {
    assertProvidersConfigured();
    const runId = String(req.params.id);
    const { candidateId } = req.body as { candidateId: string };
    await selectCandidateAndResume(runId, candidateId);
    res.json({
      success: true,
      data: { runId, message: 'Candidate selected, research resumed' },
    });
  } catch (err) {
    next(err);
  }
}

export async function resumeResearch(req: Request, res: Response, next: NextFunction) {
  try {
    assertProvidersConfigured();
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }
    if (isRunActive(runId)) {
      res.json({
        success: true,
        data: { runId, message: 'Research run is already executing' },
      });
      return;
    }

    if (run.status === 'COMPLETED') {
      throw new AppError('Research run is already completed', 400, 'ALREADY_COMPLETED');
    }

    void executeResearchRun(runId);
    res.json({
      success: true,
      data: { runId, message: 'Research run resumed from last checkpoint' },
    });
  } catch (err) {
    next(err);
  }
}

export async function cancelResearch(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const run = await ResearchRunModel.findOne({ runId }).lean();
    if (!run) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }

    const cancelledInMemory = requestCancelRun(runId);
    if (!cancelledInMemory && run.status !== 'COMPLETED' && run.status !== 'CANCELLED') {
      await ResearchRunModel.updateOne(
        { runId },
        {
          $set: {
            status: 'CANCELLED',
            currentStage: 'Cancelled',
            completedAt: new Date(),
          },
        }
      );
    }

    res.json({
      success: true,
      data: {
        runId,
        cancelled: true,
        message: cancelledInMemory
          ? 'Cancellation requested; saving partial progress...'
          : 'Research run marked as cancelled.',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteResearch(req: Request, res: Response, next: NextFunction) {
  try {
    const runId = String(req.params.id);
    const existing = await ResearchRunModel.findOne({ runId });
    if (!existing) {
      throw new AppError(`Research run ${runId} not found`, 404, 'RUN_NOT_FOUND');
    }

    requestCancelRun(runId);
    await Promise.all([
      ResearchRunModel.deleteOne({ runId }),
      ResearchPlanModel.deleteOne({ runId }),
      SourceModel.deleteMany({ runId }),
      ClaimModel.deleteMany({ runId }),
      ResearchReportModel.deleteOne({ runId }),
      ExecutionTraceModel.deleteMany({ runId }),
      CheckpointModel.deleteOne({ runId }),
    ]);

    res.json({
      success: true,
      data: { runId, deleted: true },
    });
  } catch (err) {
    next(err);
  }
}
