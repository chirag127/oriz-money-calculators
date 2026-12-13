import { describe, expect, it } from 'vitest'
import { calculatePPF } from './ppf'

describe('calculatePPF', () => {
  it('matches the widely published 1.5L x 15y at 7.1% example (Rs 40,68,209)', () => {
    const r = calculatePPF(150000, 7.1, 15)
    expect(r.invested).toBe(2250000)
    expect(r.maturity).toBe(4068209)
    expect(r.interest).toBe(1818209)
  })
  it('handles 0% without NaN or rounding drift', () => {
    const r = calculatePPF(150000, 0, 15)
    expect(r.maturity).toBe(2250000)
    expect(r.interest).toBe(0)
  })
  it('first year interest is on the full deposit', () => {
    expect(calculatePPF(100000, 7.1, 1).years[0].interest).toBe(7100)
  })
  it('rejects bad input', () => {
    expect(() => calculatePPF(-1, 7, 15)).toThrow()
  })
})
