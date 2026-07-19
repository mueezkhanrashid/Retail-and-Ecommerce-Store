# 📥 Installation Guide — OmniRetail ERP

This guide walks you through installing and running the system from scratch.

---

## 1. Prerequisites

| Requirement | Version |
|---|---|
| Node.js | 18.18+ or 20+ (recommended) |
| npm | 9+ |
| OS | Windows, macOS, or Linux |

Check your versions:
```bash
node --version
npm --version
```

---

## 2. Get the code

```bash
# from the project root containing package.json
cd erp
```

---

## 3. Install dependencies

```bash
npm install
```

This installs Next.js, Prisma, NextAuth, Recharts, SheetJS, qrcode, JsBarcode and all other packages.

---

## 4. Configure environment variables

Copy the example file and edit it:

```bash
cp .env.example .env
```

Open `.env` and set, at minimum:

```ini
# Database (SQLite — no server needed)
DATABASE_URL="file:./dev.db"

# NextAuth — generate a strong secret
NEXTAUTH_SECRET="run: openssl rand -base64 32"
NEXTAUTH_URL="http://localhost:3000"

# OpenRouter AI (optional — free models only)
OPENROUTER_API_KEY=""
OPENROUTER_MODEL="meta-llama/llama-3.3-70b-instruct:free"

# UltraMsg WhatsApp (optional)
WA_Provider="ultramsg"
Ultra_Instance=""
WA_Ultra_token=""
```

> The AI and WhatsApp modules **work without credentials** (offline fallback / queued mode),
> so you can run the whole project immediately.

Generate a secret quickly:
```bash
# macOS / Linux
openssl rand -base64 32
# Windows PowerShell
[Convert]::ToBase64String((1..32 | % {Get-Random -Max 256}))
```

---

## 5. Set up the database

One command does everything (generate Prisma client → create tables → seed demo data):

```bash
npm run setup
```

Or run the steps individually:
```bash
npx prisma generate     # generate the typed client
npx prisma db push      # create SQLite tables from schema
npm run db:seed         # insert realistic demo data
```

You should see output ending with the demo login credentials.

---

## 6. Run the app

```bash
npm run dev
```

Visit **http://localhost:3000**.

- Storefront: `/shop`
- Admin dashboard: `/admin` (login first)
- POS terminal: `/admin/pos`

### Demo logins (password: `password123`)
- `admin@omniretail.pk` — full access
- `owner@omniretail.pk` — analytics & reports
- `cashier@omniretail.pk` — POS only
- `customer@omniretail.pk` — storefront account

---

## 7. Production build

```bash
npm run build
npm run start
```

For a persistent production database, keep `DATABASE_URL="file:./prod.db"` (or any path) and run
`npx prisma migrate deploy` if you switch to migrations.

---

## 8. Useful commands

| Command | What it does |
|---|---|
| `npm run db:reset` | Drop, recreate and re-seed the database |
| `npm run db:seed` | Re-seed demo data only |
| `npx prisma studio` | Visual database browser at localhost:5555 |

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `PrismaClient is unable to run` | Run `npx prisma generate` |
| Login fails | Run `npm run db:seed` to create users |
| Port 3000 in use | `npm run dev -- -p 3001` |
| Styles look unstyled in preview | External fonts/images are blocked in sandboxed previews; run locally in a browser for full fidelity |
| AI returns "offline mode" | Add `OPENROUTER_API_KEY` to `.env` |
| WhatsApp shows "queued" | Add `Ultra_Instance` and `WA_Ultra_token` to `.env` |
| Emails log to console | Add `SMTP_*` vars to `.env` |

---

## 10. Docker deployment (recommended for production)

Prerequisite: Docker + Docker Compose installed.

```bash
docker compose up -d --build      # build image + start, runs migrations + seed automatically
# → http://localhost:3000
docker compose logs -f            # follow logs
docker compose down               # stop (data persists in volumes)
```

What happens on first boot (via `docker-entrypoint.sh`):
1. `prisma migrate deploy` creates the schema on the volume-backed SQLite DB.
2. The seed runs **once** (guarded by `/app/data/.seeded`); subsequent restarts skip it.
3. The Next.js standalone server starts on port 3000.

Data persists in named volumes:
- `omniretail-data` → SQLite database (`/app/data/prod.db`)
- `omniretail-uploads` → uploaded product images (`/app/public/uploads`)

To re-seed from scratch: `docker compose down -v` (removes volumes) then `docker compose up -d`.

Remember to set a strong `NEXTAUTH_SECRET` (and `NEXTAUTH_URL`) before exposing publicly.

---

You're ready to go! 🎉
