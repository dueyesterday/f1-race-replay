import { useRef, useEffect, useCallback } from 'react'
import { useReplayStore } from '../../store/replayStore'
import { useTrackGeometry } from '../../hooks/useTrackGeometry'
import { drawFrame, interpolateFrame } from '../../lib/trackRenderer'

const HIT_RADIUS = 16   // px — click tolerance for driver selection
const ZOOM_MIN = 0.5
const ZOOM_MAX = 10

const LEFT_MARGIN = 320
const RIGHT_MARGIN = 240

export default function ReplayCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animRef = useRef<number>(0)
  const viewRef = useRef({ zoom: 1, panX: 0, panY: 0 })
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null)
  const isDraggingRef = useRef(false)

  const { trackGeometry, currentMsg, prevMsg, prevMsgTime, currMsgTime, selectedDriver } = useReplayStore()

  // Canvas size state (updated on resize)
  const sizeRef = useRef({ w: window.innerWidth, h: window.innerHeight })

  const screenData = useTrackGeometry(
    trackGeometry,
    sizeRef.current.w,
    sizeRef.current.h,
    LEFT_MARGIN,
    RIGHT_MARGIN,
  )
  const screenDataRef = useRef(screenData)
  screenDataRef.current = screenData

  const msgRef = useRef({ currentMsg, prevMsg, prevMsgTime, currMsgTime })
  msgRef.current = { currentMsg, prevMsg, prevMsgTime, currMsgTime }

  const selectedRef = useRef(selectedDriver)
  selectedRef.current = selectedDriver

  const render = useCallback(() => {
    // Always schedule next frame first so the loop never dies
    animRef.current = requestAnimationFrame(render)

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const sd = screenDataRef.current
    if (!sd) return

    // Always read message timing from store directly (avoids stale ref on fast updates)
    const { currentMsg: cur, prevMsg: prev, prevMsgTime: pt, currMsgTime: ct } = useReplayStore.getState()
    if (!cur) return

    const geo = useReplayStore.getState().trackGeometry
    if (!geo) return

    // Use the actual measured inter-message interval so interpolation covers exactly
    // the gap between the two frames — no freeze at the end, no speed-dependent bias.
    const interval = ct > pt && pt > 0 ? ct - pt : 1000 / 25
    const speed = cur.playback_speed
    const t = speed <= 8 ? Math.min(1, (performance.now() - ct) / interval) : 1
    const frame = interpolateFrame(prev?.frame ?? null, cur.frame, t)

    const { zoom, panX, panY } = viewRef.current
    // Clear the full canvas in screen space before applying any transform
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    ctx.setTransform(zoom, 0, 0, zoom, panX, panY)
    drawFrame(
      ctx,
      geo,
      sd,
      frame,
      cur.driver_colors,
      cur.track_status,
      selectedRef.current,
      false,
      canvas.width / zoom,
      canvas.height / zoom,
      zoom,
    )
    ctx.restore()
  }, [])

  // Start/stop animation loop
  useEffect(() => {
    animRef.current = requestAnimationFrame(render)
    return () => cancelAnimationFrame(animRef.current)
  }, [render])

  // Handle canvas resize
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      const { width, height } = entry.contentRect
      canvas.width = width
      canvas.height = height
      sizeRef.current = { w: width, h: height }
    })
    observer.observe(canvas)
    // Set initial size
    canvas.width = canvas.offsetWidth
    canvas.height = canvas.offsetHeight
    sizeRef.current = { w: canvas.offsetWidth, h: canvas.offsetHeight }

    return () => observer.disconnect()
  }, [])

  // Convert a canvas client position to the view-transformed coordinate space
  const toViewSpace = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const { zoom, panX, panY } = viewRef.current
    return {
      x: (clientX - rect.left - panX) / zoom,
      y: (clientY - rect.top  - panY) / zoom,
    }
  }, [])

  const handleClick = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (isDraggingRef.current) return  // ignore click after a drag
    const sd = screenDataRef.current
    const cur = msgRef.current.currentMsg
    if (!sd || !cur) return

    const { x: cx, y: cy } = toViewSpace(e.clientX, e.clientY)

    let closest: string | null = null
    let closestDist = HIT_RADIUS

    for (const [code, d] of Object.entries(cur.frame.drivers)) {
      const [sx, sy] = sd.worldToScreen(d.x, d.y)
      const dist = Math.sqrt((sx - cx) ** 2 + (sy - cy) ** 2)
      if (dist < closestDist) { closestDist = dist; closest = code }
    }

    const { setSelectedDriver, selectedDriver } = useReplayStore.getState()
    setSelectedDriver(closest === selectedDriver ? null : closest)
  }, [toViewSpace])

  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault()
    const canvas = canvasRef.current!
    const rect = canvas.getBoundingClientRect()
    const { zoom, panX, panY } = viewRef.current

    const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1
    const newZoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom * factor))

    // Zoom towards cursor position
    const mx = e.clientX - rect.left
    const my = e.clientY - rect.top
    viewRef.current = {
      zoom: newZoom,
      panX: mx - (mx - panX) * (newZoom / zoom),
      panY: my - (my - panY) * (newZoom / zoom),
    }
  }, [])

  const handleMouseDown = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return
    isDraggingRef.current = false
    dragRef.current = { startX: e.clientX, startY: e.clientY, panX: viewRef.current.panX, panY: viewRef.current.panY }
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) isDraggingRef.current = true
    viewRef.current = { ...viewRef.current, panX: dragRef.current.panX + dx, panY: dragRef.current.panY + dy }
  }, [])

  const handleMouseUp = useCallback(() => { dragRef.current = null }, [])

  // Non-passive wheel listener (must be after handleWheel is declared)
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.addEventListener('wheel', handleWheel, { passive: false })
    return () => canvas.removeEventListener('wheel', handleWheel)
  }, [handleWheel])

  const handleDblClick = useCallback(() => {
    viewRef.current = { zoom: 1, panX: 0, panY: 0 }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onDoubleClick={handleDblClick}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        cursor: dragRef.current ? 'grabbing' : 'grab',
      }}
    />
  )
}
