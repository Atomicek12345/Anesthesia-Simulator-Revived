#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

PYTHON_BIN=""
for cand in python3 /opt/homebrew/bin/python3 /usr/local/bin/python3 /Library/Frameworks/Python.framework/Versions/Current/bin/python3 /usr/bin/python3; do
  if command -v "$cand" >/dev/null 2>&1; then
    PYTHON_BIN="$(command -v "$cand")"
    break
  elif [ -x "$cand" ]; then
    PYTHON_BIN="$cand"
    break
  fi
done

if [ -z "$PYTHON_BIN" ]; then
  echo "Python 3 is required to run Anesthesia Simulator Revived."
  echo "  macOS : run 'xcode-select --install' or install from https://www.python.org/downloads/"
  echo "  Linux : install the 'python3' package with your package manager"
  read -r -p "Press Enter to close..." _ || true
  exit 1
fi

exec "$PYTHON_BIN" "$SCRIPT_DIR/StartServer.py"
