# Changelog

All notable changes to OmniRetail ERP. Newest first.

## [2.36.0] — 🧾 Dedicated invoice & PO detail routes + live KPI counts + full test/security pass

### Added
- **Invoice detail route** `/admin/invoices/[id]` — full-page view: hero (copyable
  number, status badge, type, source order/receipt, Download PDF), line-items table
  with per-line pricing + subtotal/discount/tax/total, "Billed To" card (links to the
  customer profile) and a details card. New `GET /api/invoices/[id]` endpoint (auth-guarded).
- **Purchase-order detail route** `/admin/purchase-orders/[id]` — full-page view: hero
  with a numbered lifecycle timeline (Draft→Ordered→Receiving→Received→Paid) and all
  contextual actions (Edit draft, Confirm & send, Approve/Reject, Receive goods with the
  GRN + landed-cost modal, Record payment), items table (ordered/received/cost/total),
  Goods-Received (GRN) history, supplier card (cross-link) and progress card. The
  `GET /api/purchase-orders/[id]` now includes `receipts` for GRN history.
- Invoices & purchase-orders lists now route to these detail pages on row click; the
  PO list keeps only the "New PO" create modal and gained a KPI strip
  (awaiting-approval, to-receive, open value).

### Changed
- **Referrals** summary tiles folded into the `PageHeader` KPI strip (live stats from
  `/api/referrals`), removing leftover `text-gradient` / `text-amber-400`.
- Remaining hardcoded `text-gradient` money figures (POS totals, bundle price) → solid
  indigo `text-primary`; hardcoded `text-amber-400` → semantic `text-warning`
  (purchasing, supplier return panel & scorecard).

### Fixed
- Reviews "Open questions" KPI now correctly reads `answers.length` (was checking a
  non-existent `answer` field).

### Verified (this release)
- `tsc --noEmit` 0 errors · clean `next build` "Compiled successfully" (3 new detail
  routes registered).
- **87/87 unit tests pass** (incl. referential-integrity + warehouse checks).
- Live E2E: order/invoice/PO drill-downs + cross-links across 33 admin pages,
  **0 console errors**.
- **Security probe:** all protected APIs (incl. new `/api/invoices/[id]`) return
  **401 with no data leak** when unauthenticated.
- Data-flow integrity: 41/41 invoices → valid orders, PO items → valid products,
  orders → valid customers.

---

## [2.35.0] — 🗂️ Dedicated order route + detail-page redesigns + full KPI rollout

### Added
- **Dedicated order detail route** `/admin/orders/[id]` — a full-page view replacing
  the drawer: hero (order number + copy, status/payment badges, Mark-Paid + Invoice
  PDF actions), large `OrderTimeline`, an itemised table with per-line pricing +
  subtotal/discount/tax/shipping/total, manual-payment proof review, split
  `FulfillmentPanel`, customer & payment/shipping cards, gift/delivery notes, and a
  status control. Orders list now routes here on row click (drawer removed).
- **Shared `OrderTimeline`** component (`src/components/admin/order-timeline.tsx`,
  `md`/`lg` sizes) reused by the detail route.
- **Redesigned customer detail** (`/admin/customers/[id]`) — hero banner (avatar,
  tier badges, contact), 4-card KPI strip (spent / orders / points / credit),
  clickable purchase history (links to order route), refined credit & notes panels.
- **Redesigned supplier detail** (`/admin/suppliers/[id]`) — matching hero + 3-card
  KPI strip (outstanding / POs / open POs), PO list, returns panel, ledger table.
- **KPI stat strips** added to Coupons, Gift Cards, Rewards, Expenses and Reviews;
  **header icons** rolled out to every remaining admin page (CRM, Accounting,
  Ledgers, WhatsApp, Notifications, Categories, Branches, Audit, Warehouse, …).

### Changed
- Detail pages restyled from legacy glass cards to the flat light-admin surface
  (hairline borders, muted headers) for consistency with the rest of the console.
- Gift Cards summary tiles folded into the `PageHeader` strip (removed leftover
  `text-gradient`).

---

## [2.34.0] — 🧭 Page-by-page admin detailing: KPI headers, order timeline, unified light tables

### Added
- **Enhanced `PageHeader`** (`src/components/admin/app-shell.tsx`) — now supports an
  indigo **icon tile** and an inline **KPI stat strip** (2–4 chips: icon + label +
  toned value), giving every list page a dashboard-grade header at a glance.
- **Order status timeline** in the Orders detail drawer — a visual
  Placed → Confirmed → Processing → Shipped → Delivered stepper (filled/active/pending
  states in indigo, dedicated cancelled/returned banner).
- **Rich KPI headers** rolled out to Orders (open, awaiting payment, gross value),
  Customers (VIP, loyalty points, credit outstanding), Products (active, low-stock,
  catalog value), Invoices (paid, overdue, outstanding), Suppliers (payable, POs),
  Inventory & Analytics (icons).
- **Client-side search** added to Products, Invoices and Suppliers list pages.
- **Admin route page-transition** — content fades/rises on every navigation
  (`.page-transition`, keyed by pathname; respects reduced-motion).

### Changed
- **Segmented tab bars** across Inventory, Analytics (range + section tabs),
  Accounting and Ledgers rebuilt as crisp bordered pill groups with a solid-indigo
  active state (replaced washed-out `bg-primary/20` + dark-only `hover:bg-white/10`).
- **Light-admin white-alpha remap** — `border-white/*`, `bg-white/*`, `ring-white/*`,
  `divide-white/*` inside `#main-content` now map to the hairline border / subtle
  muted surface tokens, so every custom (non-DataTable) table & panel renders
  correctly on white (sidebar navy untouched). Custom `thead` rows get a tinted header.

### Fixed
- **Killed remaining teal/green leftovers**: emerald coupon banner (Orders), emerald
  chips in Bundles/Referrals/Reviews, emerald accents in Fulfillment panel & Supplier
  scorecard → semantic `success`. Analytics chart series, RFM segment colors and the
  retention heatmap recolored from teal/emerald to the unified **indigo palette**.

---

## [2.33.0] — ✦ Unified indigo brand, elite UI/UX, AI redesign & motion

