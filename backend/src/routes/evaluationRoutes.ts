import { Router } from 'express';
import { requireDatabase } from '../middleware/validate.js';
import { EvaluationResultModel } from '../models/EvaluationResult.js';

export const evaluationRouter = Router();

evaluationRouter.get('/results', requireDatabase, async (_req, res, next) => {
  try {
    const results = await EvaluationResultModel.find({})
      .sort({ executedAt: -1 })
      .limit(10)
      .lean();
    res.json({
      success: true,
      data: results,
    });
  } catch (err) {
    next(err);
  }
});
