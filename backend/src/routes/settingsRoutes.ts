import { Router } from 'express';
import { z } from 'zod';
import {
  getProviderStatus,
  getRuntimeSettings,
  updateRuntimeSettings,
} from '../config/env.js';
import { validateBody } from '../middleware/validate.js';

export const settingsRouter = Router();

const updateSettingsSchema = z.object({
  aiProvider: z.enum(['openai', 'gemini']).optional(),
  aiModel: z.string().min(1).max(100).optional(),
  searchProvider: z.enum(['tavily', 'serper']).optional(),
  maxResearchTimeSeconds: z.number().int().min(30).max(900).optional(),
  maxTokenBudget: z.number().int().min(5000).max(1000000).optional(),
  maxEstimatedCost: z.number().min(0.01).max(20).optional(),
  maxSearchCalls: z.number().int().min(3).max(50).optional(),
  maxPagesPerRun: z.number().int().min(3).max(50).optional(),
});

settingsRouter.get('/', (_req, res) => {
  res.json({
    success: true,
    data: {
      settings: getRuntimeSettings(),
      providers: getProviderStatus(),
    },
  });
});

settingsRouter.patch('/', validateBody(updateSettingsSchema), (req, res) => {
  const updated = updateRuntimeSettings(req.body);
  res.json({
    success: true,
    data: {
      settings: updated,
      providers: getProviderStatus(),
    },
  });
});
