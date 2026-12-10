import mongoose, { Schema, Document } from 'mongoose';
import type { ClaimVerificationStatus, ReportSectionName } from '../types/index.js';

export interface IClaim extends Document {
  runId: string;
  claimId: string;
  claim: string;
  section: ReportSectionName;
  sourceUrl: string;
  sourceTitle: string;
  evidenceText: string;
  publishedAt: string | null;
  retrievedAt: string;
  verificationStatus: ClaimVerificationStatus;
  verificationReason: string;
  conflictsWithClaimIds: string[];
  createdAt: Date;
  updatedAt: Date;
}

const ClaimSchema = new Schema<IClaim>(
  {
    runId: { type: String, required: true, index: true },
    claimId: { type: String, required: true },
    claim: { type: String, required: true },
    section: {
      type: String,
      required: true,
      enum: [
        'Company overview',
        'Products and services',
        'Business model and customers',
        'Founders and leadership',
        'Funding and financials',
        'Recent news',
        'Competitors',
        'Risks or red flags',
      ],
    },
    sourceUrl: { type: String, required: true },
    sourceTitle: { type: String, required: true },
    evidenceText: { type: String, required: true },
    publishedAt: { type: String, default: null },
    retrievedAt: { type: String, required: true },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'CONFLICTING', 'UNVERIFIED', 'REJECTED'],
      default: 'UNVERIFIED',
      index: true,
    },
    verificationReason: { type: String, default: '' },
    conflictsWithClaimIds: { type: [String], default: [] },
  },
  {
    collection: 'Claims',
    timestamps: true,
  }
);

ClaimSchema.index({ runId: 1, claimId: 1 }, { unique: true });

export const ClaimModel = mongoose.model<IClaim>('Claim', ClaimSchema);
