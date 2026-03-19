// ─── Schedule ─────────────────────────────────────────────────────────────────

export interface RaceWeekend {
  round_number: number
  event_name: string
  date: string
  country: string
  type: string
  session_dates: Record<string, string>
}

// ─── Session load ──────────────────────────────────────────────────────────────

export type SessionType = 'R' | 'S' | 'Q' | 'SQ'

export interface SessionInfo {
  event_name: string
  circuit_name: string
  country: string
  year: number
  round: number
  date: string
  total_laps: number
  total_frames: number
  circuit_length_m?: number
  driver_colors: Record<string, string>  // code -> "#RRGGBB"
}

export interface DrsZone {
  start_fraction: number
  end_fraction: number
}

export interface TrackGeometry {
  inner_x: number[]
  inner_y: number[]
  outer_x: number[]
  outer_y: number[]
  ref_x: number[]
  ref_y: number[]
  x_min: number
  x_max: number
  y_min: number
  y_max: number
  circuit_rotation: number
  drs_zones: DrsZone[]
}

export interface SessionResponse {
  session_id: string
  status: 'loading' | 'ready' | 'error'
  progress_message: string
  error?: string
  session_info?: SessionInfo
  track_geometry?: TrackGeometry
}

// ─── Telemetry frames ──────────────────────────────────────────────────────────

export interface DriverFrame {
  x: number
  y: number
  dist: number
  rel_dist: number
  lap: number
  position: number
  speed: number
  gear: number
  drs: number
  throttle: number
  brake: number
  tyre: number       // 0=S 1=M 2=H 3=I 4=W
  tyre_life: number
}

export interface SafetyCarFrame {
  x: number
  y: number
  phase: 'deploying' | 'on_track' | 'returning'
  alpha: number
}

export interface WeatherFrame {
  track_temp: number
  air_temp: number
  humidity: number
  wind_speed: number
  wind_direction: number
  rain_state: 'DRY' | 'RAINING'
}

export interface Frame {
  t: number
  lap: number
  drivers: Record<string, DriverFrame>
  safety_car?: SafetyCarFrame
  weather?: WeatherFrame
}

export interface SessionData {
  time: string
  lap: number
  leader: string
  total_laps: number
}

export interface BroadcastMessage {
  frame_index: number
  frame: Frame
  track_status: string
  playback_speed: number
  is_paused: boolean
  total_frames: number
  circuit_length_m?: number
  driver_colors: Record<string, string>
  session_data: SessionData
}

// ─── Settings ──────────────────────────────────────────────────────────────────

export interface Settings {
  cache_location: string
  computed_data_location: string
}

// ─── Tyre helpers ──────────────────────────────────────────────────────────────

export const TYRE_NAMES: Record<number, string> = {
  0: 'SOFT',
  1: 'MEDIUM',
  2: 'HARD',
  3: 'INTER',
  4: 'WET',
}

export const TYRE_COLORS: Record<number, string> = {
  0: '#FF3333',   // Soft - red
  1: '#FFFF33',   // Medium - yellow
  2: '#FFFFFF',   // Hard - white
  3: '#33FF33',   // Inter - green
  4: '#3399FF',   // Wet - blue
}