### Unified brand
- Introduced a single **indigo (#4F46E5) accent** shared across the storefront,
  admin and AI — one cohesive, premium brand (buttons, links, prices, active
  states, focus rings, cart/wishlist badges, chart palette).

### Storefront — top-class redesign
- **Hero** reimagined: indigo season pill, refined type scale, a floating price
  chip, gentle art float, social-proof ratings row.
- **Product cards** refined: smooth image zoom, refined tags (−% / Featured),
  a scaling wishlist heart, rating row, indigo hover + shadow lift, brand-accent
  "Add to cart".
- **Category cards** with lift + arrow-in-circle indigo hover; new **testimonials**
  section; polished newsletter.
- **Scroll-reveal animations** on sections & cards (`useReveal` / Intersection
  Observer, staggered, respects prefers-reduced-motion) + premium button press
  micro-interactions.
- Product detail: indigo price & CTA.

### AI (Aria) — full redesign
- Premium **indigo-gradient header** with live status, refined **launcher pill**
  ("Ask Aria") with an attention pulse, elegant message bubbles with an assistant
  avatar, polished product-recommendation cards, **quick-prompt suggestions**, and
  smooth pop-in / message-in animations.

### Admin — refined
- Cleaner, more premium **sidebar**: indigo brand tile, subtle group labels,
  refined active state (indigo bar + icon + dot), smoother hovers.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: storefront, AI, cart, admin &
  POS — **14/14 pass, 0 console errors**. No teal/green anywhere.

## [2.32.0] — 💠 Admin redesign: premium light theme, indigo accent, POS + print polish

### Redesigned — Admin portal (premium, sellable, minimal)
- **Removed the teal/green entirely.** New app palette is a clean **neutral light
  base with a single restrained indigo accent (#4F46E5)** — a professional SaaS
  look (Linear/Notion/Stripe family). Applies to admin, loading screens, toasts.
- **Default theme switched to light** + `<html>` forced light bg so there is **no
  dark/green flash** while the theme hydrates.
- **Flat premium cards** on light: crisp white surfaces, hairline borders, soft
  shadows (glassmorphism/blur removed on light for a sharper, faster feel).
- **Charts recolored** — sales line, bars and the category donut now use the
  indigo-led professional palette; grid + tooltips fixed for light.
- Flat indigo buttons (no animated gradient sheen), solid-ink headings.

### Improved — POS
- **Consistent product tiles** — uniform `object-contain` imagery on a light
  panel, hairline card, "N left" badge, name + indigo price, hover "Add to cart".
- Cleaner cart & totals on the light theme (hairline dividers, readable surfaces).

### Faster — printing / confirmations
- **`qrcode` is now lazy-loaded** (dynamic import) so it no longer bloats the
  bundle and only loads when a document is printed.
- Print delays reduced (250–300ms → 80ms) for snappier receipts/invoices.
- POS **"Print receipt" now shows a loading state** so the action feels instant
  and responsive instead of frozen.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: admin pages + full POS sale &
  print flow + storefront — **0 console errors**. No teal/green anywhere.

## [2.31.0] — 🧾 Admin POS redesign + polish pass

### Improved — Admin POS (retail-grade rebuild)
- **Category filter chips** above the product grid (All + every category) for
  fast browsing.
- **Cleaner product tiles** — white image panel, "N in stock / OUT" badge,
  hover "Add to cart", one-line name + price.
- **Refined cart** ("Current Sale") — item count, product thumbnails per line,
  "Rs X × qty = total" line math, quantity steppers, remove; plus **Hold sale /
  resume held sales** and a **Clear** action.
- **Better payment flow** — amount-due card, method selector, **quick-cash
  buttons** (Exact / Rs 500 / 1,000 / 2,000 / 5,000), live **change** (or
  "short by" warning), and a polished **sale-complete receipt** with print.
- Responsive layout fix so the cart panel always fits (`minmax(0,1fr)` grid +
  380/420px cart).
- Verified end-to-end: add → charge → payment → complete sale → receipt.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: 15 admin pages + 10 storefront
  pages + full POS sale flow — **0 console errors**. Storefront design & all
  features intact.

## [2.30.0] — 🧭 Storefront polish: brands, product-image fit, PDP gallery, switchers

### Fixed / Improved (storefront)
- **Brands page rebuilt** in the monochrome system: large cards (16:9 cover +
  info row), and the "N products · N sold" stats are now clearly legible (was
  invisible due to leftover dark-theme colours). Clean hairline borders + arrow.
- **Brand store page** now leads with a **big editorial banner** — dark hero with
  logo, "Official store", name, description and Products / Sold / Rating stats +
  a large feature image — followed by a filterable, sorted product grid.
- **Product images now fit their cards perfectly** — every product photo was
  trimmed, squared and flattened onto the exact panel colour, and cards switched
  to `object-cover` on a square panel, so there are **no empty gaps or panel
  mismatch** anywhere (cards, hero, brand covers, gallery).
- **Product-detail gallery resized** — capped, sticky, with a side thumbnail
  rail so the image no longer dominates the page; restyled to the monochrome
  system (was oversized + using old dark surfaces).
- **Currency & Language switchers restored to the header** — visible in the
  top bar on desktop (English ▾ / PKR ▾) and in the mobile menu; verified the
  currency switch live-updates prices ($, €, etc.).
- Layout/UX polish: consistent `st-container`, breadcrumbs, spacing and hairline
  structure across brands, brand store, shop and product pages.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: 14/14 checks pass incl. brand
  banner, legible stats, currency switch, PDP gallery, AI assistant — **0 console
  errors**. All prior features preserved; admin untouched.

## [2.29.0] — ⬛ Storefront redesign: clean, minimal, monochrome editorial

### Redesigned — clean minimal storefront (customer-facing only; admin untouched)
- Replaced the previous colourful storefront theme with a **disciplined monochrome
  editorial design system** — black / white / grey only, **no accent colour**,
  **sharp/structured** corners, typography-led with generous whitespace. Refined,
  timeless, professional (Apple / editorial feel).
- New scoped `.storefront` token set (`--ink`, `--muted`, `--faint`, `--line`,
  `--panel`, 4px radius) + `st-*` utilities (buttons, inputs, cards, kicker/title,
  animated underline links, dot nav). Includes an override layer that maps all
  shared app primitives (glass surfaces, gradient buttons, primary tints) to the
  monochrome system so preserved widgets stay on-brand.
- **Header**: single clean row — wordmark, centered nav, minimal icon actions,
  a thin announcement bar and a slide-down search (no cluttered mega-search).
- **Home**: editorial split hero (large headline + kicker + product on a grey
  panel with hairline dividers), a hairline trust row, a bordered category grid,
  spacious product sections, a full-width black "editor's pick" banner, and an
  understated underline-style newsletter.
- **Product card**: image on a soft 4:5 panel, discreet wishlist + add-to-cart on
  hover, category kicker · name · price. No badge clutter.
- **Shop**: minimal sidebar (text filters, price range, in-stock toggle),
  underline search + sort, 3-up grid.
- **Footer**: clean multi-column with hairline dividers.
- **All existing features preserved & restyled** — AI assistant (Aria), cart
  drawer, search, compare, wishlist, reviews, Q&A, frequently-bought, bundles,
  currency switcher.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: 15/15 storefront pages + AI +
  cart drawer + reviews/FBT — **0 console errors**. Homepage DOMContentLoaded
  ~156ms. Admin portal unchanged.

## [2.28.0] — 🖼️ Storefront polish v2: real product imagery, refined hero/cards, faster

### Fixed / Polished
- **Real product images**: replaced the random `picsum.photos` stock photos
  (the cause of the "awful" look *and* the lag) with clean, on-white studio
  product shots for the demo catalogue, saved locally in `public/products/`.
  Product PNGs are processed to transparent backgrounds so they sit directly on
  any colored panel; the rest use crisp transparent SVG line-art placeholders.
- **Hero redesigned** to match Nextmerce: the main product image now bleeds
  directly onto the light-blue panel (no white card-in-card), larger with a soft
  drop shadow, price + strike-through + Shop Now. The two side banners now render
  the product image directly on the colored panel bleeding to the edge (no inner
  white card).
- **Product cards refined**: image on a soft-white rounded panel, hover reveals a
  quick-action toolbar + full-width Add-to-cart bar, star rating, name, and a
  blue price with strike-through compare price — cleaner, closer to the reference.
- **Performance**: local optimized images (AVIF/WebP via next/image) + no
  external image round-trips → homepage TTFB ~17ms, DOMContentLoaded ~140ms,
  full load ~1.3s (previously slow/laggy from 20+ external random photos).
- Enabled trusted local SVG rendering through next/image (`dangerouslyAllowSVG`
  with a locked-down CSP).

### Verified
- `tsc` 0 · `next build` 0 warnings. Live sweep: 15/15 storefront pages + AI
  assistant + cart drawer + reviews/Q&A/frequently-bought all pass, **0 console
  errors**. Admin portal untouched.

## [2.27.0] — 🎨 Complete storefront redesign (Nextmerce-inspired, clean & light)

### Redesigned — entire customer storefront
- Rebuilt the whole customer-facing storefront from scratch in a clean, light,
  white-card e-commerce style with a signature **blue accent (#3C50E0)**,
  inspired by the Nextmerce reference — a total visual overhaul from the old
  dark-glass theme.
- **New scoped `.storefront` theme** (globals.css): self-contained light design
  tokens + utilities (`nm-btn`, `nm-card`, `nm-container`, `nm-input`, etc.) that
  render identically regardless of the app's dark/light toggle, and cleanly map
  the shared glass/gradient primitives to the flat blue look so every inner page
  matches without a rewrite. **Admin/ERP portal is untouched.**
- **New navbar**: thin top bar (free-delivery notice · phone · currency · sign
  in), main header with logo + a large search bar with an "All Categories"
  dropdown + Account/Wishlist/Cart (with live count & subtotal), and a primary
  nav-links row with a "Hot deals" pill.
- **New homepage**: hero slider (dot nav) + stacked promo cards, trust-badge
  strip, "Browse by Category" circular icons, New Arrivals & Best Sellers product
  grids, promo banners, a live countdown section, testimonials, and a blue
  newsletter CTA.
- **New product card**: white card, product on a light panel, hover reveals
  quick-view/wishlist/compare + slide-up "Add to cart", discount %/Featured/
  low-stock badges, star rating, and price with strike-through compare price.
- **Redesigned inner pages**: shop (light sidebar filters + sort bar), product
  detail, cart (progress bar + order summary), wishlist, checkout, track, brands,
  faq, account & sub-pages, and the auth pages (login/register/forgot/reset/
  verify) — all in the new light theme.
- **New footer**: light multi-column footer with contact info + payment badges.
- **All existing features preserved & restyled** to the new theme (nothing
  removed): the AI shopping assistant (Aria) — restyled with a blue header + gift
  modes + product cards + draft-order flow — plus the cart drawer, search modal,
  compare tray, social-proof toasts, back-to-top, free-shipping bar, recently-
  viewed, picked-for-you, brand strip, product gallery, customer reviews,
  Q&A, frequently-bought-together and bundle upsells. Added a comprehensive
  `.storefront` widget-override layer so every fixed/portal widget reads
  correctly on the light theme.

### Verified
- `tsc` 0 · `next build` 0 warnings. Live Playwright sweep: home, shop, product
  detail, cart, wishlist, track, faq, compare, brands, all auth pages, customer
  account — **17/17 pass, 0 console errors**. Confirmed customer→/account renders
  the new light theme while staff→/admin keeps the (unchanged) dark portal.

## [2.26.0] — 🧾 PO edit + approval workflow · landed-cost & FIFO costing · supplier returns / debit notes

### Added — Purchase-order edit & approval workflow
- **Edit** a DRAFT purchase order's lines (quantities, unit costs) before it's
  confirmed; totals recompute on save.
- **Spend-threshold approval gate**: confirming a DRAFT whose total is at/above a
  configurable threshold (`po_approval_threshold` setting, default Rs 300,000 in
  seed) routes it to **PENDING_APPROVAL** instead of ORDERED — no supplier email
  is sent until a manager **Approves**. **Reject** returns it to DRAFT for
  revision. New `purchasing.approve` permission (Managers/Owners/Admins).
- Services: `updatePurchaseOrderLines`, `requestConfirmPurchaseOrder`,
  `approvePurchaseOrder`, `rejectPurchaseOrder`, `get/setApprovalThreshold`.

### Added — Landed cost & FIFO inventory costing
- Goods receipts now capture **freight / duty / other charges**, which are
  **capitalised into inventory and allocated across the received lines by value**
  so each unit's landed cost is accurate (largest-remainder rounding).
- New **FIFO costing engine** (`src/server/services/costing.ts`): every receipt
  creates an `InventoryLayer` at landed unit cost; sales consume the **oldest
  layers first** so COGS reflects true cost, and each product's **weighted-avg
  landed cost** (`Product.avgCost`) is maintained. `estimateCogs` is now
  FIFO-costed.
- New models: `InventoryLayer`; `GoodsReceipt` gains `freight/duty/otherCharges/
  goodsValue`; `GoodsReceiptItem` gains `landedUnitCost`.

### Added — Supplier returns / debit notes
- Return defective or excess **received** goods to a supplier from the supplier
  detail page: reduces stock, credits the inventory cost back (at FIFO landed
  cost), and raises a **debit note (DN-####)** that debits the supplier ledger
  and posts a journal (Dr A/P, Cr Inventory).
- New models `SupplierReturn` + `SupplierReturnItem`, `POST/GET /api/supplier-returns`,
  `createSupplierReturn` service, `SupplierReturnPanel` UI, `purchasing.return`
  permission.

### Hardened
- GRN numbers, purchase-invoice numbers, journal references and debit-note
  numbers are now derived from the current maximum (collision-proof even if a
  record was deleted) — fixes potential unique-constraint clashes.

### Verified
- `tsc` 0 · `next build` 0 warnings / 67 pages · **87 unit + 16 + 51 dataflow**
  tests pass (19 new: PO approval/edit, FIFO/landed-cost math, supplier returns).
- Full live A-to-Z sweep: 33 admin pages, 12 storefront, 7 account pages, new
  feature flows (edit→approve, landed-cost receipt, debit note) — all pass with
  **0 console errors, 0 server errors**. Security re-audited: all admin/new APIs
  deny anonymous (401/403), RBAC blocks customers, headers + injection safe.

## [2.25.0] — 📦 Goods-receipt (GRN) partial receipts · supplier scorecard · auto reorder digest · A-to-Z audit

### Added — Goods Receipt Note (GRN) / partial receipts
- Purchase orders can now be received **line-by-line across multiple deliveries**.
  Each receipt records exactly how many units of each line arrived, supporting
  **short deliveries** (fewer than ordered) and **over-deliveries** (more than
  ordered).
- New `GoodsReceipt` + `GoodsReceiptItem` models (migration `..._goods_receipt_grn`).
  A PO can have many GRNs; `PurchaseOrderItem.received` accumulates across them.
- PO status now transitions **ORDERED → PARTIAL → RECEIVED** based on cumulative
  received quantity. Each receipt posts its own purchase invoice, supplier-ledger
  credit and journal entry (Dr Inventory / Cr A/P) for the *received* value only.
- New **"Receive Goods" modal** on the Purchase Orders page: shows Ordered /
  Already-received / Outstanding per line, pre-fills outstanding qty, flags
  over-deliveries, and lists previous receipts (GRN history). "Receive more"
  action for partially-received POs.
- Service: `receivePurchaseOrderPartial()`, `getPoReceivingState()`;
  `receivePurchaseOrder()` now a convenience wrapper that receives all outstanding.

### Added — Supplier performance scorecard
- New `getSupplierScorecards()` service + `/api/suppliers/scorecard` API + a
  scorecard table on the **Suppliers** page. Per-supplier KPIs: **on-time %**,
  **fill-rate %**, **avg lead days**, **price trend** (recent vs. earlier receipt
  costs), **total spend**, PO counts, and a composite **health rating** (0-100 =
  50% on-time · 35% fill-rate · 15% price stability) to guide the *preferred
  supplier* choice.

### Added — Auto-scheduled reorder digest
- New `sendReorderDigest()` service + `reorderDigestEmail()` template: a branded
  low-stock / reorder summary emailed to the purchasing team (recipient resolves
  from `purchasing_email` → `business_email` → first admin/owner).
- Cron-ready script `npm run reorder:digest` (`scripts/reorder-digest.ts`) plus a
  **"Email digest now"** button in Analytics → Inventory Demand, and a manual
  trigger API `POST /api/purchase-orders/reorder-digest`. Demo-mode logs to
  console without SMTP.

### Verified — A-to-Z audit (functional + security)
- `tsc` 0 errors · `next build` 0 warnings / 67 pages · **87 unit + 16 + 32
  dataflow** tests pass (16 new tests for GRN partial/short/over receipts,
  scorecard and digest).
- Live Playwright sweep: **25/25** storefront+account pages, **33/33** admin
  pages, dynamic detail routes (customer/supplier/order/product), POS + analytics
  + accounting workflows — all pass with **0 console errors** and **0 unexpected
  server errors**.
- **Security audit (36/36 effective):** every admin API denies anonymous access
  (401/403), RBAC blocks a customer from `/admin`, security headers present
  (X-Frame-Options, nosniff, Referrer-Policy), SQL/XSS/path-traversal probes are
  safe (no 500s), wrong-password login rejected, payment webhook enforces HMAC
  signature. Fixed a data-unwrap bug in the GRN receiving modal found during QA.

## [2.24.0] — ✨ Premium brand identity (new logo, app icon & OG) · full-site QA sweep

### Added — Brand identity
- **Brand-new premium logo mark**: an "omni-ring" (the O of *Omni*) with a
  motion dot, wrapping an integrated shopping bag — in the signature emerald →
  cyan brand gradient. Replaces the generic shopping-bag icon everywhere.
- New reusable **`<BrandMark>`** component (`src/components/brand-mark.tsx`),
  inline SVG with per-instance gradient ids, used in the **storefront navbar,
  admin sidebar and footer** for perfectly crisp, consistent branding.
- **Redesigned app icon / favicon** (`public/icon.svg`) — a polished rounded
  app-icon plate with glow, sheen and the new mark; now matches the emerald/navy
  theme (the old icon was an off-brand violet/cyan).
- **New horizontal logo/wordmark** (`public/logo.svg`) — mark + "OmniRetail"
  wordmark (gradient *Retail*) + "OMNICHANNEL COMMERCE" tagline.
- **Regenerated social share image** (`public/og.png`, 1200×630) to match the new
  identity, with the mark, wordmark and value-prop copy.
- Wordmark now renders "Omni**Retail**" with a gradient accent on *Retail* in the
  navbar and footer.

### Verified — Full-site QA
- `tsc --noEmit`: **0 errors**. `next build`: **Compiled successfully**, 67 pages,
  **0 warnings**.
- Unit tests: **87 passed**. Dataflow integration: **16 + 16 passed**.
- Live Playwright sweep (production server): storefront (home, shop, product
  detail, track, compare, brands, cart, wishlist, sorted shop, faq, checkout),
  **14 admin routes**, customer account + sub-routes (wallet, loyalty, returns,
  referrals, credit, insights), and API health — all pass with **0 console
  errors**. Admin-only APIs correctly return 403 to unauthorised requests.

## [2.23.0] — 🏷️ Preferred supplier on products (PO auto-grouping) · email PO to supplier

### Added — Preferred supplier + PO auto-grouping
- Products now have a **Preferred Supplier** field (product add/edit form). Used
  to intelligently route restocking.
- In **Reorder Suggestions**, a new **"Auto-draft by preferred supplier"** action
  groups the selected products by each one's preferred supplier and creates **one
  DRAFT purchase order per supplier** in a single click (products without a
  preferred supplier are listed as "skipped"). The single-supplier "Draft one PO"
  option remains. New `autodraftByPreferredSupplier` service + `groupBySupplier`
  mode on `/api/purchase-orders/autodraft`. Seed now assigns preferred suppliers.

### Added — Email the confirmed PO to the supplier
- Confirming a DRAFT purchase order now **emails a professional, itemised PO** to
  the supplier's address (subject "Purchase Order PO-XXX — OmniRetail") — sent via
  SMTP when configured, otherwise logged in demo mode. New `purchaseOrderEmail`
  template; the confirm response reports whether the supplier was emailed.

## [2.22.0] — 🧾 PO auto-drafting from reorder suggestions · customer "Wrapped" insights

### Added — Purchase-order auto-drafting
- From the **Reorder Suggestions** table (Analytics → Inventory Demand), select
  products (with editable quantities), pick a supplier, and **auto-draft a
  purchase order** in one click. Unit costs are re-derived from the DB (never
  trusted from the client); the PO is saved as **DRAFT** for review.
- Purchase Orders page now has a **Confirm** action to move a DRAFT → ORDERED
  (and cancel). New `autodraftPurchaseOrder` service + `/api/purchase-orders/autodraft`
  and a `confirm`/`cancel` PATCH action. `createPurchaseOrder` gained a `status`
  option (DRAFT vs ORDERED).

### Added — Customer "Wrapped" / insights
- A shareable, Spotify-Wrapped-style **year-in-review** for each logged-in
  customer at **/account/insights**: total spent, orders & items, money saved,
  favourite category, busiest month, shopper ranking, #1 purchase, membership,
  and a light-hearted "shopping personality" (Big Spender, Deal Hunter, …).
  New `customer-insights` service + `/api/account/insights`, linked from the
  account home. Gracefully shows an empty state before the first order.

## [2.21.0] — 📦 Inventory demand forecasting · RFM segments · real P&L statement · seasonal forecast

### Added — Inventory demand forecasting (Analytics → Inventory Demand)
- Measures each product's **sales velocity** (units/day over the last 30 days),
  projects demand across the supplier **lead time**, and flags products that will
  dip below their reorder level — with a **suggested reorder quantity** (to a
  21-day cover target), **days-of-cover**, and an urgency badge
  (critical/soon/ok). Plus KPI cards (needs-reorder, critical, est. reorder cost)
  and a "fastest movers" panel.

### Added — RFM customer segmentation (Analytics → Segments)
- Scores every purchasing customer 1–5 on **Recency, Frequency, Monetary** (by
  quintile) and maps them to actionable segments — **Champions, Loyal,
  New/Promising, Needs Attention, At Risk, Hibernating, Lost** — with a
  revenue-share breakdown, a plain-English legend, and a top-customers table
  (segment, spend, orders, recency, RFM score).

### Added — Real Profit & Loss statement (Accounting)
- A proper, **period-scoped P&L** (This Month / Last Month / Last 30 Days / This
  Year / All Time) where **COGS is computed from the actual cost of every unit
  sold** (online + POS) — not an estimate. Shows gross sales → discounts → net
  sales → COGS → gross profit (with margin %) → itemised operating expenses →
  net profit, a **vs-previous-period delta**, margins, units sold, tax collected,
  and a PDF export.

### Changed — Seasonal sales forecast
- The revenue forecast now performs **multiplicative seasonal decomposition**:
  when ≥13 months of history exist it computes monthly seasonal indices (e.g.
  Eid/holiday spikes) and applies them on top of the linear trend, surfacing the
  detected **peak month**. With less history it cleanly falls back to plain OLS.

## [2.20.0] — 📈 Sales forecasting · customer cohorts · product performance · team activity feed

### Added — Advanced analytics (new tabs on Admin → Analytics)
- **Sales forecast** — a real **linear-regression projection** of the next 3
  months from 12 months of combined online + POS revenue, with a shaded
  confidence band (±1.5σ), a 3-month moving-average line, and KPI cards
  (projected next month, trend %, projected 3-month total).
- **Customer cohorts** — a **retention heatmap** grouping customers by first-order
  month and showing the % who re-ordered in each following month (deeper green =
  stronger retention), plus a **new-vs-returning** trend chart.
- **Product performance** — revenue-by-category donut, **dead/slow-stock** list,
  and a **top-products table** with units, revenue, estimated **margin & margin %**,
  and revenue share.
- New `advanced-analytics` service + `/api/analytics/advanced` endpoint. Added a
  `ForecastChart` (regression line + band). 4 unit tests for the regression math.

### Added — Staff activity feed
- A live **Team Activity** feed on the admin dashboard (from the audit log):
  scannable, icon-coded recent staff actions with actor, role and relative time,
  a "today" count, and a link to the full audit log. Refreshes every 20s and
  hides gracefully for staff without `audit.read`. New `/api/activity` endpoint.

## [2.19.0] — ⚖️ Product comparison · notification preferences · "Buy again" · a11y duplicate-fix

### Added — Product comparison
- **Compare products side-by-side.** A "Compare" toggle on every product card,
  a floating **compare tray** (up to 4 items, remove/clear, cross-tab synced via
  `use-compare` localStorage hook), and a **/compare** page with a spec table
  (price, rating, brand, category, availability, weight, dimensions, tags) plus
  add-to-cart per column. New `/api/shop/compare?ids=` batch endpoint (order-preserved).

### Added — Notification preferences
- Customers can toggle **Email / SMS / WhatsApp** order updates and an optional
  **promotions** opt-in from the account page (optimistic save, per-channel).
  New `notifyEmail`/`notifySms`/`notifyWhatsapp`/`marketingOptIn` on Customer +
  `/api/account/preferences` (GET/PATCH).

### Added — "Buy it again"
- A quick **repeat-purchase strip** at the top of the account home, built from
  the customer's past order items (unique, most-recent first) with one-tap
  add-to-cart. Reuses the compare endpoint for live product cards.

### Fixed — Accessibility (duplicate skip-link/landmark)
- Removed a duplicate skip-to-content link and duplicate `#main-content` id that
  the previous release introduced on `StoreShell` pages. The skip link now lives
  once in the root layout; `StoreShell` keeps the single `<main id="main-content">`,
  and the StoreNavbar-direct pages (account, cart, checkout, track…) each get one
  focusable `#main-content` target. Verified exactly one of each per page.

## [2.18.0] — 🚚 Address book · gift & delivery options · accessibility · low-stock urgency

### Added — Saved address book
- Customers can now save **multiple delivery addresses** (Home/Office…) with a
  **default**, managed on the account page (add / edit / set-default / delete).
  New `Address` model + `/api/account/addresses` (+ `[id]`) routes. Deleting the
  default automatically promotes the next address.
- **Checkout** shows a saved-address picker for signed-in customers (default
  pre-selected, one-tap fill) plus a "+ New address" option.

### Added — Delivery instructions & gift option at checkout
- New **delivery instructions** field ("leave at door", "call before delivery")
  and a **"This is a gift"** toggle with an optional gift message. Stored on the
  order (`deliveryInstructions`, `isGift`, `giftMessage`), shown to staff in the
  admin order modal, and printed on the customer e-slip (gift note highlighted).

### Added — Accessibility
- A **skip-to-content link** (visible on keyboard focus) and a focusable
  `#main-content` landmark on both the storefront and the admin shell — faster,
  screen-reader/keyboard-friendly navigation.

### Added — Low-stock urgency
- Product cards now show an **"Only N left"** badge when stock is low (≤5),
  driven by a new `stockLeft` field on the shop API — a gentle conversion nudge.

## [2.17.0] — 💳 Store credit (buy now, pay later) · manual-payment proof flow · pro invoice · bulk actions

### Added — Store credit (buy now, pay later)
- Admin grants a **per-customer credit limit** (customer detail → Store Credit card).
  Customers with a limit see a **"Buy on Credit"** option at checkout; the order's
  amount is added to their outstanding balance (blocked if it exceeds available credit).
- New **customer credit dashboard** (`/account/credit`): limit / outstanding /
  available with a usage bar, a **pay-toward-balance** form (Easypaisa/JazzCash/Bank
  with account details + screenshot upload), and payment history. A compact summary
  card also appears on the account home.
- Customers pay **little by little**: submit installments (with proof → *awaiting
  confirmation*) OR admins record/confirm/reject them. Confirming reduces the
  balance and writes a customer-ledger credit entry; over-payments are capped at 0.
- New `CreditPayment` model, `creditLimit`/`creditBalance` on Customer, and the
  `credit` service + `/api/account/credit` and `/api/customers/[id]/credit` routes.

### Added — Manual payment (Easypaisa / JazzCash / Bank) with proof
- At checkout, picking Easypaisa/JazzCash/Bank shows the **store's account number
  + holder name** (configured in Settings, exposed via `/api/payment-accounts`),
  a copy button, step-by-step instructions, and a **payment-screenshot upload**.
- Such orders are placed as **AWAITING_CONFIRMATION**; the customer's order shows
  an "awaiting confirmation" banner and the tracking timeline waits. The admin sees
  the uploaded proof in the order modal and can **Confirm** (→ PAID + CONFIRMED, order
  enters the normal tracking flow) or **Reject**. Added `paymentProof`/`paymentRef`
  on Order and a customer-facing `/api/payment-proof/upload` endpoint.
- Settings gained a **Payment Accounts** card (Easypaisa/JazzCash/Bank number + name).

### Changed — Invoice redesign (classic professional)
- The tax invoice (`downloadInvoicePDF`) is now a **formal, corporate, monochrome
  navy** document: letterhead with address, prominent "TAX INVOICE" title, INVOICE
  TO / FROM boxes, ruled navy-header line-items table, totals block with a navy
  "Total Due" bar, **signature lines**, a faint diagonal watermark, and QR verify.
  The order e-slip was aligned to the same formal shell.

### Added — Bulk actions (Orders & Customers)
- Orders table: multi-select → bulk set status (Confirm/Processing/Shipped/Delivered).
- Customers table: multi-select → bulk set segment (VIP/Wholesale/Regular); a new
  "Credit" column shows outstanding balances at a glance.

## [2.16.0] — ✨ UI/UX refinements · CSV update-existing mode · bulk product actions

### Added
- **CSV import — "Update existing (by SKU)" mode**: the import modal now lets you
  choose *Add new products* or *Update existing by SKU*. In update mode, rows whose
  SKU matches an existing product **update** its price/cost/category and **set** its
  stock to the given quantity; unknown SKUs are still created. The result toast and
  API now report `created / updated / failed`.
- **Bulk actions on the Products table**: a new multi-select checkbox column (with
  select-all) reveals a bulk toolbar to **Export**, **Activate**, set to **Draft**,
  or **Archive** the selected products at once (new `/api/products/bulk` route;
  "Archive" is a safe soft-delete so order history never breaks FK constraints).
  The `DataTable` component gained reusable `selectable` / `bulkBar` support.

### Refined (UI/UX)
- **Product detail page**: added a "Product details" panel (brand, category, SKU,
  weight, dimensions, availability + tag chips) that fills the previously empty
  right column and balances the layout while answering common spec questions.
- **Data table**: selected rows are highlighted; header/checkboxes use theme
  tokens; consistent hover treatment.

## [2.15.0] — 📥 Guided CSV bulk import · responsive layout & content-sizing fixes

### Added — bulk product import (CSV)
- **New guided "Import CSV" experience** on Products. Replaces the old fragile
  `line.split(",")` importer with a proper, dependency-free **RFC-4180 parser**
  (`src/lib/csv.ts`) that correctly handles quoted fields with embedded commas,
  escaped quotes, CRLF/LF, and a UTF-8 BOM.
- **In-app guide**: the upload step explains exactly which columns are needed
  (`name` + `price` required; `cost`, `stock`, `category`, `sku`, `barcode`
  optional), how prices are entered (rupees, commas OK, no "Rs"), and how to quote
  values containing commas — plus a **one-click template download** with sample rows.
- **Review-before-import step**: parsed rows are shown in an **editable table**,
  invalid rows are highlighted (e.g. missing/NaN price) and skipped, header
  aliases are auto-mapped (Product/Title→name, Sale Price/MRP→price, Qty→stock…),
  unknown columns are ignored, and prices like `"Rs 1,499.00"` are coerced.
- The `/api/products/import` route now **auto-creates categories by name**
  (cached, case-insensitive) and passes through SKU/barcode (auto-generated when
  blank). CSV **export** now uses import-compatible headers so exports round-trip.
- Added 6 CSV unit tests (parser, header mapping, validation, round-trip).

### Fixed — responsive layout & content sizing
- **Dashboard stat cards no longer overflow on mobile**: large money values
  (`Rs 11,163,158`…) were clipped by the fixed `text-2xl`. Values are now
  responsive (`text-xl` → `sm:text-2xl`), shrink-safe and wrap; labels truncate;
  the icon shrinks on small screens; card padding is tighter on mobile.
- **Data table** header now uses the theme `--card` token (was a hard-coded dark
  HSL that clashed with the new palette) and keeps its horizontal-scroll on
  narrow screens.

## [2.14.0] — 🤖 AI/agent fixes · Amazon-style hero banner · loading UX · sidebar & perf polish

### Fixed (AI)
- **AI Business Assistant no longer wrongly says "add an API key"** when a key IS
  configured. Root cause: the shared OpenRouter completion **stopped the
  model-fallback chain on the first non-404/400 error** — and free models very
  commonly return **429 (rate-limited)** / **402 (needs credit)**, so the
  assistant (which sends a larger prompt) fell straight to the offline text that
  told users to add a key they already had. `chatComplete` now walks the whole
  fallback list on 404/400/402/429/5xx/timeout and only stops on a real
  **401/403 auth failure**; added a 30 s timeout + more current free-model slugs.
- When a live call still fails, the assistant now **surfaces the real reason**
  (key rejected / rate-limited / needs credit / timeout) instead of the
  misleading "add key" message — and always appends a useful offline snapshot.
  Verified: with an invalid key it returns "⚠️ …key was rejected (401)…", not
  "Add an OPENROUTER_API_KEY".

### Fixed / Added (Agent — "insertion showing error")
- The agent can now **CREATE/INSERT records**: added `create_product`,
  `create_customer`, `create_category`, `create_supplier` tools (plus the
  existing `record_expense`), each proposed as a confirmation card and executed
  only on approval, with RBAC re-checked and audit-logged.
- The **offline rule-based path also understands create intents** (e.g. "add a
  product Wireless Mouse price 1499 stock 40 category Accessories", "add customer
  Ali Khan phone …") so insertion works even when OpenRouter is rate-limiting.
- The agent now surfaces a short honest note (rate-limited/credit/etc.) when a
  key is present but the model call failed, instead of a generic reply.

### Added (Storefront)
- **Amazon/Daraz-style full-width hero banner** (`HeroBanner`) that auto-rotates
  every **10 seconds** through a **mix of trending, featured & deal** products —
  big product image, headline, rating, price, corner badge, side arrows, dots and
  a 10 s progress bar (pauses on hover, respects reduced-motion). Replaces the
  small hero card. Removed the now-unused `HeroCarousel`.

### Added (UX — "feels stuck after clicking")
- **Global top progress bar** (`RouteProgress`, Amazon/YouTube-style) that starts
  on every route navigation and every `apiPost` call and finishes when the new
  route/data arrives — so an operation that takes a few seconds always shows
  activity instead of looking frozen. Login now shows a "Signing you in…" state
  through the whole redirect.

### Changed (layout & performance)
- **Sidebar width reduced** `w-72 → w-64` (content padding `lg:pl-72 → lg:pl-64`)
  for a tighter, more spacious content area.

## [2.13.0] — 🎨 Premium redesign: emerald/navy theme + Inter/Manrope fonts + industry POS receipt + performance

### Changed (theme & typography)
- **Complete premium color system** across light & dark. Dark: background `#020617`,
  cards `#0F172A`, elevated `#1E293B`, primary emerald `#10B981`, accent `#34D399`,
  cyan `#22D3EE`, borders `#334155`, text `#F8FAFC`/`#94A3B8`. Light: background
  `#F8FAFC`, cards `#FFFFFF`, primary emerald `#059669`, teal `#14B8A6`, borders
  `#E2E8F0`, input `#F1F5F9`, text `#111827`/`#64748B`. POS status colors: paid
  `#16A34A`, pending `#F59E0B`, warning `#EA580C`, error `#DC2626`, info `#2563EB`.
- **Fonts**: headings now **Manrope**, body **Inter** (via `next/font/google`);
  removed Geist. Sidebar is a solid navy surface (`#0F172A` / dark `#020617`).
- **Removed every violet accent** (buttons, gradients, charts, PDFs, emails,
  manifest, theme-color) — replaced with the emerald/cyan/teal palette.

### Added
- **Industry-level POS receipt** (`downloadPOSReceipt`): 80mm thermal layout with
  emerald logo mark, Manrope store name, tabular line items, bold TOTAL, PAID chip,
  QR verify code, and print-optimized `@page` sizing. The POS "Print Receipt" action
  now produces this receipt.

### Performance
- Fixed the **"very very slow and laggy"** feel: disabled the redundant 15 s global
  SWR poll (the SSE realtime provider already revalidates on events), raised the SWR
  deduping window, enabled `keepPreviousData`. Lightened decorative `.blob` blur,
  added CSS `contain`, and disabled blob animation on mobile / reduced-motion.

## [2.12.4] — 🔐 Definitive Vercel fix: admin/portal auth gate moved to Node server layout

### Fixed (works-local-fails-on-deploy)
- The `/admin` login redirect loop that only happened **after deploying** (Vercel)
  is fixed by moving the **authoritative auth gate into a Node server component**
  — `app/admin/layout.tsx` now checks `getServerSession(authOptions)` and
  redirects if not staff. `getServerSession` reads the session cookie reliably on
  any host, unlike Edge `getToken`, whose `__Secure-` cookie / secret / URL
  handling can silently fail on serverless and bounce valid sessions to `/login`.
- The **Edge middleware is now non-blocking**: it only adds security headers and
  redirects a *positively-identified customer* away from `/admin`. It never
  redirects to `/login` on a failed token read (that was the loop) — the server
  layout is the real gate.
- Removed the client-side redirect in `AppShell` (the server layout already
  guaranteed a staff session) to eliminate any hydration-window flicker/bounce.
- Added a **README "Deploy to Vercel"** section: `NEXTAUTH_SECRET` (required, stable),
  `NEXTAUTH_URL` (your https domain), and Build Command `npm run vercel-build`
  (migrates + seeds) — the three things that cause "logs in but bounces" if unset.

### Verified
- 11/11 deep auth live checks: unauth /admin→/login; admin/owner/manager/cashier
  login→/admin, **reload stays**, **deep-link /admin/orders stays**, dashboard
  renders; customer→/account and /admin→/account. tsc 0 · build 0 warnings ·
  74/74 unit + 21 dataflow · 0 console errors.

## [2.12.3] — 🔐 Fixed: staff/admin login redirect loop ("Welcome back" → back to login)

### Fixed (the real root cause)
- Staff could authenticate ("Welcome back") but were bounced back to `/login`
  instead of reaching `/admin`. **Cause:** the JWT stored the full `permissions`
  array (≈90+ keys for admins), bloating the encrypted session cookie to ~2.5KB+.
  With `__Secure-` prefixes/attributes on HTTPS (Vercel), that overflows the
  cookie limit and gets **chunked** — and the edge middleware (`withAuth`) can't
  reliably reassemble chunked cookies, so it sees no token and redirects to login.
- **Fix:** the JWT now stores only `role` + `id` + `branchId` (session cookie
  dropped **2544 → 427 bytes**, no chunking anywhere). Permissions are loaded
  fresh from the DB in the `session` callback (client) and in `requireAuth`
  (every API call), so authorization is unchanged and always up to date.
- Login redirect hardened: **polls the session** briefly after sign-in (handles
  serverless cookie propagation) then hard-navigates by role — staff → `/admin`,
  customers → `/account`.

### Verified
- Session cookie 427 B · admin/owner/cashier → `/admin` (dashboard renders,
  nav + stats visible), customer → `/account`, wrong password stays, direct
  `/admin` nav no longer bounces · tsc 0 · build 0 warnings · 74/74 unit + 21
  dataflow · 0 console errors.

## [2.12.2] — 🧹 Remove demo-login helper from the real login page + workspace cleanup

### Fixed
- The previous release moved the demo "OmniRetail Staff Portal" page (with
  pre-filled credential buttons) onto the real `/login` page as a "Try a demo
  account" helper. **That demo helper has now been fully removed** — `/login` is a
  single, clean, authentic sign-in form (no pre-filled credentials, no demo
  buttons). Login still works for both roles (staff → `/admin`, customers →
  `/account`) and `/staff` remains removed (404).

### Verified
- tsc 0 · build 0 warnings · 74/74 unit + 21 dataflow · 7/7 live login checks
  (no demo buttons, no Staff-Portal title, Back-to-store + Create-account links,
  /staff 404, admin→/admin, customer→/account), 0 console errors.

## [2.12.1] — 🔐 Login/portal access fix, removed /staff, PWA meta, polish

### 🔐 Fixed: staff/portal login ("Welcome back" then bounced to the portal)
- **Removed the separate `/staff` portal page** — sign-in is now unified on `/login`
  for both customers and staff (staff → `/admin`, customers → `/account`).
- Root cause of the redirect loop: after `signIn(redirect:false)` a client-side
  `router.push("/admin")` could **race the session cookie**, so the middleware saw
  no token and bounced back to the login/portal. Login now does a **hard
  navigation** (`window.location.assign`) after auth so the fresh cookie is sent
  on the next request — the admin area loads reliably (incl. Vercel/serverless).
- Login now treats a non-`ok` result as failure (not just `error`), and shows a
  one-tap **demo-accounts** helper (staff + customer).
- Middleware `signIn` page → `/login` (was `/staff`); admin shell & robots updated.

### 🌱 Fixed: login failing on a fresh deploy (e.g. Vercel) with correct credentials
- Added a **`vercel-build`** script (`prisma generate && migrate deploy && init
  (seed-if-empty) && next build`) so a new deployment auto-migrates and seeds the
  demo accounts — a common cause of "correct password but 401" (empty DB).
- `authorize()` now logs a **clear diagnostic** when the DB has no users or a DB
  error occurs, instead of a silent 401.

### 📱 Fixed: `apple-mobile-web-app-capable` deprecation warning
- Added the modern `<meta name="mobile-web-app-capable" content="yes">` (kept the
  apple tag for older iOS) — the Chrome console deprecation warning is gone.

### ➕ Register page
- Added a **"Back to store"** link on the sign-up page.

### ✅ Verification
- tsc 0 · build 0 warnings · 74/74 unit + 21 dataflow · **7/7 login/portal live
  checks** (admin→/admin, customer→/account, wrong pw stays, unauth /admin→/login,
  /staff 404, register back-link, modern meta) · **34 pages crawled, 0 console
  errors, 0 server 500s**, trial balance balanced.

## [2.12.0] — 🤖 Smarter sales AI, 🛠️ AI Assistant 404 fix, 📱 mobile UX, ⚙️ Redis/Upstash + sharp

### 🛠️ Fixed: AI Business Assistant "AI service error (404)"
- Root cause: the configured OpenRouter model slug (`meta-llama/llama-3.1-8b-instruct:free`)
  was deprecated → OpenRouter returns **404**, which the assistant surfaced as a raw error.
- `chatComplete` now tries the configured model then walks a **resilient fallback
  chain** of current valid free models (`llama-3.3-70b`, `gemini-2.0-flash-exp`,
  `deepseek-chat-v3`, `mistral-small-3.1`, `qwen-2.5-72b`) — a dead/404 slug is
  retried transparently. `askAI` now reuses `chatComplete` (no duplicate fetch) and
  falls back to the offline analyst only if the whole chain fails — never a raw 404.
- Default `ai_model` updated to `meta-llama/llama-3.3-70b-instruct:free` everywhere.

### 🤖 Smarter, more human sales AI (Aria)
- The assistant now **asks clarifying questions before pushing an order** (e.g.
  "a bag for my girlfriend" → "Great choice for her! What kind of bag…") instead
  of jumping straight to collecting details.
- It **shows the actual products with images** as inline cards in the chat (tap
  "Add" to build a draft order). Handles rejection ("I don't like these / show me
  something else") by pivoting to fresh ideas across different categories.
- Offline fallback upgraded with a shopper-term **synonym map** (headphones→audio,
  bag→accessories, shoes→footwear, phone→mobile…) so it recommends relevant items;
  the live LLM (with the 404 fixed) is sharper still. Product cards de-duplicated.

### 📱 Mobile UI/UX
- Rebuilt the storefront **mobile navbar**: language/currency switchers moved into
  the slide-down menu, keeping Search · Theme · Cart · Menu uncluttered and tappable.
- The mobile menu now lists all account areas (Rewards, Wallet, Refer & Earn) plus
  the language/currency switchers. Verified: no horizontal overflow on any page.

### ⚙️ Fixed: Redis rate-limiter crash + Upstash support + sharp
- `[rate-limit] Failed to init Redis: TypeError: Invalid URL` fixed — the limiter
  now **validates `REDIS_URL`** (only `redis://`/`rediss://`) and never throws on an
  empty/invalid value. Added first-class **Upstash Redis (REST)** support via
  `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (ideal for serverless);
  priority: Upstash → TCP Redis → in-memory, with a clear warning if a REST URL is
  pasted into `REDIS_URL` by mistake. `.env.example` documents both options.
- Added **`sharp`** to dependencies — removes the production Image-Optimization warning.

### ✅ Verification
- tsc 0 · build 0 warnings · **74/74** unit tests (added `ai-models` + `rate-limit`
  URL-validation) + 5 dataflow · live checks all green (assistant 200 & no raw 404,
  sales AI clarifies + shows image cards, Redis fallback/Upstash/bad-URL scenarios,
  mobile navbar + no overflow), **0 console errors**.

## [2.11.1] — 🐛 Fix: cross-platform build (Windows OG-image crash)

### Fixed
- **`next build` failed on Windows** (and any path containing spaces) with
  `Error occurred prerendering page "/opengraph-image"` → `TypeError: Invalid URL`
  from `@vercel/og`'s internal default-font loader (`fileURLToPath()`), thrown
  during static prerendering.
- Replaced the dynamic `@vercel/og` `opengraph-image.tsx` route with a
  **pre-rendered static `public/og.png`** (1200×630) referenced from the root
  `metadata.openGraph.images` / `twitter.images`. This removes the build-time
  `@vercel/og` dependency entirely, so the build is now fully portable across
  **Windows / Linux / macOS**. Verified: clean build (65/65 pages), `/og.png`
  serves 200, OG/Twitter meta tags present, no prerender errors.

## [2.11.0] — 📱 Installable PWA + offline cart, 🤝 referral / invite-a-friend program

### 📱 PWA / installable storefront with offline support
- **Service worker** (`public/sw.js`): network-first HTML with an **offline
  fallback**, stale-while-revalidate for static assets, network-first API GET
  caching (recently-viewed data survives offline). Never caches auth/mutations.
- New **`/offline`** fallback page (self-contained, reassures the cart is saved).
- `PwaManager` (in the store shell): registers the SW, shows an **"Install app"
  prompt** (`beforeinstallprompt`), and an **offline banner**. The cart is already
  `localStorage`-backed, so it persists fully offline.
- Layout metadata: `manifest`, `icons`, and `appleWebApp` (installable on iOS &
  Android). CSP already allowed `worker-src 'self' blob:`.

### 🤝 Referral / invite-a-friend program (tied to the wallet)
- New **`Referral`** model + `Customer.referralCode` / `referredById`.
  `server/services/referrals.ts`: `ensureReferralCode`, `applyReferralCode`
  (self-referral / already-referred / unknown-code guards), `qualifyReferral`
  (idempotent — rewards both parties once), `getReferralSummary`, plus a pure,
  unit-tested `referralEligibilityError`.
- **Both parties rewarded with store credit** when the referred friend places
  their first order: referee gets Rs 300, referrer gets Rs 500 (configurable via
  `referral_referee_reward` / `referral_referrer_reward` settings). Credits flow
  through the existing wallet ledger (`WalletTransaction` type `REFERRAL`).
- Registration accepts a referral code (auto-filled from `?ref=` invite links).
- Customer **`/account/referrals`**: share code/link (Web Share API + copy),
  stats (invited / rewarded / earned), invite list. Admin **`/admin/referrals`**:
  program overview + stats (under `crm.read`). Navbar "Refer & Earn" link.
- Wired `qualifyReferral` into `createOrder` (fires once, guarded by PENDING status).

### ✅ Verification
- tsc **0 errors** · build **0 warnings** · **70/70** unit tests (added
  `referrals.test.ts`) · live checks: SW registered, manifest + apple-web-app meta,
  cart persists offline, **offline fallback served** once SW controls the page,
  referral code + share UI, register-with-referral, **first order rewards both
  parties** (Rs 300 + Rs 500), idempotent (exactly 2 REFERRAL txns, no
  double-reward), self/dupe guards, admin overview. **0 real console errors**.
- DB integrity: trial balance BALANCED, wallet ledger consistent (0 mismatches),
  no negative wallets, Rs 800 referral credit issued & tracked.

## [2.10.0] — 🎁 Gift cards & wallet, 📊 loyalty dashboard, 🔔 back-in-stock alerts + deep audit

### 🎁 Gift cards & store-credit wallet
- New **`GiftCard`** + **`WalletTransaction`** models; `Customer.storeCredit` (paisa).
- `server/services/wallet.ts`: `creditWallet` / `debitWallet` (overdraft-guarded,
  running-balance ledger), `redeemGiftCard`, `generateGiftCardCode`.
- Customer **`/account/wallet`**: balance card, transaction history, redeem a
  gift-card code into the wallet. Admin **`/admin/gift-cards`**: issue cards
  (optional email delivery + expiry), enable/disable, outstanding-balance stats.
- **Store credit at checkout**: opt-in toggle applies wallet balance to the order
  total (server-authoritative, debits the wallet, marks `STORE_CREDIT` payment
  when fully covered). New `giftcards` RBAC module.

### 📊 Customer loyalty dashboard + rewards
- New **`Reward`** + **`RewardRedemption`** models; `server/services/rewards.ts`
  (`tierProgress`, `redeemReward`). Rewards: STORE_CREDIT (tops up wallet),
  DISCOUNT_PERCENT / FREE_SHIPPING (mints a personal single-use coupon).
- Customer **`/account/loyalty`**: tier + animated progress bar to next tier,
  points balance, redeemable rewards catalog (tier-gated), points history.
- Admin **`/admin/rewards`**: rewards CRUD. New `rewards` RBAC module.
- APIs: `/api/account/loyalty` (+`/redeem`), enforcing point balance & tier gates.

### 🔔 Back-in-stock notifications
- New **`StockNotification`** model. `server/services/stock-notify.ts`
  `processBackInStock` — notifies waiting subscribers (email + WhatsApp) when a
  product's total stock crosses 0 → positive; idempotent (notified flag).
- Auto-fires from `addStock` (PO receive, returns) and `adjustStock` (restock).
- Storefront `BackInStock` opt-in on out-of-stock product pages (customers 1-tap;
  guests enter email/phone). Public `/api/stock-notify` (rate-limited, deduped,
  guards against subscribing to in-stock items). `backInStockEmail` template.

### 🔍 Deep scan & fixes (full audit of dataflow, logic, security, routing)
- **FIXED**: `/api/inventory/adjust` ignored `branchId` (always adjusted the first
  branch) → now accepts & validates an optional `branchId`.
- **Refactor**: extracted shared `src/lib/image-upload.ts` (magic-byte sniff +
  save); `/api/upload` and `/api/reviews/upload` now share it (no duplication).
  Added `force-dynamic` to `/api/checkout`.
- **Audit results (all green)**: tsc 0 · build 0-warnings · 65/65 unit + 5 dataflow
  · 28 pages 0 console errors · 21/21 admin APIs 200 · 20/20 security (unauth 401,
  RBAC 403, IDOR/validation 422) · 9/9 DB-integrity (trial balance BALANCED, no
  negative stock/wallet/points, wallet ledger consistent, no orphans) · 7/7 combined
  coupon+store-credit checkout math · 0 server errors.

## [2.9.0] — ⭐ Reviews + Q&A with photos, 📦 split fulfillment, 🎟️ coupons

### ⭐ Verified-purchase reviews with photos + product Q&A
- Extended **`Review`** (isVerified, status PUBLISHED/PENDING/REJECTED, helpfulCount,
  orderId) + new **`ReviewImage`** model. New **`Question` + `Answer`** models.
- Verified-purchase detection: a review by a signed-in customer who has a
  delivered/shipped order for that product is auto-flagged **Verified** (green badge).
- Customer-facing **photo upload** (`/api/reviews/upload`, any signed-in user,
  magic-byte validated, saved to `/public/review-uploads`) — up to 5 photos per
  review with a lightbox viewer; **Helpful** votes.
- Product **Q&A**: ask questions, community/staff answers (staff answers badged),
  on a new storefront `ProductQA` component.
- Admin **Reviews & Q&A** page (`/admin/reviews`): moderation feed with
  publish/reject/delete, status filter, review photos & verified badges, Q&A tab.
  New `reviews` RBAC module (read/moderate) → Manager + Customer Support.
- Shared `src/lib/image-upload.ts` (magic-byte sniff + save) — `/api/upload` now
  reuses it; new customer-safe review upload path added.

### 📦 Split fulfillment / multi-branch shipments
- New **`Shipment` + `ShipmentItem`** models; `Order.fulfillmentStatus`
  (UNFULFILLED/PARTIAL/FULFILLED). One order → many shipments, each from a branch.
- `server/services/shipments.ts`: `getFulfillmentState` (per-item remaining qty),
  `createShipment` (over-ship guard), `updateShipmentStatus`, and
  `syncOrderFulfillment` (derives order status: PARTIAL → some shipped, FULFILLED
  + SHIPPED/DELIVERED when fully covered; never downgrades terminal states).
  Shipment status changes fire customer shipped/delivered notifications.
- APIs: `/api/orders/[id]/shipments` (GET state / POST create) and
  `/api/shipments/[id]` (PATCH status), gated by `orders.fulfill`.
- Admin **FulfillmentPanel** in the order modal: create shipments (pick items +
  quantities, branch, carrier, tracking), advance each shipment PENDING → SHIPPED
  → DELIVERED, live fulfillment badge.

### 🎟️ Discount coupons / promo-code engine
- New **`Coupon` + `CouponRedemption`** models (PERCENT / FIXED / FREE_SHIPPING),
  with min-subtotal, max-discount cap, total & per-customer usage limits, and a
  start/expiry window. `Order.couponCode`/`couponId`.
- `server/services/coupons.ts`: pure `computeCouponDiscount` (unit-tested) +
  `validateCoupon` (all rules) + `redeemCoupon`. Discounts are **server-side
  authoritative** — folded into `createOrder` (recomputes tax on the discounted
  subtotal, applies free shipping, records redemption, bumps usage).
- Public `/api/coupons/validate` (cart preview, rate-limited, per-customer aware);
  admin CRUD `/api/coupons` (+`/[id]`). New `coupons` RBAC module → Manager.
- Checkout: promo-code input with apply/remove, discount + free-shipping reflected
  in the order summary and review modal. Admin **Coupons** page (`/admin/coupons`).

### 🐛 Fixes / infra
- Seed FK cleanup extended (answer/question/reviewImage/shipmentItem/shipment/
  couponRedemption/coupon before parents). Seeds 4 demo coupons.
- Prisma money extension: added coupon.minSubtotal/maxDiscount + couponRedemption.amount.

### ✅ Verification
- tsc **0 errors**; clean build **0 warnings**; **61/61** unit tests (added
  `coupons.test.ts`) + **21/21** dataflow; **19/19** live Playwright checks
  (verified review, review photos & Q&A UI, coupon FREESHIP zeroes shipping,
  WELCOME10 %-off, split shipment PARTIAL→FULFILLED, over-ship 409, cashier
  coupons 403), **0 console errors**. Trial balance stays balanced; coupon usage +
  redemptions recorded correctly.

## [2.8.0] — 🎁 Product bundles & upsells, ↩️ customer returns flow, 🌐 Urdu storefront

### 🎁 Product bundles & related-item upsells
- New **`Bundle` + `BundleItem`** models (migration `bundles_and_customer_returns`).
  A bundle groups ≥2 products at an optional discounted price (0 = list total).
- **Admin → Bundles** (`/admin/bundles`): full CRUD with a product picker
  (per-item quantities), status (Active/Draft/Archived), featured flag, and a
  live savings preview. New `bundles` RBAC module (read/create/update/delete)
  granted to Manager & Inventory Staff.
- Public APIs: `/api/bundles` (+`/[id]`) for admin; the product API
  (`/api/shop/[slug]`) now returns:
  - **`frequentlyBoughtTogether`** — real co-purchase signal (products most
    often bought in the *same orders*), with a same-category best-seller fallback.
  - **`bundles`** — curated bundles that include the current product, with
    computed `listTotal` / `bundlePrice` / `savings` / `savingsPct`.
  - **`related`** — smarter "You may also like" (same category → best sellers).
- Storefront: upgraded **`FrequentlyBought`** (uses real co-purchase data),
  new **`BundleUpsell`** card ("Save more with a bundle", −% badge, list-price
  strike-through, one-tap *Add bundle to cart* with the discount distributed
  proportionally across line items).
- Pricing logic unit-tested (`tests/bundles.test.ts`).

### ↩️ Customer-facing returns / exchange flow
- Extended **`ReturnRequest`** (customerId, comment, contactPhone, resolution,
  updatedAt) + new **`ReturnItem`** model for itemized, *partial* returns.
- Customer pages: **`/account/returns`** (RMA list + status) and
  **`/account/returns/new`** (pick a delivered/shipped order → select items &
  quantities → reason → resolution → live estimated refund → submit). A
  **Return** button now appears on delivered/shipped orders in the account page.
- APIs: `/api/account/returns` (GET/POST, ownership-scoped, 14-day window,
  quantity guards vs already-returned) and `/api/account/returns/eligible`
  (returnable orders with per-item remaining quantities).
- Wired into the existing admin returns pipeline: approve/reject/complete now
  **notify the customer** (email + WhatsApp) via new `notifyReturnRequested` /
  `notifyReturnStatus` + return email templates + WhatsApp templates
  (`RETURN_REQUESTED`, `RETURN_STATUS`).
- **Fixed `completeReturn` for partial returns**: COGS, tax and loyalty/spend
  clawback are now scoped **proportionally to the refunded items** (the whole-order
  assumption previously produced an *unbalanced* reversing journal). Partial
  refunds keep the order `DELIVERED`/`PARTIAL`; only a full-value refund marks it
  `RETURNED`/`REFUNDED`. Restock now covers exactly the returned line items.

### 🌐 Multi-language (Urdu) storefront
- Lightweight client i18n: `src/config/i18n.ts` (en/ur dictionary + return
  reasons) and `I18nProvider` + `LanguageSwitcher`. Selecting **اردو** flips the
  document to **RTL** and translates the storefront (navbar, product upsell
  titles, cart/returns copy). Admin/ERP stays English (staff-facing).
- Dictionary integrity + RTL config unit-tested (`tests/i18n.test.ts`).

### 🐛 Fixes
- Seed FK cleanup now deletes `returnItem`/`bundleItem`/`bundle` before products
  (previously threw `BundleItem_productId_fkey` on re-seed).
- Seed now guarantees the demo customer a **recent DELIVERED order** so the
  returns flow is testable out-of-the-box within the return window.
- Prisma money extension extended to `bundle.price` + `returnItem.unitPrice`.

### ✅ Verification
- tsc **0 errors**; clean build **0 warnings**; **55/55** unit tests + **21/21**
  dataflow; **22/22** live Playwright checks (customer returns submit→approve→
  complete, over-qty 422, IDOR 404, upsells, Urdu RTL, admin bundles CRUD,
  cashier RBAC 403), **0 console errors**. Trial balance stays balanced after a
  partial refund.

## [2.7.0] — 🛡️ CSP header, 🔎 audit-log filters, 🛒 abandoned-cart reminders

### 🛡️ Content-Security-Policy
- Added a meaningful **CSP** header (default-src self; scoped script/style/img/
  connect/font/frame-ancestors/object-src none, etc.) — dev allows `unsafe-eval`
  (React Refresh) + ws; prod adds `upgrade-insecure-requests`. `connect-src`
  allowlists the AI (OpenRouter) + WhatsApp (UltraMsg) providers. Verified: **0 CSP
  violations** across storefront + admin (images, charts, next/image all work).

### 🔎 Audit-log viewer filters
- `/api/audit` now supports server-side filtering (action, entity, free-text
  user/detail/id search, date range) + pagination, and returns the distinct
  action list for the dropdown.
- Rebuilt `/admin/audit` with a filter panel (action select, entity, search,
  from/to dates), color-coded action badges, pagination, and **CSV export**.

### 🛒 Abandoned-cart reminder emails
- `Cart` model extended (email/name/phone/total/remindedAt/convertedAt) +
  migration. New `/api/cart/save` persists a guest's cart + email at checkout
  (fired on email blur) and marks it converted on order success.
- New `processAbandonedCarts()` service — finds carts with an email, not
  converted, not already reminded, idle 1–72h, and sends a **one-off** reminder
  (idempotent via `remindedAt`). New branded `abandonedCartEmail` template.
- Trigger: admin **CRM → "Send Reminders"** card (`/api/campaigns/abandoned-cart`,
  GET previews count / POST sends) or cron via `npm run cart:remind`.

### ✅ Verified (PostgreSQL 17)
- CSP present, 0 violations. Audit filters (action/search/date) + pagination + CSV.
- Abandoned-cart end-to-end: saved → processed (1 sent) → idempotent (0 on re-run).
- Full audit: 11/11 APIs = 200, 14 pages render, 0 problems, 0 server 500s.
- tsc 0, clean build (0 warnings), 47/47 unit, 21/21 data-flow.

## [2.6.0] — 🔐 Login brute-force + upload hardening + 📦 order timeline

### 🔐 Login brute-force protection (IP-based)
- Added an **IP-based** rate limit (20 credential attempts/min per IP) on the
  NextAuth credentials endpoint — complements the existing per-email throttle,
  so an attacker rotating emails from one machine is blocked. Verified: 429 at
  attempt 20.

### 🖼️ Upload validation hardening (`/api/upload`)
- Strict **MIME allowlist** (JPG/PNG/WEBP/GIF/AVIF), **magic-byte content check**
  (rejects files whose real content isn't an image, e.g. text renamed to .png),
  extension derived from the **verified** MIME (never the client filename), 5MB
  cap, empty-file guard, and a 30/min per-IP upload throttle. Verified: real
  image→200; disguised text→400; wrong MIME→400; oversized→400.

### 📦 Order-status timeline (customer account)
- New `OrderTimeline` component — a clean horizontal tracker (Placed → Confirmed
  → Processing → Shipped → Delivered) on every order in **My Account**, with
  distinct banners for cancelled/returned orders. Accessible (role="group",
  aria-current on the active step).

### ✅ Verified (PostgreSQL 17)
- All three features pass live. Full audit: 13/13 APIs = 200, 15 pages render,
  0 problems, 0 server 500s. tsc 0, clean build (0 warnings), 47/47 unit,
  21/21 data-flow.

## [2.5.0] — 🛡️ Validation hardening, ⚡ bundle trim, ♿ a11y, ✅ more tests

### 🛡️ Security / data-integrity
- Fixed **mass-assignment** on `PATCH /api/products/[id]` — replaced the raw
  body spread with a strict Zod whitelist (typed, partial). Rejects unknown
  fields (e.g. `soldCount`, `rating`) and bad types with 422. Product-image
  updates handled explicitly.
- `POST /api/wishlist` is now FK-safe (unknown productId → 404 instead of 500).

### ⚡ Performance (bundle)
- `exportExcel` now **dynamically imports** xlsx (~90KB) only on click →
  `/admin/reports` initial JS dropped **236 kB → 143 kB**.

### ♿ Accessibility
- Added a **skip-to-content** link (keyboard users) with a matching
  `#main-content` target on the storefront shell.

### ✅ Tests
- Added unit tests for email templates + SEO JSON-LD builders (XSS-safe
  serialization, product/offer/rating, breadcrumbs) → **47 tests total**.

### ✅ Verified (PostgreSQL 17)
- Product update: valid→200, bad type→422, mass-assign→422, image update→200.
- Skip-link + main-content present. Reports page renders, Excel export lazy-loads.
- Full audit: pages render with 0 real console errors, 0 server 500s.
- tsc 0, clean build (0 warnings), 47/47 unit, 21/21 data-flow.

## [2.4.0] — 📧 Notifications, ⚡ performance, 💾 backups, 🧾 QR bill & invoice verification

### 📧 Email + WhatsApp order notifications (real templates)
- New centralized `notify.ts`: fires rich, itemized **email** + **WhatsApp** (DB
  templates) for the full order lifecycle — placed, shipped, delivered, cancelled,
  payment received. Wired into checkout, admin order status changes, payment, and
  customer self-cancel. All best-effort (never blocks an order).
- New rich email templates (itemized order, shipped/delivered/cancelled/payment).
  Added the missing `ORDER_CANCELLED` WhatsApp template.

### ⚡ Lighthouse performance pass
- New `SmartImage` wrapper over **next/image** — automatic lazy-loading, responsive
  srcset, AVIF/WebP, priority for LCP. Converted product cards, hero carousel and
  product gallery. Verified images now served via `/_next/image`.
- **Code-splitting**: recharts is lazy-loaded (`charts-lazy.tsx` via `next/dynamic`,
  SSR-off + skeleton) → smaller initial JS on dashboard/analytics/CRM.
- next.config: AVIF/WebP formats, image cache TTL, `optimizePackageImports`
  (lucide-react, recharts).

### 💾 Automated database backups
- `scripts/db-backup.sh` (compressed, timestamped `pg_dump`, retention pruning) +
  `scripts/db-restore.sh`. npm scripts `db:backup` / `db:restore`. Verified full
  backup → wipe → restore cycle. Optional Docker `backup` service (profile-gated,
  daily) with its own volume.

### 🧾 QR-verified bill & invoice (NEW)
- Checkout now offers a **professional mart-style Bill/receipt** (thermal look, torn
  edges, itemized, totals) with a **QR code** that opens a verification page to
  download the official invoice.
- **Tax invoices now embed a QR** ("Scan to verify authenticity").
- New public **/verify** page + `/api/verify` — confirms an invoice/order is genuine
  and lets anyone download the official invoice PDF. Linked in the footer.

### ✅ Verified (PostgreSQL 17)
- Notifications fire (email demo logs + WhatsApp queued) on placed & shipped.
- Images optimized via /_next/image; charts lazy-load (0 console errors).
- Backup/restore round-trip works. Bill + invoice QR generate; /verify verifies
  genuine & rejects bogus; downloads invoice.
- Full audit: 20/20 APIs = 200, /api/verify public 200, 20 pages render, 0 problems,
  0 server 500s. tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow.

## [2.3.0] — 🚀 SEO, structured data & discoverability (best-in-class polish)

### 🔎 SEO & structured data (JSON-LD)
- New `lib/seo.ts` + `<JsonLd>` component with XSS-safe serialisation.
- **Product pages** now have server-generated metadata (dynamic `<title>`,
  description, canonical, Open Graph & Twitter cards) via a new `shop/[slug]/layout.tsx`,
  plus **Product + BreadcrumbList JSON-LD** → price & star ratings can appear in
  Google results.
- Site-wide **Organization (OnlineStore) + WebSite (sitelinks search box) JSON-LD**
  injected in the root layout.
- **FAQ page**: dedicated metadata + **FAQPage JSON-LD** (rich results).
- Added SEO metadata to `/shop` and `/brands` (titles, descriptions, canonicals, OG).
- **Sitemap** now also lists category URLs (in addition to products + brands).

### 🖼️ Social sharing
- Branded **Open Graph image** (`opengraph-image.tsx`, 1200×630 PNG) so links look
  professional when shared.

### 🐞 Fixes & hardening
- Fixed an infinite loading spinner on unknown product slugs → now shows a proper
  "Product not found" state with a link back to the shop.
- Added **HSTS** (Strict-Transport-Security) header in production.

### ✅ Verified (PostgreSQL 17)
- Product/Org/WebSite/Breadcrumb/FAQ JSON-LD present; dynamic titles render server-side;
  OG image generates (valid PNG); not-found state works; sitemap includes categories.
- Full audit: 20/20 APIs = 200, 20 pages render, 0 console errors, 0 server 500s.
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow.

## [2.2.0] — ✨ Skeleton loading + UI/UX polish (full re-audit)

### 💀 Content-shaped skeleton loading
- New reusable skeleton library in `primitives.tsx`: `StatCardSkeleton`,
  `ProductCardSkeleton`, `ProductGridSkeleton`, `TableSkeleton`, `ChartSkeleton`.
- Replaced plain spinner `loading.tsx` files with content-shaped route skeletons:
  storefront (`app/loading.tsx`, `shop/loading.tsx`) and admin
  (`admin/loading.tsx` mirrors the dashboard). Fixed a double-navbar in the shop
  loader (it renders inside StoreShell).
- Storefront product grids (home + shop) and the admin DataTable now show
  content-shaped skeletons (image + title lines + price/button, staggered rows)
  instead of flat blocks — pages feel instant and don't jump when data arrives.

### ✅ Verified (PostgreSQL 17, full re-audit)
- **31/31 admin APIs = 200**, **38 pages render, 0 console errors, 0 server 500s.**
- Skeletons confirmed live (54 shimmer placeholders during load → real content after).
- Security/RBAC: unauth admin → 307, unauth/permissionless APIs → 401/403, cashier
  blocked from finance/users/category-create, IDOR on foreign order → 404 (no 500),
  price-tampering payload rejected (422), security headers present.
- Data integrity: trial balance BALANCED, 0 orphaned rows, 0 negative stock, all
  order/POS totals correct (subtotal − discount + tax + shipping), 111 indexes.
- Fresh-DB `npm run setup` first-run: migrations applied + seeded (20 products, 8 roles).
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow, schema valid.

## [2.1.0] — 🔍 Full production audit, fixes & hardening

### 🐘 Database performance (production)
- **Added 32 indexes** on high-traffic foreign-key / query columns (Product,
  Order, OrderItem, POSSale(+Item), StockMovement, Review, PurchaseOrderItem,
  Invoice, ledgers, LoyaltyTransaction, JournalLine, Notification, AuditLog).
  PostgreSQL does not auto-index FKs — these prevent full-table scans as data
  grows. New migration `add_indexes`.

### 🗂️ Categories now fully manageable (was read-only)
- Added `POST /api/categories`, `PATCH`/`DELETE /api/categories/[id]` (permission-
  gated, unique-slug, parent-cycle guard, FK-safe delete) and a full Add/Edit/Delete
  UI on `/admin/categories`.

### 🔍 Verified end-to-end on PostgreSQL 17
- Fresh-DB first run (`npm run setup`): both migrations applied → 47 tables → seeded.
- Full app audit: **34 admin APIs = 200**, **38 pages render, 0 console errors**,
  0 server errors.
- All write flows (product/customer/supplier/category/expense/user/PO/settings),
  guest checkout, order tracking, warehouse API — all pass.
- DB integrity: **trial balance BALANCED**, 0 orphaned rows, BigInt money aggregates
  return numbers, Rs 50M round-trips (no 32-bit overflow).
- Cashier RBAC enforced (403 on accounting/users, 200 on products).
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow, schema valid.

## [2.0.0] — 🐘 PostgreSQL migration + AI sales-expert

### 🗄️ Database → PostgreSQL (breaking)
- Switched the datasource from SQLite to **PostgreSQL**. Replaced the old SQLite
  migrations with a single clean Postgres baseline migration (`init_postgres`).
- **First-run auto-setup**: on a fresh, empty database all 46 tables are created and
  base data is seeded automatically. New `prisma/init.ts` seeds **only when the DB is
  empty**, so restarts/redeploys never wipe live data (idempotent).
- New scripts: `npm run start:prod` (`migrate deploy` → seed-if-empty → `next start`)
  and `npm run db:init`. Just put your `DATABASE_URL` in `.env` and run.
- Docker: `docker-compose.yml` now ships a `postgres:16` service; the entrypoint waits
  for the DB, applies migrations, seeds if empty, then starts. `.env.example`, README and
  QUICKSTART updated for Postgres.
- The data-warehouse ETL is unaffected (it reads the operational DB via Prisma and keeps
  its own local OLAP file).

### 🧑‍💼 AI is now a real sales expert
- Rewrote Aria's system prompt to a **consultative-selling** method: Connect → Discover
  (asks sharp questions to collect requirements) → Recommend → Handle objections →
  **Always close** with a call-to-action → Collect order details.
- **Never loses a sale**: if we don't carry / are out of the requested item, she pivots to
  and sells the **closest matching in-stock product** instead of just saying "no".
- Upgraded the offline fallback to the same behaviour (requirement gathering, keyword +
  budget scoring, closest-match selling, buying-signal → collect details to close).

### 🔑 AI key
- `.env` `OPENROUTER_API_KEY` is used automatically everywhere (Settings field is optional).

### ✅ Verified (on PostgreSQL 17)
- Fresh empty DB → migrate deploy creates 46 tables → seed; re-run init preserves data.
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow.
- Live: all storefront + 7 admin pages, /api/shop (20 products), authed dashboard, AI
  sales-chat online (mock) with the sales-expert prompt + offline closest-match selling —
  all pass, 0 console errors.

## [1.11.0] — Hero fits the screen + AI key clarity

### 🖼️ Hero glass card — compact, clean, fits the first viewport
- Rebuilt the hero into **one cohesive glass card** where the image AND details
  (name, price, buttons, dots) crossfade together every **5 seconds**.
- Sized to fit within the first screen — verified the whole card is visible without
  scrolling on 1366×768 and 1440×900.
- Trimmed the left column (compact feature chips instead of large tiles, tighter
  heading/spacing) so text + card sit in the viewport.
- Working prev/next arrows, dots, auto-rotate (pauses on hover, reduced-motion aware),
  progress bar, and add-to-cart from the card.

### 🔑 AI key from .env (clarified)
- `OPENROUTER_API_KEY` in your `.env` is picked up **automatically** everywhere — you do
  NOT need to also paste it in Settings. Made the resolver strip stray quotes/spaces,
  accept an alternate name, and log at startup whether a key was found (`[ai] OpenRouter
  key detected (source: .env)`). The Settings field is now labelled **optional**.
  Reminder: Next.js reads `.env` only at server start — restart after editing it.

### ✅ Verified
- tsc 0, clean build (0 warnings), 39/39 unit tests.
- Live: hero fits first screen (1366×768 & 1440×900) PASS; auto-rotate 5s PASS; next/prev
  arrows PASS; 0 console errors. Screenshot confirmed a clean glass card.

## [1.10.0] — ✨ Hero redesigned as an auto-rotating glass product card

### 🪟 New hero showcase card (`hero-carousel.tsx`)
- Redesigned the homepage hero from a full-bleed photo into a **premium glass card**:
  the product image now **floats** inside an inner glass frame (object-contain + drop
  shadow), with the product details (best-seller eyebrow, name, gradient price, View/Add)
  presented on the glass caption below.
- **Auto-rotates** every 4.5s (pauses on hover, respects reduced-motion) with a progress bar.
- **Working prev/next arrows** (glass, ring-highlighted) that slide between products, plus
  clickable dots. Add-to-cart works directly from the card (with "Added ✓" feedback).
- Badges on the frame: Trending #, category, and a rating pill.

### ✅ Verified
- tsc 0, clean build (0 warnings), 39/39 unit tests.
- Live: glass card renders; auto-rotate PASS; next & prev arrows PASS; dot nav PASS;
  image object-fit: contain (floating); add button present; 0 console errors. Screenshot confirmed.

## [1.9.0] — 📄 Beautiful PDFs & E-Slips, AI key fix, working memory

### 🧾 Professional documents (redesigned `src/lib/pdf.ts`)
- Completely rebuilt PDF/print engine: branded gradient header with inline SVG logo,
  KPI/summary boxes, zebra-striped tables, accent totals, tax-invoice legal note, and a
  branded footer. Renders via a hidden iframe → crisp, selectable, vector "Save as PDF"
  with zero external dependencies (works even where CDNs/fonts are blocked).
- `downloadInvoicePDF` — polished tax invoice (now shows line items for BOTH order and
  POS invoices; enriched `/api/invoices` to include items + customer contact).
- `downloadReportPDF` — generic branded report (KPI meta boxes, table, summary). Wired an
  **Export PDF** button into Analytics (revenue/expenses/profit/orders/customers).

### 🧑‍💼 Customer Order E-Slip (new)
- `downloadOrderESlip` — a beautiful, downloadable order receipt with an "Order Confirmed"
  banner, **tracking code + barcode strip**, deliver-to details, payment status, itemized
  table, totals, and "track anytime" instructions.
- Download buttons added to: checkout success screen, **Track Order** page, and the
  customer **Account → Orders** list. Enriched `/api/track` with the fields the slip needs.

### 🤖 AI now works on the portal (not just storefront)
- Root cause: AI read the OpenRouter key from `process.env` only. Added `getOpenRouterKey()`
  which reads the key from **Settings (admin UI) first, then env** — so a key entered in the
  app powers AI everywhere (storefront chat + staff agent + reports AI).
- Added a masked **OpenRouter API Key** field to admin Settings (stored server-side; the
  value is never echoed back in full — returned as `••••••••`).

### 🧠 Agent memory fixed
- Memory previously only saved when the (offline) LLM returned a `remember` block. Added a
  manual **"Teach the agent"** form on the agent page so preferences save regardless, and
  once a live key is set the agent auto-remembers facts across sessions.

### ✅ Verified
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow.
- Live: E-Slip / invoice / report PDFs render beautifully (screenshots); invoice list shows
  line items; AI goes ONLINE with a Settings key (mock OpenRouter) and auto-saves memory;
  manual memory add works; key masked on GET; 10/10 admin pages render; 0 console errors.

## [1.8.0] — 🏢 Branch management (create / edit / delete)

### 🐞 Fixed: admin couldn't create, update or delete branches
- The branches page was **read-only** and the API only had a `GET` handler — there was
  no way to add, edit or remove a branch.

### ✨ Added
- `POST /api/branches` (create, `branches.create`) with unique-code enforcement.
- `PATCH /api/branches/[id]` (update, `branches.update`) with unique-code re-check.
- `DELETE /api/branches/[id]` (delete, `branches.delete`) — **FK-safe**: refuses to delete
  a branch that still has orders / POS sales / staff / stock / warehouses (tells you to
  deactivate instead), and never deletes the last remaining branch.
- New `branches.delete` permission (granted to Super Admin & Business Owner).
- Rebuilt `/admin/branches` UI: **Add / Edit / Delete** with a form modal (name, code,
  phone, address, active toggle), inline validation, a delete-confirm modal, and
  permission-gated buttons (buttons only show if you have the matching permission).

### ✅ Verified
- tsc 0, clean build (0 warnings), 39/39 unit, 21/21 data-flow.
- Live: create (201, code upper-cased), duplicate code → 409, update → 200, delete unlinked
  → 200, delete branch-with-records → 409 (guidance shown); full UI create/edit/delete pass;
  0 console/prisma errors. DB re-seeded.

## [1.7.0] — 🔒 Security hardening + foreign-key crash fixes

### 🐞 Fixed foreign-key (P2003) crashes
- Root cause: a **stale JWT after a DB re-seed** — the token held old `userId`/`branchId`
  that no longer existed, so `POSSale.create` and `AIConversation.create` hit FK violations.
- `requireAuth()` now **re-validates the user against the live DB** every request (rejects
  stale/deactivated tokens with a clean 401 `STALE_SESSION`) and reloads fresh permissions.
- `posCheckout()` validates `branchId`/`customerId`/product IDs before insert (drops or
  falls back safely instead of crashing). `getOrCreateConversation()` only attaches a
  `userId` that exists. Prisma `P2003`/`P2025` now map to 401 instead of 500.

### 🔒 Access control (fixes "direct /admin access")
- Middleware now gates `/admin/*` by an explicit **staff-role allow-list** (not just
  "any token"), runs before render (no admin-UI flash), and sets security headers.
- `AppShell` refuses to render unless the session is a confirmed staff role.
- **Verified:** unauth `/admin/*` → 307 → `/staff`; all admin APIs → 401; authed admin → 200.

### 🛡️ Additional hardening
- **Brute-force protection** on login (5 failed attempts/min per account) + constant-time
  bcrypt compare to prevent user-enumeration timing.
- **Global security headers** (X-Frame-Options, X-Content-Type-Options, Referrer-Policy,
  Permissions-Policy, COOP) via `next.config.mjs`.
- **Weak `NEXTAUTH_SECRET`** now warns loudly and can hard-fail in prod (`REQUIRE_STRONG_SECRET=1`).
- New `docs/SECURITY_REVIEW_v1.7.md` (full audit + production checklist).

### ✅ Verified
- tsc 0 errors, clean build (0 warnings), **39/39 unit tests** (4 new security tests),
  21/21 data-flow, live security + FK checks all pass, 0 console/prisma errors. DB re-seeded.

## [1.6.0] — Layout fixes: centered modals, no horizontal scroll, sizing

### 🎯 Modals now center correctly
- **Root cause:** `GlassModal` centered via `-translate-x/y-1/2`, but its `animate-fade-in`
  keyframe set `transform: translateY(...)` with `fill-mode: both`, which *overrode* the
  centering transform — dropping the modal into the lower-right of center and off-screen
  (this is why "Add Product" appeared in the bottom-left/partly hidden).
- **Fix:** `GlassModal` now centers with a `grid place-items-center` overlay (no transform
  centering), animates with a transform-safe `scale-in`, and caps height at
  `calc(100dvh − 2rem)` with internal scroll — always centered & fully visible on every
  screen size (verified desktop 1440×900 and mobile 390×844).

### ↔️ No more bottom horizontal scrollbar
- Decorative blurred `.blob` elements are positioned with negative offsets
  (`left:-10%`, etc.) and were widening the document, adding a stray horizontal scrollbar
  that let pages slide left/right. Clipped globally with `overflow-x: clip` (fallback
  `hidden`) + `max-width:100%` on `html, body`. Verified 0px overflow on dashboard,
  products, **POS**, orders, accounting, inventory (desktop + mobile).

### 🧰 Also
- Fixed a latent TS build error in `api/accounting/route.ts` (untyped `groupBy` map param)
  surfaced by regenerated Prisma types.

### ✅ Verified
- tsc 0 errors, clean build (0 warnings), 35/35 unit, 21/21 data-flow, live browser checks
  (modal centered & in-view, 0 horizontal overflow across admin incl. POS, mobile too),
  0 console errors.

## [1.5.0] — UX fixes: chat widget, hero, order confirmation, smooth scroll

### 💬 AI chat widget (Aria)
- Fixed clipped/oversized panel: height is now `min(560px, 100dvh − 8rem)` so it never
  overflows the viewport and the **top border is always visible**.
- Added visible **Minimize (–)** and **Close (×)** buttons in the header, plus an online
  status pulse dot. Flex children marked `shrink-0` so the layout can't blow out.

### 🎠 Hero carousel
- Image now **fills the card edge-to-edge** (`object-cover object-center`, fixed 16/11 box).
- Hardened **auto-rotation** with a ref-backed interval (no stale closures) and added a
  visible **progress bar** so users can see slides advancing.

### 🧾 Order confirmation
- Checkout now shows an **order review modal** before placing: items (qty + line totals),
  ship-to details, payment method, and full totals with estimated delivery.
- The order is only placed after the user hits **Confirm Order** (Go back / Close to edit).

### 🔔 Notifications
- Toasts (sonner) now render a **close button**; the social-proof pop already had one.

### 🪄 Smoothness
- Site-wide **smooth scrolling** (`scroll-behavior: smooth`, `scroll-padding-top`,
  `scroll-margin-top` for anchors), disabled under `prefers-reduced-motion`.

### ✅ Verified
- tsc 0 errors, clean build (0 warnings), 35/35 unit, 21/21 data-flow, live checks
  (hero auto-rotate + image fill + progress, chat buttons + in-viewport, checkout review
  → confirm → order placed) all pass with 0 console errors. DB re-seeded after test order.

## [1.4.0] — Professional styling pass (storefront polish)

### 🎨 Refined design system
- New premium CSS utilities in `globals.css`: elevated `.brand-badge` (ring + hover glow),
  `.stat-pill` (icon metadata chips), frosted `.price-tag`, `.hero-feature` highlight tiles,
  a subtle SVG `.noise-overlay` texture, and `.dot-sep` separator.

### ✨ Hero section — balanced & credible
- Replaced the sparse left column with a professional layout: an avatar social-proof cluster,
  a compact 4.8/5 rating, and a 3-up feature-highlights row (Free delivery / 7-day returns /
  Secure checkout) that fills the previous empty space.
- Hero carousel caption upgraded: stronger bottom scrim for legibility, a frosted price tag,
  a pill-style rating badge, and a fine noise texture + ring on the showcase card.

### 🏬 Brand cards — marketplace-grade
- `/brands` and the homepage "Shop by brand" strip now use elevated overlapping brand-badge
  avatars, an "Official" verified chip, and clean stat pills (items / sold) with icons.
- Brand storefront hero logo unified to the same polished badge treatment.

### ✅ Verified
- tsc 0 errors, clean build (0 warnings), 35/35 unit tests, 21/21 data-flow checks,
  live visual check (0 console errors) — all green.

## [1.3.0] — Storefront landing revamp + company stores

### 🎠 Auto-rotating hero (fits the first screen)
- New `HeroCarousel` component showcasing the top products with auto-advance (pause on hover),
  arrows, slide dots, crossfade transitions, add-to-cart & view CTAs, and reduced-motion support.
- Hero section redesigned to be compact so the whole card fits within the first viewport (no scroll needed).

### 🏬 Company (brand) stores
- New public brand APIs: `GET /api/brands` (directory) and `GET /api/brands/[slug]` (brand + products + facets).
- New pages: `/brands` (all company stores) and `/brand/[slug]` (a professional brand storefront with hero
  banner, brand stats, in-brand category filter, sort bar and product grid).
- "Shop by brand" strip on the landing page; "Brands" added to navbar, footer and sitemap.

### ✅ Verified
- tsc 0 errors, clean build (no warnings), 35 unit tests, 21 data-flow checks, 17-point live regression,
  fresh-DB migrate+seed — all green.

## [1.2.0] — Agentic AI, Data Warehouse & advanced storefront

### 🤖 Agentic AI system (secure, tool-using, with memory)
- New autonomous agent at `/admin/agent`: reasons, uses **17 permission-gated tools**, and acts with
  human confirmation. Reads run automatically; **all writes (adjust stock, update price, record expense,
  post notification) require explicit confirmation** and permission is re-checked at execution.
- Tools span sales, inventory, finance (P&L, expenses), procurement (suppliers), dead-stock, customers,
  and pending orders. Works fully **offline** (rule-based fallback) and upgrades to LLM reasoning when
  `OPENROUTER_API_KEY` is set.
- **Long-term memory** (`AgentMemory`) recalled across sessions; every executed action is audit-logged;
  ownership + PENDING checks + rate-limiting. New migration `20260702000000_agentic_ai`.

### 📊 Advanced Data Warehouse (ADBMS / OLAP)
- Kimball star schema extended: `dim_supplier`, `fact_purchases`, SCD Type-2 price history,
  materialized monthly aggregate. 12 OLAP analyses (cube roll-ups, running total + MoM, RFM, ABC/Pareto).
- In-app BI page `/admin/warehouse` with a Refresh-ETL button; `npm run warehouse:etl` script.
- Fixed ETL BigInt crash.

### 🛍️ Advanced storefront + UX
- Slide-out cart drawer, instant search modal (⌘K), image zoom/lightbox, frequently-bought-together,
  "picked for you", recently-viewed, social-proof toasts, share buttons, wishlist, FAQ, free-shipping bar.
- Breadcrumbs, sticky mobile add-to-cart, back-to-top, PWA manifest, SEO (robots + dynamic sitemap).
- Customer/staff separation: storefront never shows admin; discreet `/staff` portal.

### 🔒 Security & resilience
- Fixed RBAC leak (admin product/order/category GETs now require auth).
- Root `global-error.tsx` + admin `loading.tsx`/`error.tsx` boundaries.
- Deep audits: 35 unit tests, 21 data-flow checks, full page + API + agent-security scans — all green.

## [1.1.0] — 2026-06-30 — Critical data-integrity fix + deeper testing

### 🔴 Fixed (critical)
- **Monetary integer overflow.** Money is stored in paisa, but all monetary columns
  were Prisma `Int` (signed 32-bit → max 2,147,483,647 paisa ≈ **Rs 21.5M**). Once
  accumulated balances/revenue crossed that line, posting the accounting journal for
  **any new sale or refund crashed** (`P2023: Value … does not fit in an INT column`),
  effectively breaking the ERP for a real-scale store. The seeded Sales Revenue account
  was already past the ceiling.
  - Migrated **all** monetary columns `Int → BigInt` (prices, totals, taxes, discounts,
    shipping, amounts paid, change due, every ledger/journal debit/credit/balance,
    account balance, expense amount, refund amount, supplier/customer balances). Count
    columns (quantities, loyalty points, ratings, reorder levels, etc.) stay `Int`.
  - New migration `prisma/migrations/20260630000000_money_to_bigint/`.
  - The application/service layer keeps using plain JS `number` (safe up to 2^53 paisa
    ≈ Rs 90 trillion). A **single Prisma client extension** in `src/lib/prisma.ts`
    transparently (a) re-types & converts money fields to `number` on read, (b) converts
    `_sum`/`_avg`/`groupBy`/`count` BigInt aggregates to `number`, and (c) installs a
    `BigInt.prototype.toJSON` safety net for clean JSON. **No service code changed.**
  - `prisma/seed.ts` now uses the shared BigInt-aware client.

### ✅ Testing
- New permanent regression suite `tests/money.test.ts` (numeric reads, values past the
  old INT max round-trip exactly, aggregate float math doesn't throw, balanced trial
  balance). **Unit tests: 20 total (was 16), all passing.**
- New deep `tests/dataflow-integration.ts` harness (21 cross-module assertions):
  server-side price authority, stock deduction + movements, loyalty accrual + tier
  recalculation, journal posting, balanced trial balance, customer ledger, full return
  reversal (restock + loyalty clawback + REFUNDED/RETURNED), **POS checkout**, and the
  **procurement flow** (create PO → goods receipt restock → pay PO). All pass.
- Verified live (authenticated) on the production build: `/api/dashboard`,
  `/api/dashboard/charts`, `/api/accounting`, `/api/analytics` all return **200** with
  revenue **Rs 27.6M** (past the old ceiling) as clean JSON numbers; price-tampering
  still blocked; fresh-DB `migrate deploy` + seed succeeds. `tsc` 0 errors, build clean.

## [1.0.0] — Initial complete system
- Full Storefront + POS + Admin/ERP across all spec modules: catalog & inventory
  (batches, transfers, audit, low-stock, fast/slow/dead stock), customers/CRM + loyalty,
  suppliers + procurement (PO → GRN → invoice → ledger), orders, returns/refunds,
  invoices (PDF), accounting (P&L, Balance Sheet, Cash Flow, Trial Balance, journals,
  ledgers, expenses), analytics & reports (PDF/Excel/CSV), AI analyst + "Aria" sales
  agent (OpenRouter free models + offline fallback, WhatsApp webhook), multi-currency,
  real-time SSE, payment webhooks, RBAC (8 roles, editable permissions), 2FA, audit logs,
  notifications, settings. Docker deployment. Glassmorphism design system.
