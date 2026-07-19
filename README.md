# 🛍️ OmniRetail ERP — Omnichannel Retail ERP + POS + E-commerce

A complete, **production-quality, self-hosted retail management platform** that unifies an
**E-commerce storefront**, a **Point-of-Sale (POS) terminal**, and a full **ERP back-office**
on a single shared database with real-time sync.

> Think **Shopify + Odoo + Zoho Inventory + POS + ERP** — completely free, PostgreSQL-based,
> and built as a university final-year project.

Designed with a **glassmorphism SaaS UI** (Linear / Stripe / Apple Vision Pro feel) — dark-first
with a soft light mode, fully responsive and mobile-friendly.

---

## ✨ Features

### Three surfaces, one database
- **E-commerce Storefront** — homepage, product listing, categories, search, filters, wishlist,
  cart, checkout, customer account, order history & tracking, reviews, related/featured/best-sellers.
- **POS Terminal** — product search, barcode-ready, cart, discounts, tax, multi-payment
  (Cash / Easypaisa / JazzCash / COD / Bank), receipt printing, **instant inventory deduction**.
- **Admin / ERP** — dashboard, inventory, accounting, CRM, AI, analytics, reports & more.

### Modules
| Area | Capabilities |
|---|---|
| **Dashboard** | Today/weekly/monthly sales, revenue, expenses, profit, orders, low-stock, top sellers, charts |
| **Products** | Full CRUD, duplicate, bulk export, images, SKU, barcode, tags, status |
| **Categories** | Nested categories |
| **Inventory** | Stock tracking, adjustments, valuation, low-stock alerts, reorder levels, movements |
| **Customers** | Profiles, purchase history, loyalty points, membership tiers, segments |
| **Suppliers** | Info, ledgers, purchase orders, payment tracking |
| **Orders** | Online + POS orders, status workflow, fulfillment |
| **Invoicing** | Sales/Purchase/Tax invoices, PDF export & print |
| **Accounting** | P&L, Balance Sheet, Cash Flow, Chart of Accounts, ledgers |
| **Expenses** | Rent, salaries, utilities, marketing, misc |
| **CRM & Loyalty** | Segments, tiers, reward points, campaigns |
| **AI Assistant** | OpenRouter (free models) — restocking, insights, NL queries, chat widget |
| **Analytics** | Revenue/profit/customer/product trends with daily/weekly/monthly/yearly filters |
| **Reports** | Sales/inventory/customer/supplier/expense → PDF / Excel / CSV |
| **WhatsApp** | UltraMsg integration, templates, message log |
| **Purchase Orders** | Full workflow: PO → Goods Received → Inventory Update → Invoice → Supplier Ledger → Journal → Pay |
| **Ledgers** | Customer & supplier ledgers, journal entries, **trial balance** |
| **Returns** | Returns, refunds & exchanges (auto-restock on completion) |
| **Multi-branch** | Branches & warehouses + **stock transfer** between branches |
| **Users & Roles** | Staff management + **RBAC permission editor** (customizable per role) |
| **Notifications** | Low stock, orders, payments, system |
| **Audit Logs** | Login, product, inventory, sales & permission activity |
| **Settings** | Business info, tax, currency, invoice, payment methods, WhatsApp, OpenRouter, 2FA UI, change password |

### Catalog extras
- **Bulk CSV import** + export · **image upload** to local storage · product **view** with live **QR code & barcode**
- Inventory: **stock transfer**, **audit/movement log**, **fast / slow / dead stock** reports

### Security & RBAC
8 roles with **customizable permissions**: Super Admin, Business Owner, Manager, Accountant,
Cashier, Inventory Staff, Customer Support, Customer. Auth via **NextAuth** (credentials),
session management, forgot/reset password, 2FA UI.

---

## 🧰 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, ShadCN-style glass components |
| Backend | Next.js API Routes, TypeScript, service layer |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | NextAuth (JWT sessions) |
| Storage | Local file storage |
| AI | OpenRouter API (free models only) |
| Charts | Recharts |
| PDF | Print-to-PDF (jsPDF/PDFMake compatible) |
| Excel/CSV | SheetJS (xlsx) |
| QR / Barcode | qrcode / JsBarcode |
| Notifications | Sonner toasts |
| WhatsApp | UltraMsg |

---

## 🚀 Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env       # then edit secrets

# 3. Set up database (generate client, create tables, seed demo data)
npm run setup
#   ↳ equivalent to: prisma generate && prisma db push && tsx prisma/seed.ts

# 4. Run the dev server
npm run dev
```

Open **http://localhost:3000**.

### 🔑 Demo accounts (password: `password123`)
| Role | Email |
|---|---|
| Super Admin | `admin@omniretail.pk` |
| Business Owner | `owner@omniretail.pk` |
| Manager | `manager@omniretail.pk` |
| Accountant | `accountant@omniretail.pk` |
| Cashier | `cashier@omniretail.pk` |
| Inventory Staff | `inventory@omniretail.pk` |
| Customer Support | `support@omniretail.pk` |
| Customer | `customer@omniretail.pk` |

---

## 🐳 Docker — one-command deployment

Docker Compose runs the app + a PostgreSQL service together (one command).
Migrations and first-boot seeding happen automatically via the entrypoint.

```bash
# Build and start (http://localhost:3000)
docker compose up -d --build

