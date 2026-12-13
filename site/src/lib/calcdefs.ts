/*
 * Definitions for the form-driven calculators. Each definition lists its input
 * fields and a pure compute() that returns what the UI draws. The UI is one
 * shared island (CalcEngine). Rules and rates come from data/*.json through
 * the lib modules, never from the UI.
 */
import epfData from '../../data/epf.json'
import hraData from '../../data/hra.json'
import smallSavings from '../../data/small-savings.json'
import {
  cagr,
  effectiveRate,
  epf,
  fire,
  goalSip,
  loanSim,
  lumpsum,
  parseFlows,
  rd,
  sipGrow,
  swp,
  xirr,
  type YearPoint,
} from './calcmath'
import { formatINR } from './format'
import { computeHRA } from './hra'
import { npsExit } from './nps'

export type V = Record<string, string>

export interface Field {
  id: string
  label: string
  kind: 'number' | 'select' | 'text'
  def: string | number
  step?: number
  min?: number
  max?: number
  hint?: string
  options?: { value: string; label: string }[]
  showIf?: (v: V) => boolean
}

export interface Out {
  error?: string
  notice?: string
  headline?: { label: string; value: string }
  rows?: { label: string; value: string }[]
  table?: { caption: string; cols: string[]; rows: string[][] }
  chart?: {
    label: string
    kind: 'line' | 'bar'
    stack?: boolean
    x: string[]
    series: { name: string; data: number[] }[]
  }
}

export interface Def {
  fields: Field[]
  compute: (v: V) => Out
}

const num = (v: V, k: string) => Number(v[k])
const inr = (x: number) => formatINR(x, { withRupee: true })
const pct = (x: number) => `${x.toFixed(2)}%`
export const dur = (months: number) => {
  const m = Math.round(months)
  const y = Math.floor(m / 12)
  const r = m % 12
  const parts = [
    y && `${y} ${y === 1 ? 'year' : 'years'}`,
    r && `${r} ${r === 1 ? 'month' : 'months'}`,
  ]
  return parts.filter(Boolean).join(' ') || '0 months'
}

const f = (
  id: string,
  label: string,
  def: string | number,
  o: Partial<Omit<Field, 'id' | 'label' | 'def' | 'kind'>> = {},
): Field => ({ id, label, def, kind: 'number', ...o })

const sel = (
  id: string,
  label: string,
  def: string,
  options: [string, string][],
  o: Partial<Field> = {},
): Field => ({
  id,
  label,
  def,
  kind: 'select',
  options: options.map(([value, label]) => ({ value, label })),
  ...o,
})

function growthTable(caption: string, yearly: YearPoint[]): Out['table'] {
  return {
    caption,
    cols: ['Year', 'Invested', 'Value', 'Gain'],
    rows: yearly.map((y) => [
      String(y.year),
      inr(y.invested),
      inr(y.value),
      inr(y.value - y.invested),
    ]),
  }
}

function growthChart(label: string, yearly: YearPoint[]): Out['chart'] {
  return {
    label,
    kind: 'line',
    x: yearly.map((y) => `Y${y.year}`),
    series: [
      { name: 'Invested', data: yearly.map((y) => Math.round(y.invested)) },
      { name: 'Value', data: yearly.map((y) => Math.round(y.value)) },
    ],
  }
}

function loanOut(r: ReturnType<typeof loanSim>, loan: number, extraRows: Out['rows'] = []): Out {
  return {
    headline: { label: 'Monthly EMI', value: inr(r.emi) },
    rows: [
      { label: 'Loan amount', value: inr(loan) },
      { label: 'Total interest', value: inr(r.totalInterest) },
      { label: 'Total payment', value: inr(r.totalPaid) },
      ...(extraRows ?? []),
    ],
    table: {
      caption: 'Year by year repayment',
      cols: ['Year', 'Principal paid', 'Interest paid', 'Balance'],
      rows: r.yearly.map((y) => [
        String(y.year),
        inr(y.principalPaid),
        inr(y.interestPaid),
        inr(y.balance),
      ]),
    },
    chart: {
      label: 'Principal and interest paid each year',
      kind: 'bar',
      stack: true,
      x: r.yearly.map((y) => `Y${y.year}`),
      series: [
        { name: 'Principal', data: r.yearly.map((y) => Math.round(y.principalPaid)) },
        { name: 'Interest', data: r.yearly.map((y) => Math.round(y.interestPaid)) },
      ],
    },
  }
}

