import asyncio
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

router = APIRouter()


class LoadSessionRequest(BaseModel):
    year: int
    round_number: int
    session_type: str = "R"  # R | S | Q | SQ


@router.post("/sessions", status_code=202)
async def create_session(body: LoadSessionRequest, request: Request):
    """Start loading a session. Returns session_id immediately; poll GET to check status."""
    manager = request.app.state.session_manager
    state = manager.create_session(body.year, body.round_number, body.session_type)
    asyncio.create_task(manager.load_session_data(state))
    return {"session_id": state.session_id, "status": state.status}


@router.get("/sessions/{session_id}")
def get_session(session_id: str, request: Request):
    """Poll session load status. Includes track_geometry and session_info when ready."""
    manager = request.app.state.session_manager
    state = manager.get(session_id)
    if not state:
        raise HTTPException(status_code=404, detail="Session not found")

    response = {
        "session_id": state.session_id,
        "status": state.status,
        "progress_message": state.progress_message,
        "error": state.error,
    }

    if state.status == "ready":
        response["session_info"] = state.session_info
        response["track_geometry"] = state.track_geometry

    return response


@router.delete("/sessions/{session_id}")
def delete_session(session_id: str, request: Request):
    """Free a session and stop its playback loop."""
    manager = request.app.state.session_manager
    if not manager.get(session_id):
        raise HTTPException(status_code=404, detail="Session not found")
    manager.delete(session_id)
    return {"ok": True}
