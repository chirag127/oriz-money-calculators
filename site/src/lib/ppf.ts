/**
 * PPF maturity. Deposit at the start of each financial year (before the 5th of
 * April), so the whole deposit earns interest for the year. Interest is
 * credited once a year: B(y) = (B(y-1) + D) * (1 + r).
 * Rule source: PPF Scheme 2019, para 5 and 7 (nsiindia.gov.in).
 */
export interface PPFYear {
  year: number
  deposit: number
  interest: number
  balance: number
}
export interface PPFResult {
  invested: number
  interest: number
  maturity: number
  years: PPFYear[]
}

export const PPF_MIN = 500
export const PPF_MAX = 150000

export function calculatePPF(annualDeposit: number, ratePct: number, years: number): PPFResult {
  if (!(annualDeposit >= 0) || !(ratePct >= 0) || !(years >= 1))
    throw new RangeError('invalid PPF input')
  const r = ratePct / 100
  let bal = 0
  const rows: PPFYear[] = []
  for (let y = 1; y <= Math.floor(years); y++) {
    const open = bal + annualDeposit
    const interest = open * r
    bal = open + interest
    rows.push({
      year: y,
      deposit: annualDeposit,
      interest: Math.round(interest),
      balance: Math.round(bal),
    })
  }
  const invested = annualDeposit * Math.floor(years)
  return { invested, interest: Math.round(bal - invested), maturity: Math.round(bal), years: rows }
}
