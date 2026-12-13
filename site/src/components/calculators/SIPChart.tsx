import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import type { SIPYear } from '~/lib/finmath'

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, SVGRenderer])

export default function SIPChart({ data }: { data: SIPYear[] }) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!el.current) return
    chart.current = echarts.init(el.current, null, { renderer: 'svg' })
    const ro = new ResizeObserver(() => chart.current?.resize())
    ro.observe(el.current)
    return () => {
      ro.disconnect()
      chart.current?.dispose()
    }
  }, [])

  useEffect(() => {
    const css = getComputedStyle(document.documentElement)
    const accent = css.getPropertyValue('--accent').trim() || '#2f6f4f'
    const mute = css.getPropertyValue('--ink-mute').trim() || '#666'
    chart.current?.setOption({
      animation: false,
      grid: { left: 64, right: 12, top: 28, bottom: 28 },
      legend: { top: 0, textStyle: { color: mute } },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => `₹${v.toLocaleString('en-IN')}` },
      xAxis: { type: 'category', data: data.map((d) => `Y${d.year}`), axisLabel: { color: mute } },
      yAxis: {
        type: 'value',
        axisLabel: { color: mute, formatter: (v: number) => `${(v / 1e5).toFixed(0)}L` },
      },
      series: [
        {
          name: 'Value',
          type: 'line',
          data: data.map((d) => d.value),
          lineStyle: { color: accent },
          itemStyle: { color: accent },
        },
        {
          name: 'Invested',
          type: 'line',
          data: data.map((d) => d.invested),
          lineStyle: { color: mute, type: 'dashed' },
          itemStyle: { color: mute },
        },
      ],
    })
  }, [data])

  return (
    <div
      ref={el}
      role="img"
      aria-label="Invested amount and corpus value by year"
      style={{ width: '100%', height: 260 }}
    />
  )
}
