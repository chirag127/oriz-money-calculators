/**
 * networth.ts — net-worth & portfolio analysis engine. Pure + deterministic.
 *
 * Net worth = total assets − total liabilities.
 * Reuses the finance-math patterns from oriz-portfolio-lab (CAGR/XIRR),
 * extended for a multi-asset-class holdings ledger.
 */

import type { AssetCategory, AssetClass, Cashflow, Holding, Liability, Portfolio } from './types'

/** India ~10yr G-Sec yield — default discount/reference rate. */
export const RISK_FREE_RATE = 0.068

/** Map a granular asset class to a broad allocation bucket. */
export function categoryOf(cls: AssetClass): AssetCategory {
  switch (cls) {
    case 'indian-equity':
    case 'us-equity':
    case 'mutual-fund':
      return 'equity'
    case 'fd':
    case 'rd':
    case 'epf':
    case 'ppf':
    case 'nps':
    case 'bond':
      return 'debt'
    case 'gold':
    case 'silver':
      return 'gold-silver'
    case 'savings':
    case 'cash':
      return 'cash'
    case 'crypto':
      return 'crypto'
    case 'real-estate':
      return 'real-estate'
    default:
      return 'other'
  }
}

/** Effective price per unit (currentPrice if set, else avgCost). */
export function priceOf(h: Holding): number {
  return h.currentPrice ?? h.avgCost
}

/** Invested (cost) value of a holding. */
export function investedOf(h: Holding): number {
  return h.quantity * h.avgCost
}

/** Current market value of a holding. */
export function currentOf(h: Holding): number {
  return h.quantity * priceOf(h)
}

export interface HoldingPnl {
  id: string
  name: string
  assetClass: AssetClass
  category: AssetCategory
  invested: number
  current: number
  pnl: number
  /** Return as decimal; NaN-safe (0 when invested is 0). */
  pnlPct: number
}

/** Per-asset P&L for every holding. */
export function holdingsPnl(p: Portfolio): HoldingPnl[] {
  return p.holdings.map((h) => {
    const invested = investedOf(h)
    const current = currentOf(h)
    const pnl = current - invested
    return {
      id: h.id,
      name: h.name,
      assetClass: h.assetClass,
      category: categoryOf(h.assetClass),
      invested,
      current,
      pnl,
      pnlPct: invested > 0 ? pnl / invested : 0,
    }
  })
}

export interface AllocationSlice {
  key: string
  value: number
  /** Fraction of total assets, decimal. */
  weight: number
}

function sliceByKey(p: Portfolio, keyFn: (h: Holding) => string): AllocationSlice[] {
  const totals = new Map<string, number>()
  for (const h of p.holdings) {
    const k = keyFn(h)
    totals.set(k, (totals.get(k) ?? 0) + currentOf(h))
  }
  const grand = [...totals.values()].reduce((s, v) => s + v, 0)
  return [...totals.entries()]
    .map(([key, value]) => ({ key, value, weight: grand > 0 ? value / grand : 0 }))
    .sort((a, b) => b.value - a.value)
}

/** Allocation by broad category. */
export function allocationByCategory(p: Portfolio): AllocationSlice[] {
  return sliceByKey(p, (h) => categoryOf(h.assetClass))
}

/** Allocation by granular asset class. */
export function allocationByAssetClass(p: Portfolio): AllocationSlice[] {
  return sliceByKey(p, (h) => h.assetClass)
}

/** Allocation by sector (holdings without a sector fall under 'Untagged'). */
export function allocationBySector(p: Portfolio): AllocationSlice[] {
  return sliceByKey(p, (h) => h.sector?.trim() || 'Untagged')
}

/** Allocation by market cap (equity/MF; others fall under 'na'). */
export function allocationByMarketCap(p: Portfolio): AllocationSlice[] {
  return sliceByKey(p, (h) => h.marketCap ?? 'na')
}

export interface NetWorthSummary {
  totalInvested: number
  totalCurrent: number
  /** Sum of liability outstanding. */
  totalLiabilities: number
  /** totalCurrent − totalLiabilities. */
  netWorth: number
  /** totalCurrent − totalInvested. */
  absoluteReturn: number
  /** absoluteReturn / totalInvested (0 when invested is 0). */
  returnPct: number
  /** Idle cash (savings+cash) as fraction of total assets. */
  idleCashPct: number
  /** Holdings whose current value exceeds `concentrationThreshold` of assets. */
  concentrationFlags: { id: string; name: string; weight: number }[]
  byCategory: AllocationSlice[]
  byAssetClass: AllocationSlice[]
  bySector: AllocationSlice[]
  byMarketCap: AllocationSlice[]
  holdings: HoldingPnl[]
}

