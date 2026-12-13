import { describe, expect, it } from 'vitest'
import {
  cagr,
  effectiveRate,
  emiOf,
  epf,
  fire,
  goalSip,
  loanSim,
  lumpsum,
  parseFlows,
  rd,
  sipGrow,
  swp,
  xirr,
} from './calcmath'
import { calculateEMI, calculateSIP } from './finmath'

describe('lumpsum', () => {
  it('1,00,000 at 12% for 10 years', () => {
    const r = lumpsum(100000, 12, 10)
    expect(Math.round(r.value)).toBe(310585)
    expect(Math.round(r.gain)).toBe(210585)
    expect(r.yearly).toHaveLength(10)
  })
  it('0% returns the principal', () => {
    expect(lumpsum(5000, 0, 7).value).toBe(5000)
  })
})

describe('sipGrow', () => {
  it('matches the plain SIP calculator with no step up', () => {
    const a = sipGrow(10000, 12, 10)
    expect(Math.round(a.value)).toBe(calculateSIP(10000, 12, 10).totalValue)
    expect(a.invested).toBe(1200000)
  })
  it('step up beats a flat SIP', () => {
    const flat = sipGrow(10000, 12, 10, 0)
    const up = sipGrow(10000, 12, 10, 10)
    expect(up.value).toBeGreaterThan(flat.value)
    expect(up.invested).toBeGreaterThan(flat.invested)
  })
  it('0% step up and 0% return only adds the payments', () => {
    expect(sipGrow(1000, 0, 2).value).toBe(24000)
  })
  it('counts an opening balance', () => {
    expect(sipGrow(0, 0, 1, 0, 5000).value).toBe(5000)
  })
})

describe('swp', () => {
  it('runs out at month 10 with no returns', () => {
    const r = swp(100000, 10000, 0, 5)
    expect(r.depletedMonth).toBe(10)
    expect(r.finalBalance).toBe(0)
    expect(r.withdrawn).toBe(100000)
  })
  it('a rich enough return never depletes the corpus', () => {
    const r = swp(1000000, 5000, 12, 10)
    expect(r.depletedMonth).toBeNull()
    expect(r.finalBalance).toBeGreaterThan(1000000)
    expect(r.withdrawn).toBe(600000)
  })
  it('step up raises later withdrawals', () => {
    expect(swp(1e7, 1000, 0, 2, 10).withdrawn).toBeCloseTo(12000 + 13200, 6)
  })
})

describe('cagr and xirr', () => {
  it('doubling in 10 years is 7.177%', () => {
    expect(cagr(100, 200, 10)).toBeCloseTo(7.177, 3)
  })
  it('one year flow at 10%', () => {
    const r = xirr([
      { days: 0, amount: -1000 },
      { days: 365, amount: 1100 },
    ])
    expect(r).toBeCloseTo(10, 6)
  })
  it('returns null when all flows have the same sign', () => {
    expect(
      xirr([
        { days: 0, amount: 100 },
        { days: 10, amount: 100 },
      ]),
    ).toBeNull()
  })
  it('parses dated lines and measures days from the earliest date', () => {
    const p = parseFlows('2024-01-01, -1000\n2025-01-01, 1100')
    expect('flows' in p && p.flows.map((f) => f.days)).toEqual([0, 366])
  })
  it('rejects bad lines and impossible dates', () => {
    expect(parseFlows('hello\nworld')).toHaveProperty('error')
    expect(parseFlows('2024-02-30, -5\n2024-03-01, 6')).toHaveProperty('error')
    expect(parseFlows('2024-01-01, -5')).toHaveProperty('error')
  })
})

describe('goalSip', () => {
  it('no growth, no inflation: target divided by months', () => {
    expect(goalSip(1200000, 10, 0, 0, 0).monthly).toBeCloseTo(10000, 6)
  })
  it('existing savings reduce the SIP', () => {
    const a = goalSip(5000000, 15, 12, 0, 0).monthly
    const b = goalSip(5000000, 15, 12, 500000, 0).monthly
    expect(b).toBeLessThan(a)
  })
  it('the SIP it returns reaches the target', () => {
    const g = goalSip(5000000, 15, 12, 200000, 6)
    const s = sipGrow(g.monthly, 12, 15, 0, 0).value + g.existingFuture
    expect(s).toBeCloseTo(g.futureTarget, 4)
  })
  it('savings already enough gives a zero SIP', () => {
    expect(goalSip(100000, 5, 10, 1000000, 0).monthly).toBe(0)
  })
})

