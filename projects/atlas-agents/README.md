# Atlas Agents

**[Open live demo ↗](https://mohanish-atlas-agent.vercel.app/)**

A runnable, evidence-grounded multi-agent orchestration workspace. Provide an objective and 1–16 text sources, let a planner choose and execute an agent dependency graph, inspect each agent/tool trace, and download the resulting evidence report as JSON.

**Deterministic local mode.** This application runs actual local tools, not an LLM, external search, or simulated AI API calls. All sample documents are fictional. Generated reports extract text and numerical observations from supplied documents; they do not verify claims, normalize numbers, or invent missing evidence.

## Run

Node.js 22+; no packages or API keys needed.

```sh
npm start
# Open http://127.0.0.1:3000
npm test
npm run check
```

Choose a preset or edit the objective/documents, then select **Run mission**. The auto-router selects answer, research, or compare based on objective keywords; explicit workflow mode overrides it.

## Architecture

```mermaid
flowchart LR
  A[Objective + source documents] --> B[Planner / Router]
  B --> C[Retrieval: lexical scoring]
  C --> D[Research: query expansion]
  D --> E[Analysis: numeric observations]
  C --> F[Synthesis: cited extracts]
  D --> F
  E --> F
  F --> G[Report + graph + trace]
```

- Planner classifies the task and constructs explicit dependencies.
- Retrieval ranks matching passages using term-frequency / inverse-document-frequency-style lexical scoring.
- Research expands a small vocabulary of related terms and diversifies source results.
- Analysis extracts numerical mentions and matched-source coverage from evidence.
- Synthesis produces cited source extracts and reports insufficient evidence when no relevant passages match.
- Every executed stage records actual tool inputs, outputs, timestamps, and measured runtime. The UI displays the completed graph/trace when the HTTP response arrives, not a fabricated live stream.

## Deployment to Vercel

Import this project as a new Vercel project, choose **Other** (no framework), select Node.js 22, and use the root directory. The supplied `vercel.json` serves static files in `public/` and exposes `api/run.js` as a Node.js serverless function. No environment variables or paid model calls are required. This repository does not itself provision a Vercel account or deploy a site.

## API

`POST /api/run` with JSON:

```json
{"query":"Compare pricing and latency","mode":"compare","documents":[{"title":"Option A","text":"Pricing is $30 monthly. Latency is 200 ms."},{"title":"Option B","text":"Pricing is $40 monthly. Latency is 100 ms."}]}
```

Returns mission ID, mode, status, route, dependency plan, chronological trace, evidence, report and metrics. Input validation: query 5–1,000 chars, 1–16 sources, title 1–100 chars, text 15–8,000 chars, 80,000 aggregate text chars, and 256 KiB JSON body. Status codes 400 invalid input, 405 invalid method, 413 oversized, 415 wrong content type, 500 execution failure.

## Privacy and limits

Documents are passed to the app server for processing; do not enter confidential information on a deployment you do not control. No external calls, database, history, persistence or analytics in the application. Serverless infrastructure can have its own logs. Lexical retrieval can miss paraphrases. Numeric mentions are quoted, not interpreted as verified facts or compared across arbitrary units. No model reasoning or semantic entailment. Production public deployment should add request-rate controls, authentication if needed, logging/retention policies and load testing.

## Quality checks

The included GitHub Actions workflow runs the backend unit/HTTP suite and a real Playwright Chromium smoke suite (desktop mission execution and report download, alternate routing, validation and mobile layout). To run the optional browser suite locally with a working Chromium installation:

```sh
python -m pip install playwright
python -m playwright install chromium
python test/browser_smoke.py
```

The local engine and HTTP suite were verified independently. Browser automation requires a compatible Chromium binary.


This source is included in the portfolio monorepo. Set Vercel's **Root Directory** to `projects/atlas-agents` for this project's independent deployment.
