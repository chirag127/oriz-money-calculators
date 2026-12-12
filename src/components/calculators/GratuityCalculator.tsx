import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { lazy, useEffect, useMemo, useState } from 'react'
import { formatINR } from '~/lib/format'
import { calculateGratuity, GRATUITY_DATA, gratuityByYears } from '~/lib/gratuity'
import LazyOnView from './LazyOnView'

const GratuityChart = lazy(() => import('./GratuityChart'))

const KEY = 'oriz:finance:gratuity'
const SAVED = 'oriz:finance:gratuity:scenarios'
type In = { salary: number; years: number; months: number; covered: boolean }
const DEF: In = { salary: 60000, years: 20, months: 7, covered: true }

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

export default function GratuityCalculator() {
  const [v, setV] = useState<In>(DEF)
  const [saved, setSaved] = useState<(In & { name: string })[]>([])
  useEffect(() => {
    setV(load(KEY, DEF))
    setSaved(load(SAVED, []))
  }, [])
  useEffect(() => store(KEY, v), [v])
  const r = useMemo(() => calculateGratuity(v), [v])
  const chartData = useMemo(() => gratuityByYears(v.salary, v.covered), [v.salary, v.covered])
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
          <Label htmlFor="gr-salary">Last basic + DA (₹/month)</Label>
          <Input id="gr-salary" type="number" min={0} value={v.salary} onChange={num('salary')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="gr-years">Years of service</Label>
          <Input id="gr-years" type="number" min={0} value={v.years} onChange={num('years')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="gr-months">Extra months</Label>
          <Input
            id="gr-months"
            type="number"
            min={0}
            max={11}
            value={v.months}
            onChange={num('months')}
          />
        </div>
        <Label htmlFor="gr-covered">
          <input
            id="gr-covered"
            type="checkbox"
            checked={v.covered}
            onChange={(e) => setV({ ...v, covered: e.target.checked })}
          />
          Employer covered by the Gratuity Act
        </Label>
      </div>
      <output aria-live="polite">
        <p>Years counted: {r.yearsCounted}</p>
        <p>Gratuity: ₹{formatINR(r.gratuity)}</p>
        <p>
          Tax-exempt: ₹{formatINR(r.exempt)} · Taxable: ₹{formatINR(r.taxable)}
        </p>
        {!r.eligible && <p>Not eligible: under 5 years of service.</p>}
      </output>
      <LazyOnView>
        <GratuityChart data={chartData} />
      </LazyOnView>
      <p>
        Rates as of {GRATUITY_DATA.as_of}. Source:{' '}
        <a href={GRATUITY_DATA.source_url}>{GRATUITY_DATA.source_url}</a>
      </p>
      <Button type="button" variant="outline" onClick={save}>
        Save scenario
      </Button>
      {saved.length > 0 && (
        <table aria-label="Saved scenarios">
          <thead>
            <tr>
              <th>Name</th>
              <th>Salary</th>
              <th>Service</th>
              <th>Gratuity</th>
            </tr>
          </thead>
          <tbody>
            {saved.map((s) => (
              <tr key={s.name}>
                <td>{s.name}</td>
                <td>₹{formatINR(s.salary)}</td>
                <td>
                  {s.years}y {s.months}m
                </td>
                <td>₹{formatINR(calculateGratuity(s).gratuity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
