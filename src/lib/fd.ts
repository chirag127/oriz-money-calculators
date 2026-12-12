/** FD maturity: M = P * (1 + r/f)^(f*t). f = compounds per year. */
export interface FDYear {
  year: number
  value: number
  interest: number
}
export interface FDResult {
  maturity: number
  interest: number
  yearly: FDYear[]
}

export function calculateFD(p: number, annualRate: number, years: number, f = 4): FDResult {
  if (!(p >= 0) || !(years > 0) || !(f > 0) || !(annualRate >= 0)) {
    return { maturity: Math.max(0, p || 0), interest: 0, yearly: [] }
  }
  const grow = (t: number) => p * (1 + annualRate / 100 / f) ** (f * t)
  const yearly: FDYear[] = []
  for (let y = 1; y <= Math.ceil(years); y++) {
    const t = Math.min(y, years)
    const v = grow(t)
    yearly.push({ year: y, value: Math.round(v), interest: Math.round(v - p) })
  }
  const m = grow(years)
  return { maturity: Math.round(m), interest: Math.round(m - p), yearly }
}
