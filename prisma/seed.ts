/* eslint-disable no-console */
import bcrypt from "bcryptjs";
import {
  ROLE_META,
  ROLE_PERMISSIONS,
  allPermissionKeys,
  type RoleName,
} from "../src/config/rbac";
// Use the shared, BigInt-aware extended client so monetary columns are read back
// as plain `number` (the schema stores money as BigInt to avoid INT overflow).
import { prisma } from "../src/lib/prisma";

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function slugify(s: string) {
  return s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
function daysAgo(n: number) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

export async function seedDatabase() {
  console.log("🌱 Seeding database...");

  // --- Clean (order matters for FKs) ---
  await prisma.$transaction([
    prisma.aIMessage.deleteMany(),
    prisma.aIConversation.deleteMany(),
    prisma.journalLine.deleteMany(),
    prisma.journalEntry.deleteMany(),
    prisma.account.deleteMany(),
    prisma.whatsAppMessage.deleteMany(),
    prisma.whatsAppTemplate.deleteMany(),
    prisma.returnItem.deleteMany(),
    prisma.returnRequest.deleteMany(),
    prisma.bundleItem.deleteMany(),
    prisma.bundle.deleteMany(),
    prisma.answer.deleteMany(),
    prisma.question.deleteMany(),
    prisma.reviewImage.deleteMany(),
    prisma.shipmentItem.deleteMany(),
    prisma.shipment.deleteMany(),
    prisma.couponRedemption.deleteMany(),
    prisma.coupon.deleteMany(),
    prisma.walletTransaction.deleteMany(),
    prisma.giftCard.deleteMany(),
    prisma.rewardRedemption.deleteMany(),
    prisma.reward.deleteMany(),
    prisma.stockNotification.deleteMany(),
    prisma.invoice.deleteMany(),
    prisma.pOSSaleItem.deleteMany(),
    prisma.pOSSale.deleteMany(),
    prisma.orderItem.deleteMany(),
    prisma.order.deleteMany(),
    prisma.cartItem.deleteMany(),
    prisma.cart.deleteMany(),
    prisma.wishlistItem.deleteMany(),
    prisma.review.deleteMany(),
    prisma.supplierReturnItem.deleteMany(),
    prisma.supplierReturn.deleteMany(),
    prisma.inventoryLayer.deleteMany(),
    prisma.goodsReceiptItem.deleteMany(),
    prisma.goodsReceipt.deleteMany(),
    prisma.purchaseOrderItem.deleteMany(),
    prisma.purchaseOrder.deleteMany(),
    prisma.supplierLedger.deleteMany(),
    prisma.supplier.deleteMany(),
    prisma.loyaltyTransaction.deleteMany(),
    prisma.customerLedger.deleteMany(),
    prisma.customerNote.deleteMany(),
    prisma.campaign.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.stockMovement.deleteMany(),
    prisma.batch.deleteMany(),
    prisma.stockLevel.deleteMany(),
    prisma.productImage.deleteMany(),
    prisma.product.deleteMany(),
    prisma.category.deleteMany(),
    prisma.brand.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.session.deleteMany(),
    prisma.referral.deleteMany(),
    prisma.customer.deleteMany(),
    prisma.warehouse.deleteMany(),
    prisma.user.deleteMany(),
    prisma.rolePermission.deleteMany(),
    prisma.permission.deleteMany(),
    prisma.role.deleteMany(),
    prisma.branch.deleteMany(),
    prisma.setting.deleteMany(),
  ]);

  // --- Permissions ---
  const permKeys = allPermissionKeys();
  await prisma.permission.createMany({ data: permKeys });
  const allPerms = await prisma.permission.findMany();
  const permByKey = new Map(allPerms.map((p) => [p.key, p.id]));

  // --- Roles + role permissions ---
  const roleIds: Record<string, string> = {};
  for (const roleName of Object.keys(ROLE_META) as RoleName[]) {
    const meta = ROLE_META[roleName];
    const role = await prisma.role.create({
      data: { name: roleName, label: meta.label, description: meta.description, isSystem: meta.isSystem },
    });
    roleIds[roleName] = role.id;
    const assigned = ROLE_PERMISSIONS[roleName];
    const keys = assigned === "*" ? allPerms.map((p) => p.key) : assigned;
    if (keys.length) {
      await prisma.rolePermission.createMany({
        data: keys.map((k) => ({ roleId: role.id, permissionId: permByKey.get(k)! })).filter((x) => x.permissionId),
      });
    }
  }
  console.log("✓ Roles & permissions");

  // --- Branch + warehouse ---
  const branch = await prisma.branch.create({
    data: { name: "Main Store — Lahore", code: "BR-LHR", address: "Liberty Market, Lahore", phone: "+92 300 1234567" },
  });
  const branch2 = await prisma.branch.create({
    data: { name: "Karachi Outlet", code: "BR-KHI", address: "Tariq Road, Karachi", phone: "+92 321 7654321" },
  });
  await prisma.warehouse.create({ data: { name: "Main Warehouse", code: "WH-01", branchId: branch.id } });

  // --- Users ---
  const pwd = await bcrypt.hash("password123", 10);
  const staff = [
    { name: "Super Admin", email: "admin@omniretail.pk", role: "SUPER_ADMIN" },
    { name: "Ayesha Khan", email: "owner@omniretail.pk", role: "BUSINESS_OWNER" },
    { name: "Bilal Ahmed", email: "manager@omniretail.pk", role: "MANAGER" },
    { name: "Sana Malik", email: "accountant@omniretail.pk", role: "ACCOUNTANT" },
    { name: "Usman Tariq", email: "cashier@omniretail.pk", role: "CASHIER" },
    { name: "Hina Raza", email: "inventory@omniretail.pk", role: "INVENTORY_STAFF" },
    { name: "Omar Farooq", email: "support@omniretail.pk", role: "CUSTOMER_SUPPORT" },
  ];
  for (const s of staff) {
    await prisma.user.create({
      data: { name: s.name, email: s.email, passwordHash: pwd, roleId: roleIds[s.role], branchId: branch.id },
    });
  }
  console.log("✓ Staff users (password: password123)");

  // --- Brands ---
  const brandNames = ["Nike", "Apple", "Samsung", "Adidas", "Sony", "Generic"];
  const brands = [];
  for (const b of brandNames) {
    brands.push(await prisma.brand.create({ data: { name: b, slug: slugify(b) } }));
  }

  // --- Categories (nested) ---
  const catTree: Record<string, string[]> = {
    Electronics: ["Mobiles", "Laptops", "Audio", "Accessories"],
    Fashion: ["Men", "Women", "Footwear"],
    "Home & Living": ["Kitchen", "Decor"],
    Groceries: ["Beverages", "Snacks"],
  };
  const subCats: { id: string; name: string }[] = [];
  for (const [parent, children] of Object.entries(catTree)) {
    const p = await prisma.category.create({ data: { name: parent, slug: slugify(parent) } });
    for (const c of children) {
      const sc = await prisma.category.create({ data: { name: c, slug: slugify(`${parent}-${c}`), parentId: p.id } });
      subCats.push({ id: sc.id, name: c });
    }
  }
  console.log("✓ Brands & categories");

  // --- Products ---
  const productSeeds = [
    ["iPhone 15 Pro", "Mobiles", "Apple", 280000, 349000],
    ["Samsung Galaxy S24", "Mobiles", "Samsung", 220000, 289000],
    ["MacBook Air M3", "Laptops", "Apple", 350000, 429000],
    ["Sony WH-1000XM5", "Audio", "Sony", 78000, 99000],
    ["AirPods Pro 2", "Audio", "Apple", 62000, 79000],
    ["Nike Air Max 270", "Footwear", "Nike", 18000, 27999],
    ["Adidas Ultraboost", "Footwear", "Adidas", 22000, 32999],
    ["Samsung 55\" 4K TV", "Electronics", "Samsung", 145000, 189000],
    ["USB-C Fast Charger", "Accessories", "Generic", 1200, 2499],
    ["Wireless Mouse", "Accessories", "Generic", 1800, 3499],
    ["Men's Cotton Shirt", "Men", "Generic", 1500, 2999],
    ["Women's Summer Dress", "Women", "Generic", 2200, 4499],
    ["Stainless Steel Pan", "Kitchen", "Generic", 2500, 4999],
    ["Ceramic Vase", "Decor", "Generic", 1200, 2799],
    ["Organic Green Tea", "Beverages", "Generic", 600, 1299],
    ["Mixed Nuts 500g", "Snacks", "Generic", 900, 1799],
    ["Mechanical Keyboard", "Accessories", "Generic", 6500, 11999],
    ["Bluetooth Speaker", "Audio", "Sony", 8500, 14999],
    ["Running Shorts", "Men", "Nike", 1800, 3499],
    ["Smart Watch", "Accessories", "Samsung", 32000, 45999],
  ];

  const brandMap = new Map(brands.map((b) => [b.name, b.id]));
  const subCatMap = new Map(subCats.map((c) => [c.name, c.id]));
  // Local, clean on-white product images (fast + look like a real store).
  const IMG: Record<string, string> = {
    "iPhone 15 Pro": "/products/iphone-15-pro.png",
    "Samsung Galaxy S24": "/products/samsung-galaxy-s24.png",
    "Sony WH-1000XM5": "/products/sony-wh-1000xm5.png",
    "AirPods Pro 2": "/products/airpods-pro-2.png",
    "Smart Watch": "/products/smart-watch.png",
    "MacBook Air M3": "/products/macbook-air-m3.png",
    "Bluetooth Speaker": "/products/bluetooth-speaker.png",
    "Mechanical Keyboard": "/products/mechanical-keyboard.png",
    "Wireless Mouse": "/products/wireless-mouse.png",
    "USB-C Fast Charger": "/products/usb-c-charger.png",
    'Samsung 55" 4K TV': "/products/samsung-tv.svg",
    "Nike Air Max 270": "/products/nike-air-max.svg",
    "Adidas Ultraboost": "/products/adidas-ultraboost.svg",
    "Men's Cotton Shirt": "/products/mens-shirt.svg",
    "Women's Summer Dress": "/products/womens-dress.svg",
    "Running Shorts": "/products/running-shorts.svg",
    "Ceramic Vase": "/products/ceramic-vase.svg",
    "Stainless Steel Pan": "/products/stainless-steel-pan.svg",
    "Organic Green Tea": "/products/organic-green-tea.svg",
    "Mixed Nuts 500g": "/products/mixed-nuts.svg",
  };
  const products: any[] = [];
  let pi = 0;
  for (const [name, cat, brand, cost, price] of productSeeds) {
    pi++;
    const p = await prisma.product.create({
      data: {
        name: name as string,
        slug: slugify(name as string),
        sku: `SKU-${String(pi).padStart(4, "0")}`,
        barcode: `200${String(1000000 + pi).padStart(10, "0")}`,
        description: `High quality ${name}. Backed by warranty and fast delivery across Pakistan.`,
        categoryId: subCatMap.get(cat as string) ?? null,
        brandId: brandMap.get(brand as string) ?? null,
        costPrice: (cost as number) * 100,
        sellingPrice: (price as number) * 100,
        taxRate: 17,
        weight: randInt(100, 2000),
        dimensions: `${randInt(10, 40)}x${randInt(10, 30)}x${randInt(2, 20)} cm`,
        status: "ACTIVE",
        isFeatured: Math.random() > 0.6,
        reorderLevel: randInt(5, 15),
        tags: rand([["new", "trending"], ["sale", "popular"], ["premium"], ["bestseller"]]).join(","),
        rating: Number((3.5 + Math.random() * 1.5).toFixed(1)),
        reviewCount: randInt(3, 120),
        soldCount: randInt(0, 400),
        images: {
          create: [
            { url: IMG[name as string] ?? "/products/iphone-15-pro.png", isPrimary: true, sortOrder: 0 },
          ],
        },
      },
    });
    const qty = randInt(0, 80);
    await prisma.stockLevel.create({ data: { productId: p.id, branchId: branch.id, quantity: qty } });
    await prisma.stockLevel.create({ data: { productId: p.id, branchId: branch2.id, quantity: randInt(0, 40) } });
    await prisma.stockMovement.create({
      data: { productId: p.id, type: "IN", quantity: qty, reference: "INITIAL", note: "Opening stock" },
    });
    products.push(p);
  }
  console.log(`✓ ${products.length} products + stock`);

  // --- Bundles (upsell / cross-sell) ---
  if (products.length >= 6) {
    const bundleSeeds = [
      {
        name: "Home Office Starter Kit",
        description: "Everything you need to set up a productive workspace at home — at a bundle discount.",
        discountPct: 12,
        items: [products[0], products[1], products[2]].map((p, i) => ({ productId: p.id, quantity: i === 0 ? 1 : 1 })),
      },
      {
        name: "Everyday Essentials Combo",
        description: "Our most popular picks bundled together to save you more.",
        discountPct: 10,
        items: [products[3], products[4]].map((p) => ({ productId: p.id, quantity: 1 })),
      },
    ];
    for (const b of bundleSeeds) {
      const listTotal = b.items.reduce((s, it) => {
        const prod = products.find((p) => p.id === it.productId);
        return s + Number(prod?.sellingPrice ?? 0) * it.quantity;
      }, 0);
      const price = Math.round(listTotal * (1 - b.discountPct / 100));
      let slug = b.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
      await prisma.bundle.create({
        data: {
          name: b.name, slug, description: b.description, price, status: "ACTIVE", isFeatured: true,
          items: { create: b.items },
        },
      });
    }
    console.log(`✓ ${bundleSeeds.length} bundles`);
  }

  // --- Coupons (promo codes) ---
  const inDays = (n: number) => new Date(Date.now() + n * 86400000);
  await prisma.coupon.createMany({
    data: [
      { code: "WELCOME10", description: "10% off your first order", type: "PERCENT", value: 10, minSubtotal: 0, maxDiscount: 500000, isActive: true },
      { code: "EID25", description: "Eid special — 25% off (max Rs 10,000)", type: "PERCENT", value: 25, minSubtotal: 500000, maxDiscount: 1000000, usageLimit: 100, expiresAt: inDays(30), isActive: true },
      { code: "FLAT500", description: "Rs 500 off orders over Rs 5,000", type: "FIXED", value: 50000, minSubtotal: 500000, perCustomerLimit: 1, isActive: true },
      { code: "FREESHIP", description: "Free shipping on any order", type: "FREE_SHIPPING", value: 0, isActive: true },
    ],
  });
  console.log("✓ 4 coupons");

  // --- Loyalty rewards catalog ---
  await prisma.reward.createMany({
    data: [
      { name: "Rs 500 Store Credit", description: "Redeem points for Rs 500 wallet credit.", pointsCost: 500, type: "STORE_CREDIT", value: 50000, minTier: "BRONZE", isActive: true },
      { name: "Rs 1,500 Store Credit", description: "Redeem points for Rs 1,500 wallet credit.", pointsCost: 1400, type: "STORE_CREDIT", value: 150000, minTier: "SILVER", isActive: true },
      { name: "10% Off Coupon", description: "A single-use 10% discount code.", pointsCost: 800, type: "DISCOUNT_PERCENT", value: 10, minTier: "BRONZE", isActive: true },
      { name: "Free Shipping Voucher", description: "One free-shipping code on your next order.", pointsCost: 300, type: "FREE_SHIPPING", value: 0, minTier: "BRONZE", isActive: true },
      { name: "VIP: 20% Off", description: "Gold+ exclusive 20% discount code.", pointsCost: 2000, type: "DISCOUNT_PERCENT", value: 20, minTier: "GOLD", isActive: true },
    ],
  });
  console.log("✓ 5 rewards");

  // --- Demo gift card (for redemption testing) ---
  await prisma.giftCard.create({
    data: { code: "GIFT-DEMO-2000-CARD", initialAmount: 200000, balance: 200000, status: "ACTIVE", message: "Welcome gift!" },
  });
  console.log("✓ 1 demo gift card");

  // --- Suppliers ---
  const supplierSeeds = [
    ["TechWorld Distributors", "tech@supplier.pk", "+92 42 111000", "Hall Road, Lahore"],
    ["Fashion Hub Imports", "fashion@supplier.pk", "+92 21 222333", "Karachi"],
    ["Global Electronics Co", "global@supplier.pk", "+92 51 444555", "Islamabad"],
    ["Daily Goods Supply", "daily@supplier.pk", "+92 42 666777", "Lahore"],
  ];
  const suppliers = [];
  for (const [name, email, phone, address] of supplierSeeds) {
    suppliers.push(
      await prisma.supplier.create({
        data: { name, email, phone, address, contactName: "Sales Dept", products: "Various", balance: randInt(0, 500000) * 100 },
      })
    );
  }

  // Assign each product a preferred supplier (so POs can auto-group by supplier).
  const supByName = Object.fromEntries(suppliers.map((s) => [s.name, s.id]));
  const techSuppliers = [supByName["TechWorld Distributors"], supByName["Global Electronics Co"]];
  const productsWithCat = await prisma.product.findMany({ select: { id: true, category: { select: { name: true } } } });
  for (const p of productsWithCat) {
    const cat = (p.category?.name || "").toLowerCase();
    let supplierId: string;
    if (/mobile|laptop|audio|electronic|accessor|watch/.test(cat)) supplierId = rand(techSuppliers);
    else if (/fashion|men|women|footwear|apparel|cloth/.test(cat)) supplierId = supByName["Fashion Hub Imports"];
    else supplierId = supByName["Daily Goods Supply"];
    await prisma.product.update({ where: { id: p.id }, data: { preferredSupplierId: supplierId } });
  }

  // --- Customers ---
  const firstNames = ["Ali", "Fatima", "Hassan", "Zainab", "Ahmed", "Maryam", "Hamza", "Aisha", "Saad", "Noor", "Bilal", "Sana"];
  const lastNames = ["Khan", "Malik", "Sheikh", "Butt", "Qureshi", "Chaudhry", "Hashmi", "Awan"];
  const cities = ["Lahore", "Karachi", "Islamabad", "Rawalpindi", "Faisalabad", "Multan"];
  const segments = ["REGULAR", "VIP", "WHOLESALE", "NEW"];
  const levels = ["BRONZE", "SILVER", "GOLD", "PLATINUM"];
  const custPwd = await bcrypt.hash("password123", 10);
  const customers = [];

  // one customer with login
  const demoCustUser = await prisma.user.create({
    data: { name: "Demo Customer", email: "customer@omniretail.pk", passwordHash: custPwd, roleId: roleIds["CUSTOMER"] },
  });
  const demoCustomer = await prisma.customer.create({
    data: {
      name: "Demo Customer", email: "customer@omniretail.pk", phone: "+92 300 0000000",
      address: "House 1, Street 1", city: "Lahore", userId: demoCustUser.id,
      segment: "VIP", membershipLevel: "GOLD", loyaltyPoints: 1250, referralCode: "DEMO2000",
    },
  });
  customers.push(demoCustomer);

  for (let i = 0; i < 24; i++) {
    const name = `${rand(firstNames)} ${rand(lastNames)}`;
    customers.push(
      await prisma.customer.create({
        data: {
          name,
          email: `${slugify(name)}${i}@example.com`,
          phone: `+92 3${randInt(0, 4)}${randInt(0, 9)} ${randInt(1000000, 9999999)}`,
          address: `House ${randInt(1, 200)}, Block ${rand(["A", "B", "C"])}`,
          city: rand(cities),
          segment: rand(segments),
          membershipLevel: rand(levels),
          loyaltyPoints: randInt(0, 3000),
        },
      })
    );
  }
  console.log(`✓ ${customers.length} customers, ${suppliers.length} suppliers`);

  // --- WhatsApp templates ---
  const templates = [
    ["ORDER_CONFIRMATION", "Order Confirmation", "Hi {{name}}, your order {{order}} has been confirmed! Total: {{total}}. Thank you for shopping with us."],
    ["PAYMENT_CONFIRMATION", "Payment Confirmation", "Hi {{name}}, we received your payment of {{total}} for order {{order}}. ✅"],
    ["ORDER_SHIPPED", "Order Shipped", "Good news {{name}}! Order {{order}} has shipped. Track it here: {{tracking}}"],
    ["ORDER_DELIVERED", "Order Delivered", "Hi {{name}}, your order {{order}} has been delivered. Enjoy! 🎉"],
    ["ORDER_CANCELLED", "Order Cancelled", "Hi {{name}}, your order {{order}} has been cancelled. Any amount charged will be refunded."],
    ["RETURN_REQUESTED", "Return Requested", "Hi {{name}}, we've received your return request {{rma}} for order {{order}}. We'll review it shortly."],
    ["RETURN_STATUS", "Return Status Update", "Hi {{name}}, your return {{rma}} for order {{order}} is now {{status}}."],
    ["INVOICE_SENT", "Invoice Sent", "Hi {{name}}, please find your invoice {{invoice}} for {{total}} attached."],
  ];
  for (const [key, name, body] of templates) {
    await prisma.whatsAppTemplate.create({ data: { key, name, body } });
  }

  // --- Chart of accounts ---
  const accounts = [
    ["1000", "Cash", "ASSET"], ["1010", "Bank", "ASSET"], ["1200", "Accounts Receivable", "ASSET"],
    ["1300", "Inventory", "ASSET"], ["2000", "Accounts Payable", "LIABILITY"], ["3000", "Owner Equity", "EQUITY"],
    ["4000", "Sales Revenue", "INCOME"], ["5000", "Cost of Goods Sold", "EXPENSE"], ["6000", "Operating Expenses", "EXPENSE"],
  ];
  for (const [code, name, type] of accounts) {
    await prisma.account.create({ data: { code, name, type } });
  }

  // --- Orders (online) + invoices ---
  let orderNo = 1000;
  for (let i = 0; i < 40; i++) {
    const cust = rand(customers);
    const itemCount = randInt(1, 4);
    const chosen = Array.from({ length: itemCount }, () => rand(products));
    let subtotal = 0;
    const items = chosen.map((p) => {
      const q = randInt(1, 3);
      const total = p.sellingPrice * q;
      subtotal += total;
      return { productId: p.id, name: p.name, quantity: q, unitPrice: p.sellingPrice, total };
    });
    const discount = Math.random() > 0.7 ? Math.round(subtotal * 0.1) : 0;
    const tax = Math.round((subtotal - discount) * 0.17);
    const shipping = 25000;
    const total = subtotal - discount + tax + shipping;
    const status = rand(["DELIVERED", "DELIVERED", "SHIPPED", "PROCESSING", "PENDING", "CONFIRMED"]);
    const createdAt = daysAgo(randInt(0, 60));

    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-${++orderNo}`,
        customerId: cust.id, branchId: branch.id, channel: "ONLINE",
        status, paymentStatus: status === "DELIVERED" ? "PAID" : rand(["PAID", "UNPAID"]),
        paymentMethod: rand(["EASYPAISA", "JAZZCASH", "COD", "BANK", "CASH"]),
        subtotal, discount, tax, shipping, total,
        shippingName: cust.name, shippingPhone: cust.phone, shippingAddress: cust.address, shippingCity: cust.city,
        trackingCode: `TRK${randInt(100000, 999999)}`,
        createdAt, updatedAt: createdAt,
        items: { create: items },
      },
    });
    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${orderNo}`, type: "SALES", customerId: cust.id, orderId: order.id,
        subtotal, discount, tax, total, status: order.paymentStatus === "PAID" ? "PAID" : "ISSUED", createdAt,
      },
    });
  }
  // Guaranteed RECENT DELIVERED order for the demo customer so the returns
  // flow is always testable out-of-the-box (within the 14-day return window).
  {
    const chosen = [products[0], products[5], products[8]].filter(Boolean);
    let subtotal = 0;
    const items = chosen.map((p) => {
      const q = 1;
      const total = p.sellingPrice * q;
      subtotal += total;
      return { productId: p.id, name: p.name, quantity: q, unitPrice: p.sellingPrice, total };
    });
    const discount = 0;
    const tax = Math.round(subtotal * 0.17);
    const shipping = 25000;
    const total = subtotal - discount + tax + shipping;
    const createdAt = daysAgo(3);
    const order = await prisma.order.create({
      data: {
        orderNumber: `ORD-${++orderNo}`,
        customerId: demoCustomer.id, branchId: branch.id, channel: "ONLINE",
        status: "DELIVERED", paymentStatus: "PAID", paymentMethod: "EASYPAISA",
        subtotal, discount, tax, shipping, total,
        shippingName: demoCustomer.name, shippingPhone: demoCustomer.phone,
        shippingAddress: demoCustomer.address, shippingCity: demoCustomer.city,
        trackingCode: `TRK${randInt(100000, 999999)}`,
        createdAt, updatedAt: createdAt,
        items: { create: items },
      },
    });
    await prisma.invoice.create({
      data: {
        invoiceNumber: `INV-${orderNo}`, type: "SALES", customerId: demoCustomer.id, orderId: order.id,
        subtotal, discount, tax, total, status: "PAID", createdAt,
      },
    });
  }
  console.log("✓ 40 online orders + invoices (+ 1 recent delivered demo order)");

  // --- POS sales ---
  let receiptNo = 5000;
  for (let i = 0; i < 30; i++) {
    const itemCount = randInt(1, 3);
    const chosen = Array.from({ length: itemCount }, () => rand(products));
    let subtotal = 0;
    const items = chosen.map((p) => {
      const q = randInt(1, 2);
      const total = p.sellingPrice * q;
      subtotal += total;
      return { productId: p.id, name: p.name, quantity: q, unitPrice: p.sellingPrice, total };
    });
    const discount = Math.random() > 0.8 ? Math.round(subtotal * 0.05) : 0;
    const tax = Math.round((subtotal - discount) * 0.17);
    const total = subtotal - discount + tax;
    const paid = total + (Math.random() > 0.5 ? randInt(0, 500) * 100 : 0);
    const createdAt = daysAgo(randInt(0, 30));
    await prisma.pOSSale.create({
      data: {
        receiptNumber: `RCP-${++receiptNo}`, branchId: branch.id, cashier: "Usman Tariq",
        customerId: Math.random() > 0.5 ? rand(customers).id : null,
        subtotal, discount, tax, total, amountPaid: paid, changeDue: paid - total,
        paymentMethod: rand(["CASH", "EASYPAISA", "JAZZCASH"]), createdAt,
        items: { create: items },
      },
    });
  }
  console.log("✓ 30 POS sales");

  // --- Expenses ---
  const expenseCats = ["RENT", "SALARIES", "UTILITIES", "MARKETING", "MISC"];
  for (let i = 0; i < 24; i++) {
    const cat = rand(expenseCats);
    await prisma.expense.create({
      data: {
        category: cat,
        description: `${cat[0]}${cat.slice(1).toLowerCase()} payment`,
        amount: randInt(5000, 150000) * 100,
        date: daysAgo(randInt(0, 90)),
        paidTo: rand(["Landlord", "Staff", "K-Electric", "Facebook Ads", "Misc Vendor"]),
        method: rand(["CASH", "BANK"]),
      },
    });
  }

  // --- Purchase orders ---
  let poNo = 700;
  for (let i = 0; i < 8; i++) {
    const sup = rand(suppliers);
    const chosen = Array.from({ length: randInt(1, 3) }, () => rand(products));
    const status = rand(["RECEIVED", "ORDERED", "PAID", "PARTIAL"]);
    let subtotal = 0;
    // Cost varies ±8% over time so the supplier scorecard price-trend has signal.
    const costFactor = 1 + (Math.random() - 0.4) * 0.16;
    const items = chosen.map((p) => {
      const q = randInt(10, 50);
      const unitCost = Math.round(p.costPrice * costFactor);
      // Short delivery on some receipts; over-delivery occasionally.
      const isReceived = status === "RECEIVED" || status === "PAID";
      const received = isReceived
        ? (Math.random() > 0.8 ? q - randInt(1, Math.min(5, q - 1)) : q) // 20% short
        : (status === "PARTIAL" ? Math.floor(q * (0.4 + Math.random() * 0.3)) : 0);
      const total = unitCost * q;
      subtotal += total;
      return { productId: p.id, quantity: q, received, unitCost, total };
    });
    const tax = Math.round(subtotal * 0.17);
    const createdAt = daysAgo(randInt(10, 60));
    const expectedAt = new Date(createdAt.getTime() + randInt(3, 12) * 86400000);
    const po = await prisma.purchaseOrder.create({
      data: {
        poNumber: `PO-${++poNo}`, supplierId: sup.id, status,
        subtotal, tax, total: subtotal + tax, amountPaid: status === "PAID" ? subtotal + tax : 0,
        createdAt, expectedAt,
        receivedAt: (status === "RECEIVED" || status === "PAID") ? new Date(expectedAt.getTime() + rand([-2, -1, 0, 1, 3]) * 86400000) : null,
        items: { create: items },
      },
      include: { items: true },
    });
    // Create a GoodsReceipt (GRN) for any PO that has received something, plus
    // FIFO inventory layers at landed cost (with occasional freight/duty).
    const grnItems = po.items.filter((i) => i.received > 0);
    if (grnItems.length) {
      const goodsValue = grnItems.reduce((s, i) => s + Number(i.unitCost) * i.received, 0);
      // Some receipts carry landed charges (~3-6% of goods value).
      const hasLanded = Math.random() > 0.5;
      const landed = hasLanded ? Math.round(goodsValue * (0.03 + Math.random() * 0.03)) : 0;
      const freight = Math.round(landed * 0.7);
      const duty = landed - freight;
      const grnTotal = goodsValue + landed;
      const grnTotalWithTax = grnTotal + Math.round(grnTotal * 0.17);
      const receiptDate = po.receivedAt ?? new Date(createdAt.getTime() + randInt(4, 14) * 86400000);
      const grn = await prisma.goodsReceipt.create({
        data: {
          grnNumber: `GRN-${5000 + poNo}`, poId: po.id, receivedBy: "inventory@omniretail.pk",
          freight, duty, goodsValue, total: grnTotal, createdAt: receiptDate,
          items: {
            create: grnItems.map((i) => {
              const lineVal = Number(i.unitCost) * i.received;
              const landedShare = goodsValue > 0 ? Math.round((landed * lineVal) / goodsValue) : 0;
              const landedUnitCost = Number(i.unitCost) + Math.round(landedShare / i.received);
              return { poItemId: i.id, productId: i.productId, quantity: i.received, unitCost: i.unitCost, landedUnitCost };
            }),
          },
        },
        include: { items: true },
      });
      // FIFO layer per received line (at landed unit cost, all remaining).
      for (const gi of grn.items) {
        await prisma.inventoryLayer.create({
          data: { productId: gi.productId, grnId: grn.id, unitCost: gi.landedUnitCost, quantity: gi.quantity, remaining: gi.quantity, source: "GRN", createdAt: receiptDate },
        });
      }
    }
  }

  // Backfill each product's weighted-average landed cost from its remaining layers.
  const layerAgg = await prisma.inventoryLayer.groupBy({ by: ["productId"], where: { remaining: { gt: 0 } }, _sum: { remaining: true } });
  for (const row of layerAgg) {
    const layers = await prisma.inventoryLayer.findMany({ where: { productId: row.productId, remaining: { gt: 0 } }, select: { remaining: true, unitCost: true } });
    const qty = layers.reduce((s, l) => s + l.remaining, 0);
    const val = layers.reduce((s, l) => s + l.remaining * Number(l.unitCost), 0);
    if (qty > 0) await prisma.product.update({ where: { id: row.productId }, data: { avgCost: Math.round(val / qty) } });
  }

  // PO approval threshold: POs at/above Rs 300,000 need manager approval.
  await prisma.setting.upsert({ where: { key: "po_approval_threshold" }, update: { value: "30000000" }, create: { key: "po_approval_threshold", value: "30000000" } });
  console.log("✓ Expenses & purchase orders (GRN, FIFO layers, landed cost, approval threshold)");

  // --- Batches (expiry tracking) for grocery products ---
  const perishables = products.filter((p) => ["Organic Green Tea", "Mixed Nuts 500g"].includes(p.name));
  for (const p of perishables) {
    for (let i = 0; i < 2; i++) {
      const exp = new Date();
      exp.setDate(exp.getDate() + rand([15, 45, 120, -10]));
      await prisma.batch.create({ data: { productId: p.id, batchNo: `BATCH-${randInt(1000, 9999)}`, quantity: randInt(10, 60), expiryDate: exp } });
    }
  }

  // --- Sample campaigns ---
  await prisma.campaign.create({ data: { name: "Eid Mega Sale", segment: "ALL", channel: "WHATSAPP", message: "Hi {{name}}, enjoy up to 40% off this Eid! 🎉", status: "SENT", sentCount: 25, scheduledAt: daysAgo(5) } });
  await prisma.campaign.create({ data: { name: "VIP Early Access", segment: "VIP", channel: "WHATSAPP", message: "Hi {{name}}, exclusive early access for our VIP members.", status: "DRAFT" } });

  // --- Reviews ---
  for (const p of products) {
    const n = randInt(0, 4);
    for (let i = 0; i < n; i++) {
      const c = rand(customers);
      await prisma.review.create({
        data: {
          productId: p.id, customerId: c.id, authorName: c.name, rating: randInt(3, 5),
          title: rand(["Great product!", "Highly recommend", "Good value", "Loved it", "As described"]),
          body: "Quality is excellent and delivery was fast. Would buy again.",
          createdAt: daysAgo(randInt(0, 60)),
        },
      });
    }
  }

  // --- Notifications ---
  const lowStock = await prisma.stockLevel.findMany({
    where: { branchId: branch.id, quantity: { lte: 12 } },
    include: { product: true }, take: 5,
  });
  for (const s of lowStock) {
    await prisma.notification.create({
      data: { type: "LOW_STOCK", title: "Low stock alert", body: `${s.product.name} is low (${s.quantity} left)`, link: "/admin/inventory" },
    });
  }
  await prisma.notification.create({ data: { type: "SYSTEM", title: "Welcome to OmniRetail ERP", body: "Your system is ready. Explore the dashboard." } });

  // --- Settings ---
  const settings: [string, string][] = [
    ["business_name", "OmniRetail Pakistan"],
    ["business_email", "hello@omniretail.pk"],
    ["business_phone", "+92 42 111 222 333"],
    ["business_address", "Liberty Market, Gulberg III, Lahore"],
    ["currency", "PKR"],
    ["tax_rate", "17"],
    ["tax_label", "GST"],
    ["invoice_prefix", "INV"],
    ["invoice_footer", "Thank you for your business!"],
    ["payment_methods", JSON.stringify(["CASH", "EASYPAISA", "JAZZCASH", "COD", "BANK"])],
    // Manual-payment account details shown to customers at checkout (editable in Settings).
    ["easypaisa_number", "0300 1234567"],
    ["easypaisa_name", "OmniRetail Pakistan"],
    ["jazzcash_number", "0301 7654321"],
    ["jazzcash_name", "OmniRetail Pakistan"],
    ["bank_number", "PK00 MEZN 0000 1234 5678 90"],
    ["bank_name", "Meezan Bank — OmniRetail Pakistan"],
    ["ai_model", process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free"],
    ["wa_provider", "ultramsg"],
    ["referral_referee_reward", "30000"], // Rs 300 for the new customer (paisa)
    ["referral_referrer_reward", "50000"], // Rs 500 for the inviter (paisa)
  ];
  for (const [key, value] of settings) {
    await prisma.setting.create({ data: { key, value } });
  }

  // --- Journal entries / account balances (double-entry) for seeded sales & expenses ---
  const acc = await prisma.account.findMany();
  const accByCode = new Map(acc.map((a) => [a.code, a]));
  async function post(reference: string, description: string, date: Date, lines: { code: string; debit?: number; credit?: number }[]) {
    const entry = await prisma.journalEntry.create({
      data: { reference, description, date, lines: { create: lines.map((l) => ({ accountId: accByCode.get(l.code)!.id, debit: l.debit ?? 0, credit: l.credit ?? 0 })) } },
    });
    for (const l of lines) {
      const a = accByCode.get(l.code)!;
      const sign = ["ASSET", "EXPENSE"].includes(a.type) ? 1 : -1;
      await prisma.account.update({ where: { id: a.id }, data: { balance: { increment: sign * ((l.debit ?? 0) - (l.credit ?? 0)) } } });
    }
    return entry;
  }
  const allOrders = await prisma.order.findMany({ where: { status: { not: "CANCELLED" } }, include: { items: { include: { product: { select: { costPrice: true } } } } } });
  for (const o of allOrders) {
    const net = o.total - o.tax;
    const cogs = o.items.reduce((s, it) => s + it.product.costPrice * it.quantity, 0);
    const lines = [{ code: o.paymentStatus === "PAID" ? "1000" : "1200", debit: o.total }, { code: "4000", credit: net }];
    if (o.tax > 0) lines.push({ code: "2000", credit: o.tax });
    if (cogs > 0) { lines.push({ code: "5000", debit: cogs }); lines.push({ code: "1300", credit: cogs }); }
    await post(`JE-${o.orderNumber}`, `Sale ${o.orderNumber}`, o.createdAt, lines);
  }
  const allExp = await prisma.expense.findMany();
  for (const e of allExp) {
    await post(`JE-EXP-${e.id.slice(-6)}`, `Expense ${e.category}`, e.date, [{ code: "6000", debit: e.amount }, { code: e.method === "BANK" ? "1010" : "1000", credit: e.amount }]);
  }
  console.log(`✓ Posted ${allOrders.length} sale + ${allExp.length} expense journal entries`);

  console.log("✅ Seed complete!");
  console.log("\n🔑 Login credentials (password: password123):");
  console.log("   Admin:    admin@omniretail.pk");
  console.log("   Owner:    owner@omniretail.pk");
  console.log("   Cashier:  cashier@omniretail.pk");
  console.log("   Customer: customer@omniretail.pk");
}

// Allow running directly (`tsx prisma/seed.ts`) — always re-seeds (dev/demo).
// When imported (by prisma/init.ts) the caller decides when to run it.
const isDirectRun = process.argv[1]?.endsWith("seed.ts") || process.argv[1]?.endsWith("seed.js");
if (isDirectRun) {
  seedDatabase()
    .catch((e) => {
      console.error(e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
