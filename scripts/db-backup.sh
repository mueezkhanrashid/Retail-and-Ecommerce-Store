#!/usr/bin/env bash
# ============================================================
#  OmniRetail — PostgreSQL automated backup
#  Creates a compressed, timestamped dump and prunes old ones.
#
#  Usage:
#    ./scripts/db-backup.sh                 # uses DATABASE_URL from env/.env
#    BACKUP_DIR=/var/backups ./scripts/db-backup.sh
#    RETENTION_DAYS=14 ./scripts/db-backup.sh
#
#  Schedule with cron (daily at 02:30):
#    30 2 * * * cd /path/to/erp && ./scripts/db-backup.sh >> /var/log/omni-backup.log 2>&1
# ============================================================
set -euo pipefail

# --- Load DATABASE_URL from .env if not already exported ---
if [ -z "${DATABASE_URL:-}" ] && [ -f .env ]; then
  DATABASE_URL="$(grep -E '^DATABASE_URL=' .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'")"
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "✗ DATABASE_URL not set (env or .env). Aborting." >&2
  exit 1
fi

# Prisma appends `?schema=public` (& other params) which pg_dump/psql reject.
# Strip the query string — pg tools default to the public schema anyway.
PG_URL="${DATABASE_URL%%\?*}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
TS="$(date +%Y%m%d_%H%M%S)"
mkdir -p "$BACKUP_DIR"
OUT="$BACKUP_DIR/omniretail_${TS}.sql.gz"

echo "▶ Backing up database → $OUT"
# --no-owner / --no-privileges make the dump portable across environments.
# Custom-format would be smaller but plain SQL + gzip is universally restorable.
pg_dump --dbname="$PG_URL" --no-owner --no-privileges --clean --if-exists \
  | gzip -9 > "$OUT"

SIZE="$(du -h "$OUT" | cut -f1)"
echo "✓ Backup complete ($SIZE)"

# --- Prune backups older than RETENTION_DAYS ---
find "$BACKUP_DIR" -name 'omniretail_*.sql.gz' -type f -mtime +"$RETENTION_DAYS" -print -delete \
  | sed 's/^/  pruned: /' || true

echo "✓ Retention: kept last ${RETENTION_DAYS} days in $BACKUP_DIR"
