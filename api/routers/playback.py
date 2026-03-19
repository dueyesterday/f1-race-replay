from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from api.session_manager import PLAYBACK_SPEEDS

router = APIRouter()


class SeekRequest(BaseModel):
    frame_index: int


class SpeedRequest(BaseModel):
    speed: float


def _get_state(session_id: str, request: Request):
    state = request.app.state.session_manager.get(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Session not found")
    if state.status != "ready":
        raise HTTPException(status_code=409, detail="Session not ready")
    return state


@router.post("/sessions/{session_id}/play")
def play(session_id: str, request: Request):
    state = _get_state(session_id, request)
    state.is_paused = False
    return {"is_paused": state.is_paused}


@router.post("/sessions/{session_id}/pause")
def pause(session_id: str, request: Request):
    state = _get_state(session_id, request)
    state.is_paused = True
    return {"is_paused": state.is_paused}


@router.post("/sessions/{session_id}/seek")
def seek(session_id: str, body: SeekRequest, request: Request):
    state = _get_state(session_id, request)
    state.frame_index = float(max(0, min(body.frame_index, len(state.frames) - 1)))
    return {"frame_index": int(state.frame_index)}


@router.post("/sessions/{session_id}/speed")
def set_speed(session_id: str, body: SpeedRequest, request: Request):
    state = _get_state(session_id, request)
    # Snap to nearest valid speed
    valid = min(PLAYBACK_SPEEDS, key=lambda s: abs(s - body.speed))
    state.playback_speed = valid
    return {"playback_speed": state.playback_speed}


@router.get("/sessions/{session_id}/state")
def get_state(session_id: str, request: Request):
    state = _get_state(session_id, request)
    return {
        "frame_index": int(state.frame_index),
        "is_paused": state.is_paused,
        "playback_speed": state.playback_speed,
        "total_frames": len(state.frames),
    }