/**
 * Full net-worth analysis.
 * @param concentrationThreshold single-holding weight that trips a flag (default 0.25).
 */
export function analyze(p: Portfolio, concentrationThreshold = 0.25): NetWorthSummary {
  const holdings = holdingsPnl(p)
  const totalInvested = holdings.reduce((s, h) => s + h.invested, 0)
  const totalCurrent = holdings.reduce((s, h) => s + h.current, 0)
  const totalLiabilities = p.liabilities.reduce((s, l) => s + l.outstanding, 0)
  const absoluteReturn = totalCurrent - totalInvested

  const cashValue = p.holdings
    .filter((h) => categoryOf(h.assetClass) === 'cash')
    .reduce((s, h) => s + currentOf(h), 0)

  const concentrationFlags = holdings
    .filter((h) => totalCurrent > 0 && h.current / totalCurrent >= concentrationThreshold)
    .map((h) => ({ id: h.id, name: h.name, weight: h.current / totalCurrent }))
    .sort((a, b) => b.weight - a.weight)

  return {
    totalInvested,
    totalCurrent,
    totalLiabilities,
    netWorth: totalCurrent - totalLiabilities,
    absoluteReturn,
    returnPct: totalInvested > 0 ? absoluteReturn / totalInvested : 0,
    idleCashPct: totalCurrent > 0 ? cashValue / totalCurrent : 0,
    concentrationFlags,
    byCategory: allocationByCategory(p),
    byAssetClass: allocationByAssetClass(p),
    bySector: allocationBySector(p),
    byMarketCap: allocationByMarketCap(p),
    holdings,
  }
}

// ── Returns math ─────────────────────────────────────────────────────────

/** CAGR = (end/begin)^(1/years) − 1. */
export function cagr(begin: number, end: number, years: number): number {
  if (begin <= 0 || years <= 0) throw new RangeError('begin and years must be > 0')
  return (end / begin) ** (1 / years) - 1
}

const MS_PER_YEAR = 365 * 24 * 60 * 60 * 1000

function yearsBetween(a: string, b: string): number {
  return (Date.parse(b) - Date.parse(a)) / MS_PER_YEAR
}

/** NPV of dated cashflows at annual rate, discounting from the first date. */
function xnpv(rate: number, flows: Cashflow[]): number {
  const t0 = flows[0].date
  return flows.reduce((acc, f) => acc + f.amount / (1 + rate) ** yearsBetween(t0, f.date), 0)
}

/**
 * XIRR — annualised money-weighted return for irregular dated cashflows via
 * bisection (robust, no derivative). Convention: negative = money invested,
 * positive = money/value returned. Needs ≥1 negative and ≥1 positive flow.
 * Returns null when it can't bracket a root.
 */
export function xirr(flows: Cashflow[], lo = -0.9999, hi = 100, iters = 200): number | null {
  if (flows.length < 2) return null
  const sorted = [...flows].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  const hasNeg = sorted.some((f) => f.amount < 0)
  const hasPos = sorted.some((f) => f.amount > 0)
  if (!hasNeg || !hasPos) return null

  let flo = xnpv(lo, sorted)
  let fhi = xnpv(hi, sorted)
  if (flo * fhi > 0) return null // not bracketed

  let a = lo
  let b = hi
  for (let i = 0; i < iters; i++) {
    const mid = (a + b) / 2
    const fmid = xnpv(mid, sorted)
    if (Math.abs(fmid) < 1e-9 || (b - a) / 2 < 1e-9) return mid
    if (flo * fmid < 0) {
      b = mid
      fhi = fmid
    } else {
      a = mid
      flo = fmid
    }
  }
  return (a + b) / 2
}

/**
 * Portfolio XIRR from holdings that carry a purchaseDate: each becomes an
 * outflow of -invested on its date, plus one terminal inflow of total current
 * value at `asOf` (default today). Undated holdings are ignored.
 */
export function portfolioXirr(p: Portfolio, asOf: string = new Date().toISOString().slice(0, 10)): number | null {
  const dated = p.holdings.filter((h) => h.purchaseDate)
  if (dated.length === 0) return null
  const flows: Cashflow[] = dated.map((h) => ({ date: h.purchaseDate as string, amount: -investedOf(h) }))
  const terminal = dated.reduce((s, h) => s + currentOf(h), 0)
  flows.push({ date: asOf, amount: terminal })
  return xirr(flows)
}
