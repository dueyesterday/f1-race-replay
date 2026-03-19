import { useReplayStore } from '../../store/replayStore'
import './WeatherPanel.css'

const DIRS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW']

function windDir(deg: number) {
  return DIRS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16]
}

export default function WeatherPanel() {
  const { currentMsg } = useReplayStore()
  const weather = currentMsg?.frame?.weather
  if (!weather) return null

  return (
    <div className="weather-panel">
      <div className="weather-row">
        <span className="wl">Track</span>
        <span className="wv">{weather.track_temp?.toFixed(1)}°C</span>
      </div>
      <div className="weather-row">
        <span className="wl">Air</span>
        <span className="wv">{weather.air_temp?.toFixed(1)}°C</span>
      </div>
      <div className="weather-row">
        <span className="wl">Wind</span>
        <span className="wv">{weather.wind_speed?.toFixed(1)} m/s {windDir(weather.wind_direction)}</span>
      </div>
      {weather.rain_state === 'RAINING' && (
        <div className="weather-rain">🌧 RAIN</div>
      )}
    </div>
  )
}
