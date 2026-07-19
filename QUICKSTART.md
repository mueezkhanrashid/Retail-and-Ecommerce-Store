# ⚡ OmniRetail ERP — Quick Start

A self-hosted **Omnichannel Retail ERP + POS + E-commerce** platform.
Storefront + POS terminal + full Admin/ERP, one PostgreSQL database, real-time data sharing.

> **TL;DR:** create a Postgres DB → `npm install` → `cp .env.example .env` (set `DATABASE_URL`) → `npm run setup` → `npm run dev` → open http://localhost:3000

---

## 1. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| **Node.js** | **18.18+ or 20+** (LTS recommended) | `node -v` |
| **npm** | 9+ | ships with Node |
| **PostgreSQL** | **14+** | local, Docker, or a managed service (Neon, Supabase, RDS…) |
| (optional) **Docker** | 24+ | for one-command deployment (bundles Postgres) |

The app uses **PostgreSQL**. Create an empty database and put its connection string in
`DATABASE_URL` — **all tables are created automatically on first run**. Example to create one locally:

```bash
createdb omniretail                       # or: psql -c "CREATE DATABASE omniretail;"
# DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/omniretail?schema=public"
```

---

## 2. Run locally (recommended for first try)

```bash
# 1) Install dependencies (~1–2 min)
npm install

# 2) Create your environment file, then set DATABASE_URL to your Postgres DB
cp .env.example .env
#    Edit .env → DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DBNAME?schema=public"
#    For anything public, also set a strong NEXTAUTH_SECRET (see step 5).

# 3) Create all tables + seed demo data (first run only)
npm run setup

# 4) Start the development server
npm run dev
```

Open **http://localhost:3000**.

### Production-style run (auto-creates tables on first boot)

```bash
npm run build      # compiles + generates Prisma client
npm run start:prod # migrate deploy → seed-if-empty → start server on :3000
```

> `npm run start:prod` is idempotent: it creates any missing tables and seeds base data
> **only when the database is empty**, so restarts and redeploys never wipe live data.

---

## 3. 🔑 Demo accounts (password: `password123`)

| Role | Email |
|---|---|
| Super Admin | `admin@omniretail.pk` |
| Business Owner | `owner@omniretail.pk` |
| Manager | `manager@omniretail.pk` |
| Accountant | `accountant@omniretail.pk` |
| Cashier | `cashier@omniretail.pk` |
| Inventory Staff | `inventory@omniretail.pk` |
| Customer Support | `support@omniretail.pk` |
| Customer (storefront) | `customer@omniretail.pk` |

Key surfaces after login:
- **Storefront:** `/shop`, `/cart`, `/checkout`, `/account`, `/track`
- **POS terminal:** `/pos` (login as cashier/manager/admin)
- **Admin/ERP:** `/admin` (dashboard, products, inventory, orders, returns, invoices, accounting, CRM, AI, reports, settings…)

---

## 4. 🐳 Run with Docker (one command)

The whole stack runs in a single container; migrations + first-boot seeding are automatic.

```bash
docker compose up -d --build      # → http://localhost:3000
docker compose logs -f            # watch logs
docker compose down               # stop
```

Data persists in named volumes (`omniretail-data`, `omniretail-uploads`).

---

## 5. Configuration (`.env`)

Everything has a safe local default; integrations degrade gracefully when unset.

```ini
# Database (PostgreSQL) — enter YOUR credentials; the DB must exist (empty is fine)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/omniretail?schema=public"

# Auth — REQUIRED for production. Generate with: openssl rand -base64 32
NEXTAUTH_SECRET="change-me-in-production"
NEXTAUTH_URL="http://localhost:3000"

# Optional — AI assistant (OpenRouter, FREE models only). Empty = offline rule-based fallback.
OPENROUTER_API_KEY=""

# Optional — WhatsApp (UltraMsg). Empty = messages queue in demo mode.
WA_Provider="ultramsg"
Ultra_Instance=""
WA_Ultra_token=""

# Optional — Email (SMTP). Empty = emails log to console.
SMTP_HOST=""
SMTP_PORT="587"
SMTP_USER=""
SMTP_PASS=""
```

> **Money note:** all amounts are stored as integer **minor units (paisa)** in `BigInt`
> columns (base currency **PKR**), so large balances never overflow.

---

## 6. NPM scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start dev server (hot reload) |
| `npm run build` | Production build (also generates Prisma client) |
| `npm run start` | Start the production server |
| `npm run setup` | `prisma generate` + `prisma migrate deploy` + seed demo data |
| `npm run db:seed` | Re-seed demo data |
| `npm run db:reset` | Drop, re-migrate and re-seed the database |
| `npm test` | Unit tests (20, `node:test` via tsx) |
| `npm run test:e2e` | Playwright smoke tests (installs Chromium with `npm run test:e2e:install`) |

---

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| `Could not find a production build` | Run `npm run build` before `npm run start`. |
| `@prisma/client did not initialize` | Run `npx prisma generate` (or `npm run setup`). |
| Port 3000 already in use | Stop the other process, or run `npx next dev -p 3001`. |
| Want a clean database | `npm run db:reset` (re-migrates + re-seeds). |
| E2E tests can't launch a browser | `npm run test:e2e:install` first. |

---

For the full feature list, architecture, design system, and integration docs, see **`README.md`**
and the **`docs/`** folder (architecture, install guide, security audit, PDFs).
