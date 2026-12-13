import { describe, expect, it } from 'vitest'
import { computeHRA } from './hra'

describe('computeHRA (Rule 2A)', () => {
  // Worked example built from the Rule 2A text: salary 6,00,000, HRA 2,40,000,
  // rent 3,00,000, metro. Limits: 2,40,000 / 2,40,000 / 3,00,000 -> exempt 2,40,000.
  it('metro worked example', () => {
    const r = computeHRA({ salary: 600000, hra: 240000, rent: 300000, metro: true })
    expect(r).toMatchObject({ limitRent: 240000, limitCity: 300000, exempt: 240000, taxable: 0 })
  })
  it('non-metro: city limit binds', () => {
    const r = computeHRA({ salary: 500000, hra: 300000, rent: 400000, metro: false })
    expect(r.limitCity).toBe(200000)
    expect(r.exempt).toBe(200000)
    expect(r.taxable).toBe(100000)
    expect(r.binding).toBe('city')
  })
  it('rent below 10% of salary gives zero exemption', () => {
    const r = computeHRA({ salary: 600000, hra: 120000, rent: 50000, metro: true })
    expect(r.exempt).toBe(0)
    expect(r.taxable).toBe(120000)
  })
  it('zero and invalid inputs never produce NaN or negatives', () => {
    const r = computeHRA({ salary: Number.NaN, hra: -5, rent: 0, metro: true })
    expect(r).toMatchObject({ exempt: 0, taxable: 0, limitRent: 0, limitCity: 0 })
  })
})
