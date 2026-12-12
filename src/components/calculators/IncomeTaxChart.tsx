import { LineChart } from 'echarts/charts'
import { GridComponent, LegendComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, SVGRenderer])

type Row = { gross: number; newTax: number; oldTax: number }
export default function IncomeTaxChart({ data }: { data: Row[] }) {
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
    chart.current?.setOption({
      animation: false,
      grid: { left: 64, right: 12, top: 32, bottom: 28 },
      legend: { top: 0 },
      tooltip: { trigger: 'axis', valueFormatter: (v: number) => `₹${v.toLocaleString('en-IN')}` },
      xAxis: { type: 'category', data: data.map((d) => `${d.gross / 1e5}L`) },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => `${(v / 1e5).toFixed(1)}L` } },
      series: [
        {
          name: 'New regime',
          type: 'line',
          data: data.map((d) => d.newTax),
          itemStyle: { color: '#2f6f4f' },
        },
        {
          name: 'Old regime',
          type: 'line',
          data: data.map((d) => d.oldTax),
          itemStyle: { color: '#8a4b2a' },
          lineStyle: { type: 'dashed' },
        },
      ],
    })
  }, [data])
  return (
    <div
      ref={el}
      role="img"
      aria-label="Tax by gross income, new vs old regime"
      style={{ width: '100%', height: 260 }}
    />
  )
}
