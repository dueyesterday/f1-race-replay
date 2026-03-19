import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { sessionsApi } from '../lib/api'
import { useReplayStore } from '../store/replayStore'
import { useWebSocket } from '../hooks/useWebSocket'
import type { BroadcastMessage } from '../lib/types'

import ReplayCanvas from '../components/replay/ReplayCanvas'
import Leaderboard from '../components/replay/Leaderboard'
import PlaybackControls from '../components/replay/PlaybackControls'
import ProgressBar from '../components/replay/ProgressBar'
import SessionInfoBanner from '../components/replay/SessionInfoBanner'
import WeatherPanel from '../components/replay/WeatherPanel'
import DriverInfoPanel from '../components/replay/DriverInfoPanel'
import DriverTelemetryChart from '../components/telemetry/DriverTelemetryChart'
import './ReplayPage.css'

export default function ReplayPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const { setSession, onBroadcast, clearSession, currentMsg } = useReplayStore()
  const [wsConnected, setWsConnected] = useState(false)

  // Load session info on mount
  useEffect(() => {
    if (!sessionId) return
    sessionsApi.get(sessionId).then((data) => {
      if (data.status === 'ready' && data.session_info) {
        // Pass track_geometry even if null — canvas handles gracefully
        setSession(sessionId, data.session_info, data.track_geometry ?? null)
      }
    })
    return () => clearSession()
  }, [sessionId, setSession, clearSession])

  // WebSocket connection
  const wsUrl = sessionId
    ? `${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${window.location.host}/ws/${sessionId}`
    : null

  useWebSocket(wsUrl, {
    onMessage: (data) => {
      const msg = data as BroadcastMessage
      // Ignore empty broadcasts (e.g. qualifying sessions with no frames)
      if (msg?.frame && msg.total_frames > 0) onBroadcast(msg)
    },
    onOpen: () => setWsConnected(true),
    onClose: () => setWsConnected(false),
  })

  return (
    <div className="replay-page">
      <ReplayCanvas />

      {/* Overlay UI — pointer-events: none on container, re-enabled per component */}
      <div className="replay-overlay">
        <SessionInfoBanner />
        <Leaderboard />
        <WeatherPanel />
        <DriverInfoPanel />
<DriverTelemetryChart />
        <PlaybackControls />
        <ProgressBar />

        {!currentMsg && (
          <div className="replay-waiting">
            {wsConnected ? 'Press ▶ to start' : 'Connecting…'}
          </div>
        )}

        <button
          className="back-btn"
          onClick={() => {
            if (sessionId) sessionsApi.delete(sessionId).catch(() => {})
            navigate('/')
          }}
        >
          ← Back
        </button>
      </div>
    </div>
  )
}
