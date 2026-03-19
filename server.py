"""
Launch the F1 Race Replay web server.

Usage:
    python server.py            # production (serves built frontend)
    python server.py --dev      # development (hot-reload, no frontend required)
"""
import sys
import uvicorn

if __name__ == "__main__":
    dev = "--dev" in sys.argv
    uvicorn.run(
        "api.main:app",
        host="0.0.0.0",
        port=8000,
        reload=dev,
    )
