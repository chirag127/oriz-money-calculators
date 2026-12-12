/**
 * history.ts — daily net-worth snapshots in localStorage. No backend.
 * Appended on every savePortfolio so the hero trend chart has real history.
 * Dedupes per day (last write wins), capped at ~2 years.
 */
import type { NetWorthSummary } from './networth'

const KEY = 'oriz-networth:history:v1'
const CAP = 730

export interface Snapshot {
  date: string // YYYY-MM-DD
  netWorth: number
  assets: number
  liabilities: number
}

export function loadHistory(): Snapshot[] {
  if (typeof localStorage === 'undefined') return []
  try {
    const raw = localStorage.getItem(KEY)
    const arr = raw ? (JSON.parse(raw) as Snapshot[]) : []
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

/** Append today's snapshot (replacing an earlier same-day one). Skips all-zero portfolios. */
export function recordSnapshot(s: NetWorthSummary, today = new Date().toISOString().slice(0, 10)): Snapshot[] {
  if (typeof localStorage === 'undefined') return []
  if (s.totalCurrent === 0 && s.totalLiabilities === 0) return loadHistory()
  const hist = loadHistory().filter((h) => h.date !== today)
  hist.push({ date: today, netWorth: s.netWorth, assets: s.totalCurrent, liabilities: s.totalLiabilities })
  hist.sort((a, b) => a.date.localeCompare(b.date))
  const capped = hist.slice(-CAP)
  localStorage.setItem(KEY, JSON.stringify(capped))
  return capped
}

/** First snapshot on or before `date`, for delta baselines. */
export function snapshotOnOrBefore(hist: Snapshot[], date: string): Snapshot | undefined {
  let best: Snapshot | undefined
  for (const h of hist) {
    if (h.date <= date) best = h
    else break
  }
  return best
}

/** Delta vs ~30 days ago (or earliest snapshot). Returns null when no baseline. */
export function monthDelta(hist: Snapshot[]): { abs: number; pct: number } | null {
  if (hist.length < 2) return null
  const latest = hist[hist.length - 1]
  const target = new Date(latest.date)
  target.setDate(target.getDate() - 30)
  const base = snapshotOnOrBefore(hist, target.toISOString().slice(0, 10)) ?? hist[0]
  if (base.date === latest.date) return null
  const abs = latest.netWorth - base.netWorth
  return { abs, pct: base.netWorth !== 0 ? abs / Math.abs(base.netWorth) : 0 }
}
