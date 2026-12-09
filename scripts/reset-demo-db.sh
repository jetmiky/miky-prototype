#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DB_PATH="${MIKE_DB_PATH:-${ROOT_DIR}/data/mike.db}"
APP_NAME="mike-demo"

WAS_MANAGED=0

if command -v pm2 >/dev/null 2>&1; then
  if pm2 describe "${APP_NAME}" >/dev/null 2>&1; then
    WAS_MANAGED=1
    echo "Stopping PM2 process ${APP_NAME}..."
    pm2 stop "${APP_NAME}"
  fi
fi

for db_file in "${DB_PATH}" "${DB_PATH}-wal" "${DB_PATH}-shm"; do
  if [[ -e "${db_file}" ]]; then
    if command -v lsof >/dev/null 2>&1 && lsof "${db_file}" >/dev/null 2>&1; then
      echo "Error: ${db_file} is still open by another process. Stop it before resetting." >&2
      exit 1
    fi
    if command -v fuser >/dev/null 2>&1 && fuser "${db_file}" >/dev/null 2>&1; then
      echo "Error: ${db_file} is still open by another process. Stop it before resetting." >&2
      exit 1
    fi
  fi
done

rm -f "${DB_PATH}" "${DB_PATH}-wal" "${DB_PATH}-shm"
echo "Removed SQLite files at ${DB_PATH} (-wal, -shm)."

if [[ "${WAS_MANAGED}" -eq 1 ]]; then
  echo "Starting PM2 process ${APP_NAME}..."
  pm2 start "${APP_NAME}"
fi
