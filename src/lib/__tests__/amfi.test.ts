import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findNav, indexByCode, indexByIsin, parseNavAll } from '../amfi'

const here = dirname(fileURLToPath(import.meta.url))
// Golden fixture captured from the real AMFI feed — DO NOT fetch in tests.
const sample = readFileSync(join(here, 'fixtures', 'navall-sample.txt'), 'utf8')

describe('amfi parseNavAll (golden fixture from real feed)', () => {
  const recs = parseNavAll(sample)

  it('skips header, blank, house and category lines', () => {
    expect(recs).toHaveLength(4)
  })

  it('parses the first record exactly', () => {
    expect(recs[0]).toEqual({
      schemeCode: '119551',
      isinPayoutGrowth: 'INF209KA12Z1',
      isinReinvestment: 'INF209KA13Z9',
      schemeName: 'Aditya Birla Sun Life Banking & PSU Debt Fund  - DIRECT - IDCW',
      nav: 107.2564,
      date: '13-Aug-2026',
    })
  })

  it('treats "-" reinvestment ISIN as undefined', () => {
    expect(recs[1].isinReinvestment).toBeUndefined()
    expect(recs[1].isinPayoutGrowth).toBe('INF209K01YM2')
  })

  it('parses NAV as a finite number', () => {
    expect(recs[3].nav).toBeCloseTo(2901.0571, 4)
    expect(recs[3].schemeName).toBe('Axis Banking & PSU Debt Fund - Direct Plan - Growth Option')
  })

  it('indexes by scheme code', () => {
    const m = indexByCode(recs)
    expect(m.get('119553')?.nav).toBeCloseTo(105.2819, 4)
    expect(m.size).toBe(4)
  })

  it('indexes by both ISINs', () => {
    const m = indexByIsin(recs)
    expect(m.get('INF209KA13Z9')?.schemeCode).toBe('119551')
    expect(m.get('INF209KA12Z1')?.schemeCode).toBe('119551')
  })

  it('findNav prefers scheme code, falls back to ISIN', () => {
    expect(findNav(recs, { amfiCode: '120438' })?.nav).toBeCloseTo(2901.0571, 4)
    expect(findNav(recs, { isin: 'INF209K01YO8' })?.schemeCode).toBe('119553')
    expect(findNav(recs, { amfiCode: 'nope', isin: 'nope' })).toBeUndefined()
  })
})

describe('amfi parser robustness', () => {
  it('returns empty for empty input', () => {
    expect(parseNavAll('')).toEqual([])
  })

  it('skips rows with non-numeric NAV (e.g. N.A.)', () => {
    const bad = '100001;INF000;-;Some Fund;N.A.;13-Aug-2026'
    expect(parseNavAll(bad)).toEqual([])
  })

  it('skips short/malformed rows', () => {
    expect(parseNavAll('123;only;three')).toEqual([])
  })
})
