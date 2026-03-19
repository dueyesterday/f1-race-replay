import { useReplayStore } from '../../store/replayStore'
import { TYRE_COLORS, TYRE_NAMES } from '../../lib/types'
import './Leaderboard.css'

export default function Leaderboard() {
  const { currentMsg, selectedDriver, setSelectedDriver } = useReplayStore()

  if (!currentMsg) return null

  const { frame, driver_colors } = currentMsg
  const drivers = frame.drivers

  const sorted = Object.entries(drivers)
    .sort((a, b) => (a[1].position ?? 99) - (b[1].position ?? 99))

  return (
    <div className="leaderboard">
      {sorted.map(([code, d]) => {
        const isSelected = code === selectedDriver
        const color = driver_colors[code] ?? '#888'
        const tyreColor = TYRE_COLORS[d.tyre] ?? '#888'
        const tyreName = TYRE_NAMES[d.tyre] ?? '?'

        return (
          <div
            key={code}
            className={`lb-row ${isSelected ? 'selected' : ''}`}
            onClick={() => setSelectedDriver(isSelected ? null : code)}
            style={{ borderLeft: `3px solid ${color}` }}
          >
            <span className="lb-pos">{d.position}</span>
            <span className="lb-code" style={{ color }}>{code}</span>
            <span className="lb-lap">L{d.lap}</span>
            <span className="lb-tyre" style={{ background: tyreColor }} title={tyreName} />
            <span className="lb-tyre-life">{d.tyre_life}L</span>
          </div>
        )
      })}
    </div>
  )
}
