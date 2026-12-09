#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DB_PATH="${MIKE_DB_PATH:-${ROOT_DIR}/data/mike.db}"
APP_NAME="mike-demo"

WAS_MANAGED=0
WAS_ONLINE=0

if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe "${APP_NAME}" >/dev/null 2>&1; then
    WAS_MANAGED=1
    if pm2 pid "${APP_NAME}" 2>/dev/null | grep -Eq '^[1-9][0-9]*$'; then
      WAS_ONLINE=1
    fi
    echo "Stopping PM2 process ${APP_NAME}..."
    pm2 stop "${APP_NAME}"
  fi
fi

rm -f "${DB_PATH}" "${DB_PATH}-wal" "${DB_PATH}-shm"
echo "Removed SQLite files at ${DB_PATH} (-wal, -shm)."

if [[ "${WAS_MANAGED}" -eq 1 && "${WAS_ONLINE}" -eq 1 ]]; then
  echo "Starting PM2 process ${APP_NAME}..."
  pm2 start "${APP_NAME}"
fi
