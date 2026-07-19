/**
 * ============================================================
 *  Robust CSV parsing / building (RFC-4180-ish)
 * ------------------------------------------------------------
 *  The old inline importer just did `line.split(",")`, which breaks on any
 *  value that legitimately contains a comma (e.g. "Shampoo, 500ml") or a quoted
 *  field with newlines. This parser handles:
 *    - quoted fields with embedded commas, quotes ("" → ") and newlines
 *    - CRLF / LF / CR line endings
 *    - a UTF-8 BOM at the start of the file
 *    - trailing blank lines
 *  Pure, dependency-free, and shared by the products import UI.
 * ============================================================
 */

/** Parse raw CSV text into an array of string cells per row. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, ""); // strip BOM
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const endField = () => { row.push(field); field = ""; };
  const endRow = () => { endField(); rows.push(row); row = []; };

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; } // escaped quote
        inQuotes = false; i++; continue;
      }
      field += ch; i++; continue;
    }
    if (ch === '"') { inQuotes = true; i++; continue; }
    if (ch === ",") { endField(); i++; continue; }
    if (ch === "\r") { if (text[i + 1] === "\n") i++; endRow(); i++; continue; }
    if (ch === "\n") { endRow(); i++; continue; }
    field += ch; i++;
  }
  // flush the last field/row (unless the file ended on a newline with nothing after)
  if (field.length > 0 || row.length > 0) endRow();

  // Drop fully-empty rows (e.g. a trailing blank line).
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

/** Quote a single CSV cell if needed. */
export function csvCell(v: unknown): string {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Build a CSV string from a header row + data rows. */
export function buildCsv(headers: string[], rows: (string | number)[][]): string {
  const lines = [headers.map(csvCell).join(",")];
  for (const r of rows) lines.push(r.map(csvCell).join(","));
  return lines.join("\r\n");
}

/** Trigger a client-side download of CSV text. */
export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- Product-import specific header mapping ----

/** Canonical import fields + the header aliases we accept for each. */
export const PRODUCT_IMPORT_FIELDS = {
  name: ["name", "product", "product name", "title", "item"],
  sellingPrice: ["price", "sellingprice", "selling price", "sale price", "retail", "mrp"],
  costPrice: ["cost", "costprice", "cost price", "purchase price", "buy price"],
  stock: ["stock", "quantity", "qty", "opening stock", "on hand"],
  category: ["category", "cat", "type", "group"],
  sku: ["sku", "code", "item code", "product code"],
  barcode: ["barcode", "ean", "upc", "gtin"],
} as const;

export type ProductImportField = keyof typeof PRODUCT_IMPORT_FIELDS;

export interface ParsedProductRow {
  name: string;
  sellingPrice: number;
  costPrice: number;
  stock: number;
  category: string;
  sku: string;
  barcode: string;
  /** Validation problems for this row (empty = valid). */
  errors: string[];
}

/**
 * Map arbitrary CSV headers to our canonical fields, then coerce/validate each
 * data row. Returns the mapped rows AND which required headers were missing.
 */
export function mapProductRows(table: string[][]): {
  rows: ParsedProductRow[];
  headerMap: Partial<Record<ProductImportField, number>>;
  missingRequired: ProductImportField[];
  unknownHeaders: string[];
} {
  const headerMap: Partial<Record<ProductImportField, number>> = {};
  const unknownHeaders: string[] = [];
  const headers = (table[0] || []).map((h) => h.trim().toLowerCase());

  headers.forEach((h, idx) => {
    let matched = false;
    for (const field of Object.keys(PRODUCT_IMPORT_FIELDS) as ProductImportField[]) {
      if ((PRODUCT_IMPORT_FIELDS[field] as readonly string[]).includes(h)) {
        if (headerMap[field] === undefined) headerMap[field] = idx;
        matched = true;
        break;
      }
    }
    if (!matched && h) unknownHeaders.push(table[0][idx]);
  });

  const required: ProductImportField[] = ["name", "sellingPrice"];
  const missingRequired = required.filter((f) => headerMap[f] === undefined);

  const num = (v: string | undefined) => {
    if (v == null) return NaN;
    const cleaned = v.replace(/[^0-9.\-]/g, ""); // tolerate "Rs 1,499" / "1,499.00"
    return cleaned === "" ? NaN : Number(cleaned);
  };

  const rows: ParsedProductRow[] = [];
  for (let r = 1; r < table.length; r++) {
    const cells = table[r];
    const get = (f: ProductImportField) => (headerMap[f] !== undefined ? (cells[headerMap[f]!] ?? "").trim() : "");
    const name = get("name");
    const sellingRaw = get("sellingPrice");
    const costRaw = get("costPrice");
    const stockRaw = get("stock");

    const sellingPrice = num(sellingRaw);
    const costPrice = costRaw ? num(costRaw) : 0;
    const stock = stockRaw ? Math.trunc(num(stockRaw)) : 0;

    const errors: string[] = [];
    if (!name) errors.push("Name is required");
    if (sellingRaw === "" || Number.isNaN(sellingPrice)) errors.push("Price must be a number");
    else if (sellingPrice < 0) errors.push("Price can't be negative");
    if (costRaw && Number.isNaN(costPrice)) errors.push("Cost must be a number");
    if (stockRaw && Number.isNaN(num(stockRaw))) errors.push("Stock must be a whole number");

    rows.push({
      name,
      sellingPrice: Number.isNaN(sellingPrice) ? 0 : sellingPrice,
      costPrice: Number.isNaN(costPrice) ? 0 : costPrice,
      stock: Number.isNaN(stock) ? 0 : stock,
      category: get("category"),
      sku: get("sku"),
      barcode: get("barcode"),
      errors,
    });
  }

  return { rows, headerMap, missingRequired, unknownHeaders };
}
