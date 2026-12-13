import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import * as echarts from 'echarts/core'
import { SVGRenderer } from 'echarts/renderers'
import { useEffect, useRef } from 'react'

echarts.use([LineChart, GridComponent, TooltipComponent, SVGRenderer])

export default function FDChart({ yearly }: { yearly: { year: number; value: number }[] }) {
  const el = useRef<HTMLDivElement>(null)
  const ch = useRef<echarts.ECharts | null>(null)
  useEffect(() => {
    if (!el.current) return
    ch.current = echarts.init(el.current, null, { renderer: 'svg' })
    return () => ch.current?.dispose()
  }, [])
  useEffect(() => {
    ch.current?.setOption({
      animation: false,
      grid: { left: 64, right: 12, top: 16, bottom: 28 },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: yearly.map((d) => `Y${d.year}`) },
      yAxis: { type: 'value' },
      series: [{ name: 'Value', type: 'line', data: yearly.map((d) => d.value) }],
    })
  }, [yearly])
  return <div ref={el} style={{ height: 240 }} role="img" aria-label="FD value by year" />
}
