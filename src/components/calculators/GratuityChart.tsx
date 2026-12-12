import { BarChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'

echarts.use([BarChart, GridComponent, TooltipComponent, SVGRenderer])

export default function GratuityChart({ data }: { data: { years: number; gratuity: number }[] }) {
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
    const accent =
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f6f4f'
    chart.current?.setOption({
      animation: false,
      grid: { left: 64, right: 12, top: 16, bottom: 28 },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => `₹${v.toLocaleString('en-IN')}` },
      xAxis: { type: 'category', data: data.map((d) => `${d.years}y`) },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `${(v / 1e5).toFixed(0)}L` } },
      series: [{ type: 'bar', data: data.map((d) => d.gratuity), itemStyle: { color: accent } }],
    })
  }, [data])
  return (
    <div
      ref={el}
      role="img"
      aria-label="Gratuity by years of service"
      style={{ width: '100%', height: 240 }}
    />
  )
}
