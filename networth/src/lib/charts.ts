/**
 * charts.ts — dependency-free SVG charts, theme-aware via CSS vars.
 * Donut (allocation), area (net-worth trend), radial gauge (insight meters).
 * Each returns an SVG string; callers add a visually-hidden data table for a11y.
 */

export interface Slice {
  key: string
  value: number
  weight: number
  color: string
}

const CAT_COLORS = ['--c1', '--c2', '--c3', '--c4', '--c5', '--c6', '--c7', '--c8']

/** Fixed category→color so equity is always teal (--c1) in every chart. */
const CATEGORY_COLOR: Record<string, string> = {
  equity: '--c1',
  debt: '--c2',
  'gold-silver': '--c3',
  cash: '--c4',
  crypto: '--c5',
  'real-estate': '--c6',
  other: '--c8',
}

/** Assign a stable CSS-var color to each slice; categories use the fixed map. */
export function colorize<T extends { key: string }>(slices: T[]): (T & { color: string })[] {
  return slices.map((s, i) => ({
    ...s,
    color: `var(${CATEGORY_COLOR[s.key] ?? CAT_COLORS[i % CAT_COLORS.length]})`,
  }))
}

const TAU = Math.PI * 2

function polar(cx: number, cy: number, r: number, frac: number): [number, number] {
  const a = frac * TAU - Math.PI / 2
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
}

/** Donut chart. `slices` must carry a `color` (CSS var string). */
export function donut(slices: Slice[], opts: { size?: number; cutout?: number } = {}): string {
  const size = opts.size ?? 200
  const cutout = opts.cutout ?? 0.7
  const cx = size / 2
  const cy = size / 2
  const rO = size / 2 - 2
  const rI = rO * cutout
  const total = slices.reduce((s, x) => s + x.value, 0)
  if (total <= 0) {
    return `<svg viewBox="0 0 ${size} ${size}" class="chart-svg" role="img" aria-label="No allocation data"><circle cx="${cx}" cy="${cy}" r="${(rO + rI) / 2}" fill="none" stroke="var(--paper-2)" stroke-width="${rO - rI}"/></svg>`
  }
  let acc = 0
  const arcs = slices
    .map((s, i) => {
      const f0 = acc / total
      acc += s.value
      const f1 = acc / total
      const large = f1 - f0 > 0.5 ? 1 : 0
      const [x0o, y0o] = polar(cx, cy, rO, f0)
      const [x1o, y1o] = polar(cx, cy, rO, f1)
      const [x1i, y1i] = polar(cx, cy, rI, f1)
      const [x0i, y0i] = polar(cx, cy, rI, f0)
      const d = `M${x0o} ${y0o} A${rO} ${rO} 0 ${large} 1 ${x1o} ${y1o} L${x1i} ${y1i} A${rI} ${rI} 0 ${large} 0 ${x0i} ${y0i} Z`
      return `<path class="arc" data-i="${i}" d="${d}" fill="${s.color}"><title>${s.key}: ${(s.weight * 100).toFixed(1)}%</title></path>`
    })
    .join('')
  return `<svg viewBox="0 0 ${size} ${size}" class="chart-svg" role="img" aria-label="Allocation donut">${arcs}</svg>`
}

export interface Point {
  date: string
  value: number
}

/** Area/line chart for the net-worth trend. */
export function area(points: Point[], opts: { w?: number; h?: number } = {}): string {
  const w = opts.w ?? 560
  const h = opts.h ?? 200
  const padX = 8
  const padY = 14
  if (points.length === 0) {
    return `<svg viewBox="0 0 ${w} ${h}" class="chart-svg" role="img" aria-label="No history yet"></svg>`
  }
  const pts = points.length === 1 ? [points[0], points[0]] : points
  const xs = pts.map((_, i) => padX + (i / (pts.length - 1)) * (w - padX * 2))
  const vals = pts.map((p) => p.value)
  const min = Math.min(...vals)
  const max = Math.max(...vals)
  const span = max - min || Math.abs(max) || 1
  const y = (v: number) => padY + (1 - (v - min) / span) * (h - padY * 2)
  const line = xs.map((x, i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y(vals[i]).toFixed(1)}`).join(' ')
  const fill = `${line} L${xs[xs.length - 1].toFixed(1)} ${h - padY} L${xs[0].toFixed(1)} ${h - padY} Z`
  const dots = pts
    .map((p, i) => `<circle cx="${xs[i].toFixed(1)}" cy="${y(vals[i]).toFixed(1)}" r="3" fill="var(--teal)" opacity="0"><title>${p.date}</title></circle>`)
    .join('')
  const gradId = 'nwgrad'
  return `<svg viewBox="0 0 ${w} ${h}" class="chart-svg nw-area" preserveAspectRatio="none" role="img" aria-label="Net worth trend over time">
    <defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="var(--teal)" stop-opacity="0.28"/>
      <stop offset="1" stop-color="var(--teal)" stop-opacity="0"/>
    </linearGradient></defs>
    <path d="${fill}" fill="url(#${gradId})"/>
    <path d="${line}" fill="none" stroke="var(--teal)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${dots}
  </svg>`
}

/** Visually-hidden data table for chart a11y. */
export function dataTable(caption: string, headers: [string, string], rows: [string, string][]): string {
  const body = rows.map(([a, b]) => `<tr><th scope="row">${a}</th><td>${b}</td></tr>`).join('')
  return `<table class="sr-only"><caption>${caption}</caption><thead><tr><th scope="col">${headers[0]}</th><th scope="col">${headers[1]}</th></tr></thead><tbody>${body}</tbody></table>`
}
