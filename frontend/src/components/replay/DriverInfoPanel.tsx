import { useReplayStore } from '../../store/replayStore'
import { TYRE_NAMES, TYRE_COLORS } from '../../lib/types'
import './DriverInfoPanel.css'

export default function DriverInfoPanel() {
  const { currentMsg, selectedDriver, setSelectedDriver } = useReplayStore()
  if (!selectedDriver || !currentMsg) return null

  const d = currentMsg.frame.drivers[selectedDriver]
  const color = currentMsg.driver_colors[selectedDriver] ?? '#888'
  if (!d) return null

  const tyreName = TYRE_NAMES[d.tyre] ?? '?'
  const tyreColor = TYRE_COLORS[d.tyre] ?? '#888'

  return (
    <div className="driver-panel">
      <div className="driver-panel-header">
        <span className="driver-code" style={{ color }}>{selectedDriver}</span>
        <span className="driver-pos">P{d.position}</span>
        <button className="driver-close" onClick={() => setSelectedDriver(null)}>✕</button>
      </div>
      <div className="driver-stats">
        <Stat label="Speed" value={`${Math.round(d.speed)} km/h`} />
        <Stat label="Gear" value={String(d.gear)} />
        <Stat label="DRS" value={d.drs > 0 ? 'OPEN' : 'CLOSED'} highlight={d.drs > 0} />
        <Stat label="Lap" value={String(d.lap)} />
      </div>
      <div className="driver-tyre">
        <span className="tyre-dot" style={{ background: tyreColor }} />
        <span>{tyreName}</span>
        <span className="tyre-age">{d.tyre_life} laps</span>
      </div>
      <div className="driver-bars">
        <Bar label="Throttle" value={d.throttle} color="#00cc44" />
        <Bar label="Brake" value={d.brake} color="#e10600" />
      </div>
    </div>
  )
}

function Stat({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="stat">
      <span className="stat-label">{label}</span>
      <span className={`stat-value ${highlight ? 'highlight' : ''}`}>{value}</span>
    </div>
  )
}

function Bar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      <div className="bar-bg">
        <div className="bar-fill" style={{ width: `${value}%`, background: color }} />
      </div>
      <span className="bar-pct">{Math.round(value)}%</span>
    </div>
  )
}
