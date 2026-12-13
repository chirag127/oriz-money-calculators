/*
 * GST Calculator — /calculators/gst/
 * Amount + rate + mode (add / remove) + supply type → base, GST, CGST/SGST or IGST, total.
 * Rates come from data/gst.json (passed in as props by the page).
 */
import { Button } from '@chirag127/oriz-shell/ui/button'
import { Input } from '@chirag127/oriz-shell/ui/input'
import { Label } from '@chirag127/oriz-shell/ui/label'
import { useMemo, useState } from 'react'
import { formatINR } from '~/lib/format'
import { calculateGST, type GstMode } from '~/lib/gst'

const fmt = (n: number) =>
  n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export default function GSTCalculator({ rates }: { rates: number[] }) {
  const [amount, setAmount] = useState(1000)
  const [rate, setRate] = useState(18)
  const [mode, setMode] = useState<GstMode>('add')
  const [inter, setInter] = useState(false)
  const r = useMemo(
    () => calculateGST(Math.max(0, amount || 0), Math.max(0, rate || 0), mode, inter),
    [amount, rate, mode, inter],
  )
  const rows: [string, number][] = [
    ['Base value (before GST)', r.base],
    ...(inter
      ? ([['IGST', r.igst]] as [string, number][])
      : ([
          ['CGST', r.cgst],
          ['SGST', r.sgst],
        ] as [string, number][])),
    ['Total GST', r.gst],
    ['Total value (with GST)', r.total],
  ]
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section aria-label="Inputs" className="space-y-4">
        <h2 className="text-lg font-semibold">Inputs</h2>
        <div className="grid gap-1.5">
          <Label htmlFor="gst-amount">Amount (₹)</Label>
          <Input
            id="gst-amount"
            type="number"
            inputMode="decimal"
            min={0}
            step={1}
            value={amount}
            onChange={(e) => setAmount(Number(e.target.value))}
          />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">GST rate (%)</legend>
          <div className="flex flex-wrap gap-2">
            {rates.map((x) => (
              <Button
                key={x}
                type="button"
                variant={rate === x ? 'default' : 'outline'}
                aria-pressed={rate === x}
                onClick={() => setRate(x)}
              >
                {x}%
              </Button>
            ))}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gst-rate" className="text-muted-foreground">
              Or type a rate
            </Label>
            <Input
              id="gst-rate"
              type="number"
              inputMode="decimal"
              min={0}
              max={100}
              step={0.25}
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              aria-label="GST rate (%)"
            />
          </div>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">The amount is</legend>
          <Label className="font-normal">
            <input
              type="radio"
              name="gst-mode"
              checked={mode === 'add'}
              onChange={() => setMode('add')}
            />
            Before GST (add GST)
          </Label>
          <Label className="font-normal">
            <input
              type="radio"
              name="gst-mode"
              checked={mode === 'remove'}
              onChange={() => setMode('remove')}
            />
            Including GST (remove GST)
          </Label>
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">Supply type</legend>
          <Label className="font-normal">
            <input
              type="radio"
              name="gst-supply"
              checked={!inter}
              onChange={() => setInter(false)}
            />
            Within the same state (CGST + SGST)
          </Label>
          <Label className="font-normal">
            <input type="radio" name="gst-supply" checked={inter} onChange={() => setInter(true)} />
            Between states (IGST)
          </Label>
        </fieldset>
      </section>
      <section aria-label="Result" className="space-y-3">
        <h2 className="text-lg font-semibold">Result</h2>
        <p className="text-4xl font-semibold text-primary" data-testid="gst-total">
          ₹{fmt(r.total)}
        </p>
        <table className="w-full text-sm" aria-label="GST breakdown">
          <tbody className="divide-y">
            {rows.map(([k, v]) => (
              <tr key={k}>
                <th scope="row" className="py-2 text-left font-normal">
                  {k}
                </th>
                <td className="py-2 text-right tabular-nums">₹{fmt(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-muted-foreground">
          Rounded to the paisa. Rounded to the rupee: base ₹{formatINR(Math.round(r.base))}, GST ₹
          {formatINR(Math.round(r.gst))}.
        </p>
      </section>
    </div>
  )
}