# View logs
docker compose logs -f

# Stop
docker compose down
```

Set production secrets before deploying (e.g. in a `.env` next to `docker-compose.yml`):

```ini
NEXTAUTH_SECRET="run: openssl rand -base64 32"
NEXTAUTH_URL="https://your-domain.com"
# optional integrations
OPENROUTER_API_KEY=""
Ultra_Instance=""
WA_Ultra_token=""
SMTP_HOST=""  # ...
```

**Persistence:** the PostgreSQL data and uploaded images live on named Docker volumes
(`omniretail-data`, `omniretail-uploads`), so data survives container restarts and rebuilds.
The image uses Next.js **standalone** output for a small footprint and a non-root user.

---

## ▲ Deploy to Vercel (important for admin/portal login)

The admin/staff portal login relies on the NextAuth session — set these **Environment
Variables** in your Vercel Project → Settings → Environment Variables (all environments):

```ini
DATABASE_URL="postgresql://…"           # a hosted Postgres (Neon, Supabase, Vercel Postgres…)
NEXTAUTH_SECRET="<openssl rand -base64 32>"   # REQUIRED — must be set, and the SAME across deploys
NEXTAUTH_URL="https://your-app.vercel.app"    # your exact deployed URL (https)
```

Then set the **Build Command** to seed/migrate the database on deploy:

```
npm run vercel-build      # = prisma generate && prisma migrate deploy && prisma/init.ts (seed-if-empty) && next build
```

Why this matters:
- **`NEXTAUTH_SECRET` missing/mismatched** is the #1 cause of "logs in but bounces back to
  /login" — the session token can't be verified. Set it once and keep it stable.
- **`NEXTAUTH_URL`** must match your live HTTPS domain so the secure session cookie is used.
- **Empty database** → login with correct credentials still fails (no users). `vercel-build`
  runs migrations + seeds the demo accounts automatically.

The auth gate for `/admin` is enforced in a **Node server component** (`app/admin/layout.tsx`
via `getServerSession`), so it works reliably on serverless — the Edge middleware is only for
security headers and is intentionally non-blocking.

After deploy, sign in at `/login` (staff → `/admin`, customers → `/account`):
`admin@omniretail.pk` / `password123`.

---

## 🗂️ Project Structure

```
prisma/
  schema.prisma         # full data model (50+ entities)
  seed.ts               # realistic demo data
src/
  app/
    (root)/             # landing page
    login, register, forgot-password
    shop/               # storefront (listing + product detail)
    cart, checkout, account
    admin/              # ERP back-office (sidebar + topbar shell)
      page.tsx          # dashboard
      products, pos, inventory, customers, orders, suppliers,
      expenses, accounting, invoices, categories, crm, analytics,
      ai, reports, whatsapp, returns, branches, notifications,
      audit, settings
    api/                # REST route handlers (RBAC-guarded)
  components/
    glass/              # GlassCard, GlassButton, GlassInput, GlassModal, GlassNavbar
    admin/              # app shell, sidebar, topbar, data-table, stat-card
    charts/             # Recharts wrappers
    storefront/         # product card, store navbar
    ui/                 # primitives (Badge, Skeleton, EmptyState…)
  server/services/      # business logic (dashboard, inventory, pos, ai, whatsapp, analytics)
  lib/                  # prisma, auth, api helpers, pdf, export, utils
  config/               # rbac, nav
  hooks/                # use-cart, use-api
docs/                   # architecture diagram + install guide
```

---

## 🎨 Glassmorphism Design System

3 strict, tokenized glass levels (CSS vars + Tailwind):

| Level | Blur | Use |
|---|---|---|
| **Glass 1** | ~10px | background panels / sections |
| **Glass 2** | ~16px | cards, feature blocks, tables |
| **Glass 3** | ~22px | modals, dialogs, dropdowns |

- Violet accent on a navy/midnight base, decorative gradient blobs.
- Near-white text (`#F9FAFB`) + muted gray (`#A1A1AA`), subtle white-opacity borders.
- Mobile-first, reduced blur on small screens, ≥44px tap targets, subtle 200–300ms motion.

---

## 🔌 Integrations

### OpenRouter AI (free models only)
Set in `.env`:
```
OPENROUTER_API_KEY="sk-or-..."
OPENROUTER_MODEL="meta-llama/llama-3.3-70b-instruct:free"
```
Without a key, the AI assistant uses an **offline rule-based fallback** so the module is always demoable.

### UltraMsg WhatsApp
```
WA_Provider="ultramsg"
Ultra_Instance="instanceXXXX"
WA_Ultra_token="your-token"
```
Without credentials, messages are **queued/logged** (demo mode).

---

## 📦 NPM Scripts

