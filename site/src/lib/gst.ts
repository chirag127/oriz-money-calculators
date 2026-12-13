/** GST split. Rate 0 returns exact zeros (no NaN, no -0). Paise rounding. */
export type GstMode = 'add' | 'remove'
export interface GstResult {
  base: number
  gst: number
  total: number
  cgst: number
  sgst: number
  igst: number
}
const r2 = (n: number) => {
  const v = Math.round((n + Number.EPSILON) * 100) / 100
  return v === 0 ? 0 : v
}
export function calculateGST(
  amount: number,
  ratePct: number,
  mode: GstMode,
  interState = false,
): GstResult {
  if (!Number.isFinite(amount) || amount < 0) throw new Error('amount must be >= 0')
  if (!Number.isFinite(ratePct) || ratePct < 0) throw new Error('rate must be >= 0')
  const base = mode === 'add' ? amount : amount / (1 + ratePct / 100)
  const total = mode === 'add' ? amount * (1 + ratePct / 100) : amount
  const gst = r2(r2(total) - r2(base))
  const half = r2(gst / 2)
  return {
    base: r2(base),
    gst,
    total: r2(total),
    cgst: interState ? 0 : half,
    sgst: interState ? 0 : r2(gst - half),
    igst: interState ? gst : 0,
  }
}
