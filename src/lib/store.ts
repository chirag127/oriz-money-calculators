/**
 * store.ts — browser persistence for the portfolio.
 * localStorage only. No network, no backend. Import/export via JSON blobs.
 * Guarded for SSR (returns empty portfolio when window is absent).
 */
import { emptyPortfolio, parse, serialize } from './crud'
import type { Portfolio } from './types'

const KEY = 'oriz-networth:portfolio:v1'

export function loadPortfolio(): Portfolio {
  if (typeof localStorage === 'undefined') return emptyPortfolio()
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptyPortfolio()
  try {
    return parse(raw)
  } catch {
    return emptyPortfolio()
  }
}

export function savePortfolio(p: Portfolio): void {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(KEY, serialize(p))
}

export function clearPortfolio(): void {
  if (typeof localStorage === 'undefined') return
  localStorage.removeItem(KEY)
}

/** Trigger a browser download of the current portfolio as holdings.json. */
export function exportJson(p: Portfolio): void {
  const blob = new Blob([serialize(p)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'holdings.json'
  a.click()
  URL.revokeObjectURL(url)
}

/** Parse a File (from an <input type=file>) into a Portfolio. */
export async function importFile(file: File): Promise<Portfolio> {
  return parse(await file.text())
}
