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

export type ClaimVerificationStatus =
  | 'VERIFIED'
  | 'CONFLICTING'
  | 'UNVERIFIED'
  | 'REJECTED';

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

export interface BudgetLimits {
  maxResearchTimeSeconds: number;
  maxTokenBudget: number;
  maxEstimatedCost: number;
  maxSearchCalls: number;
  maxPagesPerRun: number;
}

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

export interface ResearchRun {
  runId: string;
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
  startedAt: string;
  completedAt?: string;
  createdAt: string;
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
  section: string;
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

export interface ResearchReportResponse {
  runId: string;
  companyName: string;
  reportStatus: 'COMPLETE' | 'PARTIAL';
  markdown: string;
  structuredReport: StructuredResearchReport;
}

export interface HealthResponse {
  status: 'healthy' | 'degraded';
  timestamp: string;
  uptimeSeconds: number;
  database: {
    configured: boolean;
    connected: boolean;
    error: string | null;
  };
  integrations: {
    database: { configured: boolean };
    ai: {
      openaiConfigured: boolean;
      geminiConfigured: boolean;
      activeProvider: 'openai' | 'gemini';
      activeModel: string;
    };
    search: {
      tavilyConfigured: boolean;
      serperConfigured: boolean;
      activeProvider: 'tavily' | 'serper';
    };
  };
  missingIntegrations: string[];
}

export interface SettingsResponse {
  settings: {
    aiProvider: 'openai' | 'gemini';
    aiModel: string;
    searchProvider: 'tavily' | 'serper';
    maxResearchTimeSeconds: number;
    maxTokenBudget: number;
    maxEstimatedCost: number;
    maxSearchCalls: number;
    maxPagesPerRun: number;
  };
  providers: HealthResponse['integrations'];
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  searchLimit: number;
}

export interface SearchQuota {
  tier: 'guest' | 'authenticated';
  used: number;
  limit: number;
  remaining: number;
  guestLimit: number;
  authenticatedLimit: number;
  resetsAt: string;
}

export interface AuthMeResponse {
  user: AuthUser | null;
  quota: SearchQuota;
}

export interface AuthLoginResponse {
  token: string;
  user: AuthUser;
  quota: SearchQuota;
}
