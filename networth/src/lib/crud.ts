/**
 * crud.ts — the CRUD API for oriz-networth.
 *
 * A typed, pure, testable module over the holdings/liabilities arrays inside a
 * Portfolio document. Both the browser UI and the headless CLI (scripts/crud-cli.mjs)
 * drive the same functions. No I/O here: callers own persistence (localStorage in the
 * browser, data/holdings.json on disk). Every mutating function is immutable — it
 * returns a NEW Portfolio, never edits the input in place.
 */

import type { Holding, Liability, Portfolio } from './types'

/** Fresh, empty portfolio document. */
export function emptyPortfolio(): Portfolio {
  return { version: 1, updatedAt: new Date().toISOString(), holdings: [], liabilities: [] }
}

/** RFC4122-ish id. Uses crypto.randomUUID when available, else a fallback. */
export function newId(): string {
  const c = (globalThis as { crypto?: Crypto }).crypto
  if (c?.randomUUID) return c.randomUUID()
  return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}

function touch(p: Portfolio): Portfolio {
  return { ...p, updatedAt: new Date().toISOString() }
}

// ── Holdings CRUD ──────────────────────────────────────────────────────────

/** CREATE. Returns [newPortfolio, createdHolding]. Assigns id + updatedAt if absent. */
export function addHolding(p: Portfolio, data: Omit<Holding, 'id'> & { id?: string }): [Portfolio, Holding] {
  const holding: Holding = { ...data, id: data.id ?? newId(), updatedAt: new Date().toISOString() }
  const next = touch({ ...p, holdings: [...p.holdings, holding] })
  return [next, holding]
}

/** READ one by id. Returns undefined when not found. */
export function getHolding(p: Portfolio, id: string): Holding | undefined {
  return p.holdings.find((h) => h.id === id)
}

/** READ all (optionally filtered). */
export function listHoldings(p: Portfolio, predicate?: (h: Holding) => boolean): Holding[] {
  return predicate ? p.holdings.filter(predicate) : [...p.holdings]
}

/** UPDATE by id (partial patch). Throws if id missing. id/version cannot be patched. */
export function updateHolding(p: Portfolio, id: string, patch: Partial<Omit<Holding, 'id'>>): Portfolio {
  const idx = p.holdings.findIndex((h) => h.id === id)
  if (idx === -1) throw new Error(`holding not found: ${id}`)
  const merged: Holding = { ...p.holdings[idx], ...patch, id, updatedAt: new Date().toISOString() }
  const holdings = [...p.holdings]
  holdings[idx] = merged
  return touch({ ...p, holdings })
}

/** DELETE by id. No-op (but still touches updatedAt) when id absent. */
export function deleteHolding(p: Portfolio, id: string): Portfolio {
  const holdings = p.holdings.filter((h) => h.id !== id)
  return touch({ ...p, holdings })
}

// ── Liabilities CRUD ───────────────────────────────────────────────────────

export function addLiability(p: Portfolio, data: Omit<Liability, 'id'> & { id?: string }): [Portfolio, Liability] {
  const liability: Liability = { ...data, id: data.id ?? newId(), updatedAt: new Date().toISOString() }
  const next = touch({ ...p, liabilities: [...p.liabilities, liability] })
  return [next, liability]
}

export function getLiability(p: Portfolio, id: string): Liability | undefined {
  return p.liabilities.find((l) => l.id === id)
}

export function listLiabilities(p: Portfolio, predicate?: (l: Liability) => boolean): Liability[] {
  return predicate ? p.liabilities.filter(predicate) : [...p.liabilities]
}

export function updateLiability(p: Portfolio, id: string, patch: Partial<Omit<Liability, 'id'>>): Portfolio {
  const idx = p.liabilities.findIndex((l) => l.id === id)
  if (idx === -1) throw new Error(`liability not found: ${id}`)
  const merged: Liability = { ...p.liabilities[idx], ...patch, id, updatedAt: new Date().toISOString() }
  const liabilities = [...p.liabilities]
  liabilities[idx] = merged
  return touch({ ...p, liabilities })
}

export function deleteLiability(p: Portfolio, id: string): Portfolio {
  const liabilities = p.liabilities.filter((l) => l.id !== id)
  return touch({ ...p, liabilities })
}

// ── Serialisation (import / export) ─────────────────────────────────────────

/** Serialise to pretty JSON (trailing newline — clean git diffs). */
export function serialize(p: Portfolio): string {
  return JSON.stringify(p, null, 2) + '\n'
}

/**
 * Parse + validate an imported document. Throws on structural mismatch.
 * Tolerant of missing arrays (defaults to empty) so partial hand-edits load.
 */
export function parse(json: string): Portfolio {
  const raw = JSON.parse(json) as Partial<Portfolio>
  if (typeof raw !== 'object' || raw === null) throw new Error('portfolio must be an object')
  if (raw.version !== 1) throw new Error(`unsupported version: ${String(raw.version)}`)
  const holdings = Array.isArray(raw.holdings) ? raw.holdings : []
  const liabilities = Array.isArray(raw.liabilities) ? raw.liabilities : []
  for (const h of holdings) {
    if (!h.id || !h.name || !h.assetClass) throw new Error(`invalid holding: ${JSON.stringify(h)}`)
  }
  for (const l of liabilities) {
    if (!l.id || !l.name || !l.kind) throw new Error(`invalid liability: ${JSON.stringify(l)}`)
  }
  return { version: 1, updatedAt: raw.updatedAt ?? new Date().toISOString(), holdings, liabilities }
}
