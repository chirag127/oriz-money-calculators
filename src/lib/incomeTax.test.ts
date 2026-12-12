import { describe, expect, it } from 'vitest'
import { compareRegimes, regimeTax, slabTax, TAX_DATA } from './incomeTax'

const N = TAX_DATA.new_regime
describe('income tax', () => {
  // Budget 2025-26 speech / Finance Bill memo examples (taxable income, tax before cess)
  it('official new-regime examples', () => {
    expect(slabTax(1200000, N.slabs)).toBe(60000)
    expect(slabTax(1600000, N.slabs)).toBe(120000)
    expect(slabTax(2000000, N.slabs)).toBe(200000)
    expect(slabTax(2400000, N.slabs)).toBe(300000)
  })
  it('nil tax up to 12 lakh taxable (12.75 lakh salary)', () => {
    expect(regimeTax(1275000, 0, N, true).total).toBe(0)
  })
  it('marginal relief just above 12 lakh', () => {
    const r = regimeTax(1285000, 0, N, true)
    expect(r.taxable).toBe(1210000)
    expect(r.slabTax - r.rebate).toBe(10000)
    expect(r.total).toBe(10400)
  })
  it('zero income gives zero, no NaN', () => {
    const c = compareRegimes(0, 0)
    expect(c.new.total).toBe(0)
    expect(c.old.total).toBe(0)
  })
  it('old regime 15L with 1.5L deductions', () => {
    // taxable 13L: 12,500 + 1,00,000 + 90,000 = 2,02,500; +4% = 2,10,600
    expect(compareRegimes(1500000, 150000).old.total).toBe(210600)
  })
})
