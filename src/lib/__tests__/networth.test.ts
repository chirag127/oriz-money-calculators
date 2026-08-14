import { describe, expect, it } from 'vitest'
import {
  addHolding,
  addLiability,
  emptyPortfolio,
} from '../crud'
import {
  allocationByCategory,
  analyze,
  cagr,
  categoryOf,
  currentOf,
  investedOf,
  portfolioXirr,
  xirr,
} from '../networth'
import type { Portfolio } from '../types'

function sample(): Portfolio {
  let [p] = addHolding(emptyPortfolio(), {
    name: 'HDFC Bank',
    assetClass: 'indian-equity',
    quantity: 10,
    avgCost: 1500,
    currentPrice: 1700,
    sector: 'Financials',
    marketCap: 'large',
    purchaseDate: '2024-08-14',
  })
  ;[p] = addHolding(p, {
    name: 'Parag Parikh Flexi Cap',
    assetClass: 'mutual-fund',
    quantity: 100,
    avgCost: 60,
    currentPrice: 80,
    marketCap: 'large',
    purchaseDate: '2024-08-14',
  })
  ;[p] = addHolding(p, {
    name: 'SBI Savings',
    assetClass: 'savings',
    quantity: 1,
    avgCost: 200000,
    currentPrice: 200000,
  })
  ;[p] = addLiability(p, { name: 'Home Loan', kind: 'home-loan', outstanding: 300000 })
  return p
}

describe('networth categoryOf', () => {
  it('maps classes to buckets', () => {
    expect(categoryOf('indian-equity')).toBe('equity')
    expect(categoryOf('mutual-fund')).toBe('equity')
    expect(categoryOf('ppf')).toBe('debt')
    expect(categoryOf('gold')).toBe('gold-silver')
    expect(categoryOf('savings')).toBe('cash')
    expect(categoryOf('crypto')).toBe('crypto')
  })
})

describe('networth per-holding value math', () => {
  it('invested and current values', () => {
    const [, h] = addHolding(emptyPortfolio(), {
      name: 'X',
      assetClass: 'indian-equity',
      quantity: 10,
      avgCost: 1500,
      currentPrice: 1700,
    })
    expect(investedOf(h)).toBe(15000)
    expect(currentOf(h)).toBe(17000)
  })

  it('current falls back to avgCost when no price', () => {
    const [, h] = addHolding(emptyPortfolio(), {
      name: 'FD',
      assetClass: 'fd',
      quantity: 1,
      avgCost: 100000,
    })
    expect(currentOf(h)).toBe(100000)
  })
})

describe('networth analyze', () => {
  const s = analyze(sample())

  it('totals and net worth', () => {
    // invested: 15000 + 6000 + 200000 = 221000
    // current:  17000 + 8000 + 200000 = 225000
    expect(s.totalInvested).toBe(221000)
    expect(s.totalCurrent).toBe(225000)
    expect(s.totalLiabilities).toBe(300000)
    expect(s.netWorth).toBe(225000 - 300000)
    expect(s.absoluteReturn).toBe(4000)
    expect(s.returnPct).toBeCloseTo(4000 / 221000, 8)
  })

  it('idle cash fraction', () => {
    expect(s.idleCashPct).toBeCloseTo(200000 / 225000, 8)
  })

  it('concentration flags trip above threshold', () => {
    // savings 200000/225000 ≈ 0.889 → flagged at default 0.25
    const flagged = s.concentrationFlags.map((f) => f.name)
    expect(flagged).toContain('SBI Savings')
  })

  it('category allocation weights sum to 1', () => {
    const sum = s.byCategory.reduce((a, c) => a + c.weight, 0)
    expect(sum).toBeCloseTo(1, 8)
  })

  it('empty portfolio is safe (no divide-by-zero)', () => {
    const e = analyze(emptyPortfolio())
    expect(e.netWorth).toBe(0)
    expect(e.returnPct).toBe(0)
    expect(e.idleCashPct).toBe(0)
    expect(e.concentrationFlags).toEqual([])
  })
})

describe('networth allocation', () => {
  it('equity dominates by category', () => {
    const byCat = allocationByCategory(sample())
    const equity = byCat.find((c) => c.key === 'equity')
    expect(equity?.value).toBe(25000) // 17000 + 8000
  })
})

describe('networth cagr', () => {
  it('doubling in 3 years', () => {
    expect(cagr(100, 200, 3)).toBeCloseTo(2 ** (1 / 3) - 1, 8)
  })
  it('throws on invalid inputs', () => {
    expect(() => cagr(0, 100, 3)).toThrow(RangeError)
    expect(() => cagr(100, 200, 0)).toThrow(RangeError)
  })
})

describe('networth xirr', () => {
  it('single invest→redeem doubling in ~1yr ≈ 100%', () => {
    const r = xirr([
      { date: '2024-01-01', amount: -1000 },
      { date: '2025-01-01', amount: 2000 },
    ])
    expect(r).not.toBeNull()
    expect(r as number).toBeCloseTo(1.0, 2)
  })

  it('flat value ≈ 0%', () => {
    const r = xirr([
      { date: '2024-01-01', amount: -1000 },
      { date: '2025-01-01', amount: 1000 },
    ])
    expect(r as number).toBeCloseTo(0, 3)
  })

  it('returns null without both signs', () => {
    expect(xirr([{ date: '2024-01-01', amount: -1 }, { date: '2025-01-01', amount: -1 }])).toBeNull()
  })

  it('portfolioXirr from dated holdings', () => {
    // 21000 invested one year prior, terminal 25000 → positive return
    const r = portfolioXirr(sample(), '2025-08-14')
    expect(r).not.toBeNull()
    expect(r as number).toBeGreaterThan(0)
  })

  it('portfolioXirr null when no dated holdings', () => {
    const [p] = addHolding(emptyPortfolio(), { name: 'x', assetClass: 'cash', quantity: 1, avgCost: 100 })
    expect(portfolioXirr(p)).toBeNull()
  })
})
