/*
 * Income tax, new vs old regime. Values from data/income-tax.json.
 * Sections 115BAC (new), 87A rebate with marginal relief (new regime), 4% health and education cess.
 * Surcharge not modelled (income above 50 lakh).
 */
import data from '../../data/income-tax.json'

type Slab = [number, number | null, number]
type Regime = {
  standard_deduction: number
  rebate_87a: { income_limit: number; max: number }
  slabs: Slab[]
}
export const TAX_DATA = data as unknown as {
  source_url: string
  as_of: string
  fy: string
  seed?: boolean
  cess_pct: number
  new_regime: Regime
  old_regime: Regime
}

export function slabTax(taxable: number, slabs: Slab[]): number {
  let tax = 0
  for (const [lo, hi, rate] of slabs) {
    if (taxable <= lo) break
    tax += ((Math.min(taxable, hi ?? Infinity) - lo) * rate) / 100
  }
  return tax
}

export interface RegimeResult {
  taxable: number
  slabTax: number
  rebate: number
  cess: number
  total: number
}

export function regimeTax(
  gross: number,
  deductions: number,
  r: Regime,
  marginalRelief: boolean,
  cessPct = TAX_DATA.cess_pct,
): RegimeResult {
  const taxable = Math.max(0, gross - r.standard_deduction - Math.max(0, deductions))
  const base = slabTax(taxable, r.slabs)
  let rebate = 0
  if (taxable <= r.rebate_87a.income_limit) rebate = Math.min(base, r.rebate_87a.max)
  else if (marginalRelief) rebate = Math.max(0, base - (taxable - r.rebate_87a.income_limit))
  const after = base - rebate
  const cess = (after * cessPct) / 100
  return {
    taxable,
    slabTax: Math.round(base),
    rebate: Math.round(rebate),
    cess: Math.round(cess),
    total: Math.round(after + cess),
  }
}

export function compareRegimes(gross: number, oldDeductions: number) {
  const n = regimeTax(gross, 0, TAX_DATA.new_regime, true)
  const o = regimeTax(gross, oldDeductions, TAX_DATA.old_regime, false)
  return {
    new: n,
    old: o,
    better: n.total <= o.total ? ('new' as const) : ('old' as const),
    savings: Math.abs(n.total - o.total),
  }
}

export function taxCurve(oldDeductions: number, to = 4000000, step = 200000) {
  const out: { gross: number; newTax: number; oldTax: number }[] = []
  for (let g = 0; g <= to; g += step) {
    const c = compareRegimes(g, oldDeductions)
    out.push({ gross: g, newTax: c.new.total, oldTax: c.old.total })
  }
  return out
}
