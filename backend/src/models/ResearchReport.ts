import mongoose, { Schema, Document } from 'mongoose';
import type { StructuredResearchReport } from '../types/index.js';

export interface IResearchReport extends Document {
  runId: string;
  companyName: string;
  reportStatus: 'COMPLETE' | 'PARTIAL';
  markdown: string;
  structuredReport: StructuredResearchReport;
  createdAt: Date;
  updatedAt: Date;
}

const ResearchReportSchema = new Schema<IResearchReport>(
  {
    runId: { type: String, required: true, unique: true, index: true },
    companyName: { type: String, required: true },
    reportStatus: { type: String, enum: ['COMPLETE', 'PARTIAL'], required: true },
    markdown: { type: String, required: true },
    structuredReport: { type: Schema.Types.Mixed, required: true },
  },
  {
    collection: 'ResearchReports',
    timestamps: true,
  }
);

export const ResearchReportModel = mongoose.model<IResearchReport>(
  'ResearchReport',
  ResearchReportSchema
);
