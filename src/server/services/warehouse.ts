import path from "path";
import fs from "fs";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

const WAREHOUSE_DIR = path.join(process.cwd(), "warehouse");
const WAREHOUSE_DB = path.join(WAREHOUSE_DIR, "warehouse.db");
const ETL_SCRIPT = path.join(WAREHOUSE_DIR, "etl.cjs");

/**
 * Read-only access to the ADBMS Retail Sales Data Warehouse (star schema).
 * Uses better-sqlite3 lazily so the operational app never bundles it, and only
 * runs curated, parameter-free OLAP SELECTs (no user SQL injection surface).
 */
function openDb() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require("better-sqlite3");
  if (!fs.existsSync(WAREHOUSE_DB)) return null;
  return new Database(WAREHOUSE_DB, { readonly: true, fileMustExist: true });
}

const CURATED: Record<string, { title: string; description: string; sql: string }> = {
  categoryRollup: {
    title: "Sales & profit by category",
    description: "Roll-up across the product category hierarchy.",
    sql: `SELECT COALESCE(p.parent_category,'Uncategorised') AS label, SUM(f.quantity) AS units, SUM(f.gross_amount) AS revenue, SUM(f.profit_amount) AS profit
          FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key
          GROUP BY p.parent_category ORDER BY revenue DESC`,
  },
  monthlyTrend: {
    title: "Monthly revenue + running total & MoM growth",
    description: "Window functions over the time dimension.",
    sql: `WITH m AS (SELECT d.year AS year, d.month AS month, d.month_name AS label, SUM(f.gross_amount) AS revenue
                     FROM fact_sales f JOIN dim_date d ON d.date_key=f.date_key GROUP BY d.year,d.month)
          SELECT label, year, revenue,
                 SUM(revenue) OVER (ORDER BY year,month) AS running_total,
                 ROUND(100.0*(revenue - LAG(revenue) OVER (ORDER BY year,month))/NULLIF(LAG(revenue) OVER (ORDER BY year,month),0),1) AS mom_growth_pct
          FROM m ORDER BY year,month`,
  },
  channelCube: {
    title: "Category × channel cube (with sub-totals)",
    description: "GROUPING-SETS-style cube emulated via UNION ALL.",
    sql: `SELECT category, channel, revenue FROM (
            SELECT COALESCE(p.parent_category,'Uncategorised') AS category, c.channel AS channel, SUM(f.gross_amount) AS revenue
              FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key JOIN dim_channel c ON c.channel_key=f.channel_key GROUP BY p.parent_category,c.channel
            UNION ALL
            SELECT COALESCE(p.parent_category,'Uncategorised'), 'ALL', SUM(f.gross_amount) FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key GROUP BY p.parent_category
            UNION ALL
            SELECT 'ALL', c.channel, SUM(f.gross_amount) FROM fact_sales f JOIN dim_channel c ON c.channel_key=f.channel_key GROUP BY c.channel
            UNION ALL
            SELECT 'ALL','ALL', SUM(gross_amount) FROM fact_sales
          ) x ORDER BY category, channel`,
  },
  topProducts: {
    title: "Top products by profit (drill-down)",
    description: "Product-dimension drill-down.",
    sql: `SELECT p.product_name AS label, SUM(f.quantity) AS units, SUM(f.gross_amount) AS revenue, SUM(f.profit_amount) AS profit
          FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key GROUP BY p.product_key ORDER BY profit DESC LIMIT 10`,
  },
  abcAnalysis: {
    title: "ABC inventory analysis (Pareto 80/20)",
    description: "Cumulative-revenue classification into A/B/C.",
    sql: `WITH prod AS (SELECT p.product_name AS label, SUM(f.gross_amount) AS revenue FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key GROUP BY p.product_key),
               ranked AS (SELECT label, revenue, SUM(revenue) OVER (ORDER BY revenue DESC)*100.0/SUM(revenue) OVER () AS cum_pct FROM prod)
          SELECT label, revenue, ROUND(cum_pct,1) AS cumulative_pct,
                 CASE WHEN cum_pct<=80 THEN 'A' WHEN cum_pct<=95 THEN 'B' ELSE 'C' END AS abc_class
          FROM ranked ORDER BY revenue DESC`,
  },
  rfm: {
    title: "RFM customer segmentation",
    description: "Recency / Frequency / Monetary scoring (NTILE).",
    sql: `WITH maxk AS (SELECT MAX(date_key) md FROM fact_sales),
               rfm AS (SELECT cu.customer_name AS label, (SELECT md FROM maxk)-MAX(f.date_key) AS recency_key,
                              COUNT(DISTINCT f.txn_no) AS frequency, SUM(f.gross_amount) AS monetary
                       FROM fact_sales f JOIN dim_customer cu ON cu.customer_key=f.customer_key GROUP BY cu.customer_key)
          SELECT label, frequency, monetary,
                 NTILE(4) OVER (ORDER BY frequency DESC) AS f_score,
                 NTILE(4) OVER (ORDER BY monetary DESC) AS m_score
          FROM rfm ORDER BY monetary DESC LIMIT 10`,
  },
  supplierSpend: {
    title: "Procurement spend by supplier",
    description: "From the purchases fact table.",
    sql: `SELECT s.supplier_name AS label, COUNT(DISTINCT f.po_no) AS purchase_orders, SUM(f.quantity) AS units, SUM(f.purchase_amount) AS spend
          FROM fact_purchases f LEFT JOIN dim_supplier s ON s.supplier_key=f.supplier_key GROUP BY s.supplier_key ORDER BY spend DESC`,
  },
  dayType: {
    title: "Weekend vs weekday sales",
    description: "Date-dimension attribute slice.",
    sql: `SELECT CASE d.is_weekend WHEN 1 THEN 'Weekend' ELSE 'Weekday' END AS label, COUNT(DISTINCT f.txn_no) AS txns, SUM(f.gross_amount) AS revenue
          FROM fact_sales f JOIN dim_date d ON d.date_key=f.date_key GROUP BY d.is_weekend ORDER BY revenue DESC`,
  },
  priceScd2: {
    title: "SCD-2 product price history",
    description: "Slowly-changing dimension (Type 2) versions.",
    sql: `SELECT product_name AS label, version, unit_price AS price, valid_from, COALESCE(valid_to,'current') AS valid_to, is_current
          FROM dim_product_price_scd2 ORDER BY product_name, version LIMIT 20`,
  },
};

