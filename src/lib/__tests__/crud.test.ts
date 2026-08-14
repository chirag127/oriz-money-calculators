import { describe, expect, it } from 'vitest'
import {
  addHolding,
  addLiability,
  deleteHolding,
  deleteLiability,
  emptyPortfolio,
  getHolding,
  getLiability,
  listHoldings,
  listLiabilities,
  newId,
  parse,
  serialize,
  updateHolding,
  updateLiability,
} from '../crud'
import type { Holding, Liability } from '../types'

const HOLDING: Omit<Holding, 'id'> = {
  name: 'HDFC Bank',
  assetClass: 'indian-equity',
  quantity: 10,
  avgCost: 1500,
  currentPrice: 1700,
  sector: 'Financials',
  marketCap: 'large',
}

const LIABILITY: Omit<Liability, 'id'> = {
  name: 'Home Loan',
  kind: 'home-loan',
  outstanding: 3_000_000,
  rate: 0.085,
  emi: 28000,
}

describe('crud — holdings', () => {
  it('emptyPortfolio is a valid empty doc', () => {
    const p = emptyPortfolio()
    expect(p.version).toBe(1)
    expect(p.holdings).toEqual([])
    expect(p.liabilities).toEqual([])
  })

  it('newId is unique', () => {
    expect(newId()).not.toBe(newId())
  })

  it('CREATE assigns id + updatedAt, is immutable', () => {
    const p0 = emptyPortfolio()
    const [p1, h] = addHolding(p0, HOLDING)
    expect(h.id).toBeTruthy()
    expect(h.updatedAt).toBeTruthy()
    expect(p1.holdings).toHaveLength(1)
    expect(p0.holdings).toHaveLength(0) // input untouched
  })

  it('READ get by id, list all + filtered', () => {
    let [p, a] = addHolding(emptyPortfolio(), HOLDING)
    ;[p] = addHolding(p, { ...HOLDING, name: 'Infosys', sector: 'IT' })
    expect(getHolding(p, a.id)?.name).toBe('HDFC Bank')
    expect(getHolding(p, 'missing')).toBeUndefined()
    expect(listHoldings(p)).toHaveLength(2)
    expect(listHoldings(p, (h) => h.sector === 'IT')).toHaveLength(1)
  })

  it('UPDATE patches by id, keeps id, refreshes updatedAt', () => {
    const [p1, h] = addHolding(emptyPortfolio(), HOLDING)
    const p2 = updateHolding(p1, h.id, { currentPrice: 1800, quantity: 12 })
    const updated = getHolding(p2, h.id)
    expect(updated?.currentPrice).toBe(1800)
    expect(updated?.quantity).toBe(12)
    expect(updated?.id).toBe(h.id)
    // immutable: original portfolio unchanged
    expect(getHolding(p1, h.id)?.currentPrice).toBe(1700)
  })

  it('UPDATE throws on missing id', () => {
    expect(() => updateHolding(emptyPortfolio(), 'nope', { quantity: 1 })).toThrow(/not found/)
  })

  it('DELETE removes by id, immutable', () => {
    const [p1, h] = addHolding(emptyPortfolio(), HOLDING)
    const p2 = deleteHolding(p1, h.id)
    expect(listHoldings(p2)).toHaveLength(0)
    expect(listHoldings(p1)).toHaveLength(1) // original intact
  })

  it('DELETE of missing id is a no-op count-wise', () => {
    const [p1] = addHolding(emptyPortfolio(), HOLDING)
    expect(listHoldings(deleteHolding(p1, 'nope'))).toHaveLength(1)
  })
})

describe('crud — liabilities', () => {
  it('CRUD round-trip', () => {
    const [p1, l] = addLiability(emptyPortfolio(), LIABILITY)
    expect(getLiability(p1, l.id)?.outstanding).toBe(3_000_000)
    const p2 = updateLiability(p1, l.id, { outstanding: 2_900_000 })
    expect(getLiability(p2, l.id)?.outstanding).toBe(2_900_000)
    expect(listLiabilities(p2)).toHaveLength(1)
    const p3 = deleteLiability(p2, l.id)
    expect(listLiabilities(p3)).toHaveLength(0)
  })

  it('updateLiability throws on missing id', () => {
    expect(() => updateLiability(emptyPortfolio(), 'nope', { outstanding: 1 })).toThrow(/not found/)
  })
})

describe('crud — serialize / parse (import-export)', () => {
  it('round-trips a portfolio', () => {
    let [p] = addHolding(emptyPortfolio(), HOLDING)
    ;[p] = addLiability(p, LIABILITY)
    const json = serialize(p)
    expect(json.endsWith('\n')).toBe(true)
    const back = parse(json)
    expect(back.holdings).toHaveLength(1)
    expect(back.liabilities).toHaveLength(1)
    expect(back.holdings[0].name).toBe('HDFC Bank')
  })

  it('parse rejects wrong version', () => {
    expect(() => parse(JSON.stringify({ version: 2, holdings: [], liabilities: [] }))).toThrow(/version/)
  })

  it('parse defaults missing arrays to empty', () => {
    const p = parse(JSON.stringify({ version: 1 }))
    expect(p.holdings).toEqual([])
    expect(p.liabilities).toEqual([])
  })

  it('parse rejects a holding missing required fields', () => {
    const bad = JSON.stringify({ version: 1, holdings: [{ id: 'x', quantity: 1 }], liabilities: [] })
    expect(() => parse(bad)).toThrow(/invalid holding/)
  })
})
