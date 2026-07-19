# 🏛️ System Architecture — OmniRetail ERP

## 1. High-Level Overview

A single Next.js application exposes **three surfaces** (Storefront, POS, Admin/ERP) that all
talk to **one shared service + Prisma + SQLite** layer, guaranteeing real-time data consistency.

```
┌──────────────────────────────────────────────────────────────────────────┐
│                              CLIENT (Browser)                              │
│                                                                            │
│   ┌─────────────────┐   ┌─────────────────┐   ┌──────────────────────┐   │
│   │   STOREFRONT     │   │       POS        │   │     ADMIN / ERP      │   │
│   │  /shop /cart     │   │   /admin/pos     │   │  /admin/* dashboard  │   │
│   │  /checkout       │   │                  │   │  inventory, finance, │   │
│   │  /account        │   │                  │   │  CRM, AI, analytics  │   │
│   └────────┬────────┘   └────────┬────────┘   └──────────┬───────────┘   │
│            │  Glass UI · SWR polling (near real-time) · Theme (dark/light) │
└────────────┼─────────────────────┼────────────────────────┼──────────────┘
             │                     │                        │
             ▼                     ▼                        ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                       NEXT.JS API ROUTES (/api/*)                          │
│   Validation (Zod) · RBAC guard (requireAuth) · consistent JSON envelope   │
└──────────────────────────────────────┬───────────────────────────────────┘
                                        │
                                        ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                          SERVICE LAYER (src/server/services)              │
│   dashboard · inventory · pos · analytics · ai · whatsapp                  │
│   (business logic: stock deduction, loyalty, invoicing, journal, alerts)   │
└──────────────────────────────────────┬───────────────────────────────────┘
                                        │  Prisma ORM
                                        ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                            SQLite DATABASE                                 │
│   Users/Roles/Permissions · Products/Stock/Movements · Orders/POS         │
│   Customers/Suppliers/Ledgers · Invoices/Accounts/Journal · Settings      │
└──────────────────────────────────────────────────────────────────────────┘
                                        │
                ┌───────────────────────┼───────────────────────┐
                ▼                       ▼                       ▼
       ┌────────────────┐     ┌────────────────┐     ┌────────────────┐
       │  OpenRouter AI │     │   UltraMsg      │     │  Local Storage  │
       │ (free models)  │     │   WhatsApp      │     │  /public/uploads│
       └────────────────┘     └────────────────┘     └────────────────┘
```

A visual version is available in **`docs/architecture-diagram.svg`**.

---

## 2. Authentication & RBAC Flow

```
Login (NextAuth Credentials)
   → bcrypt verify → load Role + Permissions
   → JWT session { role, permissions[], branchId }
   → audit log "LOGIN"

Every API request:
   requireAuth("module.action")
      → 401 if no session
      → 403 if permission missing
      → handler runs
```

8 roles, each mapped to a **customizable permission set** (`module.action` keys) stored in the
`Role ↔ Permission` join table and editable in the database / UI.

---

## 3. Real-Time Sync Strategy

- The UI uses **SWR** with `refreshInterval` polling + `revalidateOnFocus`.
- After any mutation (POS sale, checkout, stock adjust), the client calls `mutate()` to revalidate
  affected keys, so the dashboard, inventory and product lists reflect changes within seconds.
- This is SQLite-friendly (no pub/sub needed) and ideal for a self-hosted project.

---

## 4. Money & Accounting

- All monetary values are stored as **integer minor units (paisa)** to avoid floating-point errors.
- A simplified double-entry model: `Account`, `JournalEntry`, `JournalLine` plus customer/supplier
  ledgers. Reports (P&L, Balance Sheet, Cash Flow, Trial Balance) are computed in the accounting service.

---

## 5. Inventory Consistency

`deductStock()` is the single source of truth for sales:
1. Decrement `StockLevel`
2. Write a `StockMovement` audit row
3. Increment `Product.soldCount`
4. Emit a **low-stock notification** when crossing `reorderLevel`

Both POS checkout and online checkout call this, guaranteeing inventory is always correct.

---

## 6. Folder-to-Concern Mapping

| Concern | Location |
|---|---|
| Pages / routing | `src/app/**` |
| REST API | `src/app/api/**/route.ts` |
| Business logic | `src/server/services/**` |
| Data access | Prisma (`src/lib/prisma.ts`) |
| Auth & RBAC | `src/lib/auth.ts`, `src/config/rbac.ts` |
| Design system | `src/components/glass/**`, `globals.css`, `tailwind.config.ts` |
| Shared UI | `src/components/{admin,charts,ui,storefront}` |
| Client state | `src/hooks/**` (cart, api helper) |

---

## 7. Data Model (entities)

`User, Role, Permission, RolePermission, Session, Branch, Warehouse, Category, Brand, Product,
ProductImage, StockLevel, Batch, StockMovement, Customer, CustomerNote, CustomerLedger,
LoyaltyTransaction, Campaign, Supplier, SupplierLedger, PurchaseOrder, PurchaseOrderItem,
Order, OrderItem, POSSale, POSSaleItem, Cart, CartItem, WishlistItem, Review, Invoice,
Account, JournalEntry, JournalLine, Expense, ReturnRequest, WhatsAppTemplate, WhatsAppMessage,
Notification, AuditLog, Setting, AIConversation, AIMessage`
