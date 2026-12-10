# Company Research Agent

A production-ready, full-stack AI Company Research Agent that generates source-backed corporate research briefs using live web search, webpage content extraction, independent claim verification, MongoDB Atlas persistence, and real-time Server-Sent Events (SSE).

---

## Features
- **Multi-Stage Agent Pipeline**: Company Identification (with disambiguation & not-found handling) -> Research Planning -> Bounded Live Web Search -> Readability/Cheerio Extraction -> Claim Extraction -> Independent Claim Verification -> Markdown & JSON Report Generation.
- **Zero Fabrication Guarantee**: Every factual claim in the final report links to a retrieved source URL and supporting quote (`evidenceText`). Unverified or rejected claims are flagged or excluded; conflicting claims preserve all conflicting sources and dates.
- **Prompt Injection & SSRF Security**: Strips hidden DOM/scripts, blocks private/loopback/cloud-metadata IPs, wraps untrusted HTML in `<untrusted_web_content>` delimiters, and verifies lexical grounding before accepting claims.
- **Checkpoints, Budgets & Resumability**: Enforces time, token, cost, search-call, and page-count budgets. Saves checkpoints in MongoDB so interrupted runs can be resumed without repeating completed searches.
- **Real-Time SaaS Dashboard**: Dark-themed React + Tailwind UI with live SSE progress, disambiguation selector, Markdown/JSON/PDF report export, source evidence inspector, execution trace viewer, settings, and evaluation dashboard.

## Architecture
```mermaid
flowchart TD
    UI[React Dashboard + SSE Client] -->|REST / SSE| API[Express API Server]
    API --> Engine[Research Engine & Budget Guard]
    Engine --> S1[1. Company Identifier]
    S1 -->|AMBIGUOUS| Disambig[Pause for User Selection]
    S1 -->|NOT_FOUND| Halt[Halt Without Fabrication]
    S1 -->|FOUND| S2[2. Research Planner]
    S2 --> S3[3. Live Search & Readability Extractor]
    S3 -->|SSRF + Injection Filter| S4[4. Claim Extractor]
    S4 --> S5[5. Independent Claim Verifier]
    S5 -->|Lexical Grounding + Entailment| S6[6. Markdown & JSON Report Generator]
    Engine <--> DB[(MongoDB Atlas: 8 Collections)]
```

### How Planning & Verification Work
- **Planning (`backend/src/agents/researchPlanner.ts`)**: Converts the identified company profile into structured research questions and web queries covering all 8 report sections (`Company overview`, `Products and services`, `Business model and customers`, `Founders and leadership`, `Funding and financials`, `Recent news`, `Competitors`, `Risks or red flags`). The bounded loop runs a follow-up search pass if any section remains uncovered within budget.
- **Verification (`backend/src/verification/claimVerifier.ts`)**: Runs independently from extraction. First, `hasLexicalGrounding()` checks that the cited `evidenceText` actually appears in the retrieved webpage text. Next, the auditor LLM compares each claim against a 2,000-character context window from the stored source and assigns `VERIFIED`, `CONFLICTING` (preserving conflicting sources/dates), `UNVERIFIED`, or `REJECTED` (excluded from final reports).

See [docs/architecture.md](docs/architecture.md), [docs/api.md](docs/api.md), [DECISIONS.md](DECISIONS.md), [EVALUATION.md](EVALUATION.md), and [AI_USAGE.md](AI_USAGE.md) for full details.

## Output JSON Schema (`1.0.0`)
Each report stored in `ResearchReports.structuredReport` and downloadable as `.json` follows:
- `schemaVersion`: `"1.0.0"`
- `runId`, `generatedAt`, `reportStatus` (`"COMPLETE" | "PARTIAL"`), `partialReason?`
- `company`: `{ officialName, website, country?, industry?, description, identificationEvidence[] }`
- `sections[]`: `{ section, summary, availability, claims: [{ claimId, claim, status, sourceUrl, sourceTitle, evidenceText, publishedAt, retrievedAt, conflictingClaims? }] }`
- `sources[]`, `verificationSummary`, `usage`

Full schema specification: [docs/json-schema.md](docs/json-schema.md).

## Technology Stack
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, TanStack Query, React Hook Form, Zod, Lucide Icons, SSE.
- **Backend**: Node.js, Express, TypeScript, Zod, Mongoose (MongoDB Atlas), Axios, Cheerio, `@mozilla/readability`, JSDOM, OpenAI SDK, Google Generative AI SDK.
- **Search**: Tavily Search API / Serper Google Search API.
- **Testing & Evaluation**: Vitest, Supertest, 16-company benchmark dataset.

