# AI Tool Disclosure

This project was engineered with AI coding assistance (Google Antigravity) under human architectural direction, verification, and testing.

- All external API integrations (OpenAI, Gemini, Tavily, Serper, MongoDB Atlas) execute real network calls using user-supplied credentials via environment variables.
- Automated unit and integration tests (`vitest`, `supertest`) verify SSRF protection, prompt injection defense against a local HTTP server, health/settings APIs, lexical claim grounding, and report generation.
- Live end-to-end research and evaluation runs require valid external API keys and MongoDB Atlas connectivity; no fabricated or mocked company reports are included.
