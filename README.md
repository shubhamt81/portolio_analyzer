# Overlap — Portfolio Diversification Analyzer

Pick your mutual funds and direct equity holdings, see exactly which
underlying stocks overlap between them, how concentrated your real exposure
is, and get an AI-generated diversification insight — all in an Apple-style
web app.

## How it works

- You select mutual fund schemes and/or individual stocks and assign each an
  approximate portfolio allocation %.
- The backend looks up each fund's latest disclosed stock-level holdings
  (mutual funds in India only disclose holdings **monthly**, so there is no
  true real-time holdings feed — see "Data sources" below) and combines them
  with your direct equity picks into one underlying stock-exposure table.
- It computes overlap (stocks held via more than one source), a
  concentration/diversification score (based on the Herfindahl-Hirschman
  Index), sector allocation, and Venn-diagram set data.
- It fetches live market prices (via `yfinance`/Yahoo Finance) to value each
  position if you provide a total investment amount.
- An LLM (Claude) turns the numbers into a plain-English diversification
  insight with concrete suggestions.

## Project structure

```
backend/            FastAPI app
  app/
    data/            Seed dataset: funds.json, stocks.json
    services/        overlap.py (core analysis engine), prices.py (live prices), insights.py (LLM)
    routers/          /api/funds, /api/stocks, /api/portfolio/analyze, /api/insights
    main.py
  requirements.txt
  .env.example

frontend/            React + TypeScript + Vite + Tailwind v4
  src/
    components/       Hero, PortfolioBuilder, VennDiagram, SectorChart, ExposureTable, InsightsPanel, StatTile
    api.ts             typed fetch client
    types.ts           shared TS types matching backend models
```

## Data sources — read this before treating numbers as real

- **Fund holdings** (`backend/app/data/funds.json`): a curated seed dataset
  of 15 popular Indian mutual fund schemes with illustrative top-10 holdings,
  representative of typical recent portfolio composition. It is **not** a
  live feed. For production accuracy, replace/refresh this file from each
  AMC's published monthly factsheet (SEBI mandates monthly disclosure — there
  is no free official real-time API for this).
- **Stock prices**: fetched live from Yahoo Finance via `yfinance`. Yahoo
  aggressively rate-limits requests from cloud/datacenter IPs (HTTP 429) —
  this may fail in sandboxed/CI environments but should work from a normal
  home connection. The app degrades gracefully: if a price can't be fetched,
  the table shows `—` instead of breaking, since price is only needed to
  compute currency values — the core overlap/diversification analysis is
  based on allocation percentages and doesn't need it.
- **LLM insights**: calls the Anthropic Claude API. Without an API key it
  falls back to a rule-based summary built from the same numbers shown on
  the dashboard, so the app is fully usable without a key.

## Setup

### Backend

