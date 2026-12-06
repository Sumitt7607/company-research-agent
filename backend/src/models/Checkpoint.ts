import mongoose, { Schema, Document } from 'mongoose';
import type { ResearchStatus } from '../types/index.js';

export interface ICheckpoint extends Document {
  runId: string;
  stage: ResearchStatus;
  completedQueries: string[];
  retrievedUrls: string[];
  extractedSourceIds: string[];
  verifiedClaimIds: string[];
  remainingQuestionIds: string[];
  iteration: number;
  savedAt: Date;
}

const CheckpointSchema = new Schema<ICheckpoint>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    stage: { type: String, required: true },
    completedQueries: { type: [String], default: [] },
    retrievedUrls: { type: [String], default: [] },
    extractedSourceIds: { type: [String], default: [] },
    verifiedClaimIds: { type: [String], default: [] },
    remainingQuestionIds: { type: [String], default: [] },
    iteration: { type: Number, default: 0 },
    savedAt: { type: Date, default: Date.now },
  },
  {
    collection: 'Checkpoints',
    timestamps: true,
  }
);

export const CheckpointModel = mongoose.model<ICheckpoint>('Checkpoint', CheckpointSchema);
