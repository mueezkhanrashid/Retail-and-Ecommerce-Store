#!/bin/sh
set -e

echo "▶ OmniRetail ERP — starting up…"

if [ -z "$DATABASE_URL" ]; then
  echo "✗ DATABASE_URL is not set. Provide a PostgreSQL connection string."
  exit 1
fi
echo "  Using PostgreSQL."

# Wait for PostgreSQL to accept connections (compose starts them together).
echo "▶ Waiting for the database to be ready…"
i=0
until node -e "const{PrismaClient}=require('@prisma/client');const p=new PrismaClient();p.\$queryRaw\`SELECT 1\`.then(()=>p.\$disconnect().then(()=>process.exit(0))).catch(()=>process.exit(1))" 2>/dev/null; do
  i=$((i+1))
  if [ "$i" -ge 60 ]; then echo "✗ Database not reachable after 60 tries."; exit 1; fi
  sleep 2
done
echo "✓ Database is ready."

# Create/upgrade all tables (idempotent — safe on every boot).
echo "▶ Applying database migrations…"
node_modules/.bin/prisma migrate deploy

# Seed base data ONLY if the database is empty (never wipes live data).
echo "▶ Ensuring base data (first-run seed if empty)…"
node_modules/.bin/tsx prisma/init.ts

echo "▶ Launching server on port ${PORT:-3000}…"
exec "$@"
