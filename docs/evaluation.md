# Evaluation Methodology & Dataset

## Benchmark Dataset
`evaluation/datasets/companies.json` contains **16 challenging company cases** across 6 categories:
- Large listed companies (`NVIDIA`, `Tata Consultancy Services`)
- Indian startups (`Razorpay`, `Zerodha`, `Zepto`, `Krutrim`)
- Small / growth companies (`Linear`, `PostHog`, `Sarvam AI`)
- Ambiguous names (`Apollo`, `Mercury`, `Notion`)
- Renamed company (`Block Inc`, formerly Square)
- Recently acquired company (`HashiCorp`, acquired by IBM)
- Non-existent companies (`Xylophone Quantum Dynamics Pvt Ltd`, `Zorblax Hyperion Robotics Corp`)

## Running Automated Evaluation
With `MONGODB_URI`, an AI provider key (`OPENAI_API_KEY` or `GEMINI_API_KEY`), and a search key (`TAVILY_API_KEY` or `SERPER_API_KEY`) configured in `.env`:

```bash
npm run eval
# Or run a subset:
npm run eval -- --limit=5
```

The script (`backend/src/evaluation/runEvaluation.ts`) executes the live `researchEngine` for each case, computes:
1. **Citation Support Percentage**: Percentage of extracted claims verified against retrieved source text.
2. **Unsupported Claims in Final Reports**: Count of `UNVERIFIED`/`REJECTED` claims reaching final reports.
3. **Section Coverage**: Average percentage of the 6 report sections populated with retrieved evidence.
4. **Average Cost per Brief** and **Average Time per Brief**.

Results are persisted in MongoDB (`EvaluationResults`) and viewable at `/evaluation` in the dashboard.

## Manual Verification
See `evaluation/manual-reviews/manual-evaluation.md` for the 5-company manual claim & citation audit log.
