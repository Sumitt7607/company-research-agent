import mongoose, { Schema, Document } from 'mongoose';

export type TraceEventType =
  | 'STAGE_CHANGE'
  | 'COMPANY_IDENTIFICATION'
  | 'RESEARCH_PLAN'
  | 'SEARCH_QUERY'
  | 'TOOL_CALL'
  | 'PAGE_FETCH'
  | 'CLAIM_EXTRACTION'
  | 'CLAIM_VERIFICATION'
  | 'LLM_CALL'
  | 'BUDGET_CHECK'
  | 'CHECKPOINT_SAVED'
  | 'ERROR'
  | 'RETRY'
  | 'SECURITY_FILTER';

export interface IExecutionTrace extends Document {
  runId: string;
  sequence: number;
  timestamp: Date;
  stage: string;
  eventType: TraceEventType;
  summary: string;
  durationMs?: number;
  tokensUsed?: {
    input: number;
    output: number;
    total: number;
  };
  estimatedCost?: number;
  details: Record<string, unknown>;
  error?: string;
}

const ExecutionTraceSchema = new Schema<IExecutionTrace>(
  {
    runId: { type: String, required: true, index: true },
    sequence: { type: Number, required: true },
    timestamp: { type: Date, default: Date.now },
    stage: { type: String, required: true },
    eventType: {
      type: String,
      required: true,
      enum: [
        'STAGE_CHANGE',
        'COMPANY_IDENTIFICATION',
        'RESEARCH_PLAN',
        'SEARCH_QUERY',
        'TOOL_CALL',
        'PAGE_FETCH',
        'CLAIM_EXTRACTION',
        'CLAIM_VERIFICATION',
        'LLM_CALL',
        'BUDGET_CHECK',
        'CHECKPOINT_SAVED',
        'ERROR',
        'RETRY',
        'SECURITY_FILTER',
      ],
    },
    summary: { type: String, required: true },
    durationMs: { type: Number },
    tokensUsed: {
      input: { type: Number },
      output: { type: Number },
      total: { type: Number },
    },
    estimatedCost: { type: Number },
    details: { type: Schema.Types.Mixed, default: {} },
    error: { type: String },
  },
  {
    collection: 'ExecutionTraces',
    timestamps: true,
  }
);

ExecutionTraceSchema.index({ runId: 1, sequence: 1 });

export const ExecutionTraceModel = mongoose.model<IExecutionTrace>(
  'ExecutionTrace',
  ExecutionTraceSchema
);
