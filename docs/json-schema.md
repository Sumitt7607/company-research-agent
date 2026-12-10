# Structured JSON Report Schema (`1.0.0`)

Every completed or partial research report stored in `ResearchReports.structuredReport` and downloadable as `.json` conforms to the following schema:

```json
{
  "schemaVersion": "1.0.0",
  "runId": "run_1733500000000_ab12cd34",
  "generatedAt": "2026-12-06T17:00:00.000Z",
  "reportStatus": "COMPLETE",
  "partialReason": "Optional string present when reportStatus is PARTIAL",
  "company": {
    "officialName": "string",
    "website": "https://...",
    "country": "string (optional)",
    "industry": "string (optional)",
    "description": "string",
    "identificationEvidence": [
      { "url": "https://...", "title": "string", "snippet": "string" }
    ]
  },
  "sections": [
    {
      "section": "Company overview | Products and services | Business model and customers | Founders and leadership | Funding and financials | Recent news | Competitors | Risks or red flags",
      "summary": "string",
      "availability": "AVAILABLE | PARTIAL | NOT_PUBLICLY_AVAILABLE",
      "claims": [
        {
          "claimId": "clm-12345678",
          "claim": "Factual statement",
          "status": "VERIFIED | CONFLICTING | UNVERIFIED",
          "sourceUrl": "https://...",
          "sourceTitle": "Source title",
          "evidenceText": "Verbatim supporting quote from retrieved page",
          "publishedAt": "ISO timestamp or null",
          "retrievedAt": "ISO timestamp",
          "verificationNotes": "Auditor rationale",
          "conflictingClaims": [
            {
              "claim": "Conflicting factual statement",
              "sourceUrl": "https://...",
              "sourceTitle": "Conflicting source title",
              "publishedAt": "ISO timestamp or null"
            }
          ]
        }
      ]
    }
  ],
  "sources": [
    {
      "url": "https://...",
      "title": "string",
      "domain": "example.com",
      "publishedAt": "ISO timestamp or null",
      "retrievedAt": "ISO timestamp",
      "sourceType": "official | government | filing | news | database | other"
    }
  ],
  "verificationSummary": {
    "totalClaims": 0,
    "verified": 0,
    "conflicting": 0,
    "unverified": 0,
    "rejected": 0
  },
  "usage": {
    "inputTokens": 0,
    "outputTokens": 0,
    "totalTokens": 0,
    "estimatedCost": 0,
    "costIsEstimated": true,
    "tokenUsageAvailable": true,
    "searchCalls": 0,
    "llmCalls": 0,
    "pagesAttempted": 0,
    "pagesRetrieved": 0,
    "claimsExtracted": 0,
    "claimsVerified": 0,
    "claimsConflicting": 0,
    "claimsUnverified": 0,
    "claimsRejected": 0,
    "elapsedMs": 0
  }
}
```