describe('fire', () => {
  const base = {
    age: 30,
    expenses: 120000,
    inflation: 0,
    swr: 4,
    ret: 0,
    savings: 0,
    monthly: 10000,
    stepPct: 0,
  }
  it('zero return: 30,00,000 needed at 10,000 a month takes 300 months', () => {
    const r = fire(base)
    expect(r.reachedMonth).toBe(300)
    expect(r.neededAtFire).toBe(3000000)
  })
  it('already independent gives month 0', () => {
    expect(fire({ ...base, savings: 4000000 }).reachedMonth).toBe(0)
  })
  it('never reached gives null', () => {
    expect(fire({ ...base, monthly: 0 }).reachedMonth).toBeNull()
  })
  it('inflation pushes the date out', () => {
    const a = fire({ ...base, ret: 10 }).reachedMonth as number
    const b = fire({ ...base, ret: 10, inflation: 6 }).reachedMonth as number
    expect(b).toBeGreaterThan(a)
  })
})

describe('loans', () => {
  it('home loan example: 20,00,000 at 8.5% for 240 months is 17,356', () => {
    expect(Math.round(emiOf(2000000, 8.5, 240))).toBe(17356)
    expect(Math.round(emiOf(2000000, 8.5, 240))).toBe(calculateEMI(2000000, 8.5, 20).emi)
  })
  it('0% rate divides evenly', () => {
    expect(emiOf(120000, 0, 12)).toBe(10000)
  })
  it('plain schedule ends at zero in the same number of months', () => {
    const s = loanSim(2000000, 8.5, 240)
    expect(s.months).toBe(240)
    expect(s.totalInterest).toBeCloseTo(s.emi * 240 - 2000000, 4)
    expect(s.yearly.at(-1)?.balance).toBe(0)
  })
  it('extra payment shortens the loan and saves interest', () => {
    const a = loanSim(2000000, 8.5, 240)
    const b = loanSim(2000000, 8.5, 240, 5000)
    expect(b.months).toBeLessThan(a.months)
    expect(b.totalInterest).toBeLessThan(a.totalInterest)
  })
  it('lump sum in month 12 saves interest', () => {
    const a = loanSim(2000000, 8.5, 240)
    const b = loanSim(2000000, 8.5, 240, 0, 300000, 12)
    expect(b.months).toBeLessThan(a.months)
    expect(b.totalInterest).toBeLessThan(a.totalInterest)
  })
  it('a lump sum larger than the balance clears the loan', () => {
    const b = loanSim(100000, 10, 12, 0, 1e9, 1)
    expect(b.months).toBe(1)
    expect(b.yearly.at(-1)?.balance).toBe(0)
  })
  it('effective rate: no fee gives the stated rate', () => {
    const emi = emiOf(500000, 12, 36)
    expect(effectiveRate(500000, emi, 36)).toBeCloseTo(12, 4)
  })
  it('effective rate rises with a fee', () => {
    const emi = emiOf(500000, 12, 36)
    const eff = effectiveRate(500000 * 0.98, emi, 36) as number
    expect(eff).toBeGreaterThan(12)
  })
})

describe('rd', () => {
  it('matches the bank formula R((1+i)^n - 1) / (1 - (1+i)^(-1/3))', () => {
    const i = 0.065 / 4
    const n = 20
    const bank = (5000 * ((1 + i) ** n - 1)) / (1 - (1 + i) ** (-1 / 3))
    expect(rd(5000, 6.5, 60, 4).value).toBeCloseTo(bank, 6)
  })
  it('0% returns deposits only', () => {
    expect(rd(1000, 0, 12).value).toBe(12000)
  })
})

describe('epf', () => {
  const base = {
    basic: 15000,
    years: 1,
    balance: 0,
    growthPct: 0,
    ratePct: 0,
    employeePct: 12,
    employerPct: 12,
    epsPct: 8.33,
    epsCeiling: 15000,
    capped: true,
  }
  it('one year at the wage ceiling, no interest', () => {
    const r = epf(base)
    expect(r.employee).toBeCloseTo(21600, 6)
    expect(r.employer).toBeCloseTo(6606, 6)
    expect(r.balance).toBeCloseTo(28206, 6)
  })
  it('wages above the ceiling: uncapped puts 12% of full basic in EPF', () => {
    const r = epf({ ...base, basic: 50000, capped: false })
    expect(r.employee).toBeCloseTo(72000, 6)
    expect(r.employer).toBeCloseTo((6000 - 1249.5) * 12, 6)
  })
  it('capped contributions ignore pay above the ceiling', () => {
    const r = epf({ ...base, basic: 50000, capped: true })
    expect(r.employee).toBeCloseTo(21600, 6)
  })
  it('interest is added once a year on the running balance', () => {
    const r = epf({ ...base, ratePct: 12, balance: 100000 })
    const monthly = 1800 + 550.5
    let accrued = 0
    let bal = 100000
    for (let m = 0; m < 12; m++) {
      accrued += (bal * 12) / 1200
      bal += monthly
    }
    expect(r.balance).toBeCloseTo(bal + accrued, 6)
  })
  it('salary growth raises the next year', () => {
    const r = epf({ ...base, years: 2, growthPct: 10, basic: 10000, capped: false })
    expect(r.yearly[1].contributed).toBeGreaterThan(2 * r.yearly[0].contributed - 1)
  })
})
