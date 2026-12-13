/*
 * Pure finance math for the generic calculators. No DOM, no rounding: callers
 * round only when they format. Monthly rate = annual rate / 12 / 100, the same
 * convention as src/lib/finmath.ts. SIP style payments are made at the start
 * of each month (annuity due), like the SIP calculator.
 */

const mrate = (annual: number) => annual / 1200

export interface YearPoint {
  year: number
  invested: number
  value: number
}

export function lumpsum(principal: number, annualRate: number, years: number) {
  const g = 1 + annualRate / 100
  const value = principal * g ** years
  const yearly: YearPoint[] = []
  for (let y = 1; y <= Math.ceil(years); y++) {
    yearly.push({ year: y, invested: principal, value: principal * g ** Math.min(y, years) })
  }
  return { invested: principal, value, gain: value - principal, yearly }
}

/** Monthly SIP with an optional yearly step up and an optional opening balance. */
export function sipGrow(
  monthly: number,
  annualRate: number,
  years: number,
  stepPct = 0,
  opening = 0,
) {
  const n = Math.round(years * 12)
  const r = mrate(annualRate)
  let bal = opening
  let invested = opening
  let sip = monthly
  const yearly: YearPoint[] = []
  for (let m = 1; m <= n; m++) {
    bal = (bal + sip) * (1 + r)
    invested += sip
    if (m % 12 === 0) {
      yearly.push({ year: m / 12, invested, value: bal })
      sip *= 1 + stepPct / 100
    } else if (m === n) {
      yearly.push({ year: Math.ceil(m / 12), invested, value: bal })
    }
  }
  return { invested, value: bal, gain: bal - invested, yearly }
}

export interface SwpYear {
  year: number
  withdrawn: number
  balance: number
}

/** Withdraw at the start of each month, then the balance earns one month of return. */
export function swp(
  corpus: number,
  withdrawal: number,
  annualRate: number,
  years: number,
  stepPct = 0,
) {
  const n = Math.round(years * 12)
  const r = mrate(annualRate)
  let bal = corpus
  let w = withdrawal
  let withdrawn = 0
  let depletedMonth: number | null = null
  const yearly: SwpYear[] = []
  for (let m = 1; m <= n; m++) {
    if (bal > 0) {
      const take = Math.min(w, bal)
      bal -= take
      withdrawn += take
      if (bal <= 0.005) {
        bal = 0
        depletedMonth ??= m
      } else {
        bal *= 1 + r
      }
    }
    if (m % 12 === 0) {
      yearly.push({ year: m / 12, withdrawn, balance: bal })
      w *= 1 + stepPct / 100
    } else if (m === n) {
      yearly.push({ year: Math.ceil(m / 12), withdrawn, balance: bal })
    }
  }
  return { finalBalance: bal, withdrawn, depletedMonth, yearly }
}

export function cagr(begin: number, end: number, years: number): number {
  return ((end / begin) ** (1 / years) - 1) * 100
}

export interface Flow {
  days: number
  amount: number
}

/** Annualised return in percent for dated cash flows. Null when no solution exists. */
export function xirr(flows: Flow[]): number | null {
  if (!flows.some((f) => f.amount > 0) || !flows.some((f) => f.amount < 0)) return null
  const f = (r: number) => flows.reduce((s, x) => s + x.amount / (1 + r) ** (x.days / 365), 0)
  let lo = -0.99
  let hi = 100
  let flo = f(lo)
  if (!Number.isFinite(flo) || !Number.isFinite(f(hi)) || flo * f(hi) > 0) return null
  for (let i = 0; i < 300; i++) {
    const mid = (lo + hi) / 2
    const fm = f(mid)
    if (flo * fm <= 0) {
      hi = mid
    } else {
      lo = mid
      flo = fm
    }
  }
  return ((lo + hi) / 2) * 100
}

/** One flow per line: "YYYY-MM-DD, amount". Money you pay in is negative. */
export function parseFlows(text: string): { flows: Flow[] } | { error: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  if (lines.length < 2)
    return { error: 'Enter at least two lines, for example 2024-01-01, -10000.' }
  const parsed: { t: number; amount: number }[] = []
  for (const [i, line] of lines.entries()) {
    const m = /^(\d{4})-(\d{2})-(\d{2})[\s,;]+(-?\d+(?:\.\d+)?)$/.exec(line)
    if (!m) return { error: `Line ${i + 1} must look like 2024-01-01, -10000.` }
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
    const t = Date.UTC(y, mo - 1, d)
    const back = new Date(t)
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) {
      return { error: `Line ${i + 1} has a date that does not exist.` }
    }
    parsed.push({ t, amount: Number(m[4]) })
  }
  const t0 = Math.min(...parsed.map((p) => p.t))
  return { flows: parsed.map((p) => ({ days: (p.t - t0) / 86_400_000, amount: p.amount })) }
}

/** Monthly SIP needed to reach a future target, given savings you already have. */
export function goalSip(
  target: number,
  years: number,
  annualRate: number,
  existing: number,
  inflationPct: number,
) {
  const n = Math.round(years * 12)
  const r = mrate(annualRate)
  const futureTarget = target * (1 + inflationPct / 100) ** years
  const existingFuture = existing * (1 + r) ** n
  const gap = Math.max(0, futureTarget - existingFuture)
  const factor = r === 0 ? n : (((1 + r) ** n - 1) / r) * (1 + r)
  const monthly = gap / factor
  return { futureTarget, existingFuture, gap, monthly, invested: monthly * n }
}

export interface FireInput {
  age: number
  expenses: number
  inflation: number
  swr: number
  ret: number
  savings: number
  monthly: number
  stepPct: number
}

export const FIRE_MAX_YEARS = 60

