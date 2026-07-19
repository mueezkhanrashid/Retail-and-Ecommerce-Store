-- ============================================================
--  RETAIL SALES DATA WAREHOUSE  —  Star Schema (DDL)
--  ADBMS Project · Dimensional model (Kimball methodology)
--  Grain of the fact table: ONE ROW PER PRODUCT PER SALES TRANSACTION LINE
-- ============================================================

-- ---------- DIMENSION: DATE ----------
CREATE TABLE IF NOT EXISTS dim_date (
  date_key       INTEGER PRIMARY KEY,   -- yyyymmdd surrogate
  full_date      TEXT    NOT NULL,
  day            INTEGER NOT NULL,
  month          INTEGER NOT NULL,
  month_name     TEXT    NOT NULL,
  quarter        INTEGER NOT NULL,
  year           INTEGER NOT NULL,
  day_of_week    TEXT    NOT NULL,
  is_weekend     INTEGER NOT NULL DEFAULT 0
);

-- ---------- DIMENSION: PRODUCT (with category hierarchy — snowflake-ready) ----------
CREATE TABLE IF NOT EXISTS dim_product (
  product_key    INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     TEXT    NOT NULL,      -- natural/business key (operational id)
  sku            TEXT    NOT NULL,
  product_name   TEXT    NOT NULL,
  brand          TEXT,
  category       TEXT,
  parent_category TEXT,
  unit_cost      INTEGER NOT NULL,      -- paisa
  unit_price     INTEGER NOT NULL       -- paisa
);

-- ---------- DIMENSION: CUSTOMER ----------
CREATE TABLE IF NOT EXISTS dim_customer (
  customer_key     INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id      TEXT,
  customer_name    TEXT    NOT NULL,
  city             TEXT,
  segment          TEXT,
  membership_level TEXT
);

-- ---------- DIMENSION: BRANCH (location) ----------
CREATE TABLE IF NOT EXISTS dim_branch (
  branch_key   INTEGER PRIMARY KEY AUTOINCREMENT,
  branch_id    TEXT,
  branch_name  TEXT NOT NULL,
  city         TEXT
);

-- ---------- DIMENSION: CHANNEL & PAYMENT (degenerate-ish junk dimension) ----------
CREATE TABLE IF NOT EXISTS dim_channel (
  channel_key    INTEGER PRIMARY KEY AUTOINCREMENT,
  channel        TEXT NOT NULL,         -- ONLINE / POS
  payment_method TEXT NOT NULL          -- CASH/EASYPAISA/JAZZCASH/COD/BANK
);

-- ---------- FACT: SALES (transaction-grain, additive measures) ----------
CREATE TABLE IF NOT EXISTS fact_sales (
  sales_key      INTEGER PRIMARY KEY AUTOINCREMENT,
  date_key       INTEGER NOT NULL REFERENCES dim_date(date_key),
  product_key    INTEGER NOT NULL REFERENCES dim_product(product_key),
  customer_key   INTEGER REFERENCES dim_customer(customer_key),
  branch_key     INTEGER REFERENCES dim_branch(branch_key),
  channel_key    INTEGER NOT NULL REFERENCES dim_channel(channel_key),
  txn_no         TEXT,                  -- degenerate dimension (order/receipt no.)
  quantity       INTEGER NOT NULL,      -- additive measure
  unit_price     INTEGER NOT NULL,
  gross_amount   INTEGER NOT NULL,      -- quantity * unit_price (paisa)
  cost_amount    INTEGER NOT NULL,      -- quantity * unit_cost  (paisa)
  profit_amount  INTEGER NOT NULL       -- gross - cost          (paisa)
);

-- Indexes on foreign keys for star-join performance
CREATE INDEX IF NOT EXISTS ix_fact_date     ON fact_sales(date_key);
CREATE INDEX IF NOT EXISTS ix_fact_product  ON fact_sales(product_key);
CREATE INDEX IF NOT EXISTS ix_fact_customer ON fact_sales(customer_key);
CREATE INDEX IF NOT EXISTS ix_fact_branch   ON fact_sales(branch_key);
CREATE INDEX IF NOT EXISTS ix_fact_channel  ON fact_sales(channel_key);

-- ============================================================
--  ADVANCED EXTENSIONS (phase 25)
-- ============================================================

-- ---------- DIMENSION: SUPPLIER (procurement analytics) ----------
CREATE TABLE IF NOT EXISTS dim_supplier (
  supplier_key   INTEGER PRIMARY KEY AUTOINCREMENT,
  supplier_id    TEXT,
  supplier_name  TEXT NOT NULL,
  city           TEXT
);

-- ---------- FACT: PURCHASES (procurement grain: one row per PO line) ----------
CREATE TABLE IF NOT EXISTS fact_purchases (
  purchase_key   INTEGER PRIMARY KEY AUTOINCREMENT,
  date_key       INTEGER NOT NULL REFERENCES dim_date(date_key),
  product_key    INTEGER NOT NULL REFERENCES dim_product(product_key),
  supplier_key   INTEGER REFERENCES dim_supplier(supplier_key),
  po_no          TEXT,                  -- degenerate dimension
  status         TEXT,
  quantity       INTEGER NOT NULL,
  unit_cost      INTEGER NOT NULL,      -- paisa
  purchase_amount INTEGER NOT NULL      -- quantity * unit_cost (paisa)
);
CREATE INDEX IF NOT EXISTS ix_pur_date     ON fact_purchases(date_key);
CREATE INDEX IF NOT EXISTS ix_pur_product  ON fact_purchases(product_key);
CREATE INDEX IF NOT EXISTS ix_pur_supplier ON fact_purchases(supplier_key);

-- ---------- SCD Type 2: PRODUCT PRICE HISTORY (slowly changing dimension) ----------
--  Demonstrates SCD-2: each price change opens a new version row.
CREATE TABLE IF NOT EXISTS dim_product_price_scd2 (
  scd_key        INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id     TEXT    NOT NULL,
  product_name   TEXT    NOT NULL,
  unit_cost      INTEGER NOT NULL,
  unit_price     INTEGER NOT NULL,
  valid_from     TEXT    NOT NULL,      -- effective date (ISO)
  valid_to       TEXT,                  -- NULL = current version
  is_current     INTEGER NOT NULL DEFAULT 1,
  version        INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS ix_scd_product ON dim_product_price_scd2(product_id, is_current);

-- ---------- AGGREGATE FACT: MONTHLY SALES SUMMARY (materialized rollup) ----------
--  Pre-aggregated cube for fast dashboards (avoids re-scanning fact_sales).
CREATE TABLE IF NOT EXISTS agg_sales_monthly (
  year           INTEGER NOT NULL,
  month          INTEGER NOT NULL,
  month_name     TEXT    NOT NULL,
  category       TEXT,
  channel        TEXT,
  units          INTEGER NOT NULL,
  txns           INTEGER NOT NULL,
  revenue        INTEGER NOT NULL,      -- paisa
  cost           INTEGER NOT NULL,      -- paisa
  profit         INTEGER NOT NULL,      -- paisa
  PRIMARY KEY (year, month, category, channel)
);
