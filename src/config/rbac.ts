// ============================================================
// RBAC configuration: 8 roles + module/action permission matrix
// Permissions are seeded into the DB and editable in the UI.
// ============================================================

export const ROLES = {
  SUPER_ADMIN: "SUPER_ADMIN",
  BUSINESS_OWNER: "BUSINESS_OWNER",
  MANAGER: "MANAGER",
  ACCOUNTANT: "ACCOUNTANT",
  CASHIER: "CASHIER",
  INVENTORY_STAFF: "INVENTORY_STAFF",
  CUSTOMER_SUPPORT: "CUSTOMER_SUPPORT",
  CUSTOMER: "CUSTOMER",
} as const;

export type RoleName = keyof typeof ROLES;

export const ROLE_META: Record<RoleName, { label: string; description: string; isSystem: boolean }> = {
  SUPER_ADMIN: { label: "Super Admin", description: "Full system access", isSystem: true },
  BUSINESS_OWNER: { label: "Business Owner", description: "Analytics, reports & full business control", isSystem: true },
  MANAGER: { label: "Manager", description: "Operations, inventory & sales management", isSystem: false },
  ACCOUNTANT: { label: "Accountant", description: "Accounting, invoices & ledgers", isSystem: false },
  CASHIER: { label: "Cashier", description: "POS sales & returns", isSystem: false },
  INVENTORY_STAFF: { label: "Inventory Staff", description: "Stock & product management", isSystem: false },
  CUSTOMER_SUPPORT: { label: "Customer Support", description: "Customers, orders & CRM", isSystem: false },
  CUSTOMER: { label: "Customer", description: "Storefront shopping account", isSystem: true },
};

// module -> actions
export const PERMISSION_MODULES: Record<string, string[]> = {
  dashboard: ["read"],
  products: ["read", "create", "update", "delete", "import", "export"],
  categories: ["read", "create", "update", "delete"],
  inventory: ["read", "adjust", "transfer", "audit"],
  pos: ["read", "sell", "return"],
  orders: ["read", "create", "update", "fulfill", "cancel"],
  customers: ["read", "create", "update", "delete"],
  suppliers: ["read", "create", "update", "delete"],
  purchasing: ["read", "create", "receive", "pay", "approve", "return"],
  invoices: ["read", "create", "export"],
  accounting: ["read", "create", "update"],
  expenses: ["read", "create", "update", "delete"],
  crm: ["read", "create", "update"],
  loyalty: ["read", "manage"],
  whatsapp: ["read", "send", "configure"],
  ai: ["read", "use"],
  analytics: ["read"],
  reports: ["read", "export"],
  returns: ["read", "approve", "process"],
  bundles: ["read", "create", "update", "delete"],
  coupons: ["read", "create", "update", "delete"],
  reviews: ["read", "moderate"],
  giftcards: ["read", "create", "update"],
  rewards: ["read", "create", "update", "delete"],
  branches: ["read", "create", "update", "delete"],
  notifications: ["read"],
  audit: ["read"],
  settings: ["read", "update"],
  users: ["read", "create", "update", "delete"],
  roles: ["read", "update"],
};

export function allPermissionKeys(): { key: string; module: string; action: string; label: string }[] {
  const out: { key: string; module: string; action: string; label: string }[] = [];
  for (const [mod, actions] of Object.entries(PERMISSION_MODULES)) {
    for (const action of actions) {
      out.push({
        key: `${mod}.${action}`,
        module: mod,
        action,
        label: `${action[0].toUpperCase()}${action.slice(1)} ${mod}`,
      });
    }
  }
  return out;
}

// Default permission keys per role
export const ROLE_PERMISSIONS: Record<RoleName, string[] | "*"> = {
  SUPER_ADMIN: "*",
  BUSINESS_OWNER: "*",
  MANAGER: [
    "dashboard.read",
    ...PERMISSION_MODULES.products.map((a) => `products.${a}`),
    ...PERMISSION_MODULES.categories.map((a) => `categories.${a}`),
    ...PERMISSION_MODULES.inventory.map((a) => `inventory.${a}`),
    ...PERMISSION_MODULES.orders.map((a) => `orders.${a}`),
    ...PERMISSION_MODULES.pos.map((a) => `pos.${a}`),
    ...PERMISSION_MODULES.customers.map((a) => `customers.${a}`),
    ...PERMISSION_MODULES.suppliers.map((a) => `suppliers.${a}`),
    ...PERMISSION_MODULES.purchasing.map((a) => `purchasing.${a}`),
    ...PERMISSION_MODULES.returns.map((a) => `returns.${a}`),
    ...PERMISSION_MODULES.bundles.map((a) => `bundles.${a}`),
    ...PERMISSION_MODULES.coupons.map((a) => `coupons.${a}`),
    ...PERMISSION_MODULES.giftcards.map((a) => `giftcards.${a}`),
    ...PERMISSION_MODULES.rewards.map((a) => `rewards.${a}`),
    "reviews.read", "reviews.moderate",
    "analytics.read", "reports.read", "reports.export", "crm.read", "crm.create", "crm.update",
    "loyalty.read", "loyalty.manage", "ai.read", "ai.use", "notifications.read",
  ],
  ACCOUNTANT: [
    "dashboard.read",
    ...PERMISSION_MODULES.invoices.map((a) => `invoices.${a}`),
    ...PERMISSION_MODULES.accounting.map((a) => `accounting.${a}`),
    ...PERMISSION_MODULES.expenses.map((a) => `expenses.${a}`),
    ...PERMISSION_MODULES.purchasing.map((a) => `purchasing.${a}`),
    "reports.read", "reports.export", "customers.read", "suppliers.read", "analytics.read",
    "ai.read", "ai.use", "notifications.read",
  ],
  CASHIER: [
    "dashboard.read", "pos.read", "pos.sell", "pos.return",
    "products.read", "customers.read", "customers.create", "returns.read", "returns.process",
    "notifications.read",
  ],
  INVENTORY_STAFF: [
    "dashboard.read",
    ...PERMISSION_MODULES.products.map((a) => `products.${a}`),
    ...PERMISSION_MODULES.categories.map((a) => `categories.${a}`),
    ...PERMISSION_MODULES.inventory.map((a) => `inventory.${a}`),
    ...PERMISSION_MODULES.bundles.map((a) => `bundles.${a}`),
    "suppliers.read", "purchasing.read", "purchasing.receive", "reports.read", "notifications.read",
  ],
  CUSTOMER_SUPPORT: [
    "dashboard.read", "orders.read", "orders.update",
    "customers.read", "customers.create", "customers.update",
    "crm.read", "crm.create", "crm.update", "whatsapp.read", "whatsapp.send",
    "reviews.read", "reviews.moderate",
    "returns.read", "returns.approve", "notifications.read",
  ],
  CUSTOMER: [],
};
