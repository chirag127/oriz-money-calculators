/*
 * HRA exemption, Income Tax Rule 2A / Section 10(13A). Old regime only.
 * Exempt = least of (a) HRA received, (b) rent - 10% of salary,
 * (c) 50% of salary (metro) or 40% (other). Salary = basic + DA + commission.
 * Percentages come from data/hra.json, never hardcoded in the UI.
 */
import hraData from '../../data/hra.json'

export interface HRAInput {
  salary: number
  hra: number
  rent: number
  metro: boolean
}
export interface HRAResult {
  limitHra: number
  limitRent: number
  limitCity: number
  exempt: number
  taxable: number
  binding: 'hra' | 'rent' | 'city'
}

export const HRA_DATA = hraData

const clean = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0)

export function computeHRA(i: HRAInput, d = hraData): HRAResult {
  const salary = clean(i.salary)
  const hra = clean(i.hra)
  const rent = clean(i.rent)
  const pct = i.metro ? d.metro_pct : d.non_metro_pct
  const limitHra = hra
  const limitRent = Math.max(0, Math.round(rent - salary * 0.1))
  const limitCity = Math.round((salary * pct) / 100)
  const exempt = Math.min(limitHra, limitRent, limitCity)
  const binding = exempt === limitRent ? 'rent' : exempt === limitCity ? 'city' : 'hra'
  return { limitHra, limitRent, limitCity, exempt, taxable: hra - exempt, binding }
}
