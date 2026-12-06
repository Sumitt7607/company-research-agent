# Key Architecture & Design Decisions

Here are the five most important engineering decisions made in building the **Company Research Agent**, the alternatives rejected, and why.

---

## 1. Multi-Stage Pipeline with Independent Verification vs. Single-Prompt Generation
- **Decision**: Decompose research into 6 distinct stages (Identification → Planning → Bounded Web Search & Extraction → Claim Extraction → Independent Claim Verification → Report Generation) with separate LLM calls and deterministic checks.
- **Rejected Alternative**: Sending search snippets to a single LLM call to write the entire Markdown report directly.
- **Why**: Single-prompt generation routinely hallucinates citations, blends facts across unrelated companies with similar names, and cannot reliably separate verified claims from unverified or conflicting ones. Separating extraction from verification—and requiring `hasLexicalGrounding(evidenceText, sourceFullText)` before LLM auditing—prevents fabricated citations from reaching the final report.

## 2. Full Webpage Extraction (`@mozilla/readability` + `cheerio`) vs. Search Snippets Alone
- **Decision**: Fetch each prioritized URL over HTTP(S), validate against SSRF rules, strip hidden/script DOM nodes, and extract full article text via `@mozilla/readability` (with `cheerio` fallback).
- **Rejected Alternative**: Relying solely on 2–3 sentence snippets returned by Tavily or Serper.
- **Why**: Search snippets lack surrounding context, publication dates, and nuance (e.g., whether a funding figure is rumored vs. closed, or which subsidiary it applies to). Retrieving full page text also lets us record exact `fetchStatus` (`SUCCESS`, `PAYWALL`, `BLOCKED`, `TIMEOUT`, `FAILED`) in `Sources`.

## 3. MongoDB Atlas 8-Collection Normalized Schema vs. Single-Document Blob
- **Decision**: Persist `ResearchRuns`, `ResearchPlans`, `Sources`, `Claims`, `ResearchReports`, `ExecutionTraces`, `Checkpoints`, and `EvaluationResults` as separate indexed Mongoose collections linked by `runId`.
- **Rejected Alternative**: Storing an entire run as one giant nested JSON document or keeping state only in memory.
- **Why**: Separate collections enable incremental checkpointing after every search/extraction batch, efficient querying of execution traces and claims without loading multi-megabyte HTML texts, and safe resuming from the exact last checkpoint without repeating completed web searches.

## 4. Direct `axios` REST Client with Model Fallback vs. Default SDK `fetch`
- **Decision**: Call Gemini's `generateContent` REST endpoint via `axios` with explicit timeouts, retries, and automatic fallback across `gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.8-flash` on `503`/`429`/`404`.
- **Rejected Alternative**: Using `@google/generative-ai`'s default `undici` `fetch` against a single hardcoded model.
- **Why**: During live testing, `undici` surfaced opaque `TypeError: fetch failed` errors and single models occasionally returned `503 UNAVAILABLE` under load. Switching to `axios` + fallback surfaced exact HTTP status codes and kept runs resilient without manual intervention.

## 5. Defense-in-Depth Against Prompt Injection & SSRF
- **Decision**: Combine URL/DNS/IP-range SSRF blocking (`validatePublicUrl`), hidden-DOM/comment stripping (`extractTextFromHtml`), regex pattern detection (`sanitizeUntrustedText`), `<untrusted_web_content>` prompt isolation, and deterministic lexical grounding (`hasLexicalGrounding`).
- **Rejected Alternative**: Passing raw scraped HTML/text directly into prompts or relying only on "please ignore prompt injections" in the system prompt.
- **Why**: Untrusted webpages can embed hidden `display:none` instructions or malicious text. Stripping hidden elements, isolating content in XML delimiters, and enforcing deterministic lexical grounding guarantees injected directives cannot become verified claims.