export type WarehouseQueryKey = keyof typeof CURATED;

export function warehouseExists() {
  return fs.existsSync(WAREHOUSE_DB);
}

/** Grand totals + row counts for the warehouse overview cards. */
export function getWarehouseSummary() {
  const db = openDb();
  if (!db) return null;
  try {
    const grand = db.prepare("SELECT COUNT(*) AS fact_rows, IFNULL(SUM(quantity),0) AS units, IFNULL(SUM(gross_amount),0) AS revenue, IFNULL(SUM(profit_amount),0) AS profit FROM fact_sales").get();
    const counts = {
      dim_date: db.prepare("SELECT COUNT(*) n FROM dim_date").get().n,
      dim_product: db.prepare("SELECT COUNT(*) n FROM dim_product").get().n,
      dim_customer: db.prepare("SELECT COUNT(*) n FROM dim_customer").get().n,
      dim_branch: db.prepare("SELECT COUNT(*) n FROM dim_branch").get().n,
      dim_supplier: db.prepare("SELECT COUNT(*) n FROM dim_supplier").get().n,
      dim_channel: db.prepare("SELECT COUNT(*) n FROM dim_channel").get().n,
      fact_sales: db.prepare("SELECT COUNT(*) n FROM fact_sales").get().n,
      fact_purchases: db.prepare("SELECT COUNT(*) n FROM fact_purchases").get().n,
      agg_sales_monthly: db.prepare("SELECT COUNT(*) n FROM agg_sales_monthly").get().n,
    };
    const lastModified = fs.statSync(WAREHOUSE_DB).mtime;
    return { grand, counts, lastModified };
  } finally { db.close(); }
}

/** Run all curated OLAP queries and return their result sets. */
export function runOlap() {
  const db = openDb();
  if (!db) return null;
  try {
    const out: Record<string, { title: string; description: string; rows: any[] }> = {};
    for (const [key, def] of Object.entries(CURATED)) {
      try { out[key] = { title: def.title, description: def.description, rows: db.prepare(def.sql).all() }; }
      catch (e) { out[key] = { title: def.title, description: def.description, rows: [] }; }
    }
    return out;
  } finally { db.close(); }
}

/** Trigger the ETL to rebuild the warehouse from the operational DB. */
export async function refreshWarehouse(): Promise<{ ok: boolean; log: string }> {
  try {
    const { stdout, stderr } = await execFileAsync(process.execPath, [ETL_SCRIPT], {
      cwd: process.cwd(), timeout: 60_000, maxBuffer: 4 * 1024 * 1024,
    });
    const first = (stdout || "").split("\n").find((l) => l.startsWith("ETL LOADED")) || "ETL completed";
    return { ok: true, log: first + (stderr ? `\n${stderr.slice(0, 200)}` : "") };
  } catch (e: any) {
    return { ok: false, log: (e?.stderr || e?.message || "ETL failed").toString().slice(0, 400) };
  }
}
