import { useRef, useEffect } from 'react'
import { useReplayStore } from '../../store/replayStore'
import './TrackPositionMap.css'

const SIZE = 200
const DOT_R = 4
const PADDING = 8

function makeMiniMapTransform(
  xArr: number[],
  yArr: number[],
) {
  const xMin = Math.min(...xArr)
  const xMax = Math.max(...xArr)
  const yMin = Math.min(...yArr)
  const yMax = Math.max(...yArr)
  const w = Math.max(1, xMax - xMin)
  const h = Math.max(1, yMax - yMin)
  const usable = SIZE - PADDING * 2
  const scale = Math.min(usable / w, usable / h)
  // Center the track in the canvas; flip Y (fastf1 Y-up → canvas Y-down)
  const xMid = (xMin + xMax) / 2
  const yMid = (yMin + yMax) / 2
  const tx = SIZE / 2 - xMid * scale
  const ty = SIZE / 2 - yMid * scale
  return (x: number, y: number): [number, number] => [
    x * scale + tx,
    SIZE - (y * scale + ty),  // Y-flip
  ]
}

export default function TrackPositionMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { currentMsg, trackGeometry } = useReplayStore()

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !currentMsg) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    ctx.clearRect(0, 0, SIZE, SIZE)

    if (trackGeometry) {
      const toScreen = makeMiniMapTransform(trackGeometry.ref_x, trackGeometry.ref_y)

      // Draw track using outer/inner edges for a filled surface look
      const outer = trackGeometry.outer_x.map((x, i) => toScreen(x, trackGeometry.outer_y[i]))
      const inner = trackGeometry.inner_x.map((x, i) => toScreen(x, trackGeometry.inner_y[i]))

      // Fill outer shape
      ctx.beginPath()
      outer.forEach(([sx, sy], i) => i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy))
      ctx.closePath()
      ctx.fillStyle = '#2a2a2a'
      ctx.fill()

      // Punch inner hole
      ctx.beginPath()
      inner.forEach(([sx, sy], i) => i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy))
      ctx.closePath()
      ctx.fillStyle = '#0a0a0a'
      ctx.fill()

      // Draw borders
      ctx.strokeStyle = '#666'
      ctx.lineWidth = 1
      ctx.beginPath()
      outer.forEach(([sx, sy], i) => i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy))
      ctx.closePath()
      ctx.stroke()
      ctx.beginPath()
      inner.forEach(([sx, sy], i) => i === 0 ? ctx.moveTo(sx, sy) : ctx.lineTo(sx, sy))
      ctx.closePath()
      ctx.stroke()

      // Driver dots at world coordinates
      for (const [code, d] of Object.entries(currentMsg.frame.drivers)) {
        const [sx, sy] = toScreen(d.x, d.y)
        ctx.beginPath()
        ctx.arc(sx, sy, DOT_R, 0, Math.PI * 2)
        ctx.fillStyle = currentMsg.driver_colors[code] ?? '#888'
        ctx.fill()
      }
    } else {
      // Fallback: circular ring using dist fraction
      const RADIUS = 48
      const CENTER = SIZE / 2
      const circuitLen = currentMsg.circuit_length_m ?? 1

      ctx.beginPath()
      ctx.arc(CENTER, CENTER, RADIUS, 0, Math.PI * 2)
      ctx.strokeStyle = '#444'
      ctx.lineWidth = 8
      ctx.stroke()

      for (const [code, d] of Object.entries(currentMsg.frame.drivers)) {
        const frac = ((d.dist ?? 0) % circuitLen) / circuitLen
        const angle = frac * Math.PI * 2 - Math.PI / 2
        const x = CENTER + RADIUS * Math.cos(angle)
        const y = CENTER + RADIUS * Math.sin(angle)
        ctx.beginPath()
        ctx.arc(x, y, DOT_R, 0, Math.PI * 2)
        ctx.fillStyle = currentMsg.driver_colors[code] ?? '#888'
        ctx.fill()
      }
    }
  }, [currentMsg, trackGeometry])

  if (!currentMsg) return null

  return (
    <div className="track-map">
      <canvas ref={canvasRef} width={SIZE} height={SIZE} />
    </div>
  )
}
