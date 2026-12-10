# System Architecture

## Overview
The **Company Research Agent** is a multi-stage, source-grounded corporate intelligence system built with a React + TypeScript frontend, an Express + TypeScript backend, and MongoDB Atlas persistence.

## Multi-Stage Agent Pipeline
1. **Stage 1 — Company Identification (`backend/src/agents/companyIdentifier.ts`)**
   - Executes live web search for the user-provided company name, optional website, and optional country.
   - Resolves into `FOUND`, `AMBIGUOUS` (pauses and returns candidates for user disambiguation), or `NOT_FOUND` (halts without fabrication).
2. **Stage 2 — Research Planning (`backend/src/agents/researchPlanner.ts`)**
   - Generates structured research questions and search queries across all 8 required report sections (`Company overview`, `Products and services`, `Business model and customers`, `Founders and leadership`, `Funding and financials`, `Recent news`, `Competitors`, `Risks or red flags`).
3. **Stage 3 — Live Web Search & Content Extraction (`backend/src/providers/searchProvider.ts`, `backend/src/research/webExtractor.ts`)**
   - Prioritizes official company domains, government/regulatory filings, reputable news outlets, and business databases.
   - Enforces SSRF protection (`validatePublicUrl`) blocking loopback, link-local, cloud metadata, and private IP ranges.
   - Extracts clean text via `@mozilla/readability` + `cheerio`, stripping hidden DOM elements, scripts, and HTML comments.
4. **Stage 4 — Information Extraction (`backend/src/agents/claimExtractor.ts`)**
   - Wraps all retrieved webpage text in `<untrusted_web_content>` tags.
   - Extracts atomic factual claims paired with verbatim `evidenceText`, `sourceUrl`, `sourceTitle`, `publishedAt`, and `retrievedAt`.
5. **Stage 5 — Independent Claim Verification (`backend/src/verification/claimVerifier.ts`)**
   - Performs deterministic lexical grounding (`hasLexicalGrounding`) against the stored `Sources` text, followed by LLM entailment auditing.
   - Assigns `VERIFIED`, `CONFLICTING`, `UNVERIFIED`, or `REJECTED`. Rejected claims are excluded from final reports; conflicting claims preserve both sources and dates.
6. **Stage 6 — Report Generation (`backend/src/agents/reportGenerator.ts`)**
   - Compiles both human-readable Markdown and schema-validated JSON (`schemaVersion: "1.0.0"`) from verified data.
   - Marks reports `PARTIAL` with `partialReason` if budget, time, or user cancellation limits are reached.

## Persistence & Resumability
- 8 MongoDB collections: `ResearchRuns`, `ResearchPlans`, `Sources`, `Claims`, `ResearchReports`, `ExecutionTraces`, `Checkpoints`, `EvaluationResults`.
- Checkpoints record completed queries, retrieved URLs, extracted sources, and remaining questions so interrupted runs can resume without repeating completed searches.
- Real-time progress is streamed to the frontend via Server-Sent Events (`GET /api/research/:id/events`).
