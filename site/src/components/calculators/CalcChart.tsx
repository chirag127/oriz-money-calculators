import { BarChart, LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import type { Out } from '~/lib/calcdefs'

echarts.use([LineChart, BarChart, GridComponent, TooltipComponent, LegendComponent, SVGRenderer])

const COLORS = ['#2563eb', '#c2410c', '#15803d']

function compact(n: number): string {
  const a = Math.abs(n)
  if (a >= 1e7) return `${+(n / 1e7).toFixed(2)} Cr`
  if (a >= 1e5) return `${+(n / 1e5).toFixed(2)} L`
  if (a >= 1e3) return `${+(n / 1e3).toFixed(1)} K`
  return String(n)
}

export default function CalcChart({ chart }: { chart: NonNullable<Out['chart']> }) {
  const el = useRef<HTMLDivElement>(null)
  const ch = useRef<echarts.ECharts | null>(null)
  useEffect(() => {
    if (!el.current) return
    const c = echarts.init(el.current, null, { renderer: 'svg' })
    ch.current = c
    const ro = new ResizeObserver(() => c.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      c.dispose()
    }
  }, [])
  useEffect(() => {
    ch.current?.setOption(
      {
        animation: false,
        color: COLORS,
        grid: { left: 64, right: 12, top: 36, bottom: 28 },
        legend: { top: 0 },
        tooltip: {
          trigger: 'axis',
          valueFormatter: (v: number) => `₹${v.toLocaleString('en-IN')}`,
        },
        xAxis: { type: 'category', data: chart.x },
        yAxis: { type: 'value', axisLabel: { formatter: (v: number) => compact(v) } },
        series: chart.series.map((s) => ({
          name: s.name,
          type: chart.kind,
          stack: chart.stack ? 'total' : undefined,
          data: s.data,
          showSymbol: false,
        })),
      },
      true,
    )
  }, [chart])
  return <div ref={el} style={{ height: 280 }} role="img" aria-label={chart.label} />
}
