import {
  LayoutDashboard, Package, Boxes, ShoppingCart, Store, Users, Truck,
  FileText, Calculator, Wallet, Sparkles, BarChart3, MessageCircle,
  Settings, Bell, ShieldCheck, Tags, Repeat, Building2, Heart, ClipboardList,
  ShoppingBag, BookOpen, UserCog, Database, Bot, Ticket, MessagesSquare, Gift, Award, Share2,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: any;
  permission?: string;
  group: string;
}

export const ADMIN_NAV: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard, permission: "dashboard.read", group: "Overview" },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, permission: "analytics.read", group: "Overview" },

  { label: "POS Terminal", href: "/admin/pos", icon: ShoppingCart, permission: "pos.read", group: "Sales" },
  { label: "Orders", href: "/admin/orders", icon: ClipboardList, permission: "orders.read", group: "Sales" },
  { label: "Returns", href: "/admin/returns", icon: Repeat, permission: "returns.read", group: "Sales" },
  { label: "Coupons", href: "/admin/coupons", icon: Ticket, permission: "coupons.read", group: "Sales" },
  { label: "Gift Cards", href: "/admin/gift-cards", icon: Gift, permission: "giftcards.read", group: "Sales" },
  { label: "Rewards", href: "/admin/rewards", icon: Award, permission: "rewards.read", group: "Sales" },

  { label: "Products", href: "/admin/products", icon: Package, permission: "products.read", group: "Catalog" },
  { label: "Bundles", href: "/admin/bundles", icon: Boxes, permission: "bundles.read", group: "Catalog" },
  { label: "Reviews & Q&A", href: "/admin/reviews", icon: MessagesSquare, permission: "reviews.read", group: "Catalog" },
  { label: "Categories", href: "/admin/categories", icon: Tags, permission: "categories.read", group: "Catalog" },
  { label: "Inventory", href: "/admin/inventory", icon: Boxes, permission: "inventory.read", group: "Catalog" },

  { label: "Customers", href: "/admin/customers", icon: Users, permission: "customers.read", group: "People" },
  { label: "Suppliers", href: "/admin/suppliers", icon: Truck, permission: "suppliers.read", group: "People" },
  { label: "Purchase Orders", href: "/admin/purchase-orders", icon: ShoppingBag, permission: "purchasing.read", group: "People" },
  { label: "CRM & Loyalty", href: "/admin/crm", icon: Heart, permission: "crm.read", group: "People" },
  { label: "Referrals", href: "/admin/referrals", icon: Share2, permission: "crm.read", group: "People" },

  { label: "Invoices", href: "/admin/invoices", icon: FileText, permission: "invoices.read", group: "Finance" },
  { label: "Accounting", href: "/admin/accounting", icon: Calculator, permission: "accounting.read", group: "Finance" },
  { label: "Ledgers", href: "/admin/ledgers", icon: BookOpen, permission: "accounting.read", group: "Finance" },
  { label: "Expenses", href: "/admin/expenses", icon: Wallet, permission: "expenses.read", group: "Finance" },

  { label: "AI Agent", href: "/admin/agent", icon: Bot, permission: "ai.use", group: "Intelligence" },
  { label: "AI Assistant", href: "/admin/ai", icon: Sparkles, permission: "ai.read", group: "Intelligence" },
  { label: "Reports", href: "/admin/reports", icon: FileText, permission: "reports.read", group: "Intelligence" },
  { label: "Data Warehouse", href: "/admin/warehouse", icon: Database, permission: "analytics.read", group: "Intelligence" },
  { label: "WhatsApp", href: "/admin/whatsapp", icon: MessageCircle, permission: "whatsapp.read", group: "Intelligence" },

  { label: "Branches", href: "/admin/branches", icon: Building2, permission: "branches.read", group: "System" },
  { label: "Users", href: "/admin/users", icon: UserCog, permission: "users.read", group: "System" },
  { label: "Roles & Permissions", href: "/admin/roles", icon: ShieldCheck, permission: "roles.read", group: "System" },
  { label: "Notifications", href: "/admin/notifications", icon: Bell, permission: "notifications.read", group: "System" },
  { label: "Audit Logs", href: "/admin/audit", icon: ShieldCheck, permission: "audit.read", group: "System" },
  { label: "Settings", href: "/admin/settings", icon: Settings, permission: "settings.read", group: "System" },
];

export const NAV_GROUPS = ["Overview", "Sales", "Catalog", "People", "Finance", "Intelligence", "System"];
