import { useEffect, useRef } from 'react'
import uPlot from 'uplot'
import 'uplot/dist/uPlot.min.css'
import { useReplayStore } from '../../store/replayStore'
import './DriverTelemetryChart.css'

const WINDOW_SECS = 30
const FPS = 25
const BUFFER_SIZE = WINDOW_SECS * FPS  // 750 points

interface TelPoint {
  t: number
  speed: number
  gear: number
  throttle: number
  brake: number
}

// Circular buffer
class CircularBuffer {
  private buf: TelPoint[] = []
  push(p: TelPoint) {
    this.buf.push(p)
    if (this.buf.length > BUFFER_SIZE) this.buf.shift()
  }
  all() { return this.buf }
  clear() { this.buf = [] }
}

const buf = new Map<string, CircularBuffer>()

export default function DriverTelemetryChart() {
  const { currentMsg, selectedDriver } = useReplayStore()
  const chartRef = useRef<HTMLDivElement>(null)
  const plotRef = useRef<uPlot | null>(null)

  // Accumulate telemetry into buffer
  useEffect(() => {
    if (!currentMsg || !selectedDriver) return
    const d = currentMsg.frame.drivers[selectedDriver]
    if (!d) return

    if (!buf.has(selectedDriver)) buf.set(selectedDriver, new CircularBuffer())
    buf.get(selectedDriver)!.push({
      t: currentMsg.frame.t,
      speed: d.speed,
      gear: d.gear,
      throttle: d.throttle,
      brake: d.brake,
    })
  }, [currentMsg, selectedDriver])

  // Create chart once
  useEffect(() => {
    if (!chartRef.current) return

    const opts: uPlot.Options = {
      width: chartRef.current.offsetWidth || 280,
      height: 180,
      scales: {
        x: { time: false },
        speed: { range: [0, 360] },
        gear: { range: [0, 8] },
        pct: { range: [0, 100] },
      },
      axes: [
        { show: false },
        { stroke: '#e10600', scale: 'speed', size: 32, ticks: { show: false }, grid: { stroke: '#1a1a1a' } },
      ],
      series: [
        {},
        { label: 'Speed', stroke: '#e10600', scale: 'speed', width: 1.5 },
        { label: 'Gear', stroke: '#ffcc00', scale: 'gear', width: 1.5 },
        { label: 'Throttle', stroke: '#00cc44', scale: 'pct', width: 1 },
        { label: 'Brake', stroke: '#ff4444', scale: 'pct', width: 1 },
      ],
      legend: { show: true },
      padding: [8, 8, 0, 0],
    }

    plotRef.current = new uPlot(opts, [[], [], [], [], []], chartRef.current)

    return () => {
      plotRef.current?.destroy()
      plotRef.current = null
    }
  }, [])

  // Update chart data at 10fps
  useEffect(() => {
    const interval = setInterval(() => {
      const plot = plotRef.current
      if (!plot || !selectedDriver) return
      const b = buf.get(selectedDriver)
      if (!b) return
      const pts = b.all()
      if (pts.length === 0) return

      plot.setData([
        pts.map((p) => p.t),
        pts.map((p) => p.speed),
        pts.map((p) => p.gear),
        pts.map((p) => p.throttle),
        pts.map((p) => p.brake),
      ])
    }, 100)
    return () => clearInterval(interval)
  }, [selectedDriver])

  // Clear buffer on driver change
  useEffect(() => {
    if (selectedDriver) buf.get(selectedDriver)?.clear()
  }, [selectedDriver])

  if (!selectedDriver) return null

  return (
    <div className="tel-chart-panel">
      <div className="tel-chart-title">Telemetry — {selectedDriver}</div>
      <div ref={chartRef} className="tel-chart-container" />
    </div>
  )
}
