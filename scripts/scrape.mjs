#!/usr/bin/env node
// scrape.mjs — refresh prices for the git-as-DB holdings.json, then recompute
// net worth. Free, keyless sources; each is independent and degrades gracefully
// (a source failing keeps the last committed price). Run by scrape.yml.
//
//   Mutual funds  : AMFI NAVAll.txt (scheme code / ISIN)   — FREE, reliable
//   Indian equity : NSE quote (best-effort, cookie-warmed)  — may be blocked
//   Gold/silver   : left to manual entry unless a free feed is reachable
//
// Only holdings that resolve get a fresh currentPrice; everything else is
// untouched. Writes data/holdings.json + data/networth.json (summary snapshot).
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { parse, serialize, updateHolding } from '../src/lib/crud.ts'
import { parseNavAll, findNav } from '../src/lib/amfi.ts'
import { analyze, portfolioXirr } from '../src/lib/networth.ts'

const FILE = process.env.FILE ?? 'data/holdings.json'
const SUMMARY = 'data/networth.json'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'
const AMFI_URL = 'https://portal.amfiindia.com/spages/NAVAll.txt'

if (!existsSync(FILE)) {
  console.error(`no ${FILE} — nothing to refresh (private data lives out of this repo)`)
  process.exit(0)
}
let p = parse(readFileSync(FILE, 'utf8'))

// ── Mutual funds via AMFI ────────────────────────────────────────────────
async function refreshMutualFunds() {
  const mfs = p.holdings.filter((h) => h.assetClass === 'mutual-fund' && (h.amfiCode || h.isin))
  if (mfs.length === 0) return
  const res = await fetch(AMFI_URL, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`AMFI ${res.status}`)
  const records = parseNavAll(await res.text())
  let hits = 0
  for (const h of mfs) {
    const rec = findNav(records, { amfiCode: h.amfiCode, isin: h.isin })
    if (rec) {
      p = updateHolding(p, h.id, { currentPrice: rec.nav })
      hits++
    }
  }
  console.log(`mf: refreshed ${hits}/${mfs.length} NAVs`)
}

// ── Indian equity via NSE (best-effort) ──────────────────────────────────
async function refreshIndianEquity() {
  const eq = p.holdings.filter((h) => h.assetClass === 'indian-equity' && h.ticker)
  if (eq.length === 0) return
  const warm = await fetch('https://www.nseindia.com', { headers: { 'User-Agent': UA, Accept: 'text/html' } })
  const cookie = warm.headers.getSetCookie?.().join('; ') ?? warm.headers.get('set-cookie') ?? ''
  let hits = 0
  for (const h of eq) {
    try {
      const r = await fetch(`https://www.nseindia.com/api/quote-equity?symbol=${encodeURIComponent(h.ticker)}`, {
        headers: { 'User-Agent': UA, Accept: 'application/json', Referer: 'https://www.nseindia.com', Cookie: cookie },
      })
      if (!r.ok) continue
      const data = await r.json()
      const ltp = data?.priceInfo?.lastPrice
      if (typeof ltp === 'number') {
        p = updateHolding(p, h.id, { currentPrice: ltp })
        hits++
      }
    } catch {
      /* skip this symbol */
    }
  }
  console.log(`equity: refreshed ${hits}/${eq.length} prices`)
}

for (const [name, fn] of [
  ['mutual-funds', refreshMutualFunds],
  ['indian-equity', refreshIndianEquity],
]) {
  try {
    await fn()
  } catch (e) {
    console.error(`skip ${name}: ${e.message} (keeping last prices)`)
  }
}

writeFileSync(FILE, serialize(p))

const s = analyze(p)
const summary = {
  updatedAt: new Date().toISOString(),
  netWorth: s.netWorth,
  totalInvested: s.totalInvested,
  totalCurrent: s.totalCurrent,
  totalLiabilities: s.totalLiabilities,
  returnPct: s.returnPct,
  idleCashPct: s.idleCashPct,
  xirr: portfolioXirr(p),
  byCategory: s.byCategory,
}
writeFileSync(SUMMARY, JSON.stringify(summary, null, 2) + '\n')
console.log(`wrote ${FILE} + ${SUMMARY}; net worth ${Math.round(s.netWorth)}`)
