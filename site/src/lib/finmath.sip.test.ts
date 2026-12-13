import { describe, expect, it } from 'vitest'
import { calculateSIP } from './finmath'

describe('calculateSIP', () => {
  it('matches the standard worked example: 1000/month, 12% p.a., 1 year', () => {
    const r = calculateSIP(1000, 12, 1)
    expect(r.investedAmount).toBe(12000)
    expect(r.totalValue).toBe(12809)
    expect(r.wealthGained).toBe(809)
  })

  it('0% rate returns P x n with integer outputs', () => {
    const r = calculateSIP(333.33, 0, 1)
    expect(r.totalValue).toBe(4000)
    expect(Number.isInteger(r.yearlyBreakdown[0]?.value)).toBe(true)
  })

  it('yearly breakdown length equals years', () => {
    expect(calculateSIP(5000, 10, 10).yearlyBreakdown).toHaveLength(10)
  })
})
