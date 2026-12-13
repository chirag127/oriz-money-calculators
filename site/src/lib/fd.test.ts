import { describe, expect, it } from 'vitest'
import { calculateFD } from './fd'
import { calculateEMI } from './finmath'

describe('calculateFD', () => {
  it('worked example: 1,00,000 at 7% quarterly for 5 years', () => {
    // 100000 * (1.0175)^20 = 141477.82
    const r = calculateFD(100000, 7, 5, 4)
    expect(r.maturity).toBe(141478)
    expect(r.interest).toBe(41478)
    expect(r.yearly).toHaveLength(5)
  })
  it('yearly compounding 10% 2 years', () => {
    expect(calculateFD(1000, 10, 2, 1).maturity).toBe(1210)
  })
  it('0% returns principal', () => {
    expect(calculateFD(50000, 0, 3, 4)).toMatchObject({ maturity: 50000, interest: 0 })
  })
})

describe('calculateEMI 0% rounding', () => {
  it('rounds EMI when rate is 0', () => {
    expect(calculateEMI(100000, 0, 1).emi).toBe(8333)
  })
})