## Prerequisites
- **Node.js** `>= 20.x` (tested on `v22.12.0`)
- **npm** `>= 10.x`
- **MongoDB Atlas** cluster URI (or local MongoDB instance)
- **AI API Key**: OpenAI (`OPENAI_API_KEY`) or Google Gemini (`GEMINI_API_KEY`)
- **Search API Key**: Tavily (`TAVILY_API_KEY`) or Serper (`SERPER_API_KEY`)

## Installation
```bash
git clone <your-repo-url>
cd company-research-agent
npm install
```

## Environment Configuration
Copy `.env.example` to `.env` in the repository root and fill in your credentials:
```bash
cp .env.example .env
```
Key variables:
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/company-research?retryWrites=true&w=majority

AI_PROVIDER=openai
AI_MODEL=gpt-4o-mini
OPENAI_API_KEY=sk-...
GEMINI_API_KEY=

SEARCH_PROVIDER=tavily
TAVILY_API_KEY=tvly-...
SERPER_API_KEY=

MAX_RESEARCH_TIME_SECONDS=180
MAX_TOKEN_BUDGET=120000
MAX_ESTIMATED_COST=0.50
```
> Never commit `.env` or expose API keys to the frontend.

## MongoDB Atlas Setup
1. Create a free M0 cluster in MongoDB Atlas.
2. Create a database user with read/write permissions.
3. Whitelist your IP address (or `0.0.0.0/0` for development) in Network Access.
4. Copy the connection string into `MONGODB_URI` in `.env`.
5. Collections (`ResearchRuns`, `ResearchPlans`, `Sources`, `Claims`, `ResearchReports`, `ExecutionTraces`, `Checkpoints`, `EvaluationResults`) are created automatically on first write.

## API Provider Setup
- **AI Provider**: Set `AI_PROVIDER=openai` with `OPENAI_API_KEY`, or `AI_PROVIDER=gemini` with `GEMINI_API_KEY`. You can also switch active providers at runtime in the `/settings` page.
- **Search Provider**: Set `SEARCH_PROVIDER=tavily` with `TAVILY_API_KEY`, or `SEARCH_PROVIDER=serper` with `SERPER_API_KEY`.

## Running the Application
Start the backend and frontend in separate terminals:
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev:backend

# Terminal 2 — Frontend Dashboard (http://localhost:5173)
npm run dev:frontend
```
Check `GET http://localhost:5000/api/health` (or the status pill in the top-right header) to verify MongoDB and provider connectivity.

## Running Tests & Type Checks
```bash
# TypeScript check across backend & frontend
npm run typecheck

# Run unit & integration tests (security, SSRF, prompt injection, health/settings, reports)
npm run test

# Production build
npm run build
```

## Running Automated Evaluation
With `MONGODB_URI`, an AI key, and a search key configured in `.env`:
```bash
npm run eval
# Or run a smaller subset:
npm run eval -- --limit=5
```
Results are saved to `EvaluationResults` in MongoDB and displayed at `http://localhost:5173/evaluation`. See [docs/evaluation.md](docs/evaluation.md) and [evaluation/manual-reviews/manual-evaluation.md](evaluation/manual-reviews/manual-evaluation.md).

## Inspecting Research Traces
1. Open any run from the Dashboard (`/`).
2. Click **Trace** (or navigate to `/research/:id/trace`) to inspect:
   - Chronological trace events (`STAGE_CHANGE`, `SEARCH_QUERY`, `PAGE_FETCH`, `CLAIM_EXTRACTION`, `CLAIM_VERIFICATION`, `BUDGET_CHECK`, `CHECKPOINT_SAVED`, `SECURITY_FILTER`, `ERROR`).
   - The generated `ResearchPlan` and search queries.
   - Every retrieved `Source` with HTTP status, word count, and fetch errors.
   - Every extracted `Claim` with its verification status (`VERIFIED`, `CONFLICTING`, `UNVERIFIED`, `REJECTED`) and auditor rationale.

## Assumptions & Known Limitations
- **Assumptions**:
  - Publicly available web pages (official sites, news, filings) are sufficient to verify corporate facts; private financial metrics that are not disclosed publicly are marked `NOT_PUBLICLY_AVAILABLE` rather than estimated.
  - Token-to-USD cost is calculated from published model pricing tables (`costIsEstimated: true`) whenever the LLM provider returns token usage metadata.
- **Known Limitations**:
  - Pages behind hard paywalls, CAPTCHAs, or aggressive bot protection (HTTP 401/403) cannot be extracted and are recorded as `BLOCKED` or `PAYWALL` in `Sources`.
  - JavaScript-only SPAs that render zero text in initial HTML may yield low word counts unless Readability/Cheerio finds fallback content.
