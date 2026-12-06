import type {
  HealthResponse,
  ResearchReportResponse,
  ResearchRun,
  SettingsResponse,
} from '../types';

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = await res.json().catch(() => null);
  if (!res.ok || !payload?.success) {
    const message =
      payload?.error?.message || `Request failed with status ${res.status}`;
    throw new Error(message);
  }
  return payload.data as T;
}

export const api = {
  getHealth: () => apiFetch<HealthResponse>('/api/health'),

  getSettings: () => apiFetch<SettingsResponse>('/api/settings'),

  updateSettings: (body: Partial<SettingsResponse['settings']>) =>
    apiFetch<SettingsResponse>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  startResearch: (body: {
    companyName: string;
    website?: string;
    country?: string;
  }) =>
    apiFetch<{ runId: string; status: string; currentStage: string }>(
      '/api/research',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    ),

  listResearch: () =>
    apiFetch<{
      stats: {
        totalRuns: number;
        totalCompleted: number;
        totalPartial: number;
        totalFailed: number;
      };
      runs: ResearchRun[];
    }>('/api/research'),

  getResearchProgress: (runId: string) =>
    apiFetch<{
      runId: string;
      status: ResearchRun['status'];
      currentStage: string;
      usage: ResearchRun['usage'];
      budgets: ResearchRun['budgets'];
      identifiedCompany?: ResearchRun['identifiedCompany'];
      candidates?: ResearchRun['candidates'];
      partialReason?: string;
      errorMessage?: string;
      isActive: boolean;
    }>(`/api/research/${encodeURIComponent(runId)}/progress`),

  getResearchReport: (runId: string) =>
    apiFetch<ResearchReportResponse>(
      `/api/research/${encodeURIComponent(runId)}/report`
    ),

  getResearchTrace: (runId: string) =>
    apiFetch<{
      run: ResearchRun;
      plan: {
        questions: Array<{
          id: string;
          section: string;
          question: string;
          searchQueries: string[];
          priority: string;
          completed: boolean;
        }>;
        iterationCount: number;
      } | null;
      traces: Array<{
        sequence: number;
        timestamp: string;
        stage: string;
        eventType: string;
        summary: string;
        durationMs?: number;
        details: Record<string, unknown>;
        error?: string;
      }>;
      sources: Array<{
        sourceId: string;
        url: string;
        domain: string;
        title: string;
        sourceType: string;
        fetchStatus: string;
        httpStatus?: number;
        errorReason?: string;
        wordCount: number;
        publishedAt: string | null;
        retrievedAt: string;
        extractedText: string;
      }>;
      claims: Array<{
        claimId: string;
        claim: string;
        section: string;
        sourceUrl: string;
        sourceTitle: string;
        evidenceText: string;
        verificationStatus: string;
        verificationReason: string;
        publishedAt: string | null;
      }>;
      checkpoint: {
        stage: string;
        completedQueries: string[];
        retrievedUrls: string[];
        remainingQuestionIds: string[];
        iteration: number;
        savedAt: string;
      } | null;
    }>(`/api/research/${encodeURIComponent(runId)}/trace`),

  selectCandidate: (runId: string, candidateId: string) =>
    apiFetch<{ runId: string; message: string }>(
      `/api/research/${encodeURIComponent(runId)}/select-candidate`,
      {
        method: 'POST',
        body: JSON.stringify({ candidateId }),
      }
    ),

  resumeResearch: (runId: string) =>
    apiFetch<{ runId: string; message: string }>(
      `/api/research/${encodeURIComponent(runId)}/resume`,
      { method: 'POST' }
    ),

  cancelResearch: (runId: string) =>
    apiFetch<{ runId: string; cancelled: boolean; message: string }>(
      `/api/research/${encodeURIComponent(runId)}/cancel`,
      { method: 'POST' }
    ),

  deleteResearch: (runId: string) =>
    apiFetch<{ runId: string; deleted: boolean }>(
      `/api/research/${encodeURIComponent(runId)}`,
      { method: 'DELETE' }
    ),

  getEvaluationResults: () =>
    apiFetch<
      Array<{
        evaluationId: string;
        executedAt: string;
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
        caseResults: Array<{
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
        }>;
      }>
    >('/api/evaluation/results'),
};