| Script | Description |
|---|---|
| `npm run dev` | Start dev server |
| `npm run build` | Production build (generates Prisma client) |
| `npm run start` | Start production server |
| `npm run setup` | Generate client + push schema + seed |
| `npm run db:seed` | Re-seed demo data |
| `npm run db:reset` | Reset & re-seed database |
| `npm test` | Run unit tests (node:test via tsx) |

---

## 🛡️ Security & Robustness

- **RBAC** with 8 roles + customizable permissions, enforced on every API route.
- **Server-side route protection** via `middleware.ts` for `/admin/*`.
- **Real TOTP 2FA** — enforced at login (challenge required when enabled).
- **Rate limiting** on register / forgot-password / reset-password.
- **Stock oversell guard** — checkout validates availability before deducting.
- **Double-entry accounting** — sales & expenses auto-post to a balanced general ledger.
- **Env validation** warns on weak/missing secrets at startup.
- **CI** (`.github/workflows/ci.yml`): install → migrate → seed → test → build.

---

## 🤖 AI Sales Agent ("Aria")

Beyond the admin **AI Business Analyst**, the storefront has **Aria** — a professional AI salesperson:

- **Floating chat widget** on the shop (bottom-right) with **gift modes** (girlfriend, boyfriend, wife,
  husband, friend, parent, kid, colleague, self) that tune tone & product picks.
- **Stock-aware** — only recommends in-stock products at live prices; never invents items.
- **Customer-potential aware** — tailors value vs. premium upsell using the customer's tier/history.
- **Conversation memory** — remembers the last 10 messages (persisted per session/phone).
- **Order capture** — builds a draft order from the chat; the customer confirms name/phone/payment,
  then a real order is created (server-side prices, stock guard).
- **WhatsApp agent** — customers can chat & order over WhatsApp.
  - Inbound webhook: point UltraMsg to `/api/whatsapp/webhook?token=<WA_WEBHOOK_TOKEN>`.
  - Test without a live account via the **WhatsApp Simulator** in Admin → WhatsApp.
- Works with or without an API key (rich LLM when `OPENROUTER_API_KEY` is set; smart rule-based
  fallback otherwise). Rate-limited to control cost/abuse.

## 💱 Multi-Currency

Prices are stored once in **PKR** (base). Customers pick their display currency from the storefront
navbar (PKR, USD, EUR, GBP, AED, SAR). Admins enable currencies and set display rates in
**Settings → Multi-Currency**. Conversion is display-only; orders & accounting stay in PKR.

## ⚡ Real-Time (SSE)

Staff dashboards receive **live push** via Server-Sent Events (`/api/events`): new orders, payments,
POS sales, and low-stock alerts pop as toasts and auto-refresh the relevant data — no polling lag,
no extra server/port (proxy-friendly, self-hosted). Falls back gracefully; SWR polling remains as backup.

## 💳 Payment Webhooks

`POST /api/payments/webhook` accepts gateway callbacks (Easypaisa/JazzCash/bank). It is:
- **HMAC-SHA256 verified** (set `PAYMENT_WEBHOOK_SECRET`; sign the raw body, send as `x-payment-signature`)
- **Idempotent** (duplicate PAID callbacks are no-ops)
- On success: marks order paid → confirmed, settles the customer ledger, posts a Dr Cash / Cr A/R
  journal entry, and broadcasts a real-time notification.

Admins can also record/simulate payments from the order detail (**Mark Paid**).

## 🧪 Testing

```bash
npm test               # unit tests (utils, rate-limit, currency) — 9 passing
npm run test:e2e       # Playwright smoke tests — 6 passing
#   first time: npx playwright install --with-deps chromium
```

---

## 📧 Email (SMTP)

Transactional emails (password reset, order confirmation) send via SMTP when configured,
and fall back to console logging in demo mode.

```ini
SMTP_HOST="smtp.gmail.com"
SMTP_PORT="587"
SMTP_USER="you@gmail.com"
SMTP_PASS="app-password"
SMTP_FROM="OmniRetail <no-reply@omniretail.pk>"
```

---

## 🗺️ Future Work / Roadmap

These are optional scale/infra refinements, intentionally left as documented future work
for a self-hosted final-year project:

- ~~Redis-backed rate limiting~~ ✅ done (optional via `REDIS_URL`, in-memory fallback)
- ~~End-to-end browser tests (Playwright)~~ ✅ done (`npm run test:e2e`)
- ~~Multi-currency~~ ✅ done (PKR base + configurable display currencies/rates, storefront switcher)
- ~~Real-time push (SSE)~~ ✅ done (`/api/events` SSE stream → live admin toasts + auto-revalidation)
- ~~Payment gateway webhooks~~ ✅ done (`/api/payments/webhook`, HMAC-verified, idempotent)
- **S3-compatible object storage** for uploads (currently local filesystem)
- **Background job queue** for bulk WhatsApp/email campaigns
- **Docker Compose** one-command deployment

---

## 📄 License
MIT — free for educational and commercial use.

Built as a final-year university project. See `docs/INSTALL.md` and `docs/ARCHITECTURE.md`.
