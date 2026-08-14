# Net Worth

**Free, India-first net-worth & portfolio tracker — browser-only, no sign-up, your data never leaves your device.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Stars](https://img.shields.io/github/stars/chirag127/oriz-networth?style=flat)](https://github.com/chirag127/oriz-networth/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/chirag127/oriz-networth)](https://github.com/chirag127/oriz-networth/commits)
[![Astro](https://img.shields.io/badge/astro-5-ff5d01)](https://astro.build/)
[![CI](https://github.com/chirag127/oriz-networth/actions/workflows/test.yml/badge.svg)](https://github.com/chirag127/oriz-networth/actions/workflows/test.yml)

Track everything you own and owe — Indian equity, mutual funds, US stocks, gold/silver,
FD/RD, EPF/PPF/NPS, savings, cash, crypto, real estate, bonds, and liabilities (home /
personal / car / education loans, credit cards) — then read net worth, per-asset P&L,
allocation, XIRR and concentration risk. **Everything runs in your browser.** No account,
no backend, no analytics. Mutual-fund NAVs refresh for free from AMFI.

- **Live site:** https://networth.oriz.in
- **GH Pages landing:** https://chirag127.github.io/oriz-networth/
- **Repo:** https://github.com/chirag127/oriz-networth

⭐ If this is useful, please **star the repo** — it helps others find it.

## How it works

```mermaid
flowchart LR
  U["You CRUD holdings<br/>(equity · MF · gold · FD · EPF/PPF/NPS · loans …)"] --> S["localStorage<br/>+ export / import JSON"]
  CAS["CAS PDF (optional)<br/>casparser · LOCAL"] -. seed .-> S
  S --> C["crud.ts<br/>typed CRUD module"]
  C --> A["networth.ts<br/>net worth · P&L · allocation · XIRR · flags"]
  A --> D["Dashboard<br/>stats · allocation bars · ledger tables"]
  subgraph gitdb["git-as-DB (optional, private repo)"]
    J["data/holdings.json"] --> C
    NAV["AMFI NAVAll.txt + NSE<br/>GitHub Actions cron"] --> J
  end
```

## Features

- **Full asset coverage** — 16 asset classes + 6 liability kinds, all in one ledger.
- **Net-worth analysis** — total invested, current value, absolute + % return, net worth
  (assets − liabilities), per-asset P&L.
- **Allocation** — by category, asset class, sector, and market cap, as stacked bars + legend.
- **XIRR** — money-weighted annualised return from holdings that carry a purchase date.
- **Risk flags** — idle-cash share and single-holding concentration (>25% of assets).
- **Free MF prices** — auto-refresh NAVs from the AMFI daily feed by scheme code / ISIN.
- **CRUD API you control** — the same typed `crud.ts` module powers the UI and a headless CLI.
- **Import / export JSON** — your data is a file you own; back it up any time.
- **Seed from a CAS PDF** — optional local `casparser` importer (see below).
- **Browser-only privacy** — no auth, no backend, no analytics, no cookies.

## The CRUD API (`src/lib/crud.ts`)

A pure, immutable, typed module over the portfolio document. Every mutation returns a **new**
`Portfolio`. Both the browser and the CLI use it.

| Function | Purpose |
|---|---|
| `emptyPortfolio()` | fresh empty document |
| `addHolding(p, data)` → `[p, holding]` | CREATE holding (auto id + timestamp) |
| `getHolding(p, id)` | READ one |
| `listHoldings(p, predicate?)` | READ all / filtered |
| `updateHolding(p, id, patch)` | UPDATE (throws if missing) |
| `deleteHolding(p, id)` | DELETE |
| `addLiability` / `getLiability` / `listLiabilities` / `updateLiability` / `deleteLiability` | same surface for liabilities |
| `serialize(p)` / `parse(json)` | export / import + validate |

Headless usage:

```bash
FILE=data/holdings.sample.json npm run crud analyze
npm run crud add-holding '{"name":"Infosys","assetClass":"indian-equity","quantity":5,"avgCost":1400}'
npm run crud update-holding <id> '{"currentPrice":1600}'
npm run crud delete-holding <id>
```

## Auto-fill first (get your net worth in under a minute)

The dashboard opens on three big choices, not an empty form:

1. **Import from CAS statement** — the hero flow.
2. **Seed from INDmoney** — paste an INDmoney-shaped holdings JSON.
3. **Load sample** — explore with demo data.

Manual add stays, demoted to a right-side drawer (`＋ Add holding`).

### 1 · CAS statement (local, private)

`scripts/import_cas.py` uses [casparser](https://github.com/codereverser/casparser) (MIT) to parse
your **CAMS/KFintech** (mutual fund) or **NSDL/CDSL** (demat) CAS PDF into holdings — the fastest
way to seed the ledger instead of typing every position. No Account Aggregator / FIU license needed.
The **CAS PDF never leaves your machine**: run the parser locally, then drag the resulting JSON onto
the in-browser drop-zone (Import from CAS).

```bash
pip install casparser
python scripts/import_cas.py path/to/cas.pdf --password YOURPAN --out cas.json
# then: drag cas.json onto the "Import from CAS" drop-zone in the app
# git-as-DB path instead: --out data/holdings.json  (--merge to combine)
```

- **Local + private.** The PDF and casparser's raw JSON are **git-ignored** (`*.pdf`, `cas*.json`).
  Only the resulting holdings JSON is kept. Never commit your CAS.
- **Not supported:** MF Central's own consolidated PDF format — request the **CAMS/KFintech CAS**
  (the statement emailed to you) instead.
- Demat CAS reports market value, not cost basis — review each equity's avg cost after import.

### 2 · Seed from INDmoney

Privacy is the product — there is **no live server connection**. Export/copy your INDmoney holdings
into a portfolio JSON (schema below) and paste it into the "Seed from INDmoney" drawer. Rows dedupe
against existing holdings by ISIN / AMFI code, and mutual-fund NAVs then enrich from AMFI.

```json
{ "version": 1,
  "holdings": [
    { "id": "im-ppfcf", "name": "Parag Parikh Flexi Cap - Direct - Growth",
      "assetClass": "mutual-fund", "quantity": 400, "avgCost": 62.5, "amfiCode": "122639" }
  ],
  "liabilities": [] }
```

### 3 · Auto price refresh

Mutual-fund NAVs refresh for free from the **AMFI daily feed** by scheme code / ISIN. The hero shows
the last-updated time and a `⟳ Refresh` button (browser fetch; falls back gracefully on CORS). For the
git-as-DB copy, `scripts/scrape.mjs` runs on a GitHub Actions cron and rewrites `data/holdings.json`.

## Tech stack

- [Astro 5](https://astro.build/) static, vanilla-TS client island (no framework runtime)
- [Vitest](https://vitest.dev/) unit tests, [Wrangler](https://developers.cloudflare.com/workers/wrangler/) → Cloudflare Pages
- Free data: [AMFI](https://www.amfiindia.com/) NAVAll feed (MF NAVs), NSE quote (equity, best-effort)
- Python: [casparser](https://github.com/codereverser/casparser) (optional CAS import)
- Package manager: npm (Node ≥ 22)

## Repo structure

```
oriz-networth/
├─ src/
│  ├─ lib/
│  │  ├─ crud.ts          # the CRUD API (pure, immutable)
│  │  ├─ networth.ts      # net worth · P&L · allocation · XIRR · flags
│  │  ├─ amfi.ts          # AMFI NAVAll.txt parser
│  │  ├─ store.ts         # localStorage + import/export
│  │  ├─ app.ts           # browser dashboard controller
│  │  ├─ format.ts        # ₹ lakh/crore formatting
│  │  └─ __tests__/       # vitest: crud · amfi (golden fixture) · networth
│  ├─ layouts/BaseLayout.astro
│  └─ pages/              # index (dashboard) · about · privacy
├─ scripts/
│  ├─ scrape.mjs          # NAV/price refresh for git-as-DB ledger
│  ├─ crud-cli.mjs        # headless CRUD over data/holdings.json
│  └─ import_cas.py       # optional local CAS → holdings importer
├─ data/
│  ├─ holdings.schema.json   # JSON schema for the ledger
│  └─ holdings.sample.json   # demo data
├─ wrangler.toml · astro.config.mjs · vitest.config.ts
└─ .github/workflows/     # test · scrape (cron) · deploy (CF Pages)
```

## Quick start

```bash
npm install --legacy-peer-deps
npm run dev            # local dev server
npm run build          # static build → dist/
npm test               # vitest unit tests
npm run scrape         # refresh NAVs/prices for data/holdings.json
npm run deploy         # wrangler pages deploy → Cloudflare
```

## Privacy

**Your financial data never leaves your device.** No accounts. No backend. No analytics, no
trackers, no cookies. Your portfolio lives in your browser's localStorage and in the JSON files
you export. The only outbound request the app can make is fetching the public AMFI NAV feed (and
optional equity quotes) to refresh prices — these carry no personal data. Because there is no
server-side backup, **export your JSON regularly**.

## Part of the oriz family

One of ~80 sites in the [oriz](https://blog.oriz.in) family — a solo-run fleet of finance tools,
blogs, and utilities. Net Worth runs **$0 on the Cloudflare free tier** (static assets + an
optional nightly GitHub Actions scrape).

## Contributing

Issues and PRs welcome. Conventional commits — they **are** the changelog.

## License

MIT © 2026 Chirag Singhal — chirag@oriz.in

---

**Disclaimer:** General information, **not investment advice**. Prices/NAVs may be stale or
wrong — verify before acting. Your data stays in your browser. Do your own research.
