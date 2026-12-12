import { describe, expect, it } from 'vitest'
import { calculateEMI, calculateEMIFull } from './finmath'

describe('calculateEMI', () => {
  // Worked example: P = 10,00,000, 10% p.a., 10 years -> EMI 13,215 (standard reducing-balance result).
  it('matches the standard worked example', () => {
    const r = calculateEMI(1_000_000, 10, 10)
    expect(r.emi).toBe(13215)
    expect(r.totalPayment).toBe(1585809)
  })
  it('rounds the 0% rate case', () => {
    const r = calculateEMI(100_000, 0, 1)
    expect(r.emi).toBe(8333)
    expect(Number.isInteger(r.emi)).toBe(true)
    expect(r.totalInterest).toBe(0)
  })
  it('full schedule agrees with summary', () => {
    const f = calculateEMIFull(1_000_000, 10, 10)
    expect(f.emi).toBe(13215)
    expect(f.amortization).toHaveLength(120)
    expect(f.amortization.at(-1)?.closing).toBe(0)
  })
})
