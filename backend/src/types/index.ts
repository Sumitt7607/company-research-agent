export type ResearchStatus =
  | 'PENDING'
  | 'IDENTIFYING_COMPANY'
  | 'NEEDS_DISAMBIGUATION'
  | 'NOT_FOUND'
  | 'PLANNING'
  | 'SEARCHING'
  | 'EXTRACTING'
  | 'VERIFYING'
  | 'GENERATING_REPORT'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED'
  | 'CANCELLED';

export type ResearchStageLabel =
  | 'Identifying company'
  | 'Creating research plan'
  | 'Searching official company information'
  | 'Searching products and services'
  | 'Researching leadership'
  | 'Researching funding and financials'
  | 'Searching recent news'
  | 'Searching competitors and market landscape'
  | 'Searching risks and red flags'
  | 'Extracting source content'
  | 'Verifying factual claims'
  | 'Generating final report';

export type ClaimVerificationStatus =
  | 'VERIFIED'
  | 'CONFLICTING'
  | 'UNVERIFIED'
  | 'REJECTED';

export type ReportSectionName =
  | 'Company overview'
  | 'Products and services'
  | 'Business model and customers'
  | 'Founders and leadership'
  | 'Funding and financials'
  | 'Recent news'
  | 'Competitors'
  | 'Risks or red flags';

export interface CompanyCandidate {
  id: string;
  officialName: string;
  website?: string;
  country?: string;
  industry?: string;
  description: string;
  evidenceUrl: string;
  evidenceTitle: string;
}

export interface IdentifiedCompany {
  officialName: string;
  website: string;
  country?: string;
  industry?: string;
  description: string;
  identificationEvidence: Array<{
    url: string;
    title: string;
    snippet: string;
  }>;
}

export interface ResearchQuestion {
  id: string;
  section: ReportSectionName;
  question: string;
  searchQueries: string[];
  priority: 'high' | 'medium';
  completed: boolean;
}

export interface BudgetLimits {
  maxResearchTimeSeconds: number;
  maxTokenBudget: number;
  maxEstimatedCost: number;
  maxSearchCalls: number;
  maxPagesPerRun: number;
}

export interface UsageMetrics {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCost: number;
  costIsEstimated: boolean;
  tokenUsageAvailable: boolean;
  searchCalls: number;
  llmCalls: number;
  pagesAttempted: number;
  pagesRetrieved: number;
  claimsExtracted: number;
  claimsVerified: number;
  claimsConflicting: number;
  claimsUnverified: number;
  claimsRejected: number;
  elapsedMs: number;
}

export interface ProgressEvent {
  runId: string;
  status: ResearchStatus;
  stage: string;
  message: string;
  timestamp: string;
  metrics: UsageMetrics;
  partialReason?: string;
  candidates?: CompanyCandidate[];
}

export interface ReportClaimCitation {
  claimId: string;
  claim: string;
  status: ClaimVerificationStatus;
  sourceUrl: string;
  sourceTitle: string;
  evidenceText: string;
  publishedAt: string | null;
  retrievedAt: string;
  verificationNotes?: string;
  conflictingClaims?: Array<{
    claim: string;
    sourceUrl: string;
    sourceTitle: string;
    publishedAt: string | null;
  }>;
}

export interface ReportSectionContent {
  section: ReportSectionName;
  summary: string;
  availability: 'AVAILABLE' | 'PARTIAL' | 'NOT_PUBLICLY_AVAILABLE';
  claims: ReportClaimCitation[];
}

export interface StructuredResearchReport {
  schemaVersion: '1.0.0';
  runId: string;
  generatedAt: string;
  reportStatus: 'COMPLETE' | 'PARTIAL';
  partialReason?: string;
  company: IdentifiedCompany;
  sections: ReportSectionContent[];
  sources: Array<{
    url: string;
    title: string;
    domain: string;
    publishedAt: string | null;
    retrievedAt: string;
    sourceType: string;
  }>;
  verificationSummary: {
    totalClaims: number;
    verified: number;
    conflicting: number;
    unverified: number;
    rejected: number;
  };
  usage: UsageMetrics;
}
