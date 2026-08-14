/**
 * amfi.ts — parser for the AMFI daily NAV feed.
 *
 * Feed: https://portal.amfiindia.com/spages/NAVAll.txt  (FREE, no key)
 * Format: semicolon-delimited, 6 columns:
 *   Scheme Code;ISIN Div Payout/ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date
 *
 * The file interleaves non-data lines: a header row, blank lines (a single
 * space), fund-house names, and category headers like
 * "Open Ended Schemes(Debt Scheme - Banking and PSU Fund)". Those have no
 * semicolons (or are the header) and are skipped.
 *
 * Pure parser only — never fetch inside tests (golden fixture in __tests__).
 */

export interface NavRecord {
  schemeCode: string
  isinPayoutGrowth?: string
  isinReinvestment?: string
  schemeName: string
  nav: number
  date: string // as-published, e.g. "13-Aug-2026"
}

const HEADER_PREFIX = 'Scheme Code;'

/** Parse the whole NAVAll.txt body into records. Malformed rows are skipped. */
export function parseNavAll(text: string): NavRecord[] {
  const out: NavRecord[] = []
  for (const line of text.split(/\r?\n/)) {
    if (!line.includes(';')) continue // house name / category header / blank
    if (line.startsWith(HEADER_PREFIX)) continue // column header
    const cols = line.split(';')
    if (cols.length < 6) continue
    const nav = Number.parseFloat(cols[4])
    if (!Number.isFinite(nav)) continue // e.g. "N.A." rows
    out.push({
      schemeCode: cols[0].trim(),
      isinPayoutGrowth: cols[1].trim() === '-' ? undefined : cols[1].trim(),
      isinReinvestment: cols[2].trim() === '-' ? undefined : cols[2].trim(),
      schemeName: cols[3].trim(),
      nav,
      date: cols[5].trim(),
    })
  }
  return out
}

/** Index records by scheme code for O(1) NAV lookup. */
export function indexByCode(records: NavRecord[]): Map<string, NavRecord> {
  const m = new Map<string, NavRecord>()
  for (const r of records) m.set(r.schemeCode, r)
  return m
}

/** Index records by ISIN (both payout/growth and reinvestment ISINs). */
export function indexByIsin(records: NavRecord[]): Map<string, NavRecord> {
  const m = new Map<string, NavRecord>()
  for (const r of records) {
    if (r.isinPayoutGrowth) m.set(r.isinPayoutGrowth, r)
    if (r.isinReinvestment) m.set(r.isinReinvestment, r)
  }
  return m
}

/** Look up a NAV by scheme code, falling back to ISIN. */
export function findNav(
  records: NavRecord[],
  opts: { amfiCode?: string; isin?: string },
): NavRecord | undefined {
  if (opts.amfiCode) {
    const byCode = indexByCode(records).get(opts.amfiCode)
    if (byCode) return byCode
  }
  if (opts.isin) return indexByIsin(records).get(opts.isin)
  return undefined
}
