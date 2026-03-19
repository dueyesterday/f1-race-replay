import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { scheduleApi, sessionsApi } from '../lib/api'
import type { RaceWeekend, SessionType } from '../lib/types'
import SettingsModal from '../components/settings/SettingsModal'
import './SessionSelectPage.css'

const SESSION_BUTTONS: { type: SessionType; label: string }[] = [
  { type: 'R', label: 'Race' },
  { type: 'S', label: 'Sprint' },
  { type: 'Q', label: 'Qualifying' },
  { type: 'SQ', label: 'Sprint Qualifying' },
]

export default function SessionSelectPage() {
  const navigate = useNavigate()

  const [years, setYears] = useState<number[]>([])
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear())
  const [schedule, setSchedule] = useState<RaceWeekend[]>([])
  const [selectedRound, setSelectedRound] = useState<RaceWeekend | null>(null)

  const [loading, setLoading] = useState(false)
  const [loadingMsg, setLoadingMsg] = useState('')
  const [error, setError] = useState('')
  const [showSettings, setShowSettings] = useState(false)

  useEffect(() => {
    scheduleApi.years().then((y) => {
      const sorted = [...y].sort((a, b) => b - a)
      setYears(sorted)
      // Default to the most recent year that has schedule data
      const tryYear = async (idx: number) => {
        if (idx >= sorted.length) return
        try {
          const data = await scheduleApi.schedule(sorted[idx])
          if (data.length > 0) { setSelectedYear(sorted[idx]); setSchedule(data) }
          else tryYear(idx + 1)
        } catch { tryYear(idx + 1) }
      }
      tryYear(0)
    }).catch(() => setError('Could not connect to server. Make sure `python server.py` is running.'))
  }, [])

  useEffect(() => {
    if (!selectedYear) return
    setSchedule([])
    setSelectedRound(null)
    scheduleApi.schedule(selectedYear)
      .then((data) => { setSchedule(data); setError('') })
      .catch(() => setError(`No schedule data available for ${selectedYear}`))
  }, [selectedYear])

  const startSession = useCallback(async (round: RaceWeekend, sessionType: SessionType) => {
    setLoading(true)
    setError('')
    setLoadingMsg('Creating session...')

    try {
      const { session_id } = await sessionsApi.create(selectedYear, round.round_number, sessionType)

      // Poll until ready
      const poll = async (): Promise<void> => {
        const data = await sessionsApi.get(session_id)
        setLoadingMsg(data.progress_message)
        if (data.status === 'ready') {
          navigate(`/replay/${session_id}`)
        } else if (data.status === 'error') {
          setError(data.error ?? 'Unknown error loading session')
          setLoading(false)
        } else {
          setTimeout(poll, 1500)
        }
      }
      await poll()
    } catch (e) {
      setError(String(e))
      setLoading(false)
    }
  }, [navigate, selectedYear])

  return (
    <div className="select-page">
      <header className="select-header">
        <h1>F1 Race Replay</h1>
        <button className="btn-ghost" onClick={() => setShowSettings(true)}>⚙ Settings</button>
      </header>

      {error && <div className="error-banner">{error}</div>}

      {loading ? (
        <div className="loading-overlay">
          <div className="spinner" />
          <p>{loadingMsg}</p>
          <small>This may take a few minutes for the first load</small>
        </div>
      ) : (
        <div className="select-body">
          <aside className="year-sidebar">
            {years.map((y) => (
              <button
                key={y}
                className={`year-btn ${y === selectedYear ? 'active' : ''}`}
                onClick={() => setSelectedYear(y)}
              >
                {y}
              </button>
            ))}
          </aside>

          <main className="race-list">
            {schedule.map((round) => (
              <div
                key={round.round_number}
                className={`race-card ${selectedRound?.round_number === round.round_number ? 'selected' : ''}`}
                onClick={() => setSelectedRound(round)}
              >
                <div className="race-card-meta">
                  <span className="round-num">R{round.round_number}</span>
                  <span className="race-date">{round.date}</span>
                </div>
                <div className="race-card-name">{round.event_name}</div>
                <div className="race-card-country">{round.country}</div>

                {selectedRound?.round_number === round.round_number && (
                  <div className="session-buttons">
                    {SESSION_BUTTONS.map(({ type, label }) => {
                      const hasSession = Object.keys(round.session_dates).some((k) =>
                        k.toLowerCase().includes(label.toLowerCase().split(' ')[0])
                      )
                      // Show all but visually dim unavailable sessions
                      return (
                        <button
                          key={type}
                          className={`session-btn ${!hasSession ? 'dim' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            startSession(round, type)
                          }}
                        >
                          {label}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ))}
          </main>
        </div>
      )}

      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
    </div>
  )
}
