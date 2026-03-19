import { useMemo } from "react"
import type { TrackGeometry } from '../lib/types'

interface ScreenPoint { sx: number; sy: number }
interface ScalingParams {
  scale: number
  tx: number
  ty: number
  canvasH: number
  cosRot: number
  sinRot: number
  worldCx: number
  worldCy: number
}

export interface TrackScreenData {
  innerPts: ScreenPoint[]
  outerPts: ScreenPoint[]
  worldToScreen: (x: number, y: number) => [number, number]
  params: ScalingParams
}

/** Mirrors F1RaceReplayWindow.update_scaling + world_to_screen */
function computeScaling(
  geo: TrackGeometry,
  canvasW: number,
  canvasH: number,
  leftMargin = 320,
  rightMargin = 240,
): ScalingParams {
  const rotDeg = geo.circuit_rotation ?? 0
  const rotRad = (rotDeg * Math.PI) / 180
  const cosRot = Math.cos(rotRad)
  const sinRot = Math.sin(rotRad)

  const worldCx = (geo.x_min + geo.x_max) / 2
  const worldCy = (geo.y_min + geo.y_max) / 2

  // Rotate all boundary points to find rotated extents
  const allX: number[] = []
  const allY: number[] = []
  const pts = [
    ...geo.inner_x.map((x, i) => [x, geo.inner_y[i]] as [number, number]),
    ...geo.outer_x.map((x, i) => [x, geo.outer_y[i]] as [number, number]),
  ]
  for (const [x, y] of pts) {
    const tx = x - worldCx
    const ty = y - worldCy
    allX.push(tx * cosRot - ty * sinRot + worldCx)
    allY.push(tx * sinRot + ty * cosRot + worldCy)
  }

  const worldXMin = Math.min(...allX)
  const worldXMax = Math.max(...allX)
  const worldYMin = Math.min(...allY)
  const worldYMax = Math.max(...allY)
  const worldW = Math.max(1, worldXMax - worldXMin)
  const worldH = Math.max(1, worldYMax - worldYMin)

  const padding = 0.05
  const innerW = Math.max(1, canvasW - leftMargin - rightMargin)
  const usableW = innerW * (1 - 2 * padding)
  const usableH = canvasH * (1 - 2 * padding)

  const scale = Math.min(usableW / worldW, usableH / worldH)

  const screenCx = leftMargin + innerW / 2
  const screenCy = canvasH / 2

  return {
    scale,
    tx: screenCx - scale * worldCx,
    ty: screenCy - scale * worldCy,
    canvasH,
    cosRot,
    sinRot,
    worldCx,
    worldCy,
  }
}

function worldToScreen(
  x: number,
  y: number,
  p: ScalingParams,
): [number, number] {
  if (p.cosRot !== 1 || p.sinRot !== 0) {
    const dx = x - p.worldCx
    const dy = y - p.worldCy
    x = dx * p.cosRot - dy * p.sinRot + p.worldCx
    y = dx * p.sinRot + dy * p.cosRot + p.worldCy
  }
  // Flip Y: fastf1 world coords have Y-up, canvas has Y-down
  return [p.scale * x + p.tx, p.canvasH - (p.scale * y + p.ty)]
}

export function useTrackGeometry(
  geo: TrackGeometry | null,
  canvasW: number,
  canvasH: number,
  leftMargin?: number,
  rightMargin?: number,
): TrackScreenData | null {
  return useMemo(() => {
    if (!geo || canvasW === 0 || canvasH === 0) return null

    const params = computeScaling(geo, canvasW, canvasH, leftMargin, rightMargin)

    const innerPts = geo.inner_x.map((x, i) => {
      const [sx, sy] = worldToScreen(x, geo.inner_y[i], params)
      return { sx, sy }
    })
    const outerPts = geo.outer_x.map((x, i) => {
      const [sx, sy] = worldToScreen(x, geo.outer_y[i], params)
      return { sx, sy }
    })

    return {
      innerPts,
      outerPts,
      params,
      worldToScreen: (x, y) => worldToScreen(x, y, params),
    }
  }, [geo, canvasW, canvasH, leftMargin, rightMargin])
}
