#!/bin/bash
set -e

cd "$(dirname "$0")"

# Create venv if it doesn't exist
if [ ! -f venv/bin/activate ]; then
  echo "Creating virtual environment..."
  python3 -m venv venv 2>/dev/null || true
  if [ ! -f venv/bin/activate ]; then
    echo ""
    echo "Error: python3-venv is not installed. Run:"
    echo "  sudo apt install python3.12-venv"
    echo "Then re-run this script."
    exit 1
  fi
fi

source venv/bin/activate

# Install/update Python dependencies
pip install -q -r requirements.txt

# Build frontend if dist is missing
if [ ! -d frontend/dist ]; then
  echo "Building frontend..."
  (cd frontend && npm install --silent && npm run build)
fi

python3 server.py "$@"
