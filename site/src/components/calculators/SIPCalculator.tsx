/*
 * SIPCalculator (full page) — drives the /calculators/sip/ page.
 *
 * Layout: the page itself is a 3-col grid (inputs / result+chart / formula).
 * This island provides the inputs (controlled), the big result hero number,
 * the sparkline chart on the graph grid, the assumptions list, and the
 * full-width year-by-year ledger table below the slab with a double-rule
 * totals row.
 *
 * Numbers everywhere are JetBrains Mono with tabular-nums slashed-zero;
 * the rupee glyph is rendered as a separate <span class="rupee"> 0.9em in
 * Source Sans 3 so the seam is invisible.
 */
import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { type ChangeEvent, lazy, useEffect, useId, useMemo, useState } from 'react'
import { calculateSIP } from '~/lib/finmath'
import { formatINR } from '~/lib/format'
import LazyOnView from './LazyOnView'

const SIPChart = lazy(() => import('./SIPChart'))

const SC_KEY = 'oriz:finance:sip:scenarios'
type Sc = Saved & { name: string }

function readSc(): Sc[] {
  try {
    return JSON.parse(window.localStorage.getItem(SC_KEY) || '[]') as Sc[]
  } catch {
    return []
  }
}

function Scenarios({ current, onLoad }: { current: Saved; onLoad: (s: Saved) => void }) {
  const [list, setList] = useState<Sc[]>([])
  useEffect(() => setList(readSc()), [])
  const persist = (next: Sc[]) => {
    setList(next)
    try {
      window.localStorage.setItem(SC_KEY, JSON.stringify(next))
    } catch {
      /* storage unavailable */
    }
  }
  return (
    <div className="sip-sc">
      <Button
        type="button"
        variant="outline"
        onClick={() =>
          persist([...list, { ...current, name: `Scenario ${list.length + 1}` }].slice(-5))
        }
      >
        Save scenario
      </Button>
      {list.length > 0 && (
        <table className="sipfull-table" aria-label="Saved scenarios">
          <thead>
            <tr>
              <th>Name</th>
              <th>Monthly</th>
              <th>Rate</th>
              <th>Years</th>
              <th>Corpus</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.map((s, i) => (
              <tr key={`${s.name}-${s.monthly}`}>
                <td>{s.name}</td>
                <td className="num">{formatINR(s.monthly)}</td>
                <td className="num">{s.rate}%</td>
                <td className="num">{s.years}</td>
                <td className="num">
                  {formatINR(calculateSIP(s.monthly, s.rate, s.years).totalValue)}
                </td>
                <td>
                  <Button type="button" variant="ghost" size="xs" onClick={() => onLoad(s)}>
                    Load
                  </Button>{' '}
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    onClick={() => persist(list.filter((_, j) => j !== i))}
                  >
                    Delete
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}

const KEY = 'oriz:finance:sip'
const DEFAULTS = { monthly: 10_000, rate: 12, years: 15 }

interface Saved {
  monthly: number
  rate: number
  years: number
}

function loadSaved(): Saved {
  if (typeof window === 'undefined') return DEFAULTS
  try {
    const raw = window.localStorage.getItem(KEY)
    if (!raw) return DEFAULTS
    const p = JSON.parse(raw) as Partial<Saved>
    const restore = (value: unknown, fallback: number, min: number, max: number) => {
      if (typeof value !== 'number' && typeof value !== 'string') return fallback
      if (typeof value === 'string' && value.trim() === '') return fallback
      const n = Number(value)
      return Number.isFinite(n) && n >= min && n <= max ? n : fallback
    }
    return {
      monthly: restore(p.monthly, DEFAULTS.monthly, 0, 1_000_000),
      rate: restore(p.rate, DEFAULTS.rate, 0, 40),
      years: restore(p.years, DEFAULTS.years, 1, 50),
    }
  } catch {
    return DEFAULTS
  }
}

export default function SIPCalculator() {
  const [{ monthly, rate, years }, setState] = useState<Saved>(DEFAULTS)
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    setState(loadSaved())
    setHydrated(true)
  }, [])

  useEffect(() => {
    if (!hydrated) return
    try {
      window.localStorage.setItem(KEY, JSON.stringify({ monthly, rate, years }))
    } catch {
      /* storage unavailable — fine */
    }
  }, [hydrated, monthly, rate, years])

  const result = useMemo(() => calculateSIP(monthly, rate, years), [monthly, rate, years])
  const rangeId = useId()
  const [from, setFrom] = useState(0)
  const [through, setThrough] = useState<number | null>(null)
  const last = result.yearlyBreakdown.length - 1
  const rangeStart = Math.min(from, Math.max(0, last))
  const rangeEnd = Math.max(rangeStart, Math.min(through ?? last, last))
  const visibleRows = useMemo(
    () => rangeStart === 0 && rangeEnd === last
      ? result.yearlyBreakdown
      : result.yearlyBreakdown.slice(rangeStart, rangeEnd + 1),
    [result.yearlyBreakdown, rangeStart, rangeEnd, last],
  )

  const onNum =
    (k: 'monthly' | 'rate' | 'years', floor: number) => (e: ChangeEvent<HTMLInputElement>) => {
      const v = Number(e.target.value)
      setState((s) => ({ ...s, [k]: Number.isFinite(v) && v >= floor ? v : floor }))
    }

  return (
    <fieldset className="sipfull" disabled={!hydrated} aria-label="SIP calculator">
      <div className="sipfull-slab">
        {/* ── Left: inputs ── */}
        <section className="sipfull-col sipfull-inputs" aria-label="Inputs">
          <h2 className="sipfull-h">Inputs</h2>
          <Field
            label="Monthly investment (₹)"
            value={monthly}
            min={0}
            max={1_000_000}
            step={500}
            onChange={onNum('monthly', 0)}
            onSlide={(v) => setState((s) => ({ ...s, monthly: v }))}
            sliderMin={500}
            sliderMax={200_000}
          />
          <Field
            label="Expected annual return (%)"
            value={rate}
            min={0}
            max={40}
            step={0.5}
            onChange={onNum('rate', 0)}
            onSlide={(v) => setState((s) => ({ ...s, rate: v }))}
            sliderMin={1}
            sliderMax={30}
          />
          <Field
            label="Tenure (years)"
            value={years}
            min={1}
            max={50}
            step={1}
            onChange={onNum('years', 1)}
            onSlide={(v) => setState((s) => ({ ...s, years: v }))}
            sliderMin={1}
            sliderMax={40}
          />
        </section>

        {/* ── Centre: result hero + sparkline ── */}
        <section className="sipfull-col sipfull-result" aria-label="Result">
          <h2 className="sipfull-h">Final corpus</h2>
          <div className="sipfull-hero">
            <span className="rupee" aria-hidden="true">
              ₹
            </span>
            <span className="num sipfull-hero-num">{formatINR(result.totalValue)}</span>
          </div>
          <p className="sipfull-caption">
            {years} y &middot; {rate.toFixed(1)}% p.a. &middot; monthly compounding
          </p>
          {result.yearlyBreakdown.length > 0 && (
            <fieldset className="sipfull-range">
              <legend>Displayed projection range</legend>
              <div className="sipfull-range-control">
                <label htmlFor={`${rangeId}-from`}>Chart from year</label>
                <select id={`${rangeId}-from`} name="sip-chart-from" value={rangeStart} onChange={(event) => setFrom(Number(event.target.value))}>
                  {result.yearlyBreakdown.map((row, index) => <option key={row.year} value={index}>Year {row.year}</option>)}
                </select>
              </div>
              <div className="sipfull-range-control">
                <label htmlFor={`${rangeId}-through`}>Chart through year</label>
                <select id={`${rangeId}-through`} name="sip-chart-through" value={rangeEnd} onChange={(event) => setThrough(Number(event.target.value))}>
                  {result.yearlyBreakdown.map((row, index) => <option key={row.year} value={index} disabled={index < rangeStart}>Year {row.year}</option>)}
                </select>
              </div>
              <Button type="button" variant="outline" onClick={() => { setFrom(0); setThrough(null) }}>Reset range</Button>
            </fieldset>
          )}
          <p className="sipfull-caption" aria-live="polite">
            {visibleRows.length > 0
              ? `Showing years ${visibleRows[0]?.year} to ${visibleRows[visibleRows.length - 1]?.year}. The chart and ledger show the same years; the final corpus remains the entire plan.`
              : 'No complete years to display. Increase the tenure to see the projection.'}
          </p>
          <LazyOnView height={300}>
            <SIPChart data={visibleRows} tableId={`${rangeId}-ledger`} />
          </LazyOnView>
          <Scenarios current={{ monthly, rate, years }} onLoad={setState} />
        </section>

        {/* ── Right: formula + assumptions ── */}
        <section className="sipfull-col sipfull-formula" aria-label="Formula and assumptions">
          <h2 className="sipfull-h">Formula</h2>
          <pre className="sipfull-pre">{`M = P × ({(1+i)^n − 1} / i) × (1+i)`}</pre>
          <h3 className="sipfull-sub">Assumptions</h3>
          <ul className="sipfull-asm">
            <li>
              <span className="num">P</span> = monthly instalment, paid at start of each month
              (annuity-due).
            </li>
            <li>
              <span className="num">i</span> = annual rate ÷ 12. Compounding is monthly.
            </li>
            <li>
              <span className="num">n</span> = total months = years × 12.
            </li>
            <li>Returns are nominal — pre-inflation, pre-expense-ratio, pre-tax.</li>
            <li>
              Equity returns vary year to year; constant-rate is a teaching assumption, not a
              prediction.
            </li>
            <li>
              Edge case: when <span className="num">i = 0</span>, FV reduces to{' '}
              <span className="num">P × n</span>.
            </li>
          </ul>
        </section>
      </div>

      {/* ── Year-by-year ledger table ── */}
      <section className="sipfull-table-wrap" aria-label="Year-by-year ledger">
        <h2 className="sipfull-h sipfull-h-table">Year-by-year ledger</h2>
        <div className="sipfull-table-scroll" role="region" aria-label="SIP projection data" tabIndex={0}>
          <table id={`${rangeId}-ledger`} className="sipfull-table">
            <caption className="sipfull-caption">Year-by-year ledger — Indian rupees. Closing and cumulative invested match the chart.</caption>
            <thead>
              <tr>
                <th scope="col">Year</th>
                <th scope="col">Opening</th>
                <th scope="col">Invested this year</th>
                <th scope="col">Cumulative invested</th>
                <th scope="col">Interest this year</th>
                <th scope="col">Closing</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, i) => {
                const previous = result.yearlyBreakdown[rangeStart + i - 1]
                const opening = previous?.value ?? 0
                const investedThisYear = row.invested - (previous?.invested ?? 0)
                const interest = row.value - opening - investedThisYear
                return (
                  <tr key={row.year}>
                    <th scope="row" className="num">{row.year}</th>
                    <td className="num">{formatINR(opening)}</td>
                    <td className="num">{formatINR(investedThisYear)}</td>
                    <td className="num">{formatINR(row.invested)}</td>
                    <td className="num">{formatINR(interest)}</td>
                    <td className="num">{formatINR(row.value)}</td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr className="totals">
                <th scope="row">Total (entire plan)</th>
                <td className="num" />
                <td className="num">{formatINR(result.investedAmount)}</td>
                <td className="num">{formatINR(result.investedAmount)}</td>
                <td className="num">{formatINR(result.wealthGained)}</td>
                <td className="num">{formatINR(result.totalValue)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <style>{`
        .sipfull { display: grid; grid-template-columns: minmax(0, 1fr); gap: 2.5rem; border: 0; padding: 0; margin: 0; min-width: 0; }
        .sipfull-slab {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 2rem;
          min-width: 0;
        }
        @media (min-width: 960px) {
          .sipfull-slab {
            grid-template-columns: minmax(220px, 1fr) minmax(280px, 1.1fr) minmax(220px, 1fr);
            gap: 2.5rem;
          }
        }
        .sipfull-col {
          padding-bottom: 1.5rem;
          border-bottom: 1px solid var(--rule);
          min-width: 0;
        }
        @media (min-width: 960px) {
          .sipfull-col {
            border-bottom: 0;
          }
          .sipfull-col + .sipfull-col {
            border-left: 1px solid var(--rule);
            padding-left: 2rem;
          }
        }
        .sipfull-h {
          
          font-size: 0.875rem;
          letter-spacing: normal;
          color: var(--ink-mute);
          font-weight: 500;
          margin: 0 0 1rem;
        }
        .sipfull-sub {
          
          font-size: 0.875rem;
          letter-spacing: normal;
          color: var(--ink-mute);
          font-weight: 500;
          margin: 1.5rem 0 0.625rem;
        }

        .sipfull-hero {
          display: flex;
          align-items: baseline;
          color: var(--accent);
          line-height: 1;
        }
        .sipfull-hero-num {
          font-size: clamp(36px, 6vw, 56px);
          font-weight: 500;
          letter-spacing: -0.01em;
        }
        .sipfull-hero .rupee {
          font-size: clamp(28px, 5vw, 48px);
        }
        .sipfull-caption {
          margin: 0.75rem 0 1.25rem;
          font-size: 0.875rem;
          letter-spacing: normal;
          
          color: var(--ink-mute);
        }
        .sipfull-chart {
          width: 100%;
          height: 200px;
          padding-block: 0.25rem;
        }
        .sipfull-chart svg {
          width: 100%;
          height: 100%;
          display: block;
        }

        .sipfull-pre {
          margin: 0;
          padding: 0.875rem 1rem;
          background: color-mix(in oklab, var(--rule) 25%, transparent);
          border: 1px solid var(--rule);
          font-size: 14px;
          color: var(--ink);
          white-space: pre-wrap;
          word-break: break-word;
        }
        .sipfull-asm {
          list-style: none;
          padding: 0;
          margin: 0.5rem 0 0;
          color: var(--ink-mute);
          font-size: 13px;
          line-height: 1.55;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        .sipfull-asm li {
          padding-left: 1rem;
          position: relative;
        }
        .sipfull-asm li::before {
          content: '·';
          position: absolute;
          left: 0.25rem;
          color: var(--rule);
        }

        .sipfull-table-wrap {
          padding-top: 0.5rem;
        }
        .sipfull-h-table {
          margin-bottom: 0.75rem;
        }
        .sipfull-range { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem; border: 0; padding: 0; margin: 0 0 1rem; font-size: 0.875rem; }
        .sipfull-range legend { font-weight: 600; margin-bottom: 0.5rem; }
        .sipfull-range-control { display: grid; gap: 0.25rem; }
        .sipfull-range select { min-height: 44px; padding: 0.5rem; border: 1px solid var(--input); border-radius: var(--radius); background: var(--background); color: var(--foreground); }
        .sipfull-range select:focus-visible, .sipfull-table-scroll:focus-visible { outline: 2px solid var(--ring); outline-offset: 3px; }
        .sipfull-table-scroll { overflow-x: auto; }
        .sipfull-table caption { text-align: left; padding-block: 0.75rem; color: var(--muted-foreground); }
        .sipfull-table tbody th, .sipfull-table tfoot th { padding: 0.5rem 0.75rem; text-align: left; font-weight: 500; color: var(--foreground); }
        .sipfull-table tbody tr:nth-child(odd) th { background: color-mix(in oklab, var(--rule) 8%, transparent); }
        .sipfull-table tfoot td { padding: 0.5rem 0.75rem; text-align: right; }
        .sipfull-table th, .sipfull-table td { white-space: nowrap; }
        .sipfull-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          
          font-feature-settings: 'tnum' 1, 'zero' 1, 'calt' 0;
        }
        .sipfull-table thead th {
          
          font-size: 0.875rem;
          letter-spacing: normal;
          color: var(--ink-mute);
          font-weight: 500;
          padding: 0.625rem 0.75rem;
          border-bottom: 1px solid var(--rule);
          text-align: right;
        }
        .sipfull-table thead th:first-child { text-align: left; }
        .sipfull-table tbody td {
          padding: 0.5rem 0.75rem;
          text-align: right;
          color: var(--ink);
        }
        .sipfull-table tbody td:first-child {
          text-align: left;
          color: var(--ink-mute);
        }
        .sipfull-table tbody tr:nth-child(odd) td {
          background: color-mix(in oklab, var(--rule) 8%, transparent);
        }
      `}</style>
    </fieldset>
  )
}

interface FieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  onChange: (e: ChangeEvent<HTMLInputElement>) => void
  onSlide: (v: number) => void
  sliderMin: number
  sliderMax: number
}

function Field({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onSlide,
  sliderMin,
  sliderMax,
}: FieldProps) {
  const id = useId()
  return (
    <div className="sipf-field">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={label}
        autoComplete="off"
        className="num sipf-input"
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={onChange}
      />
      <input
        className="sipf-slider"
        type="range"
        min={sliderMin}
        max={sliderMax}
        step={step}
        value={value}
        onChange={(e) => onSlide(Number(e.target.value))}
        aria-label={`${label} slider`}
      />
      <style>{`
        .sipf-field { display: flex; flex-direction: column; gap: 0.375rem; margin-bottom: 1.25rem; min-width: 0; }
        .sipf-label {
          font-size: 0.875rem;
          letter-spacing: normal;
          
          color: var(--ink-mute);
        }
        .sipf-input {
          width: 100%;
          box-sizing: border-box;
          min-width: 0;
          height: 44px;
          padding: 0 0.875rem;
          background: var(--paper);
          border: 1px solid var(--rule);
          color: var(--ink);
          font-size: 18px;
          text-align: right;
          font-feature-settings: 'tnum' 1, 'zero' 1, 'calt' 0;
        }
        .sipf-input:focus {
          outline: 2px solid var(--accent);
          outline-offset: -1px;
          border-color: var(--accent);
        }
        .sipf-slider {
          accent-color: var(--accent);
          width: 100%;
        }
      `}</style>
    </div>
  )
}
