import type { Frame, TrackGeometry, DrsZone } from './types'
import type { TrackScreenData } from '../hooks/useTrackGeometry'

const TRACK_COLOR = '#252535'
const TRACK_BORDER = '#888'
const BG_COLOR = '#15151e'
const FINISH_LINE_COLOR = '#ffffff'
const SC_COLOR = '#ffcc00'
const CAR_RADIUS = 6

// Track status -> overlay color (null = no overlay)
const STATUS_COLORS: Record<string, string | null> = {
  '1': null,           // green
  '2': '#ffff0022',    // yellow flag
  '4': '#ffaa0033',    // safety car
  '5': '#ff000033',    // red flag
  '6': '#ff000033',    // vsc
}

// ─── Main entry ────────────────────────────────────────────────────────────────

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  geo: TrackGeometry,
  screenData: TrackScreenData,
  frame: Frame,
  driverColors: Record<string, string>,
  trackStatus: string,
  selectedDriver: string | null,
  showLabels: boolean,
  canvasW: number,
  canvasH: number,
  zoom = 1,
) {
  ctx.clearRect(0, 0, canvasW, canvasH)

  drawTrack(ctx, screenData)
  drawDrsZones(ctx, geo.drs_zones, screenData)
  drawFinishLine(ctx, screenData)
  drawTrackStatusOverlay(ctx, trackStatus, canvasW, canvasH)

  if (frame.safety_car) {
    drawSafetyCar(ctx, frame.safety_car.x, frame.safety_car.y, frame.safety_car.alpha, screenData, zoom)
  }

  drawCars(ctx, frame, driverColors, screenData, selectedDriver, showLabels, zoom)
}

// ─── Track surface ─────────────────────────────────────────────────────────────

function drawPolyline(ctx: CanvasRenderingContext2D, pts: { sx: number; sy: number }[]) {
  if (pts.length === 0) return
  ctx.beginPath()
  ctx.moveTo(pts[0].sx, pts[0].sy)
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].sx, pts[i].sy)
  ctx.closePath()
}

function drawTrack(ctx: CanvasRenderingContext2D, sd: TrackScreenData) {
  // Fill outer shape
  drawPolyline(ctx, sd.outerPts)
  ctx.fillStyle = TRACK_COLOR
  ctx.fill()

  // Cut inner hole
  drawPolyline(ctx, sd.innerPts)
  ctx.fillStyle = BG_COLOR
  ctx.fill()

  // Borders
  ctx.strokeStyle = TRACK_BORDER
  ctx.lineWidth = 2
  drawPolyline(ctx, sd.outerPts)
  ctx.stroke()
  drawPolyline(ctx, sd.innerPts)
  ctx.stroke()
}

// ─── DRS zones ─────────────────────────────────────────────────────────────────

function drawDrsZones(
  ctx: CanvasRenderingContext2D,
  zones: DrsZone[],
  sd: TrackScreenData,
) {
  if (!zones.length) return
  const outer = sd.outerPts
  const inner = sd.innerPts
  const n = outer.length

  ctx.fillStyle = '#00ff0033'
  ctx.strokeStyle = '#00ff0055'
  ctx.lineWidth = 2

  for (const zone of zones) {
    const startIdx = Math.round(zone.start_fraction * (n - 1))
    const endIdx = Math.round(zone.end_fraction * (n - 1))

    ctx.beginPath()
    ctx.moveTo(outer[startIdx].sx, outer[startIdx].sy)
    for (let i = startIdx; i <= endIdx && i < n; i++) {
      ctx.lineTo(outer[i].sx, outer[i].sy)
    }
    for (let i = Math.min(endIdx, n - 1); i >= startIdx; i--) {
      ctx.lineTo(inner[i].sx, inner[i].sy)
    }
    ctx.closePath()
    ctx.fill()
  }
}

// ─── Finish line ───────────────────────────────────────────────────────────────

function drawFinishLine(ctx: CanvasRenderingContext2D, sd: TrackScreenData) {
  if (sd.innerPts.length === 0 || sd.outerPts.length === 0) return
  const inner = sd.innerPts[0]
  const outer = sd.outerPts[0]
  ctx.beginPath()
  ctx.moveTo(inner.sx, inner.sy)
  ctx.lineTo(outer.sx, outer.sy)
  ctx.strokeStyle = FINISH_LINE_COLOR
  ctx.lineWidth = 3
  ctx.stroke()
}

// ─── Track status overlay ──────────────────────────────────────────────────────

function drawTrackStatusOverlay(
  ctx: CanvasRenderingContext2D,
  status: string,
  w: number,
  h: number,
) {
  const color = STATUS_COLORS[status]
  if (!color) return
  ctx.fillStyle = color
  ctx.fillRect(0, 0, w, h)
}

// ─── Cars ──────────────────────────────────────────────────────────────────────

function drawCars(
  ctx: CanvasRenderingContext2D,
  frame: Frame,
  driverColors: Record<string, string>,
  sd: TrackScreenData,
  selectedDriver: string | null,
  showLabels: boolean,
  zoom: number,
) {
  // Divide radii/widths by zoom so dots stay a fixed screen-pixel size
  const r = CAR_RADIUS / zoom
  const fontSize = Math.round(10 / zoom)
  ctx.font = `${fontSize}px Inter, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'bottom'

  for (const [code, d] of Object.entries(frame.drivers)) {
    const [sx, sy] = sd.worldToScreen(d.x, d.y)
    const color = driverColors[code] ?? '#888888'
    const isSelected = code === selectedDriver

    ctx.beginPath()
    ctx.arc(sx, sy, isSelected ? r + 2 / zoom : r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()

    if (isSelected) {
      ctx.strokeStyle = '#ffffff'
      ctx.lineWidth = 2 / zoom
      ctx.stroke()
    }

    if (showLabels || isSelected) {
      ctx.fillStyle = '#ffffff'
      ctx.fillText(code, sx, sy - r - 2 / zoom)
    }
  }
}

// ─── Safety car ────────────────────────────────────────────────────────────────

function drawSafetyCar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  alpha: number,
  sd: TrackScreenData,
  zoom: number,
) {
  const [sx, sy] = sd.worldToScreen(x, y)
  const r = (CAR_RADIUS + 2) / zoom
  ctx.globalAlpha = alpha
  ctx.beginPath()
  ctx.arc(sx, sy, r, 0, Math.PI * 2)
  ctx.fillStyle = SC_COLOR
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2 / zoom
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(sx, sy, r + 4 / zoom, 0, Math.PI * 2)
  ctx.strokeStyle = SC_COLOR
  ctx.lineWidth = 1.5 / zoom
  ctx.globalAlpha = alpha * 0.4
  ctx.stroke()
  ctx.globalAlpha = 1
}

// ─── Interpolation helper ──────────────────────────────────────────────────────

/** Linearly interpolate driver positions between two frames for smooth 60fps rendering. */
export function interpolateFrame(
  prev: Frame | null,
  curr: Frame,
  t: number, // 0..1
): Frame {
  if (!prev || t >= 1) return curr
  if (t <= 0) return { ...curr, drivers: prev.drivers }

  const drivers = { ...curr.drivers }
  for (const code of Object.keys(curr.drivers)) {
    const p = prev.drivers[code]
    const c = curr.drivers[code]
    if (!p || !c) continue
    drivers[code] = {
      ...c,
      x: p.x + (c.x - p.x) * t,
      y: p.y + (c.y - p.y) * t,
    }
  }

  return { ...curr, drivers }
}
