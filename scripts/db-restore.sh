#!/usr/bin/env bash
# ============================================================
#  OmniRetail — PostgreSQL restore from a backup
#
#  Usage:
#    ./scripts/db-restore.sh backups/omniretail_20260101_023000.sql.gz
#
#  DANGER: this OVERWRITES the target database (the dump uses --clean).
#  DATABASE_URL is taken from env/.env.
# ============================================================
set -euo pipefail

FILE="${1:-}"
if [ -z "$FILE" ] || [ ! -f "$FILE" ]; then
  echo "Usage: $0 <backup-file.sql.gz>" >&2
  echo "Available backups:" >&2
  ls -1 backups/*.sql.gz 2>/dev/null >&2 || echo "  (none in ./backups)" >&2
  exit 1
fi

if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
fi
if [ -z "${DATABASE_URL:-}" ]; then
  echo "✗ DATABASE_URL not set." >&2; exit 1
fi
# Strip Prisma-specific query params (?schema=…) that psql rejects.
PG_URL="${DATABASE_URL%%\?*}"

echo "⚠  This will OVERWRITE the database at DATABASE_URL with: $FILE"
if [ "${FORCE:-}" != "1" ]; then
  read -r -p "Type 'yes' to continue: " CONFIRM
  [ "$CONFIRM" = "yes" ] || { echo "Aborted."; exit 1; }
fi

echo "▶ Restoring…"
gunzip -c "$FILE" | psql --dbname="$PG_URL" -v ON_ERROR_STOP=1
echo "✓ Restore complete."
