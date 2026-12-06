import mongoose, { Schema, Document } from 'mongoose';

export interface IEvaluationCaseResult {
  caseId: string;
  companyName: string;
  category: string;
  runId?: string;
  status: 'PASS' | 'FAIL' | 'ERROR';
  runStatus?: string;
  totalClaims: number;
  verifiedClaims: number;
  unsupportedClaimsInFinalReport: number;
  citationSupportRate: number;
  sectionCoverageRate: number;
  sectionsCovered: string[];
  estimatedCost: number;
  elapsedMs: number;
  error?: string;
}

export interface IEvaluationResult extends Document {
  evaluationId: string;
  executedAt: Date;
  aiProvider: string;
  aiModel: string;
  searchProvider: string;
  totalCases: number;
  completedCases: number;
  failedCases: number;
  aggregateMetrics: {
    citationSupportPercentage: number;
    totalUnsupportedClaimsInReports: number;
    averageSectionCoveragePercentage: number;
    averageCostPerBrief: number;
    averageTimePerBriefMs: number;
  };
  caseResults: IEvaluationCaseResult[];
}

const EvaluationResultSchema = new Schema<IEvaluationResult>(
  {
    evaluationId: { type: String, required: true, unique: true, index: true },
    executedAt: { type: Date, default: Date.now },
    aiProvider: { type: String, required: true },
    aiModel: { type: String, required: true },
    searchProvider: { type: String, required: true },
    totalCases: { type: Number, required: true },
    completedCases: { type: Number, required: true },
    failedCases: { type: Number, required: true },
    aggregateMetrics: {
      citationSupportPercentage: { type: Number, required: true },
      totalUnsupportedClaimsInReports: { type: Number, required: true },
      averageSectionCoveragePercentage: { type: Number, required: true },
      averageCostPerBrief: { type: Number, required: true },
      averageTimePerBriefMs: { type: Number, required: true },
    },
    caseResults: { type: Schema.Types.Mixed, default: [] },
  },
  {
    collection: 'EvaluationResults',
    timestamps: true,
  }
);

EvaluationResultSchema.index({ executedAt: -1 });

export const EvaluationResultModel = mongoose.model<IEvaluationResult>(
  'EvaluationResult',
  EvaluationResultSchema
);
