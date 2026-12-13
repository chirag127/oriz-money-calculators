import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-shell/ui/native-select'
import { lazy, useEffect, useMemo, useState } from 'react'
import { calculateFD } from '~/lib/fd'
import { formatINR } from '~/lib/finmath'
import LazyOnView from './LazyOnView'

const FDChart = lazy(() => import('./FDChart'))
const KEY = 'oriz:finance:fd'
const SKEY = 'oriz:finance:fd:scenarios'
type In = { p: number; r: number; y: number; f: number }
type Sc = In & { name: string; maturity: number }
const DEF: In = { p: 100000, r: 7, y: 5, f: 4 }

function load<T>(k: string, d: T): T {
  try {
    const s = localStorage.getItem(k)
    return s ? (JSON.parse(s) as T) : d
  } catch {
    return d
  }
}

export default function FDCalculator() {
  const [v, setV] = useState<In>(DEF)
  const [sc, setSc] = useState<Sc[]>([])
  useEffect(() => {
    setV(load(KEY, DEF))
    setSc(load(SKEY, []))
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {}
  }, [v])
  const res = useMemo(() => calculateFD(v.p, v.r, v.y, v.f), [v])
  const set = (k: keyof In) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setV({ ...v, [k]: Math.max(0, Number(e.target.value)) })
  const save = () => {
    const n = [...sc, { ...v, name: `Scenario ${sc.length + 1}`, maturity: res.maturity }].slice(-5)
    setSc(n)
    try {
      localStorage.setItem(SKEY, JSON.stringify(n))
    } catch {}
  }
  return (
    <div className="fd-calc oriz-reading">
      <div className="grid max-w-md gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="fd-p">Deposit (₹)</Label>
          <Input id="fd-p" type="number" min={0} value={v.p} onChange={set('p')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="fd-r">Rate (% p.a.)</Label>
          <Input id="fd-r" type="number" min={0} step={0.05} value={v.r} onChange={set('r')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="fd-y">Years</Label>
          <Input id="fd-y" type="number" min={0.25} step={0.25} value={v.y} onChange={set('y')} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="fd-f">Compounding</Label>
          <NativeSelect id="fd-f" value={v.f} onChange={set('f')}>
            <NativeSelectOption value={1}>Yearly</NativeSelectOption>
            <NativeSelectOption value={2}>Half-yearly</NativeSelectOption>
            <NativeSelectOption value={4}>Quarterly</NativeSelectOption>
            <NativeSelectOption value={12}>Monthly</NativeSelectOption>
          </NativeSelect>
        </div>
      </div>
      <output aria-live="polite" data-testid="fd-maturity">
        Maturity: {formatINR(res.maturity)} (interest {formatINR(res.interest)})
      </output>
      <LazyOnView>
        <FDChart yearly={res.yearly} />
      </LazyOnView>
      <Button type="button" variant="outline" onClick={save}>
        Save scenario
      </Button>
      {sc.length > 0 && (
        <table>
          <caption>Saved scenarios</caption>
          <thead>
            <tr>
              <th>Name</th>
              <th>Deposit</th>
              <th>Rate</th>
              <th>Years</th>
              <th>Maturity</th>
            </tr>
          </thead>
          <tbody>
            {sc.map((s) => (
              <tr key={s.name}>
                <td>{s.name}</td>
                <td>{formatINR(s.p)}</td>
                <td>{s.r}%</td>
                <td>{s.y}</td>
                <td>{formatINR(s.maturity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
