import mongoose, { Schema, Document } from 'mongoose';

export interface ISource extends Document {
  runId: string;
  sourceId: string;
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  snippet: string;
  extractedText: string;
  publishedAt: string | null;
  retrievedAt: Date;
  sourceType: 'official' | 'government' | 'filing' | 'news' | 'database' | 'other';
  fetchStatus: 'SUCCESS' | 'FAILED' | 'TIMEOUT' | 'BLOCKED' | 'PAYWALL' | 'IRRELEVANT';
  httpStatus?: number;
  errorReason?: string;
  contentHash?: string;
  wordCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const SourceSchema = new Schema<ISource>(
  {
    runId: { type: String, required: true, index: true },
    sourceId: { type: String, required: true },
    url: { type: String, required: true },
    normalizedUrl: { type: String, required: true },
    domain: { type: String, required: true },
    title: { type: String, default: 'Untitled Source' },
    snippet: { type: String, default: '' },
    extractedText: { type: String, default: '' },
    publishedAt: { type: String, default: null },
    retrievedAt: { type: Date, default: Date.now },
    sourceType: {
      type: String,
      enum: ['official', 'government', 'filing', 'news', 'database', 'other'],
      default: 'other',
    },
    fetchStatus: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'TIMEOUT', 'BLOCKED', 'PAYWALL', 'IRRELEVANT'],
      required: true,
    },
    httpStatus: { type: Number },
    errorReason: { type: String },
    contentHash: { type: String },
    wordCount: { type: Number, default: 0 },
  },
  {
    collection: 'Sources',
    timestamps: true,
  }
);

SourceSchema.index({ runId: 1, normalizedUrl: 1 }, { unique: true });

export const SourceModel = mongoose.model<ISource>('Source', SourceSchema);
