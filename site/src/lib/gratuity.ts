/*
 * Gratuity math. Payment of Gratuity Act 1972, Section 4.
 * Covered employer:     15/26 x last basic+DA x years (part year over 6 months counts as a full year).
 * Not covered:          15/30 x average basic+DA of last 10 months x completed years.
 * Exempt u/s 10(10)(ii)/(iii): least of actual, formula amount and the cap in data/gratuity.json.
 */
import data from '../../data/gratuity.json'

export const GRATUITY_DATA = data as {
  source_url: string
  as_of: string
  seed?: boolean
  tax_exempt_cap: number
}

export interface GratuityInput {
  salary: number
  years: number
  months: number
  covered: boolean
  received?: number
}

export interface GratuityResult {
  eligible: boolean
  yearsCounted: number
  gratuity: number
  exempt: number
  taxable: number
}

export function countedYears(years: number, months: number, covered: boolean): number {
  const y = Math.max(0, Math.floor(years))
  const m = Math.max(0, Math.floor(months))
  return covered && m > 6 ? y + 1 : y
}

export function calculateGratuity(
  i: GratuityInput,
  cap = GRATUITY_DATA.tax_exempt_cap,
): GratuityResult {
  const salary = Math.max(0, i.salary)
  const yearsCounted = countedYears(i.years, i.months, i.covered)
  const served = Math.max(0, i.years) + Math.max(0, i.months) / 12
  const eligible = served >= 5
  const divisor = i.covered ? 26 : 30
  const gratuity = eligible ? Math.round((15 * salary * yearsCounted) / divisor) : 0
  const received = i.received && i.received > 0 ? i.received : gratuity
  const exempt = eligible ? Math.round(Math.min(received, gratuity, cap)) : 0
  return {
    eligible,
    yearsCounted,
    gratuity,
    exempt,
    taxable: Math.max(0, Math.round(received - exempt)),
  }
}

export function gratuityByYears(salary: number, covered: boolean, from = 5, to = 35) {
  const out: { years: number; gratuity: number }[] = []
  for (let y = from; y <= to; y++) {
    out.push({
      years: y,
      gratuity: calculateGratuity({ salary, years: y, months: 0, covered }).gratuity,
    })
  }
  return out
}
