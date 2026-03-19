import { useReplayStore } from '../../store/replayStore'
import { playbackApi } from '../../lib/api'
import './PlaybackControls.css'

const SPEEDS = [0.5, 1, 2, 4, 8, 16, 32, 64]

export default function PlaybackControls() {
  const { sessionId, isPaused, playbackSpeed, frameIndex, totalFrames } = useReplayStore()

  if (!sessionId) return null

  const toggle = () => isPaused ? playbackApi.play(sessionId) : playbackApi.pause(sessionId)
  const setSpeed = (s: number) => playbackApi.speed(sessionId, s)
  const seek = (delta: number) => playbackApi.seek(sessionId, Math.max(0, Math.min(totalFrames - 1, frameIndex + delta)))

  return (
    <div className="controls">
      <button className="ctrl-btn" onClick={() => seek(-250)} title="Rewind">⏮</button>
      <button className="ctrl-btn play" onClick={toggle}>
        {isPaused ? '▶' : '⏸'}
      </button>
      <button className="ctrl-btn" onClick={() => seek(250)} title="Forward">⏭</button>

      <div className="speed-group">
        {SPEEDS.map((s) => (
          <button
            key={s}
            className={`speed-btn ${Math.abs(s - playbackSpeed) < 0.01 ? 'active' : ''}`}
            onClick={() => setSpeed(s)}
          >
            {s}×
          </button>
        ))}
      </div>
    </div>
  )
}
