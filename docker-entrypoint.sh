#!/bin/sh
set -e

DB_PATH="${DATABASE_URL#file:}"

if [ ! -f "$DB_PATH" ]; then
  echo "[recoveriq] Creating demo database at $DB_PATH"
  pnpm prisma db push --skip-generate
  pnpm db:seed
else
  echo "[recoveriq] Database found at $DB_PATH"
  pnpm prisma db push --skip-generate
fi

pnpm db:triggers

echo "[recoveriq] Starting production server"
exec pnpm start
