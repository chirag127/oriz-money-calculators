import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'
import type { SIPYear } from '~/lib/finmath'

echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer])

const currency = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

export default function SIPChart({ data, tableId }: { data: SIPYear[]; tableId: string }) {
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
    const render = () => {
      const css = getComputedStyle(document.documentElement)
      const token = (name: string) => css.getPropertyValue(name).trim()
      const primary = token('--primary')
      const foreground = token('--foreground')
      const mute = token('--muted-foreground')
      const border = token('--border')
      chart.current?.setOption({
        animation: false,
        grid: { left: 64, right: 12, top: 16, bottom: 28 },
        tooltip: {
          trigger: 'axis',
          confine: true,
          backgroundColor: token('--popover'),
          borderColor: border,
          textStyle: { color: token('--popover-foreground') },
          valueFormatter: (v: number) => currency.format(v),
        },
        xAxis: {
          type: 'category',
          data: data.map((d) => `Y${d.year}`),
          axisLabel: { color: mute },
          axisLine: { lineStyle: { color: border } },
          axisTick: { lineStyle: { color: border } },
        },
        yAxis: {
          type: 'value',
          min: 0,
          axisLabel: { color: mute, formatter: (v: number) => compact.format(v) },
          splitLine: { lineStyle: { color: border, type: 'dashed' } },
        },
        series: [
          {
            name: 'Closing corpus',
            type: 'line',
            data: data.map((d) => d.value),
            lineStyle: { color: primary, width: 2 },
            itemStyle: { color: primary },
          },
          {
            name: 'Cumulative invested',
            type: 'line',
            data: data.map((d) => d.invested),
            lineStyle: { color: foreground, type: 'dashed', width: 2 },
            itemStyle: { color: foreground },
          },
        ],
      })
    }
    render()
    const observer = new MutationObserver(render)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] })
    return () => observer.disconnect()
  }, [data])

  return (
    <figure style={{ margin: 0, minWidth: 0 }}>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem 1rem', fontSize: '0.875rem' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
          <svg width="28" height="12" aria-hidden="true"><line x1="0" x2="28" y1="6" y2="6" stroke="var(--primary)" strokeWidth="2" /></svg>
          Closing corpus (solid)
        </span>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem' }}>
          <svg width="28" height="12" aria-hidden="true"><line x1="0" x2="28" y1="6" y2="6" stroke="var(--foreground)" strokeWidth="2" strokeDasharray="6 3" /></svg>
          Cumulative invested (dashed)
        </span>
      </figcaption>
      {data.length === 0 && <p role="status">No projection rows to display.</p>}
      <div
        ref={el}
        role="img"
        aria-details={tableId}
        aria-label="Invested amount and corpus value by year. Values in Indian rupees; the year-by-year ledger contains the same data."
        style={{ width: '100%', height: 260 }}
      />
    </figure>
  )
}