export function fire(i: FireInput) {
  const r = mrate(i.ret)
  const need = (m: number) => (i.expenses * (1 + i.inflation / 100) ** (m / 12)) / (i.swr / 100)
  let corpus = i.savings
  let sip = i.monthly
  let reachedMonth: number | null = null
  let corpusAtFire = 0
  let neededAtFire = 0
  if (corpus >= need(0)) {
    reachedMonth = 0
    corpusAtFire = corpus
    neededAtFire = need(0)
  }
  const yearly: { year: number; corpus: number; needed: number }[] = [
    { year: 0, corpus, needed: need(0) },
  ]
  for (let m = 1; m <= FIRE_MAX_YEARS * 12; m++) {
    corpus = corpus * (1 + r) + sip
    if (reachedMonth === null && corpus >= need(m)) {
      reachedMonth = m
      corpusAtFire = corpus
      neededAtFire = need(m)
    }
    if (m % 12 === 0) {
      yearly.push({ year: m / 12, corpus, needed: need(m) })
      sip *= 1 + i.stepPct / 100
    }
  }
  const showYears =
    reachedMonth === null
      ? FIRE_MAX_YEARS
      : Math.min(FIRE_MAX_YEARS, Math.ceil(reachedMonth / 12) + 5)
  return {
    reachedMonth,
    corpusAtFire,
    neededAtFire,
    yearly: yearly.slice(0, showYears + 1),
  }
}

export function emiOf(principal: number, annualRate: number, months: number): number {
  const r = mrate(annualRate)
  if (r === 0) return principal / months
  const pow = (1 + r) ** months
  return (principal * r * pow) / (pow - 1)
}

export interface LoanYear {
  year: number
  principalPaid: number
  interestPaid: number
  balance: number
}

/**
 * Month by month loan run. `extra` is added to every EMI. `lump` is paid once
 * in month `lumpMonth`, after that month's EMI. The EMI stays the same, so
 * extra money shortens the tenure.
 */
export function loanSim(
  principal: number,
  annualRate: number,
  months: number,
  extra = 0,
  lump = 0,
  lumpMonth = 0,
) {
  const r = mrate(annualRate)
  const emi = emiOf(principal, annualRate, months)
  let bal = principal
  let totalInterest = 0
  let totalPaid = 0
  let m = 0
  let yInt = 0
  let yPrin = 0
  const yearly: LoanYear[] = []
  while (bal > 0.005 && m < months + 12) {
    m++
    const interest = bal * r
    let pay = Math.min(emi + extra, bal + interest)
    let prin = pay - interest
    bal -= prin
    if (lump > 0 && m === lumpMonth && bal > 0) {
      const l = Math.min(lump, bal)
      bal -= l
      prin += l
      pay += l
    }
    if (bal <= 0.005) bal = 0
    totalInterest += interest
    totalPaid += pay
    yInt += interest
    yPrin += prin
    if (m % 12 === 0 || bal <= 0.005) {
      yearly.push({
        year: Math.ceil(m / 12),
        principalPaid: yPrin,
        interestPaid: yInt,
        balance: Math.max(0, bal),
      })
      yPrin = 0
      yInt = 0
    }
  }
  return { emi, months: m, totalInterest, totalPaid, yearly }
}

/** Yearly rate in percent that makes `emi` for `months` equal to the money you actually got. */
export function effectiveRate(netReceived: number, emi: number, months: number): number | null {
  if (netReceived >= emi * months) return 0
  const pv = (r: number) => (emi * (1 - (1 + r) ** -months)) / r
  let lo = 1e-9
  let hi = 1
  if (pv(hi) > netReceived) return null
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2
    if (pv(mid) > netReceived) lo = mid
    else hi = mid
  }
  return ((lo + hi) / 2) * 1200
}

/** Recurring deposit. Each month's deposit compounds `comp` times a year. */
export function rd(monthly: number, annualRate: number, months: number, comp = 4) {
  const g = (1 + annualRate / 100 / comp) ** (comp / 12)
  let bal = 0
  const yearly: YearPoint[] = []
  for (let m = 1; m <= months; m++) {
    bal = (bal + monthly) * g
    if (m % 12 === 0 || m === months) {
      yearly.push({ year: Math.ceil(m / 12), invested: monthly * m, value: bal })
    }
  }
  const invested = monthly * months
  return { invested, value: bal, interest: bal - invested, yearly }
}

export interface EpfInput {
  basic: number
  years: number
  balance: number
  growthPct: number
  ratePct: number
  employeePct: number
  employerPct: number
  epsPct: number
  epsCeiling: number
  capped: boolean
}

/**
 * EPF corpus. Interest is worked out each month on the running balance and
 * added to the balance once a year, as EPFO does. Employer money goes to EPS
 * first (8.33% of wages up to the ceiling) and the rest goes to EPF.
 */
export function epf(i: EpfInput) {
  let bal = i.balance
  let basic = i.basic
  let employee = 0
  let employer = 0
  let interest = 0
  const yearly: { year: number; balance: number; contributed: number }[] = []
  for (let y = 1; y <= i.years; y++) {
    const base = i.capped ? Math.min(basic, i.epsCeiling) : basic
    const ee = (base * i.employeePct) / 100
    const eps = (Math.min(basic, i.epsCeiling) * i.epsPct) / 100
    const er = Math.max(0, (base * i.employerPct) / 100 - eps)
    let accrued = 0
    for (let m = 0; m < 12; m++) {
      accrued += (bal * i.ratePct) / 1200
      bal += ee + er
    }
    bal += accrued
    employee += ee * 12
    employer += er * 12
    interest += accrued
    yearly.push({ year: y, balance: bal, contributed: employee + employer })
    basic *= 1 + i.growthPct / 100
  }
  return { balance: bal, employee, employer, interest, yearly }
}
