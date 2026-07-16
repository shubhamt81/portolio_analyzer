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

## Extending

- Swap `backend/app/data/funds.json` for a scraper/loader that pulls live
  AMC factsheets, or a paid data provider (Morningstar, Value Research,
  etc.) — the rest of the app is agnostic to how that file is populated as
  long as the shape matches.
- The Venn diagram currently visualizes up to 3 sources at once (ranked by
  allocation size); the full overlap detail for any number of sources is
  always available in the holdings table below it.
