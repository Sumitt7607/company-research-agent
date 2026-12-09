import mongoose, { Schema, Document } from 'mongoose';
import type {
  BudgetLimits,
  CompanyCandidate,
  IdentifiedCompany,
  ResearchStatus,
  UsageMetrics,
} from '../types/index.js';

export interface IResearchRun extends Document {
  runId: string;
  userId?: string;
  userEmail?: string;
  guestId?: string;
  input: {
    companyName: string;
    website?: string;
    country?: string;
  };
  status: ResearchStatus;
  currentStage: string;
  aiProvider: 'openai' | 'gemini';
  aiModel: string;
  searchProvider: 'tavily' | 'serper';
  budgets: BudgetLimits;
  usage: UsageMetrics;
  identifiedCompany?: IdentifiedCompany;
  candidates?: CompanyCandidate[];
  partialReason?: string;
  errorMessage?: string;
  startedAt: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ResearchRunSchema = new Schema<IResearchRun>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    userEmail: { type: String, lowercase: true, trim: true, index: true },
    guestId: { type: String, index: true },
    input: {
      companyName: { type: String, required: true, trim: true },
      website: { type: String, trim: true },
      country: { type: String, trim: true },
    },
    status: {
      type: String,
      required: true,
      enum: [
        'PENDING',
        'IDENTIFYING_COMPANY',
        'NEEDS_DISAMBIGUATION',
        'NOT_FOUND',
        'PLANNING',
        'SEARCHING',
        'EXTRACTING',
        'VERIFYING',
        'GENERATING_REPORT',
        'COMPLETED',
        'PARTIAL',
        'FAILED',
        'CANCELLED',
      ],
      default: 'PENDING',
      index: true,
    },
    currentStage: { type: String, default: 'Pending' },
    aiProvider: { type: String, enum: ['openai', 'gemini'], required: true },
    aiModel: { type: String, required: true },
    searchProvider: { type: String, enum: ['tavily', 'serper'], required: true },
    budgets: {
      maxResearchTimeSeconds: { type: Number, required: true },
      maxTokenBudget: { type: Number, required: true },
      maxEstimatedCost: { type: Number, required: true },
      maxSearchCalls: { type: Number, required: true },
      maxPagesPerRun: { type: Number, required: true },
    },
    usage: {
      inputTokens: { type: Number, default: 0 },
      outputTokens: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
      estimatedCost: { type: Number, default: 0 },
      costIsEstimated: { type: Boolean, default: true },
      tokenUsageAvailable: { type: Boolean, default: true },
      searchCalls: { type: Number, default: 0 },
      llmCalls: { type: Number, default: 0 },
      pagesAttempted: { type: Number, default: 0 },
      pagesRetrieved: { type: Number, default: 0 },
      claimsExtracted: { type: Number, default: 0 },
      claimsVerified: { type: Number, default: 0 },
      claimsConflicting: { type: Number, default: 0 },
      claimsUnverified: { type: Number, default: 0 },
      claimsRejected: { type: Number, default: 0 },
      elapsedMs: { type: Number, default: 0 },
    },
    identifiedCompany: { type: Schema.Types.Mixed },
    candidates: { type: [Schema.Types.Mixed], default: undefined },
    partialReason: { type: String },
    errorMessage: { type: String },
    startedAt: { type: Date, default: Date.now },
    completedAt: { type: Date },
  },
  {
    collection: 'ResearchRuns',
    timestamps: true,
  }
);

ResearchRunSchema.index({ createdAt: -1 });
ResearchRunSchema.index({ 'input.companyName': 1, createdAt: -1 });

export const ResearchRunModel = mongoose.model<IResearchRun>('ResearchRun', ResearchRunSchema);
