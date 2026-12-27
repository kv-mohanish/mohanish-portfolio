# TalentGraph — Talent Intelligence Studio

**[Open live demo ↗](https://talentgraph-sepia.vercel.app/)**

An interactive, browser-only talent operations portfolio project. Built with React 19, Vite and a deterministic, independently tested JavaScript matching engine. All included candidates are synthetic profile labels, not real people.

## Run locally

Requires Node.js 20.19+ (Node 22+ recommended).

```sh
npm install
npm test
npm run dev
```

Open the Vite URL. Run `npm run build` for a production bundle and `npm run preview` to inspect it.

## What works

- Overview and role-specific skill coverage distribution.
- Search and filters by skill or manual stage; original order or optional coverage sorting.
- Expand a profile to see matched and unlisted requirements, evidence and the deterministic score formula.
- Browse the sample role library and switch roles.
- Manually move profiles through New / Review / Interview / Archived.
- Import synthetic JSON records, validate IDs and fields, export CSV or JSON, download a template and reset local records.
- Persist changes in browser local storage. No backend, external API, subscriptions or accounts required.

## Matching formula and limitations

Role-required skills are worth two points, preferred skills one point. Normalize skill names case-insensitively and count distinct exact skill matches; coverage = rounded matched weighted points / total role points × 100. Missing evidence is **not** evidence of missing ability. No ML or predictive hiring model is implemented. The app does not automatically reject, hire, rank by protected characteristics or set candidate stages. Users are responsible for meaningful human review.

Use only fictional profiles. Do not import applicant personal data; the demo has no authentication, encryption or secure server storage. CSV export escapes formula-prefixed cells. Resetting or clearing site storage deletes this demo's browser state.

## Deployment on Vercel

Import this project repository in an authorized Vercel account, choose Vite as framework, use `npm run build` and output directory `dist`. No environment variables or external services are required. The checked-in `vercel.json` supplies the build settings and basic security headers. No account is created by the app.

## Tests

`npm test` validates matching math, normalization, filtering, pipeline state, import validation, coverage and CSV escaping using Node's built-in test runner.

Optional end-to-end browser checks: install Python Playwright and its Chromium shell (`python -m pip install playwright` then `python -m playwright install chromium --only-shell`). Run `npm run preview -- --port 4173`, then `python tests/ui_smoke.py` in a second terminal. The smoke test uses synthetic records only.


This source is included in the portfolio monorepo. Set Vercel's **Root Directory** to `projects/talentgraph` for this project's independent deployment.
