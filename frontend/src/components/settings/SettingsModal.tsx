import { useState, useEffect } from 'react'
import { settingsApi } from '../../lib/api'
import type { Settings } from '../../lib/types'
import './SettingsModal.css'

interface Props {
  onClose: () => void
}

export default function SettingsModal({ onClose }: Props) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    settingsApi.get().then(setSettings).catch(() => setError('Failed to load settings'))
  }, [])

  const handleSave = async () => {
    if (!settings) return
    setSaving(true)
    setError('')
    try {
      await settingsApi.update(settings)
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    } catch {
      setError('Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        {!settings ? (
          <div className="modal-body"><p>Loading…</p></div>
        ) : (
          <div className="modal-body">
            {error && <p className="modal-error">{error}</p>}

            <label>
              FastF1 cache location
              <input
                type="text"
                value={settings.cache_location}
                onChange={(e) => setSettings({ ...settings, cache_location: e.target.value })}
              />
            </label>

            <label>
              Computed data location
              <input
                type="text"
                value={settings.computed_data_location}
                onChange={(e) => setSettings({ ...settings, computed_data_location: e.target.value })}
              />
            </label>
          </div>
        )}

        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving || !settings}>
            {saved ? '✓ Saved' : saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
