#!/usr/bin/env bash
# One-command local start for macOS/Linux. Usage:  ./start-mac.sh        (backend + web app on this computer)
#                                                  ./start-mac.sh phone  (also reachable from your phone on the same Wi-Fi)
set -e
command -v python3 >/dev/null || { echo "python3 is required"; exit 1; }
cd "$(dirname "$0")"
if [ ! -d .venv ]; then python3 -m venv .venv; fi
source .venv/bin/activate
pip install -q -r requirements-web.txt
if [ "$1" = "phone" ]; then export HOST=0.0.0.0; fi
exec python server.py
