import type { RaceWeekend, SessionType, SessionResponse, Settings } from './types'

const BASE = '/api'

async function get<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path)
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: 'POST',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

async function put<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

async function del<T>(path: string): Promise<T> {
  const res = await fetch(BASE + path, { method: 'DELETE' })
  if (!res.ok) throw new Error(await res.text())
  return res.json()
}

// ─── Schedule ──────────────────────────────────────────────────────────────────

export const scheduleApi = {
  years: () => get<number[]>('/schedule/years'),
  schedule: (year: number) => get<RaceWeekend[]>(`/schedule?year=${year}`),
  races: () => get<string[]>('/schedule/races'),
  byPlace: (place: string) => get<RaceWeekend[]>(`/schedule/by-place?place=${encodeURIComponent(place)}`),
}

// ─── Sessions ──────────────────────────────────────────────────────────────────

export const sessionsApi = {
  create: (year: number, round_number: number, session_type: SessionType) =>
    post<{ session_id: string; status: string }>('/sessions', { year, round_number, session_type }),
  get: (id: string) => get<SessionResponse>(`/sessions/${id}`),
  delete: (id: string) => del<{ ok: boolean }>(`/sessions/${id}`),
}

// ─── Playback ──────────────────────────────────────────────────────────────────

export const playbackApi = {
  play: (id: string) => post(`/sessions/${id}/play`),
  pause: (id: string) => post(`/sessions/${id}/pause`),
  seek: (id: string, frame_index: number) => post(`/sessions/${id}/seek`, { frame_index }),
  speed: (id: string, speed: number) => post(`/sessions/${id}/speed`, { speed }),
  state: (id: string) => get(`/sessions/${id}/state`),
}

// ─── Settings ──────────────────────────────────────────────────────────────────

export const settingsApi = {
  get: () => get<Settings>('/settings'),
  update: (s: Partial<Settings>) => put<{ ok: boolean; settings: Settings }>('/settings', s),
}
