import { useReplayStore } from '../../store/replayStore'
import './SessionInfoBanner.css'

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  '1': { label: 'GREEN FLAG', color: '#00cc44' },
  '2': { label: 'YELLOW FLAG', color: '#ffcc00' },
  '4': { label: 'SAFETY CAR', color: '#ffaa00' },
  '5': { label: 'RED FLAG', color: '#ff3333' },
  '6': { label: 'VSC', color: '#ffdd00' },
}

export default function SessionInfoBanner() {
  const { sessionInfo, currentMsg } = useReplayStore()

  if (!sessionInfo || !currentMsg) return null

  const { session_data, track_status } = currentMsg
  const status = STATUS_LABELS[track_status] ?? STATUS_LABELS['1']

  return (
    <div className="session-banner">
      <div className="banner-event">{sessionInfo.event_name}</div>
      <div className="banner-lap">
        LAP {session_data.lap} / {session_data.total_laps}
      </div>
      <div className="banner-time">{session_data.time}</div>
      <div className="banner-status" style={{ color: status.color }}>
        {status.label}
      </div>
    </div>
  )
}
