import mongoose, { Schema, Document } from 'mongoose';
import type { ResearchQuestion } from '../types/index.js';

export interface IResearchPlan extends Document {
  runId: string;
  companyName: string;
  questions: ResearchQuestion[];
  iterationCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const ResearchPlanSchema = new Schema<IResearchPlan>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true },
    questions: [
      {
        id: { type: String, required: true },
        section: { type: String, required: true },
        question: { type: String, required: true },
        searchQueries: { type: [String], default: [] },
        priority: { type: String, enum: ['high', 'medium'], default: 'high' },
        completed: { type: Boolean, default: false },
      },
    ],
    iterationCount: { type: Number, default: 0 },
  },
  {
    collection: 'ResearchPlans',
    timestamps: true,
  }
);

export const ResearchPlanModel = mongoose.model<IResearchPlan>('ResearchPlan', ResearchPlanSchema);
