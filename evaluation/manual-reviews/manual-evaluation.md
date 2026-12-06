# Manual Claim & Citation Verification Log

This document provides the structured manual audit protocol for verifying five benchmark companies from `evaluation/datasets/companies.json`. Each entry records the claim checked, the exact source URL, the retrieved evidence excerpt, whether the claim is supported, and notes on conflicts or missing information.

> **Note:** Populate the live `Retrieved Evidence` and `Supported` columns after executing `npm run eval` with your configured API keys and inspecting the generated reports in the UI (`/research/:id/report`).

---

## 1. NVIDIA (`eval-01` — Large Listed Company)
- **Company Name**: NVIDIA Corporation (`https://www.nvidia.com`)
- **Claim Checked**: NVIDIA designs GPUs and accelerated computing platforms for AI and data centers.
- **Source URL**: `https://www.nvidia.com/en-us/about-nvidia/` *(verify exact URL from run trace)*
- **Retrieved Evidence**: *(Paste verbatim `evidenceText` from `/research/:id/report` -> View Evidence)*
- **Supported**: `[ ] Yes` / `[ ] No` / `[ ] Partial`
- **Notes on Conflicts or Missing Information**: Publicly listed (NASDAQ: NVDA); verify whether quarterly revenue figures in news articles match SEC 10-Q/10-K dates.

---

## 2. Razorpay (`eval-03` — Indian Startup)
- **Company Name**: Razorpay (`https://razorpay.com`)
- **Claim Checked**: Razorpay was founded by Harshil Mathur and Shashank Kumar in 2014 and provides payment gateway and banking solutions in India.
- **Source URL**: `https://razorpay.com/about/` *(verify exact URL from run trace)*
- **Retrieved Evidence**: *(Paste verbatim `evidenceText` from `/research/:id/report` -> View Evidence)*
- **Supported**: `[ ] Yes` / `[ ] No` / `[ ] Partial`
- **Notes on Conflicts or Missing Information**: Private company; annual revenue/valuation figures may vary across news outlets and should be flagged `CONFLICTING` if dates differ.

---

## 3. Linear (`eval-07` — Small / Growth SaaS Company)
- **Company Name**: Linear (`https://linear.app`)
- **Claim Checked**: Linear builds software issue-tracking and product management tools for engineering teams.
- **Source URL**: `https://linear.app/about` *(verify exact URL from run trace)*
- **Retrieved Evidence**: *(Paste verbatim `evidenceText` from `/research/:id/report` -> View Evidence)*
- **Supported**: `[ ] Yes` / `[ ] No` / `[ ] Partial`
- **Notes on Conflicts or Missing Information**: Private company; revenue is not publicly disclosed and should be marked `NOT_PUBLICLY_AVAILABLE` rather than estimated.

---

## 4. Block Inc (`eval-13` — Renamed Company, formerly Square)
- **Company Name**: Block, Inc. (`https://block.xyz`)
- **Claim Checked**: Square, Inc. renamed itself to Block, Inc. in December 2021.
- **Source URL**: `https://block.xyz/` *(verify exact URL from run trace)*
- **Retrieved Evidence**: *(Paste verbatim `evidenceText` from `/research/:id/report` -> View Evidence)*
- **Supported**: `[ ] Yes` / `[ ] No` / `[ ] Partial`
- **Notes on Conflicts or Missing Information**: Check that the agent links Square's historical products (Square, Cash App, TIDAL) under Block, Inc. without confusing it with unrelated "Block" entities.

---

## 5. HashiCorp (`eval-14` — Recently Acquired Company)
- **Company Name**: HashiCorp (`https://www.hashicorp.com`)
- **Claim Checked**: IBM announced and completed/progressed the acquisition of HashiCorp.
- **Source URL**: `https://www.hashicorp.com/` *(verify exact URL from run trace)*
- **Retrieved Evidence**: *(Paste verbatim `evidenceText` from `/research/:id/report` -> View Evidence)*
- **Supported**: `[ ] Yes` / `[ ] No` / `[ ] Partial`
- **Notes on Conflicts or Missing Information**: Verify publication dates on acquisition announcement vs. regulatory approval/completion articles to ensure conflicting status timelines are preserved.
