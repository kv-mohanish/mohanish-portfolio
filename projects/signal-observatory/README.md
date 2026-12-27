# Signal Observatory

**[Open live demo ↗](https://mohanish-signal-observatory.vercel.app/)**

An interactive, local-first LLM observability and evaluation dashboard. This portfolio project uses reproducible synthetic request traces (fake model names and illustrative token pricing), or accepts JSON traces supplied by the person using it. It does not contact an LLM, monitor a live service, store data on a server, or produce semantic quality judgments.

## Features
- Request volume, nearest-rank P95 latency, errors/timeouts, token usage and estimated cost in USD.
- Model/workflow/status filters and case-insensitive search, time-bucket latency chart and model distribution.
- Paginated trace explorer and details, including optional input/output/error fields.
- Deterministic request, latency, cost and supplied-quality checks; missing quality is unscored.
- Configurable P95, aggregate error rate, average cost and quality alert thresholds. Alerts update against the filtered dataset and never send notifications.
- JSON import with schema, duplicate ID, range, count and size validation; full or filtered JSON export. Import is in memory only and resets on refresh. Use synthetic or explicitly shareable data, not employer/customer secrets.

## Run locally
Requires Node 20+. There are no dependencies to install and no API keys or account signups.
```sh
npm ci
npm test
npm run dev
```
Open http://127.0.0.1:4173. Build with `npm run build`, serve the build with `npm run preview`. CI runs tests and build on push/PR.

## Vercel deploy
Import this repository in Vercel as an **Other** framework project (free tier where eligible). The included vercel.json sets build command `npm run build` and output directory `dist`. No secrets, paid services, function configuration or external API is required.

## Input schema
Upload an array or an object with a `traces` array; the maximum is 10,000 records or 15 MB, whichever comes first. Example:
```json
{
  "traces": [
    {
      "id": "trace-demo-001",
      "timestamp": "2026-12-26T10:00:00Z",
      "model": "Aurora Mini",
      "workflow": "Document extraction",
      "status": "success",
      "latencyMs": 640,
      "inputTokens": 900,
      "outputTokens": 250,
      "inputCostPerMillion": 0.25,
      "outputCostPerMillion": 1,
      "qualityScore": 0.9,
      "input": "Synthetic request",
      "output": "Synthetic response",
      "error": ""
    }
  ]
}
```
The ID must be unique. Status is success, error or timeout. Latency, cost rates and token counts must be finite and nonnegative, with integer token counts. Quality is in [0,1] or null. Input/output/error are optional text fields. Token prices are user-supplied USD per million tokens.

## Metric definitions
- P95 = nearest-rank percentile: sorted latency at index ceil(.95 × N) − 1. Empty datasets show no value.
- Estimated cost = sum of (inputTokens × inputCostPerMillion + outputTokens × outputCostPerMillion) / 1,000,000.
- Error rate = (error + timeout requests) / all selected requests.
- Mean quality = arithmetic mean of non-null supplied scores.
- Timeline uses 12 equal time buckets between earliest and latest trace. Missing buckets are gaps, not zero latency.
- Threshold comparisons: latency and cost above maximum, errors above maximum, mean quality below minimum. Per-trace evaluation separately tests status, latency, cost and quality.

## Architecture
Standards-based ES modules, semantic HTML, responsive CSS and native SVG charts. The pure analytics module uses the Node test runner and can be tested independently of the browser. Static deployment means the dashboard remains usable without a backend, and imported data is not sent to a server.


This source is included in the portfolio monorepo. Set Vercel's **Root Directory** to `projects/signal-observatory` for this project's independent deployment.
