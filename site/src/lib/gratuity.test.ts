import { describe, expect, it } from 'vitest'
import { calculateGratuity, countedYears, gratuityByYears } from './gratuity'

describe('gratuity', () => {
  it('worked example: 60,000 basic+DA, 20y 7m, covered -> 21 yrs, 7,26,923', () => {
    const r = calculateGratuity({ salary: 60000, years: 20, months: 7, covered: true })
    expect(r.yearsCounted).toBe(21)
    expect(r.gratuity).toBe(726923)
    expect(r.exempt).toBe(726923)
    expect(r.taxable).toBe(0)
  })
  it('6 months exactly does not round up', () => {
    expect(countedYears(20, 6, true)).toBe(20)
  })
  it('not covered uses 15/30 and completed years', () => {
    expect(
      calculateGratuity({ salary: 60000, years: 20, months: 11, covered: false }).gratuity,
    ).toBe(600000)
  })
  it('under 5 years is not eligible', () => {
    const r = calculateGratuity({ salary: 50000, years: 4, months: 11, covered: true })
    expect(r.eligible).toBe(false)
    expect(calculateGratuity({ salary: 50000, years: 4, months: 0, covered: true }).eligible).toBe(
      false,
    )
  })
  it('exempt capped, excess taxable', () => {
    const r = calculateGratuity(
      { salary: 300000, years: 30, months: 0, covered: true, received: 6000000 },
      2000000,
    )
    expect(r.exempt).toBe(2000000)
    expect(r.taxable).toBe(4000000)
  })
  it('zero salary gives zero, not NaN', () => {
    expect(calculateGratuity({ salary: 0, years: 10, months: 0, covered: true }).gratuity).toBe(0)
    expect(gratuityByYears(0, true).every((p) => p.gratuity === 0)).toBe(true)
  })
})