```bash
cd backend
python -m venv .venv
.venv/Scripts/activate        # Windows
# source .venv/bin/activate   # macOS/Linux
pip install -r requirements.txt
cp .env.example .env          # then edit .env and set ANTHROPIC_API_KEY
uvicorn app.main:app --reload --port 8000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 — the Vite dev server proxies `/api/*` to the
backend on port 8000 (see `frontend/vite.config.ts`).

### Environment variables (`backend/.env`)

| Variable | Purpose | Required |
|---|---|---|
| `ANTHROPIC_API_KEY` | Enables AI-generated insights | No — falls back to a rule-based summary |
| `ANTHROPIC_MODEL` | Model to use (default `claude-sonnet-5`) | No |
| `FRONTEND_ORIGIN` | CORS origin for the frontend | No — defaults to `http://localhost:5173` |

## Push to GitHub

The repo is already committed locally. To publish it under your account:

```bash
# create the repo first (github.com/new, or `gh repo create`), then:
git remote add origin https://github.com/shubhamt81/portfolio-overlap-analyzer.git
git push -u origin main
```

If a push returns `401`, your saved GitHub credential has expired — refresh it
with `gh auth login`, or via Git Credential Manager, then push again.

## Deployment

A [`render.yaml`](render.yaml) blueprint is included that deploys **both**
services from this one repo on [Render](https://render.com):

1. Push the repo to GitHub (above).
2. In Render: **New +** → **Blueprint** → connect this repo. It reads
   `render.yaml` and creates the backend (FastAPI) and frontend (static) services.
3. After the first deploy, set these in each service's **Environment** tab
   (they're marked `sync: false` so they are never stored in git):
   - Backend `ANTHROPIC_API_KEY` — **generate your own** at
     [console.anthropic.com](https://console.anthropic.com) → API Keys. This is
     the only place the key should ever live. **Never commit it to the repo.**
   - Backend `FRONTEND_ORIGIN` — the frontend service's URL (for CORS).
   - Frontend `VITE_API_BASE` — `<backend-url>/api`. Redeploy the frontend
     after setting it so the value is baked into the build.

The app works **without** the API key (insights fall back to a rule-based
summary), so you can deploy first and add the key whenever you like.

> Frontend-only hosts (GitHub Pages, plain Netlify/Vercel static) can serve the
> UI but **not** the Python backend — you still need a backend host (Render,
> Railway, Fly.io) for `/api`, with `VITE_API_BASE` pointed at it.

## Zerodha Kite Connect — import your real portfolio (optional)

Instead of picking funds/stocks by hand, you can connect a Zerodha account and
auto-import your actual holdings, then run the overlap analysis on them. This
uses only Kite's **free-tier, read-only** account-state endpoints (`holdings`,
`mf/holdings`) — which already embed `last_price`/P&L — so **no paid market-data
subscription is needed**. There is deliberately **no order placement / trading**
in this app; it's read-only.

**Why a backend is required (even per-session):** two browser walls make a pure
client-side Kite connection impossible — (1) `api.kite.trade` sends no CORS
headers, so a browser can't call it directly, and (2) the login→token exchange
must be signed with your `api_secret`, which can't be exposed in the browser. So
there is always a small server-side **relay**. On the static GitHub Pages build
the live connect is off (you still get the "Preview with sample data" demo).

### Per-session connection (nothing baked into the deploy)
Credentials are supplied **per browser session** and held only in memory — never
written to disk. Two modes, auto-selected by the UI:

- **Bring your own key** (no server config): the relay is deployed with *no*
  Kite env vars. Each user creates their own free app at
  [developers.kite.trade](https://developers.kite.trade/), enters their
  `api_key` + `api_secret` in the card, and logs in. Used only for that session.
- **Login-only** (shared app): start the relay with `KITE_API_KEY` /
  `KITE_API_SECRET` env vars, and users just click **Connect Zerodha** and log
  in — they never enter a key. Their per-session access token is still their own.

Setup (either mode):
1. Create an app at [developers.kite.trade](https://developers.kite.trade/).
2. Set its **Redirect URL** to `<backend-url>/api/kite/callback`
   (e.g. `http://localhost:8000/api/kite/callback` locally).
3. Run the backend and point the frontend at it (`VITE_API_BASE`). For
   login-only mode also set `KITE_API_KEY`/`KITE_API_SECRET` in `backend/.env`;
   for bring-your-own-key, leave them unset.

How the per-session flow works:
1. `POST /api/kite/session` with `{apiKey, apiSecret}` (or empty body to use env
   defaults) → stores creds in memory under an httponly session cookie, returns
   the Kite login URL.
2. User logs in on Kite → redirected to `/api/kite/callback?request_token=…` →
   relay exchanges it (checksum signed with *that session's* secret) → stores
   the access token in the same session.
3. `GET /api/kite/portfolio` → fetches holdings and maps them onto our dataset.

Notes / limitations:
- Kite access tokens **expire daily** (with 2FA) — reconnect each day. The app
  detects expiry and prompts a reconnect.
- Overlap decomposition needs each fund's underlying holdings, which we only
  have for the ~15 schemes in the seed dataset. Matched holdings get full
  analysis; others are imported and flagged "not in dataset".
- For split hosting the backend must be served over **HTTPS** (the session
  cookie is `Secure`).

Endpoints: `/api/kite/status`, `/api/kite/session`, `/api/kite/callback`,
`/api/kite/portfolio`, `/api/kite/logout`.

## Extending

- Swap `backend/app/data/funds.json` for a scraper/loader that pulls live
  AMC factsheets, or a paid data provider (Morningstar, Value Research,
  etc.) — the rest of the app is agnostic to how that file is populated as
  long as the shape matches.
- The Venn diagram currently visualizes up to 3 sources at once (ranked by
  allocation size); the full overlap detail for any number of sources is
  always available in the holdings table below it.
