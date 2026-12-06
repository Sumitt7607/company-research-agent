# AI Tool Disclosure & Engineering Notes

## 1. AI Tools Used & For What
- **Google Antigravity (AI Coding Assistant)**: Used for initial monorepo scaffolding, TypeScript boilerplate across Express/Mongoose models and React/Tailwind pages, unit test generation, and drafting documentation.
- **Runtime Models Integrated into the Application**:
  - **Google Gemini (`gemini-3.5-flash-lite` / `gemini-3.1-flash-lite`)** and **OpenAI (`gpt-4o-mini`)** for entity disambiguation, research planning, claim extraction, and claim verification.
  - **Tavily / Serper** for live web search.

## 2. Places Where AI-Generated Code Had Bugs & How We Found and Fixed Them
1. **Retired Model & Opaque `fetch failed` in `GeminiProvider`**:
   - *Bug*: Initial code defaulted to `gemini-2.0-flash` via `@google/generative-ai` (`undici` `fetch`). When tested live, `gemini-2.0-flash` returned `404` (retired) and `gemini-3.8-flash` threw opaque `TypeError: fetch failed` errors instead of surfacing HTTP `503`.
   - *How Found & Fixed*: Ran a live Node diagnostic script against the Gemini API, replaced `undici` `fetch` with `axios` REST calls, probed available Flash models, and implemented automatic fallback starting from `gemini-3.5-flash-lite` in [backend/src/providers/aiProvider.ts](backend/src/providers/aiProvider.ts).
2. **Overly Strict Zod Schemas on LLM Outputs**:
   - *Bug*: Initial Zod schemas used `.optional()` (rejecting `null`) and assumed exact keys (`questions`, `searchQueries`) without preprocessing. Live runs on `"Nexcore Technologies"` and `"Tata Motors Ltd."` failed with Zod `invalid_type` errors when Gemini returned `null` or `queries`.
   - *How Found & Fixed*: Observed live SSE failure events in the UI and End-to-End Node test logs; updated schemas to `.nullish()` with `z.preprocess()` normalizers and explicit JSON schema examples in [companyIdentifier.ts](backend/src/agents/companyIdentifier.ts) and [researchPlanner.ts](backend/src/agents/researchPlanner.ts).
3. **Localhost Proxy Interference in Prompt Injection Test**:
   - *Bug*: Initial `promptInjection.test.ts` returned `FAILED` when fetching the local `127.0.0.1` malicious test server because `axios` respected sandbox proxy settings and the HTML fixture had `< 25` visible words after hidden-DOM stripping.
   - *How Found & Fixed*: Expanded the test HTML fixture to a realistic article length and added `proxy: false` when `allowLocalhostForTest: true` in [backend/src/research/webExtractor.ts](backend/src/research/webExtractor.ts).

## 3. Parts Redesigned / Engineered Specifically for Reliability
- **Deterministic Lexical Grounding (`hasLexicalGrounding`)** in [claimVerifier.ts](backend/src/verification/claimVerifier.ts) so the LLM auditor cannot mark a claim `VERIFIED` unless its `evidenceText` is actually grounded in the retrieved webpage text.
- **MongoDB Startup Retry** in [connection.ts](backend/src/database/connection.ts) to recover from transient Atlas `querySrv ETIMEOUT` errors.
- **Graceful Budget & Partial Report Pipeline** in [researchEngine.ts](backend/src/services/researchEngine.ts) ensuring runs stop cleanly and persist a `PARTIAL` report rather than crashing or timing out.
