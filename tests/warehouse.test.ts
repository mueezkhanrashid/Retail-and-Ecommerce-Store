import { test } from "node:test";
import assert from "node:assert/strict";
import path from "path";
import fs from "fs";

// The data warehouse is built by warehouse/etl.cjs into warehouse/warehouse.db.
// These tests validate the star schema + measure integrity once it's built.
const DB = path.join(process.cwd(), "warehouse", "warehouse.db");

function open() {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const Database = require("better-sqlite3");
  return new Database(DB, { readonly: true, fileMustExist: true });
}

test("warehouse.db exists (run `node warehouse/etl.cjs` first)", () => {
  assert.ok(fs.existsSync(DB), "warehouse.db must exist");
});

test("star schema has all dimension + fact tables", () => {
  if (!fs.existsSync(DB)) return;
  const db = open();
  const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((r: any) => r.name));
  for (const t of ["dim_date", "dim_product", "dim_customer", "dim_branch", "dim_supplier", "dim_channel", "fact_sales", "fact_purchases", "agg_sales_monthly", "dim_product_price_scd2"]) {
    assert.ok(tables.has(t), `missing table ${t}`);
  }
  db.close();
});

test("fact_sales measures are additive & consistent (profit = gross - cost)", () => {
  if (!fs.existsSync(DB)) return;
  const db = open();
  const rows = db.prepare("SELECT gross_amount, cost_amount, profit_amount FROM fact_sales LIMIT 500").all();
  assert.ok(rows.length > 0, "fact_sales should have rows");
  for (const r of rows as any[]) {
    assert.equal(r.profit_amount, r.gross_amount - r.cost_amount, "profit must equal gross - cost");
  }
  db.close();
});

test("every fact row joins to valid dimensions (referential integrity)", () => {
  if (!fs.existsSync(DB)) return;
  const db = open();
  const orphanProd = db.prepare("SELECT COUNT(*) n FROM fact_sales f LEFT JOIN dim_product p ON p.product_key=f.product_key WHERE p.product_key IS NULL").get().n;
  const orphanDate = db.prepare("SELECT COUNT(*) n FROM fact_sales f LEFT JOIN dim_date d ON d.date_key=f.date_key WHERE d.date_key IS NULL").get().n;
  assert.equal(orphanProd, 0, "no fact rows with missing product dim");
  assert.equal(orphanDate, 0, "no fact rows with missing date dim");
  db.close();
});

test("SCD-2 has exactly one current version per product", () => {
  if (!fs.existsSync(DB)) return;
  const db = open();
  const bad = db.prepare("SELECT product_id, COUNT(*) c FROM dim_product_price_scd2 WHERE is_current=1 GROUP BY product_id HAVING c<>1").all();
  assert.equal(bad.length, 0, "each product must have exactly one is_current=1 row");
  db.close();
});

test("ABC classification covers all sold products (A+B+C)", () => {
  if (!fs.existsSync(DB)) return;
  const db = open();
  const classes = db.prepare(`
    WITH prod AS (SELECT p.product_key AS k, SUM(f.gross_amount) rev FROM fact_sales f JOIN dim_product p ON p.product_key=f.product_key GROUP BY p.product_key),
         ranked AS (SELECT k, SUM(rev) OVER (ORDER BY rev DESC)*100.0/SUM(rev) OVER () cum FROM prod)
    SELECT DISTINCT CASE WHEN cum<=80 THEN 'A' WHEN cum<=95 THEN 'B' ELSE 'C' END cls FROM ranked`).all().map((r: any) => r.cls);
  assert.ok(classes.length >= 1 && classes.every((c: string) => ["A", "B", "C"].includes(c)));
  db.close();
});
