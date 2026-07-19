# ============================================================
# OmniRetail ERP — multi-stage Docker build (Next.js standalone)
# ============================================================

# ---- Stage 1: dependencies ----
FROM node:20-alpine AS deps
# Prisma needs OpenSSL on Alpine
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci || npm install

# ---- Stage 2: build ----
FROM node:20-alpine AS builder
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Build-time DB url (real one is provided at runtime)
ENV DATABASE_URL="file:/app/data/prod.db"
ENV NEXT_TELEMETRY_DISABLED=1
# Produce the standalone server output (used by this image's runtime stage).
ENV DOCKER_BUILD=1
RUN npx prisma generate && npx next build

# ---- Stage 3: runtime ----
FROM node:20-alpine AS runner
RUN apk add --no-cache libc6-compat openssl
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

# Standalone server output
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Prisma + seed toolchain: schema, migrations, generated client, engines, CLI,
# tsx, and the TS source the seed/init scripts import (config/rbac, lib/prisma…).
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/src ./src
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/node_modules/@prisma ./node_modules/@prisma
COPY --from=builder /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder /app/node_modules/tsx ./node_modules/tsx
COPY --from=builder /app/node_modules/.bin/tsx ./node_modules/.bin/tsx
COPY --from=builder /app/node_modules/.bin/prisma ./node_modules/.bin/prisma
COPY --from=builder /app/node_modules/bcryptjs ./node_modules/bcryptjs
COPY --from=builder /app/node_modules/otplib ./node_modules/otplib
COPY --from=builder /app/node_modules/@otplib ./node_modules/@otplib

# Entrypoint (waits for DB, runs migrations, first-run seed if empty, then starts)
COPY --chown=nextjs:nodejs docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

# Uploads dir — mount as a volume (the database is a separate Postgres service)
RUN mkdir -p /app/public/uploads && chown -R nextjs:nodejs /app/public/uploads

USER nextjs
EXPOSE 3000

ENTRYPOINT ["./docker-entrypoint.sh"]
CMD ["node", "server.js"]
