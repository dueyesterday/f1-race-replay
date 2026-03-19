import { useReplayStore } from '../../store/replayStore'
import { playbackApi } from '../../lib/api'
import './ProgressBar.css'

export default function ProgressBar() {
  const { sessionId, frameIndex, totalFrames } = useReplayStore()
  if (!sessionId || totalFrames === 0) return null

  const pct = (frameIndex / (totalFrames - 1)) * 100

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const frac = (e.clientX - rect.left) / rect.width
    const target = Math.round(frac * (totalFrames - 1))
    playbackApi.seek(sessionId, target)
  }

  return (
    <div className="progress-bar" onClick={handleClick} title="Click to seek">
      <div className="progress-fill" style={{ width: `${pct}%` }} />
      <div className="progress-thumb" style={{ left: `${pct}%` }} />
    </div>
  )
}
