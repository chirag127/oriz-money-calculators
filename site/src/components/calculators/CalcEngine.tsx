import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-shell/ui/native-select'
import { Textarea } from '@chirag127/oriz-shell/ui/textarea'
import { lazy, useEffect, useMemo, useState } from 'react'
import { DEFS, defaults, fieldError, run, type V } from '~/lib/calcdefs'
import LazyOnView from './LazyOnView'

const CalcChart = lazy(() => import('./CalcChart'))

function load(key: string, base: V): V {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return base
    const o = JSON.parse(raw) as Record<string, unknown>
    const out = { ...base }
    for (const k of Object.keys(base)) if (typeof o[k] === 'string') out[k] = o[k] as string
    return out
  } catch {
    return base
  }
}

export default function CalcEngine({ id }: { id: string }) {
  const def = DEFS[id]
  const base = useMemo(() => defaults(id), [id])
  const key = `oriz:finance:${id}`
  const [v, setV] = useState<V>(base)
  const [ready, setReady] = useState(false)
  useEffect(() => {
    setV(load(key, base))
    setReady(true)
  }, [key, base])
  useEffect(() => {
    if (!ready) return
    try {
      localStorage.setItem(key, JSON.stringify(v))
    } catch {}
  }, [v, key, ready])
  const out = useMemo(() => run(id, v), [id, v])
  if (!def) return null
  const set = (k: string) => (e: { target: { value: string } }) =>
    setV({ ...v, [k]: e.target.value })
  return (
    <div className="calc-engine grid gap-6 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <form className="grid content-start gap-4" onSubmit={(e) => e.preventDefault()} noValidate>
        {def.fields.map((x) => {
          if (x.showIf && !x.showIf(v)) return null
          const fid = `${id}-${x.id}`
          const err = fieldError(x, v)
          const hintId = x.hint ? `${fid}-hint` : undefined
          const errId = err ? `${fid}-err` : undefined
          const described = [hintId, errId].filter(Boolean).join(' ') || undefined
          return (
            <div key={x.id} className="grid gap-1.5">
              <Label htmlFor={fid}>{x.label}</Label>
              {x.kind === 'select' ? (
                <NativeSelect id={fid} value={v[x.id]} onChange={set(x.id)}>
                  {x.options?.map((o) => (
                    <NativeSelectOption key={o.value} value={o.value}>
                      {o.label}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              ) : x.kind === 'text' ? (
                <Textarea
                  id={fid}
                  rows={6}
                  value={v[x.id]}
                  onChange={set(x.id)}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={described}
                  className="font-mono"
                />
              ) : (
                <Input
                  id={fid}
                  type="number"
                  inputMode="decimal"
                  min={x.min}
                  max={x.max}
                  step={x.step ?? 'any'}
                  value={v[x.id]}
                  onChange={set(x.id)}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={described}
                  className="h-11 text-right tabular-nums"
                />
              )}
              {x.hint && (
                <p id={hintId} className="text-sm text-muted-foreground">
                  {x.hint}
                </p>
              )}
              {err && (
                <p id={errId} className="text-sm font-medium text-destructive">
                  {err}
                </p>
              )}
            </div>
          )
        })}
        <Button type="button" variant="outline" onClick={() => setV(base)}>
          Reset to example values
        </Button>
      </form>
      <div className="grid min-w-0 content-start gap-6">
        <output aria-live="polite" className="block" data-testid="calc-result">
          {out.error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive p-4 font-medium text-destructive"
            >
              {out.error}
            </p>
          ) : (
            <>
              {out.headline && (
                <div className="rounded-xl border bg-muted/40 p-4 sm:p-6">
                  <p className="text-base text-muted-foreground">{out.headline.label}</p>
                  <p
                    className="mt-1 text-3xl font-semibold tabular-nums sm:text-4xl"
                    data-testid="calc-headline"
                  >
                    {out.headline.value}
                  </p>
                </div>
              )}
              {out.rows && (
                <dl className="mt-4 divide-y rounded-lg border">
                  {out.rows.map((r) => (
                    <div
                      key={r.label}
                      className="flex flex-wrap justify-between gap-x-4 gap-y-1 p-3"
                    >
                      <dt className="text-muted-foreground">{r.label}</dt>
                      <dd className="font-medium tabular-nums">{r.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </>
          )}
        </output>
        {!out.error && out.chart && (
          <LazyOnView height={280}>
            <CalcChart chart={out.chart} />
          </LazyOnView>
        )}
        {!out.error && out.table && (
          // biome-ignore lint/a11y/useSemanticElements: scrollable table wrapper must be a focusable region (axe scrollable-region-focusable)
          <div
            role="region"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users must be able to scroll the table
            tabIndex={0}
            aria-label={out.table.caption}
            className="max-h-96 overflow-auto rounded-lg border"
          >
            <table className="w-full text-base tabular-nums">
              <caption className="p-3 text-left font-medium">{out.table.caption}</caption>
              <thead className="sticky top-0 bg-card">
                <tr>
                  {out.table.cols.map((c, i) => (
                    <th
                      key={c}
                      scope="col"
                      className={`p-3 font-medium ${i === 0 ? 'text-left' : 'text-right'}`}
                    >
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {out.table.rows.map((r) => (
                  <tr key={r.join('|')} className="border-t">
                    {r.map((c, i) => (
                      // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                      <td key={i} className={`p-3 ${i === 0 ? 'text-left' : 'text-right'}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
