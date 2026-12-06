import { Router } from 'express';
import { z } from 'zod';
import { requireDatabase, validateBody } from '../middleware/validate.js';
import {
  cancelResearch,
  deleteResearch,
  getResearchById,
  getResearchProgress,
  getResearchReport,
  getResearchTrace,
  listResearchRuns,
  resumeResearch,
  selectCandidate,
  startResearch,
  streamResearchEvents,
} from '../controllers/researchController.js';

export const researchRouter = Router();

const startResearchSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name must be at least 2 characters').max(150),
  website: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v === '' ? undefined : v))
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const parsed = new URL(v.startsWith('http') ? v : `https://${v}`);
          return parsed.protocol === 'http:' || parsed.protocol === 'https:';
        } catch {
          return false;
        }
      },
      { message: 'Website must be a valid HTTP/HTTPS URL' }
    ),
  country: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((v) => (v === '' ? undefined : v)),
  budgets: z
    .object({
      maxResearchTimeSeconds: z.number().int().min(15).max(900).optional(),
      maxTokenBudget: z.number().int().min(1000).max(1000000).optional(),
      maxEstimatedCost: z.number().min(0.01).max(20).optional(),
      maxSearchCalls: z.number().int().min(1).max(50).optional(),
      maxPagesPerRun: z.number().int().min(1).max(50).optional(),
    })
    .optional(),
});

const selectCandidateSchema = z.object({
  candidateId: z.string().trim().min(1),
});

researchRouter.use(requireDatabase);

researchRouter.post('/', validateBody(startResearchSchema), startResearch);
researchRouter.get('/', listResearchRuns);
researchRouter.get('/:id', getResearchById);
researchRouter.get('/:id/report', getResearchReport);
researchRouter.get('/:id/trace', getResearchTrace);
researchRouter.get('/:id/progress', getResearchProgress);
researchRouter.get('/:id/events', streamResearchEvents);
researchRouter.post(
  '/:id/select-candidate',
  validateBody(selectCandidateSchema),
  selectCandidate
);
researchRouter.post('/:id/resume', resumeResearch);
researchRouter.post('/:id/cancel', cancelResearch);
researchRouter.delete('/:id', deleteResearch);
