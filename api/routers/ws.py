from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from starlette.websockets import WebSocketState

router = APIRouter()


@router.websocket("/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    manager = websocket.app.state.session_manager
    state = manager.get(session_id)
    if not state:
        await websocket.close(code=4004)
        return

    await websocket.accept()
    manager.connect_ws(session_id, websocket)

    try:
        # Send current state immediately on connect
        if state.status == "ready" and state.frames:
            msg = manager._build_broadcast(state)
            await websocket.send_json(msg)

        # Keep connection alive; handle client-to-server commands
        while True:
            data = await websocket.receive_json()
            cmd = data.get("cmd")
            if cmd == "pause":
                state.is_paused = True
            elif cmd == "play":
                state.is_paused = False
            elif cmd == "seek":
                fi = data.get("frame_index", 0)
                state.frame_index = float(max(0, min(fi, len(state.frames) - 1)))
            elif cmd == "speed":
                from api.session_manager import PLAYBACK_SPEEDS
                speed = data.get("value", 1.0)
                state.playback_speed = min(PLAYBACK_SPEEDS, key=lambda s: abs(s - speed))
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        manager.disconnect_ws(session_id, websocket)
        if websocket.client_state != WebSocketState.DISCONNECTED:
            try:
                await websocket.close()
            except Exception:
                pass
