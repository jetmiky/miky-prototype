#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
DB_PATH="${MIKE_DB_PATH:-${ROOT_DIR}/data/mike.db}"
ECOSYSTEM_FILE="${ROOT_DIR}/ecosystem.config.cjs"
APP_NAME="mike-demo"

PM2_BIN=""
if command -v pm2 >/dev/null 2>&1; then
  PM2_BIN="$(command -v pm2)"
elif [[ -x "${ROOT_DIR}/node_modules/.bin/pm2" ]]; then
  PM2_BIN="${ROOT_DIR}/node_modules/.bin/pm2"
fi

WAS_MANAGED=0

if [[ -n "${PM2_BIN}" ]]; then
  if "${PM2_BIN}" describe "${APP_NAME}" >/dev/null 2>&1; then
    WAS_MANAGED=1
    echo "Stopping PM2 process ${APP_NAME}..."
    "${PM2_BIN}" stop "${APP_NAME}"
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
  echo "Starting PM2 process ${APP_NAME} via ${ECOSYSTEM_FILE}..."
  "${PM2_BIN}" start "${ECOSYSTEM_FILE}" --only "${APP_NAME}" --update-env
fi
