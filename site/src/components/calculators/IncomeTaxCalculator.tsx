import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { lazy, useEffect, useMemo, useState } from 'react'
import { formatINR } from '~/lib/format'
import { compareRegimes, TAX_DATA, taxCurve } from '~/lib/incomeTax'
import LazyOnView from './LazyOnView'

const IncomeTaxChart = lazy(() => import('./IncomeTaxChart'))

const KEY = 'oriz:finance:income-tax'
const SAVED = 'oriz:finance:income-tax:scenarios'
type In = { gross: number; deductions: number }
const DEF: In = { gross: 1500000, deductions: 150000 }

function load<T>(k: string, d: T): T {
  try {
    const r = localStorage.getItem(k)
    return r ? (JSON.parse(r) as T) : d
  } catch {
    return d
  }
}
function store(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {}
}

export default function IncomeTaxCalculator() {
  const [v, setV] = useState<In>(DEF)
  const [saved, setSaved] = useState<(In & { name: string })[]>([])
  useEffect(() => {
    setV(load(KEY, DEF))
    setSaved(load(SAVED, []))
  }, [])
  useEffect(() => store(KEY, v), [v])
  const r = useMemo(() => compareRegimes(v.gross, v.deductions), [v])
  const curve = useMemo(() => taxCurve(v.deductions), [v.deductions])
  const num = (k: keyof In) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setV({ ...v, [k]: Math.max(0, Number(e.target.value) || 0) })
  function save() {
    const next = [...saved, { ...v, name: `Scenario ${saved.length + 1}` }]
    setSaved(next)
    store(SAVED, next)
  }
  return (
    <div className="oriz-reading">
      <div className="grid max-w-md gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="it-gross">Gross salary income (₹/year)</Label>
          <Input id="it-gross" type="number" min={0} value={v.gross} onChange={num('gross')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="it-ded">Old-regime deductions (80C, 80D, HRA etc., ₹)</Label>
          <Input
            id="it-ded"
            type="number"
            min={0}
            value={v.deductions}
            onChange={num('deductions')}
          />
        </div>
      </div>
      <output aria-live="polite">
        <p>
          New regime tax: ₹{formatINR(r.new.total)} (taxable ₹{formatINR(r.new.taxable)})
        </p>
        <p>
          Old regime tax: ₹{formatINR(r.old.total)} (taxable ₹{formatINR(r.old.taxable)})
        </p>
        <p>
          Better: {r.better === 'new' ? 'New' : 'Old'} regime, saves ₹{formatINR(r.savings)}
        </p>
      </output>
      <LazyOnView>
        <IncomeTaxChart data={curve} />
      </LazyOnView>
      <p>
        FY {TAX_DATA.fy} rates as of {TAX_DATA.as_of}. Source:{' '}
        <a href={TAX_DATA.source_url}>{TAX_DATA.source_url}</a>
      </p>
      <Button type="button" variant="outline" onClick={save}>
        Save scenario
      </Button>
      {saved.length > 0 && (
        <table aria-label="Saved scenarios">
          <thead>
            <tr>
              <th>Name</th>
              <th>Gross</th>
              <th>Deductions</th>
              <th>New</th>
              <th>Old</th>
            </tr>
          </thead>
          <tbody>
            {saved.map((s) => {
              const c = compareRegimes(s.gross, s.deductions)
              return (
                <tr key={s.name}>
                  <td>{s.name}</td>
                  <td>₹{formatINR(s.gross)}</td>
                  <td>₹{formatINR(s.deductions)}</td>
                  <td>₹{formatINR(c.new.total)}</td>
                  <td>₹{formatINR(c.old.total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
    </div>
  )
}
