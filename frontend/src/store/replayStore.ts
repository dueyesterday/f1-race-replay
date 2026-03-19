import { create } from 'zustand'
import type { BroadcastMessage, SessionInfo, TrackGeometry } from '../lib/types'

interface ReplayState {
  // Session
  sessionId: string | null
  sessionInfo: SessionInfo | null
  trackGeometry: TrackGeometry | null

  // Frames (last two for interpolation)
  currentMsg: BroadcastMessage | null
  prevMsg: BroadcastMessage | null
  prevMsgTime: number    // performance.now() when prevMsg arrived
  currMsgTime: number    // performance.now() when currentMsg arrived

  // Derived playback state (mirrors server)
  isPaused: boolean
  playbackSpeed: number
  frameIndex: number
  totalFrames: number

  // UI
  selectedDriver: string | null

  // Actions
  setSession: (id: string, info: SessionInfo, geo: TrackGeometry | null) => void
  onBroadcast: (msg: BroadcastMessage) => void
  setSelectedDriver: (code: string | null) => void
  clearSession: () => void
}

export const useReplayStore = create<ReplayState>((set, get) => ({
  sessionId: null,
  sessionInfo: null,
  trackGeometry: null,
  currentMsg: null,
  prevMsg: null,
  prevMsgTime: 0,
  currMsgTime: 0,
  isPaused: true,
  playbackSpeed: 1,
  frameIndex: 0,
  totalFrames: 0,
  selectedDriver: null,

  setSession: (id, info, geo) => set({
    sessionId: id,
    sessionInfo: info,
    trackGeometry: geo,
    currentMsg: null,
    prevMsg: null,
    frameIndex: 0,
  }),

  onBroadcast: (msg) => {
    const now = performance.now()
    const prev = get().currentMsg
    set({
      prevMsg: prev,
      prevMsgTime: prev ? get().currMsgTime : now,
      currentMsg: msg,
      currMsgTime: now,
      isPaused: msg.is_paused,
      playbackSpeed: msg.playback_speed,
      frameIndex: msg.frame_index,
      totalFrames: msg.total_frames,
    })
  },

  setSelectedDriver: (code) => set({ selectedDriver: code }),

  clearSession: () => set({
    sessionId: null,
    sessionInfo: null,
    trackGeometry: null,
    currentMsg: null,
    prevMsg: null,
    selectedDriver: null,
    frameIndex: 0,
    totalFrames: 0,
  }),
}))
