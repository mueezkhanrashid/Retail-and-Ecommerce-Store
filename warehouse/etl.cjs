/* ============================================================
   ETL — Extract from operational DB (Prisma/SQLite), Transform,
   Load into the Retail Sales Data Warehouse star schema.
   Produces warehouse/warehouse.db and prints OLAP query results.

   Advanced (phase 25): supplier dimension + purchases fact,
   SCD-2 product price history, materialized monthly aggregate,
   and advanced OLAP (cube GROUPING SETS, RFM, ABC, YoY, running total).

   NOTE: money is stored as BigInt in the operational DB. This ETL
   uses `num()` to coerce every monetary value bigint -> number so it
   can be mixed with JS numbers and written to the warehouse (INTEGER).
   ============================================================ */
const { PrismaClient } = require("@prisma/client");
const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

/** Coerce a possibly-BigInt money value to a safe JS number (paisa). */
function num(v) {
  if (typeof v === "bigint") return Number(v);
  return v == null ? 0 : Number(v);
}

function dateKey(d) {
  const y = d.getFullYear(), m = d.getMonth() + 1, day = d.getDate();
  return y * 10000 + m * 100 + day;
}
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DOW = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

(async () => {
  const prisma = new PrismaClient();
  const db = new Database(path.join(__dirname, "warehouse.db"));
  db.pragma("foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname, "star_schema.sql"), "utf8"));
  // wipe (children first for FK safety)
  for (const t of ["fact_sales","fact_purchases","agg_sales_monthly","dim_product_price_scd2","dim_date","dim_product","dim_customer","dim_branch","dim_channel","dim_supplier"]) {
    db.exec(`DELETE FROM ${t};`);
  }

  // ---- Load dim_branch ----
  const branches = await prisma.branch.findMany();
  const branchKey = {};
  const insBranch = db.prepare("INSERT INTO dim_branch(branch_id,branch_name,city) VALUES(?,?,?)");
  for (const b of branches) { const r = insBranch.run(b.id, b.name, b.address || ""); branchKey[b.id] = r.lastInsertRowid; }

  // ---- Load dim_supplier ----
  const suppliers = await prisma.supplier.findMany();
  const supplierKey = {};
  const insSup = db.prepare("INSERT INTO dim_supplier(supplier_id,supplier_name,city) VALUES(?,?,?)");
  for (const s of suppliers) { const r = insSup.run(s.id, s.name, s.city || s.address || ""); supplierKey[s.id] = r.lastInsertRowid; }

  // ---- Load dim_product (with category hierarchy) ----
  const products = await prisma.product.findMany({ include: { category: { include: { parent: true } }, brand: true } });
  const productKey = {};
  const insProd = db.prepare("INSERT INTO dim_product(product_id,sku,product_name,brand,category,parent_category,unit_cost,unit_price) VALUES(?,?,?,?,?,?,?,?)");
  for (const p of products) {
    const r = insProd.run(p.id, p.sku, p.name, p.brand?.name || null, p.category?.name || null, p.category?.parent?.name || p.category?.name || null, num(p.costPrice), num(p.sellingPrice));
    productKey[p.id] = r.lastInsertRowid;
  }

  // ---- SCD Type 2: product price history ----
  // Seed each product's current version; then simulate a prior price version
  // (10% higher cost/price) to demonstrate SCD-2 versioning & is_current flags.
  const insScd = db.prepare(`INSERT INTO dim_product_price_scd2(product_id,product_name,unit_cost,unit_price,valid_from,valid_to,is_current,version) VALUES(?,?,?,?,?,?,?,?)`);
  const today = new Date().toISOString().slice(0, 10);
  const lastMonth = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  const twoMonths = new Date(Date.now() - 60 * 864e5).toISOString().slice(0, 10);
  for (const p of products) {
    const cost = num(p.costPrice), price = num(p.sellingPrice);
    // historical (expired) version
    insScd.run(p.id, p.name, Math.round(cost * 1.1), Math.round(price * 1.1), twoMonths, lastMonth, 0, 1);
    // current version
    insScd.run(p.id, p.name, cost, price, lastMonth, null, 1, 2);
  }

  // ---- Load dim_customer ----
  const customers = await prisma.customer.findMany();
  const custKey = {};
  const insCust = db.prepare("INSERT INTO dim_customer(customer_id,customer_name,city,segment,membership_level) VALUES(?,?,?,?,?)");
  for (const c of customers) { const r = insCust.run(c.id, c.name, c.city, c.segment, c.membershipLevel); custKey[c.id] = r.lastInsertRowid; }

  // ---- dim_channel (build on demand) ----
  const chanKey = {};
  const insChan = db.prepare("INSERT INTO dim_channel(channel,payment_method) VALUES(?,?)");
  function getChannel(channel, pay) {
    const k = channel + "|" + (pay || "NA");
    if (!chanKey[k]) chanKey[k] = insChan.run(channel, pay || "NA").lastInsertRowid;
    return chanKey[k];
  }

  // ---- dim_date (build on demand) ----
  const dateSeen = new Set();
  const insDate = db.prepare("INSERT OR IGNORE INTO dim_date(date_key,full_date,day,month,month_name,quarter,year,day_of_week,is_weekend) VALUES(?,?,?,?,?,?,?,?,?)");
  function getDate(d) {
    const k = dateKey(d);
    if (!dateSeen.has(k)) {
      insDate.run(k, d.toISOString().slice(0,10), d.getDate(), d.getMonth()+1, MONTHS[d.getMonth()], Math.floor(d.getMonth()/3)+1, d.getFullYear(), DOW[d.getDay()], (d.getDay()===0||d.getDay()===6)?1:0);
      dateSeen.add(k);
    }
    return k;
  }

  // ---- Load fact_sales from ONLINE orders ----
  const costById = Object.fromEntries(products.map(p => [p.id, num(p.costPrice)]));
  const insFact = db.prepare(`INSERT INTO fact_sales(date_key,product_key,customer_key,branch_key,channel_key,txn_no,quantity,unit_price,gross_amount,cost_amount,profit_amount) VALUES(?,?,?,?,?,?,?,?,?,?,?)`);
  let lines = 0;

  const orders = await prisma.order.findMany({ where: { status: { not: "CANCELLED" } }, include: { items: true } });
  for (const o of orders) {
    const dk = getDate(o.createdAt);
    const ck = getChannel("ONLINE", o.paymentMethod);
    for (const it of o.items) {
      const cost = (costById[it.productId] || 0) * it.quantity;
      const gross = num(it.total);
      insFact.run(dk, productKey[it.productId], o.customerId ? custKey[o.customerId] : null, o.branchId ? branchKey[o.branchId] : null, ck, o.orderNumber, it.quantity, num(it.unitPrice), gross, cost, gross - cost);
      lines++;
    }
  }
  // ---- Load fact_sales from POS sales ----
  const pos = await prisma.pOSSale.findMany({ include: { items: true } });
  for (const s of pos) {
    const dk = getDate(s.createdAt);
    const ck = getChannel("POS", s.paymentMethod);
    for (const it of s.items) {
      const cost = (costById[it.productId] || 0) * it.quantity;
      const gross = num(it.total);
      insFact.run(dk, productKey[it.productId], s.customerId ? custKey[s.customerId] : null, s.branchId ? branchKey[s.branchId] : null, ck, s.receiptNumber, it.quantity, num(it.unitPrice), gross, cost, gross - cost);
      lines++;
    }
  }

  // ---- Load fact_purchases from Purchase Orders ----
  const insPur = db.prepare(`INSERT INTO fact_purchases(date_key,product_key,supplier_key,po_no,status,quantity,unit_cost,purchase_amount) VALUES(?,?,?,?,?,?,?,?)`);
  let purLines = 0;
  const pos_orders = await prisma.purchaseOrder.findMany({ where: { status: { not: "CANCELLED" } }, include: { items: true } });
  for (const po of pos_orders) {
    const dk = getDate(po.createdAt);
    for (const it of po.items) {
      if (!productKey[it.productId]) continue;
      insPur.run(dk, productKey[it.productId], po.supplierId ? supplierKey[po.supplierId] : null, po.poNumber, po.status, it.quantity, num(it.unitCost), num(it.total));
      purLines++;
    }
  }

  // ---- Materialize monthly aggregate (cube rollup) ----
  db.exec(`
    INSERT INTO agg_sales_monthly(year,month,month_name,category,channel,units,txns,revenue,cost,profit)
    SELECT d.year, d.month, d.month_name, p.parent_category AS category, c.channel,
           SUM(f.quantity), COUNT(DISTINCT f.txn_no), SUM(f.gross_amount), SUM(f.cost_amount), SUM(f.profit_amount)
    FROM fact_sales f
    JOIN dim_date d    ON d.date_key = f.date_key
    JOIN dim_product p ON p.product_key = f.product_key
    JOIN dim_channel c ON c.channel_key = f.channel_key
    GROUP BY d.year, d.month, p.parent_category, c.channel;
  `);
  const aggCount = db.prepare("SELECT COUNT(*) n FROM agg_sales_monthly").get().n;

  console.log(`ETL LOADED: ${lines} sales-fact rows, ${purLines} purchase-fact rows | dims: date=${dateSeen.size} product=${products.length} customer=${customers.length} branch=${branches.length} supplier=${suppliers.length} channel=${Object.keys(chanKey).length} | agg_monthly=${aggCount} rows | scd2=${products.length * 2} versions`);

  // ============ OLAP QUERIES (for documentation) ============
  const q = (sql) => db.prepare(sql).all();

  console.log("\n### OLAP-1: Total sales & profit by Product Category (roll-up)");
  console.table(q(`SELECT p.parent_category AS category, SUM(f.quantity) AS units, SUM(f.gross_amount)/100 AS revenue_rs, SUM(f.profit_amount)/100 AS profit_rs
    FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key
    GROUP BY p.parent_category ORDER BY revenue_rs DESC`));

  console.log("\n### OLAP-2: Sales by Month (time dimension)");
  console.table(q(`SELECT d.year, d.month_name AS month, COUNT(DISTINCT f.txn_no) AS txns, SUM(f.gross_amount)/100 AS revenue_rs
    FROM fact_sales f JOIN dim_date d ON d.date_key=f.date_key
    GROUP BY d.year,d.month ORDER BY d.year,d.month`));

  console.log("\n### OLAP-3: Channel × Branch matrix (slice & dice)");
  console.table(q(`SELECT b.branch_name AS branch, c.channel, SUM(f.gross_amount)/100 AS revenue_rs
    FROM fact_sales f JOIN dim_channel c ON c.channel_key=f.channel_key LEFT JOIN dim_branch b ON b.branch_key=f.branch_key
    GROUP BY b.branch_name, c.channel ORDER BY revenue_rs DESC`));

  console.log("\n### OLAP-4: Top 5 products by profit (drill-down)");
  console.table(q(`SELECT p.product_name AS product, SUM(f.quantity) AS units, SUM(f.profit_amount)/100 AS profit_rs
    FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key
    GROUP BY p.product_key ORDER BY profit_rs DESC LIMIT 5`));

  console.log("\n### OLAP-5: Customer segment performance");
  console.table(q(`SELECT COALESCE(cu.segment,'GUEST') AS segment, COUNT(DISTINCT f.txn_no) AS orders, SUM(f.gross_amount)/100 AS revenue_rs
    FROM fact_sales f LEFT JOIN dim_customer cu ON cu.customer_key=f.customer_key
    GROUP BY cu.segment ORDER BY revenue_rs DESC`));

  // ---------- ADVANCED OLAP ----------

  console.log("\n### OLAP-6: CUBE — category × channel with sub-totals (GROUPING SETS ≡ UNION ALL)");
  // SQLite lacks GROUPING SETS/CUBE, so we emulate it with UNION ALL — the
  // standard portable pattern producing the same cube (detail + sub-totals + grand total).
  console.table(q(`
    SELECT category, channel, revenue_rs FROM (
      SELECT p.parent_category AS category, c.channel AS channel, SUM(f.gross_amount)/100 AS revenue_rs
        FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key JOIN dim_channel c ON c.channel_key=f.channel_key
        GROUP BY p.parent_category, c.channel
      UNION ALL
      SELECT p.parent_category, '‹ALL CHANNELS›', SUM(f.gross_amount)/100
        FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key
        GROUP BY p.parent_category
      UNION ALL
      SELECT '‹ALL CATEGORIES›', c.channel, SUM(f.gross_amount)/100
        FROM fact_sales f JOIN dim_channel c ON c.channel_key=f.channel_key
        GROUP BY c.channel
      UNION ALL
      SELECT '‹ALL CATEGORIES›', '‹ALL CHANNELS›', SUM(gross_amount)/100 FROM fact_sales
    ) cube ORDER BY category, channel`));

  console.log("\n### OLAP-7: Monthly revenue with RUNNING TOTAL & MoM growth (window functions)");
  console.table(q(`WITH m AS (
      SELECT d.year, d.month, d.month_name AS month, SUM(f.gross_amount) AS rev
      FROM fact_sales f JOIN dim_date d ON d.date_key=f.date_key
      GROUP BY d.year, d.month)
    SELECT year, month AS mon, rev/100 AS revenue_rs,
           SUM(rev) OVER (ORDER BY year,month)/100 AS running_total_rs,
           ROUND(100.0*(rev - LAG(rev) OVER (ORDER BY year,month)) / NULLIF(LAG(rev) OVER (ORDER BY year,month),0), 1) AS mom_growth_pct
    FROM m ORDER BY year, month`));

  console.log("\n### OLAP-8: RFM customer segmentation (Recency / Frequency / Monetary)");
  console.table(q(`WITH maxk AS (SELECT MAX(date_key) md FROM fact_sales),
    rfm AS (
      SELECT cu.customer_name AS customer,
             (SELECT md FROM maxk) - MAX(f.date_key) AS recency_days_key,
             COUNT(DISTINCT f.txn_no) AS frequency,
             SUM(f.gross_amount)/100 AS monetary_rs
      FROM fact_sales f JOIN dim_customer cu ON cu.customer_key=f.customer_key
      GROUP BY cu.customer_key)
    SELECT customer, frequency, monetary_rs,
           NTILE(4) OVER (ORDER BY frequency DESC) AS f_score,
           NTILE(4) OVER (ORDER BY monetary_rs DESC) AS m_score
    FROM rfm ORDER BY monetary_rs DESC LIMIT 8`));

  console.log("\n### OLAP-9: ABC inventory analysis (Pareto 80/20 by revenue)");
  console.table(q(`WITH prod AS (
      SELECT p.product_name AS product, SUM(f.gross_amount) AS rev
      FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key
      GROUP BY p.product_key),
    ranked AS (
      SELECT product, rev,
             SUM(rev) OVER (ORDER BY rev DESC) * 100.0 / SUM(rev) OVER () AS cum_pct
      FROM prod)
    SELECT product, rev/100 AS revenue_rs, ROUND(cum_pct,1) AS cumulative_pct,
           CASE WHEN cum_pct <= 80 THEN 'A' WHEN cum_pct <= 95 THEN 'B' ELSE 'C' END AS abc_class
    FROM ranked ORDER BY rev DESC LIMIT 12`));

  console.log("\n### OLAP-10: Procurement — spend by supplier (fact_purchases)");
  console.table(q(`SELECT s.supplier_name AS supplier, COUNT(DISTINCT f.po_no) AS purchase_orders,
                          SUM(f.quantity) AS units_bought, SUM(f.purchase_amount)/100 AS spend_rs
    FROM fact_purchases f LEFT JOIN dim_supplier s ON s.supplier_key=f.supplier_key
    GROUP BY s.supplier_key ORDER BY spend_rs DESC`));

  console.log("\n### OLAP-11: SCD-2 demo — product price history (current + expired versions)");
  console.table(q(`SELECT product_name AS product, version, unit_price/100 AS price_rs, valid_from, COALESCE(valid_to,'(current)') AS valid_to, is_current
    FROM dim_product_price_scd2 ORDER BY product_name, version LIMIT 8`));

  console.log("\n### OLAP-12: Weekend vs Weekday sales (date-dimension attribute)");
  console.table(q(`SELECT CASE d.is_weekend WHEN 1 THEN 'Weekend' ELSE 'Weekday' END AS day_type,
                          COUNT(DISTINCT f.txn_no) AS txns, SUM(f.gross_amount)/100 AS revenue_rs
    FROM fact_sales f JOIN dim_date d ON d.date_key=f.date_key
    GROUP BY d.is_weekend ORDER BY revenue_rs DESC`));

  console.log("\n### GRAND TOTALS");
  console.table(q(`SELECT COUNT(*) AS fact_rows, SUM(quantity) AS total_units, SUM(gross_amount)/100 AS total_revenue_rs, SUM(profit_amount)/100 AS total_profit_rs FROM fact_sales`));

  db.close();
  await prisma.$disconnect();
})().catch(e => { console.error(e); process.exit(1); });