const rdRate =
  (smallSavings.schemes as Record<string, { rate: number } | undefined>).rd?.rate ?? 6.5

const cityOptions: [string, string][] = [
  ...hraData.metros.map((m): [string, string] => [m, m]),
  ['other', 'Any other city or town'],
]

export const DEFS: Record<string, Def> = {
  lumpsum: {
    fields: [
      f('p', 'Amount invested (₹)', 100000, { min: 1, max: 1e10, step: 1000 }),
      f('r', 'Expected return (% a year)', 12, { min: 0, max: 50, step: 0.1 }),
      f('y', 'Years', 10, { min: 0.25, max: 60, step: 0.25 }),
    ],
    compute: (v) => {
      const r = lumpsum(num(v, 'p'), num(v, 'r'), num(v, 'y'))
      return {
        headline: { label: 'Value at the end', value: inr(r.value) },
        rows: [
          { label: 'Amount invested', value: inr(r.invested) },
          { label: 'Gain from returns', value: inr(r.gain) },
          { label: 'Total growth', value: pct((r.value / r.invested - 1) * 100) },
        ],
        table: growthTable('Value year by year', r.yearly),
        chart: growthChart('Invested amount and value by year', r.yearly),
      }
    },
  },

  'step-up-sip': {
    fields: [
      f('m', 'Monthly SIP in year 1 (₹)', 10000, { min: 1, max: 1e8, step: 500 }),
      f('s', 'Increase every year (%)', 10, { min: 0, max: 50, step: 0.5 }),
      f('r', 'Expected return (% a year)', 12, { min: 0, max: 50, step: 0.1 }),
      f('y', 'Years', 10, { min: 1, max: 60, step: 1 }),
    ],
    compute: (v) => {
      const r = sipGrow(num(v, 'm'), num(v, 'r'), num(v, 'y'), num(v, 's'))
      const flat = sipGrow(num(v, 'm'), num(v, 'r'), num(v, 'y'), 0)
      return {
        headline: { label: 'Value at the end', value: inr(r.value) },
        rows: [
          { label: 'Total invested', value: inr(r.invested) },
          { label: 'Gain from returns', value: inr(r.gain) },
          { label: 'Same SIP with no yearly increase', value: inr(flat.value) },
          { label: 'Extra from stepping up', value: inr(r.value - flat.value) },
        ],
        table: growthTable('Value year by year', r.yearly),
        chart: growthChart('Invested amount and value by year', r.yearly),
      }
    },
  },

  swp: {
    fields: [
      f('c', 'Starting corpus (₹)', 5000000, { min: 1, max: 1e11, step: 100000 }),
      f('w', 'Monthly withdrawal (₹)', 30000, { min: 1, max: 1e8, step: 1000 }),
      f('s', 'Increase in withdrawal every year (%)', 0, { min: 0, max: 30, step: 0.5 }),
      f('r', 'Expected return (% a year)', 8, { min: 0, max: 50, step: 0.1 }),
      f('y', 'Years', 20, { min: 1, max: 60, step: 1 }),
    ],
    compute: (v) => {
      const r = swp(num(v, 'c'), num(v, 'w'), num(v, 'r'), num(v, 'y'), num(v, 's'))
      return {
        headline:
          r.depletedMonth === null
            ? { label: `Balance after ${num(v, 'y')} years`, value: inr(r.finalBalance) }
            : { label: 'The corpus runs out after', value: dur(r.depletedMonth) },
        rows: [
          { label: 'Total withdrawn', value: inr(r.withdrawn) },
          { label: 'Balance at the end', value: inr(r.finalBalance) },
          {
            label: 'Lasts the full period',
            value: r.depletedMonth === null ? 'Yes' : 'No',
          },
        ],
        table: {
          caption: 'Balance year by year',
          cols: ['Year', 'Withdrawn so far', 'Balance'],
          rows: r.yearly.map((y) => [String(y.year), inr(y.withdrawn), inr(y.balance)]),
        },
        chart: {
          label: 'Corpus balance by year',
          kind: 'line',
          x: r.yearly.map((y) => `Y${y.year}`),
          series: [{ name: 'Balance', data: r.yearly.map((y) => Math.round(y.balance)) }],
        },
      }
    },
  },

  cagr: {
    fields: [
      sel('mode', 'What do you have?', 'cagr', [
        ['cagr', 'A start value, an end value and years'],
        ['xirr', 'Several dated payments (XIRR)'],
      ]),
      f('b', 'Start value (₹)', 100000, {
        min: 0.01,
        max: 1e12,
        step: 1000,
        showIf: (v) => v.mode === 'cagr',
      }),
      f('e', 'End value (₹)', 250000, {
        min: 0,
        max: 1e13,
        step: 1000,
        showIf: (v) => v.mode === 'cagr',
      }),
      f('y', 'Years', 5, { min: 0.1, max: 100, step: 0.5, showIf: (v) => v.mode === 'cagr' }),
      {
        id: 'flows',
        label: 'Dated cash flows',
        kind: 'text',
        def: '2024-01-01, -10000\n2024-07-01, -10000\n2025-01-01, 21500',
        hint: 'One line each: date as YYYY-MM-DD, a comma, then the amount. Money you pay in is negative. Money you get back is positive.',
        showIf: (v) => v.mode === 'xirr',
      },
    ],
    compute: (v) => {
      if (v.mode === 'xirr') {
        const p = parseFlows(v.flows ?? '')
        if ('error' in p) return { error: p.error }
        const x = xirr(p.flows)
        if (x === null) {
          return {
            error:
              'Add at least one payment (negative) and one receipt (positive) so a rate exists.',
          }
        }
        const paid = p.flows.filter((q) => q.amount < 0).reduce((s, q) => s - q.amount, 0)
        const got = p.flows.filter((q) => q.amount > 0).reduce((s, q) => s + q.amount, 0)
        return {
          headline: { label: 'XIRR (annualised return)', value: pct(x) },
          rows: [
            { label: 'Total paid in', value: inr(paid) },
            { label: 'Total received', value: inr(got) },
            { label: 'Net gain', value: inr(got - paid) },
          ],
        }
      }
      const c = cagr(num(v, 'b'), num(v, 'e'), num(v, 'y'))
      return {
        headline: { label: 'CAGR (annualised return)', value: pct(c) },
        rows: [
          { label: 'Total change', value: pct((num(v, 'e') / num(v, 'b') - 1) * 100) },
          { label: 'Gain or loss', value: inr(num(v, 'e') - num(v, 'b')) },
        ],
      }
    },
  },

  'goal-planner': {
    fields: [
      f('t', 'Goal amount in today’s money (₹)', 5000000, { min: 1, max: 1e11, step: 100000 }),
      f('y', 'Years to the goal', 15, { min: 1, max: 60, step: 1 }),
      f('r', 'Expected return (% a year)', 12, { min: 0, max: 50, step: 0.1 }),
      f('i', 'Inflation (% a year)', 6, { min: 0, max: 30, step: 0.1 }),
      f('x', 'Savings you already have for this goal (₹)', 0, { min: 0, max: 1e11, step: 10000 }),
    ],
    compute: (v) => {
      const g = goalSip(num(v, 't'), num(v, 'y'), num(v, 'r'), num(v, 'x'), num(v, 'i'))
      const sip = sipGrow(g.monthly, num(v, 'r'), num(v, 'y'))
      const rm = num(v, 'r') / 1200
      return {
        headline: { label: 'Monthly SIP needed', value: inr(g.monthly) },
        rows: [
          { label: 'Goal in future money', value: inr(g.futureTarget) },
          { label: 'Your savings will grow to', value: inr(g.existingFuture) },
          { label: 'Gap the SIP must fill', value: inr(g.gap) },
          { label: 'Total you will invest through the SIP', value: inr(g.invested) },
        ],
        table: {
          caption: 'Progress toward the goal',
          cols: ['Year', 'SIP invested', 'Total value'],
          rows: sip.yearly.map((y) => [
            String(y.year),
            inr(y.invested),
            inr(y.value + num(v, 'x') * (1 + rm) ** (y.year * 12)),
          ]),
        },
        chart: {
          label: 'Total value by year against the goal',
          kind: 'line',
          x: sip.yearly.map((y) => `Y${y.year}`),
          series: [
            {
              name: 'Value',
              data: sip.yearly.map((y) =>
                Math.round(y.value + num(v, 'x') * (1 + rm) ** (y.year * 12)),
              ),
            },
            { name: 'Goal', data: sip.yearly.map(() => Math.round(g.futureTarget)) },
          ],
        },
      }
    },
  },

  fire: {
    fields: [
      f('a', 'Your age now', 30, { min: 15, max: 80, step: 1 }),
      f('e', 'Yearly spending today (₹)', 600000, { min: 1, max: 1e9, step: 10000 }),
      f('i', 'Inflation (% a year)', 6, { min: 0, max: 30, step: 0.1 }),
      f('w', 'Withdrawal rate (% of corpus a year)', 4, { min: 0.5, max: 15, step: 0.1 }),
      f('r', 'Expected return (% a year)', 10, { min: 0, max: 40, step: 0.1 }),
      f('s', 'Savings now (₹)', 1000000, { min: 0, max: 1e11, step: 100000 }),
      f('m', 'Monthly saving (₹)', 50000, { min: 0, max: 1e8, step: 1000 }),
      f('u', 'Increase in monthly saving every year (%)', 5, { min: 0, max: 50, step: 0.5 }),
    ],
    compute: (v) => {
      const r = fire({
        age: num(v, 'a'),
        expenses: num(v, 'e'),
        inflation: num(v, 'i'),
        swr: num(v, 'w'),
        ret: num(v, 'r'),
        savings: num(v, 's'),
        monthly: num(v, 'm'),
        stepPct: num(v, 'u'),
      })
      const need0 = num(v, 'e') / (num(v, 'w') / 100)
      const age = num(v, 'a')
      return {
        headline:
          r.reachedMonth === null
            ? { label: 'Financial independence', value: 'Not within 60 years' }
            : {
                label: 'Financial independence at age',
                value: `${age + Math.floor(r.reachedMonth / 12)} (in ${dur(r.reachedMonth)})`,
              },
        rows: [
          { label: 'Corpus needed in today’s money', value: inr(need0) },
          ...(r.reachedMonth === null
            ? []
            : [
                { label: 'Corpus needed at that time', value: inr(r.neededAtFire) },
                { label: 'Corpus you will have', value: inr(r.corpusAtFire) },
              ]),
        ],
        table: {
          caption: 'Corpus year by year',
          cols: ['Year', 'Age', 'Your corpus', 'Corpus needed'],
          rows: r.yearly.map((y) => [
            String(y.year),
            String(age + y.year),
            inr(y.corpus),
            inr(y.needed),
          ]),
        },
        chart: {
          label: 'Your corpus against the corpus needed',
          kind: 'line',
          x: r.yearly.map((y) => `Y${y.year}`),
          series: [
            { name: 'Your corpus', data: r.yearly.map((y) => Math.round(y.corpus)) },
            { name: 'Corpus needed', data: r.yearly.map((y) => Math.round(y.needed)) },
          ],
        },
      }
    },
  },

  'car-loan': {
    fields: [
      f('p', 'Car price (₹)', 1000000, { min: 1, max: 1e9, step: 10000 }),
      f('d', 'Down payment (₹)', 200000, { min: 0, max: 1e9, step: 10000 }),
      f('r', 'Interest rate (% a year)', 9, { min: 0, max: 40, step: 0.1 }),
      f('y', 'Loan period (years)', 5, { min: 1, max: 10, step: 1 }),
    ],
    compute: (v) => {
      const loan = num(v, 'p') - num(v, 'd')
      if (loan <= 0) return { error: 'The down payment must be less than the car price.' }
      const r = loanSim(loan, num(v, 'r'), num(v, 'y') * 12)
      return loanOut(r, loan, [
        { label: 'Car price plus interest', value: inr(num(v, 'p') + r.totalInterest) },
      ])
    },
  },

  'personal-loan': {
    fields: [
      f('p', 'Loan amount (₹)', 500000, { min: 1, max: 1e9, step: 10000 }),
      f('r', 'Interest rate (% a year)', 14, { min: 0, max: 60, step: 0.1 }),
      f('y', 'Loan period (years)', 3, { min: 1, max: 10, step: 1 }),
      f('fee', 'Processing fee with taxes (% of loan)', 2, { min: 0, max: 10, step: 0.1 }),
    ],
    compute: (v) => {
      const p = num(v, 'p')
      const months = num(v, 'y') * 12
      const r = loanSim(p, num(v, 'r'), months)
      const fee = (p * num(v, 'fee')) / 100
      const eff = effectiveRate(p - fee, r.emi, months)
      return loanOut(r, p, [
        { label: 'Processing fee', value: inr(fee) },
        { label: 'Interest plus fee', value: inr(r.totalInterest + fee) },
        {
          label: 'True yearly cost after the fee',
          value: eff === null ? 'Not solvable' : pct(eff),
        },
      ])
    },
  },

  'prepayment-impact': {
    fields: [
      f('p', 'Loan amount (₹)', 3000000, { min: 1, max: 1e10, step: 100000 }),
      f('r', 'Interest rate (% a year)', 8.5, { min: 0, max: 40, step: 0.05 }),
      f('y', 'Loan period (years)', 20, { min: 1, max: 40, step: 1 }),
      f('x', 'Extra amount every month (₹)', 0, { min: 0, max: 1e8, step: 1000 }),
      f('l', 'One time part payment (₹)', 200000, { min: 0, max: 1e10, step: 10000 }),
      f('m', 'Month of the part payment', 12, { min: 1, max: 480, step: 1 }),
    ],
    compute: (v) => {
      const months = num(v, 'y') * 12
      if (num(v, 'm') > months) {
        return { error: 'The month of the part payment must be inside the loan period.' }
      }
      const base = loanSim(num(v, 'p'), num(v, 'r'), months)
      const pre = loanSim(num(v, 'p'), num(v, 'r'), months, num(v, 'x'), num(v, 'l'), num(v, 'm'))
      const years = Math.max(base.yearly.length, pre.yearly.length)
      const at = (y: typeof base.yearly, i: number) => y[i]?.balance ?? 0
      return {
        headline: {
          label: 'Interest you save',
          value: inr(base.totalInterest - pre.totalInterest),
        },
        rows: [
          { label: 'EMI (unchanged)', value: inr(base.emi) },
          { label: 'Interest without part payments', value: inr(base.totalInterest) },
          { label: 'Interest with part payments', value: inr(pre.totalInterest) },
          { label: 'Loan ends after', value: `${dur(pre.months)} instead of ${dur(base.months)}` },
          { label: 'Time saved', value: dur(base.months - pre.months) },
        ],
        table: {
          caption: 'Balance at the end of each year',
          cols: ['Year', 'Without part payments', 'With part payments'],
          rows: Array.from({ length: years }, (_, i) => [
            String(i + 1),
            inr(at(base.yearly, i)),
            inr(at(pre.yearly, i)),
          ]),
        },
        chart: {
          label: 'Loan balance by year, with and without part payments',
          kind: 'line',
          x: Array.from({ length: years }, (_, i) => `Y${i + 1}`),
          series: [
            {
              name: 'Without',
              data: Array.from({ length: years }, (_, i) => Math.round(at(base.yearly, i))),
            },
            {
              name: 'With part payments',
              data: Array.from({ length: years }, (_, i) => Math.round(at(pre.yearly, i))),
            },
          ],
        },
      }
    },
  },

  'loan-comparison': {
    fields: [
      f('ap', 'Loan A amount (₹)', 2000000, { min: 1, max: 1e10, step: 100000 }),
      f('ar', 'Loan A rate (% a year)', 8.5, { min: 0, max: 40, step: 0.05 }),
      f('ay', 'Loan A years', 20, { min: 1, max: 40, step: 1 }),
      f('af', 'Loan A fees (₹)', 10000, { min: 0, max: 1e9, step: 1000 }),
      f('bp', 'Loan B amount (₹)', 2000000, { min: 1, max: 1e10, step: 100000 }),
      f('br', 'Loan B rate (% a year)', 8.9, { min: 0, max: 40, step: 0.05 }),
      f('by', 'Loan B years', 20, { min: 1, max: 40, step: 1 }),
      f('bf', 'Loan B fees (₹)', 0, { min: 0, max: 1e9, step: 1000 }),
    ],
    compute: (v) => {
      const a = loanSim(num(v, 'ap'), num(v, 'ar'), num(v, 'ay') * 12)
      const b = loanSim(num(v, 'bp'), num(v, 'br'), num(v, 'by') * 12)
      const ca = a.totalInterest + num(v, 'af')
      const cb = b.totalInterest + num(v, 'bf')
      const diff = Math.abs(ca - cb)
      return {
        headline:
          Math.round(diff) === 0
            ? { label: 'Cheaper loan', value: 'Both cost the same' }
            : {
                label: `Loan ${ca < cb ? 'A' : 'B'} costs less by`,
                value: inr(diff),
              },
        table: {
          caption: 'Loan A and Loan B side by side',
          cols: ['Measure', 'Loan A', 'Loan B'],
          rows: [
            ['Monthly EMI', inr(a.emi), inr(b.emi)],
            ['Total interest', inr(a.totalInterest), inr(b.totalInterest)],
            ['Fees', inr(num(v, 'af')), inr(num(v, 'bf'))],
            ['Interest plus fees', inr(ca), inr(cb)],
            [
              'Total you pay back',
              inr(a.totalPaid + num(v, 'af')),
              inr(b.totalPaid + num(v, 'bf')),
            ],
          ],
        },
        chart: {
          label: 'Interest and fees for each loan',
          kind: 'bar',
          stack: true,
          x: ['Loan A', 'Loan B'],
          series: [
            { name: 'Interest', data: [Math.round(a.totalInterest), Math.round(b.totalInterest)] },
            { name: 'Fees', data: [Math.round(num(v, 'af')), Math.round(num(v, 'bf'))] },
          ],
        },
      }
    },
  },

  rd: {
    fields: [
      f('m', 'Monthly deposit (₹)', 5000, { min: 1, max: 1e8, step: 500 }),
      f('r', 'Interest rate (% a year)', rdRate, { min: 0, max: 20, step: 0.05 }),
      f('y', 'Years', 5, { min: 0.5, max: 10, step: 0.5 }),
      sel('c', 'Interest added', '4', [
        ['4', 'Every quarter'],
        ['12', 'Every month'],
        ['2', 'Every half year'],
        ['1', 'Every year'],
      ]),
    ],
    compute: (v) => {
      const r = rd(num(v, 'm'), num(v, 'r'), Math.round(num(v, 'y') * 12), num(v, 'c'))
      return {
        headline: { label: 'Maturity amount', value: inr(r.value) },
        rows: [
          { label: 'Total deposited', value: inr(r.invested) },
          { label: 'Interest earned', value: inr(r.interest) },
        ],
        table: growthTable('Balance year by year', r.yearly),
        chart: growthChart('Deposited amount and balance by year', r.yearly),
      }
    },
  },

  epf: {
    fields: [
      f('b', 'Monthly basic pay plus DA (₹)', 30000, { min: 1, max: 1e7, step: 1000 }),
      f('y', 'Years you will contribute', 25, { min: 1, max: 45, step: 1 }),
      f('o', 'Balance in your EPF now (₹)', 0, { min: 0, max: 1e10, step: 10000 }),
      f('g', 'Yearly rise in pay (%)', 6, { min: 0, max: 30, step: 0.5 }),
      f('r', 'EPF interest rate (% a year)', epfData.rate_pct, { min: 0, max: 15, step: 0.05 }),
      sel('k', 'Contribution base', 'full', [
        ['full', 'Full basic pay'],
        ['cap', `Basic pay capped at ₹${formatINR(epfData.eps_wage_ceiling)}`],
      ]),
    ],
    compute: (v) => {
      const r = epf({
        basic: num(v, 'b'),
        years: num(v, 'y'),
        balance: num(v, 'o'),
        growthPct: num(v, 'g'),
        ratePct: num(v, 'r'),
        employeePct: epfData.employee_contribution_pct,
        employerPct: epfData.employer_epf_pct + epfData.employer_eps_pct,
        epsPct: epfData.employer_eps_pct,
        epsCeiling: epfData.eps_wage_ceiling,
        capped: v.k === 'cap',
      })
      return {
        headline: { label: 'EPF balance at the end', value: inr(r.balance) },
        rows: [
          { label: 'Your contributions', value: inr(r.employee) },
          { label: 'Employer contributions to EPF', value: inr(r.employer) },
          { label: 'Interest earned', value: inr(r.interest) },
        ],
        table: {
          caption: 'Balance year by year',
          cols: ['Year', 'Contributed so far', 'Balance'],
          rows: r.yearly.map((y) => [String(y.year), inr(y.contributed), inr(y.balance)]),
        },
        chart: {
          label: 'EPF balance and contributions by year',
          kind: 'line',
          x: r.yearly.map((y) => `Y${y.year}`),
          series: [
            { name: 'Contributed', data: r.yearly.map((y) => Math.round(y.contributed)) },
            { name: 'Balance', data: r.yearly.map((y) => Math.round(y.balance)) },
          ],
        },
      }
    },
  },

  nps: {
    fields: [
      f('a', 'Your age now', 30, { min: 18, max: 70, step: 1 }),
      f('z', 'Age at exit', 60, { min: 19, max: 75, step: 1 }),
      f('m', 'Monthly contribution (₹)', 10000, { min: 1, max: 1e8, step: 500 }),
      f('s', 'Yearly increase in contribution (%)', 0, { min: 0, max: 30, step: 0.5 }),
      f('r', 'Expected return (% a year)', 10, { min: 0, max: 30, step: 0.1 }),
      f('p', 'Share of corpus used to buy an annuity (%)', 40, { min: 0, max: 100, step: 1 }),
      f('q', 'Annuity rate (% a year)', 6, { min: 0, max: 15, step: 0.1 }),
    ],
    compute: (v) => {
      const years = num(v, 'z') - num(v, 'a')
      if (years < 1) return { error: 'The exit age must be at least one year after your age now.' }
      const g = sipGrow(num(v, 'm'), num(v, 'r'), years, num(v, 's'))
      const x = npsExit(g.value, num(v, 'z'), num(v, 'p'), num(v, 'q'))
      if (!x.ok) {
        return {
          error: `The rules need at least ${x.minAnnuityPct}% of the corpus in an annuity for this case. Raise the annuity share.`,
        }
      }
      return {
        headline: { label: 'Corpus at exit', value: inr(g.value) },
        rows: [
          { label: 'Total you contribute', value: inr(g.invested) },
          { label: 'Lump sum you take', value: inr(x.lump) },
          { label: 'Amount used for annuity', value: inr(x.annuity) },
          { label: 'Estimated monthly pension', value: inr(x.monthlyPension) },
          {
            label: 'Minimum annuity share in this case',
            value: x.small ? 'None, small corpus' : `${x.minAnnuityPct}%`,
          },
        ],
        table: growthTable('Corpus year by year', g.yearly),
        chart: growthChart('Contributions and corpus by year', g.yearly),
      }
    },
  },

  hra: {
    fields: [
      f('s', 'Basic pay plus DA for the year (₹)', 600000, { min: 1, max: 1e9, step: 10000 }),
      f('h', 'HRA you receive for the year (₹)', 240000, { min: 0, max: 1e9, step: 10000 }),
      f('t', 'Rent you pay for the year (₹)', 300000, { min: 0, max: 1e9, step: 10000 }),
      sel('c', 'City where you rent', hraData.metros[0] ?? 'other', cityOptions),
    ],
    compute: (v) => {
      const metro = v.c !== 'other'
      const r = computeHRA({ salary: num(v, 's'), hra: num(v, 'h'), rent: num(v, 't'), metro })
      const pctCity = metro ? hraData.metro_pct : hraData.non_metro_pct
      const why = {
        hra: 'the HRA you receive',
        rent: 'rent minus 10% of salary',
        city: `${pctCity}% of salary`,
      }[r.binding]
      return {
        headline: { label: 'Tax free HRA', value: inr(r.exempt) },
        rows: [
          { label: 'Taxable HRA', value: inr(r.taxable) },
          { label: 'The lowest of the three is', value: why },
        ],
        table: {
          caption: 'The three amounts. The lowest is exempt.',
          cols: ['Test', 'Amount'],
          rows: [
            ['HRA you receive', inr(r.limitHra)],
            ['Rent paid minus 10% of salary', inr(r.limitRent)],
            [`${pctCity}% of salary`, inr(r.limitCity)],
          ],
        },
      }
    },
  },
}

