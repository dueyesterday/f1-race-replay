from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from api.session_manager import SessionManager
from api.routers import schedule, sessions, playback, settings, ws


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.session_manager = SessionManager()
    yield
    # Cancel all active playback tasks on shutdown
    for state in app.state.session_manager.sessions.values():
        if state._playback_task and not state._playback_task.done():
            state._playback_task.cancel()


app = FastAPI(title="F1 Race Replay API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(schedule.router, prefix="/api")
app.include_router(sessions.router, prefix="/api")
app.include_router(playback.router, prefix="/api")
app.include_router(settings.router, prefix="/api")
app.include_router(ws.router)

# Serve the built React frontend (populated after `npm run build`)
frontend_dist = Path(__file__).parent.parent / "frontend" / "dist"
if frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(frontend_dist), html=True), name="frontend")
