import asyncio
import time
import uuid
from typing import Optional

from fastapi import WebSocket

FPS = 25
PLAYBACK_SPEEDS = [0.1, 0.2, 0.5, 1.0, 2.0, 4.0, 8.0, 16.0, 32.0, 64.0, 128.0, 256.0]


class SessionState:
    def __init__(self, session_id: str, year: int, round_number: int, session_type: str):
        self.session_id = session_id
        self.year = year
        self.round_number = round_number
        self.session_type = session_type

        # Status
        self.status = "loading"  # loading | ready | error
        self.progress_message = "Initializing..."
        self.error: Optional[str] = None

        # Data (populated when ready)
        self.frames: list = []
        self.track_statuses: list = []
        self.total_laps: int = 0
        self.driver_colors: dict = {}   # code -> "#RRGGBB"
        self.session_info: dict = {}    # event_name, circuit_name, etc.
        self.track_geometry: Optional[dict] = None
        self.qualifying_data: Optional[dict] = None

        # Playback state
        self.frame_index: float = 0.0
        self.is_paused: bool = True
        self.playback_speed: float = 1.0

        # Runtime
        self.connected_ws: set = set()
        self._playback_task: Optional[asyncio.Task] = None


class SessionManager:
    def __init__(self):
        self.sessions: dict[str, SessionState] = {}

    def create_session(self, year: int, round_number: int, session_type: str) -> SessionState:
        session_id = str(uuid.uuid4())
        state = SessionState(session_id, year, round_number, session_type)
        self.sessions[session_id] = state
        return state

    async def load_session_data(self, state: SessionState):
        """Kick off data loading in the thread pool, then start the playback loop."""
        loop = asyncio.get_event_loop()
        try:
            await loop.run_in_executor(None, self._load_data_sync, state)
        except Exception as e:
            state.status = "error"
            state.error = str(e)
            state.progress_message = f"Error: {e}"
            return

        if state.status == "ready":
            state._playback_task = asyncio.create_task(self._playback_loop(state))

    # ------------------------------------------------------------------
    # Synchronous loader (runs in thread pool)
    # ------------------------------------------------------------------

    def _load_data_sync(self, state: SessionState):
        from src.f1_data import (
            enable_cache, load_session, get_race_telemetry,
            get_quali_telemetry, get_circuit_rotation, get_driver_colors,
        )
        from api.track_geometry import build_track_geometry

        state.progress_message = "Enabling cache..."
        enable_cache()

        state.progress_message = f"Loading {state.year} R{state.round_number} ({state.session_type})..."
        session = load_session(state.year, state.round_number, state.session_type)

        if state.session_type in ("Q", "SQ"):
            state.progress_message = "Processing qualifying telemetry..."
            data = get_quali_telemetry(session, session_type=state.session_type)
            state.qualifying_data = data
            raw_colors = get_driver_colors(session)
        else:
            state.progress_message = "Processing telemetry (this may take a few minutes)..."
            data = get_race_telemetry(session, session_type=state.session_type)
            state.frames = data["frames"]
            state.track_statuses = data["track_statuses"]
            state.total_laps = data["total_laps"]
            raw_colors = data["driver_colors"]

        # Convert driver colors to hex strings
        state.driver_colors = {
            code: "#{:02X}{:02X}{:02X}".format(*rgb)
            for code, rgb in raw_colors.items()
        }

        # Build session info dict
        circuit_rotation = get_circuit_rotation(session)
        event = session.event
        event_date = event.get("EventDate", "")
        date_str = event_date.strftime("%B %d, %Y") if hasattr(event_date, "strftime") else str(event_date)

        state.session_info = {
            "event_name": event.get("EventName", ""),
            "circuit_name": event.get("Location", ""),
            "country": event.get("Country", ""),
            "year": state.year,
            "round": state.round_number,
            "date": date_str,
            "total_laps": state.total_laps,
            "total_frames": len(state.frames),
            "driver_colors": state.driver_colors,
        }

        # Build track geometry
        state.progress_message = "Building track geometry..."
        example_lap = self._get_example_lap(session, state.year, state.round_number)
        if example_lap is not None:
            if "Distance" in example_lap:
                state.session_info["circuit_length_m"] = float(example_lap["Distance"].max())
            try:
                state.track_geometry = build_track_geometry(example_lap, circuit_rotation)
                print(f"[session] Track geometry built OK ({len(state.track_geometry.get('ref_x', []))} ref points)")
            except Exception as geo_err:
                print(f"[session] Track geometry build FAILED: {geo_err}")
        else:
            print("[session] _get_example_lap returned None — track geometry unavailable")

        state.progress_message = "Ready"
        state.status = "ready"

    def _get_example_lap(self, session, year: int, round_number: int):
        """Qualifying lap preferred (has DRS data); fall back to fastest race lap."""
        from src.f1_data import load_session
        try:
            quali = load_session(year, round_number, "Q")
            if quali is not None and len(quali.laps) > 0:
                fastest = quali.laps.pick_fastest()
                if fastest is not None:
                    tel = fastest.get_telemetry()
                    if "DRS" in tel.columns:
                        print(f"[session] Using qualifying lap for track geometry (has DRS)")
                        return tel
        except Exception as e:
            print(f"[session] Qualifying lap fetch failed: {e}")
        try:
            fastest = session.laps.pick_fastest()
            if fastest is not None:
                print(f"[session] Using fastest race lap for track geometry")
                return fastest.get_telemetry()
        except Exception as e:
            print(f"[session] Fastest lap fetch failed: {e}")
        return None

    # ------------------------------------------------------------------
    # Async playback loop
    # ------------------------------------------------------------------

    async def _playback_loop(self, state: SessionState):
        """Advance frame_index at FPS rate and broadcast to all connected WS clients."""
        last_time = time.monotonic()
        while True:
            await asyncio.sleep(1.0 / FPS)
            now = time.monotonic()
            elapsed = now - last_time
            last_time = now

            if not state.is_paused and state.frames:
                state.frame_index = min(
                    float(len(state.frames) - 1),
                    state.frame_index + elapsed * FPS * state.playback_speed,
                )

            if state.connected_ws:
                msg = self._build_broadcast(state)
                dead = set()
                for ws in list(state.connected_ws):
                    try:
                        await ws.send_json(msg)
                    except Exception:
                        dead.add(ws)
                state.connected_ws -= dead

    def _build_broadcast(self, state: SessionState) -> dict:
        """Build a broadcast message in the same shape as the existing TCP stream."""
        if not state.frames:
            return {}

        idx = min(int(state.frame_index), len(state.frames) - 1)
        frame = state.frames[idx]

        # Current track status
        track_status = "1"
        t = frame.get("t", 0)
        for ts in state.track_statuses:
            if ts["start_time"] <= t and (ts["end_time"] is None or t <= ts["end_time"]):
                track_status = ts["status"]
                break

        # Leader: driver with position == 1
        leader_code = ""
        leader_lap = frame.get("lap", 1)
        if "drivers" in frame:
            for code, d in frame["drivers"].items():
                if d.get("position") == 1:
                    leader_code = code
                    leader_lap = d.get("lap", leader_lap)
                    break

        hours = int(t // 3600)
        minutes = int((t % 3600) // 60)
        seconds = int(t % 60)

        return {
            "frame_index": idx,
            "frame": frame,
            "track_status": track_status,
            "playback_speed": state.playback_speed,
            "is_paused": state.is_paused,
            "total_frames": len(state.frames),
            "circuit_length_m": state.session_info.get("circuit_length_m"),
            "driver_colors": state.driver_colors,
            "session_data": {
                "time": f"{hours:02}:{minutes:02}:{seconds:02}",
                "lap": leader_lap,
                "leader": leader_code,
                "total_laps": state.total_laps,
            },
        }

    # ------------------------------------------------------------------
    # WebSocket helpers
    # ------------------------------------------------------------------

    def connect_ws(self, session_id: str, ws: WebSocket):
        if session_id in self.sessions:
            self.sessions[session_id].connected_ws.add(ws)

    def disconnect_ws(self, session_id: str, ws: WebSocket):
        if session_id in self.sessions:
            self.sessions[session_id].connected_ws.discard(ws)

    def get(self, session_id: str) -> Optional[SessionState]:
        return self.sessions.get(session_id)

    def delete(self, session_id: str):
        state = self.sessions.pop(session_id, None)
        if state and state._playback_task:
            state._playback_task.cancel()