export function defaults(id: string): V {
  const d = DEFS[id]
  if (!d) throw new Error(`No calculator definition for ${id}`)
  return Object.fromEntries(d.fields.map((x) => [x.id, String(x.def)]))
}

export function fieldError(x: Field, v: V): string | null {
  if (x.showIf && !x.showIf(v)) return null
  if (x.kind === 'select') return null
  const raw = v[x.id] ?? ''
  if (x.kind === 'text') return raw.trim() ? null : `${x.label} is required.`
  const n = Number(raw)
  if (raw.trim() === '' || !Number.isFinite(n)) return `Enter a number for "${x.label}".`
  if (x.min !== undefined && n < x.min) return `"${x.label}" must be at least ${x.min}.`
  if (x.max !== undefined && n > x.max) return `"${x.label}" must be at most ${x.max}.`
  return null
}

export function validate(d: Def, v: V): string | null {
  for (const x of d.fields) {
    const e = fieldError(x, v)
    if (e) return e
  }
  return null
}

export function run(id: string, v: V): Out {
  const d = DEFS[id]
  if (!d) return { error: 'This calculator is not available.' }
  const e = validate(d, v)
  if (e) return { error: e }
  try {
    return d.compute(v)
  } catch (err) {
    return { error: `Could not calculate: ${err instanceof Error ? err.message : 'unknown error'}` }
  }
}
