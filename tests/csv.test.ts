import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, buildCsv, mapProductRows } from "../src/lib/csv";

test("parseCsv handles quoted fields with embedded commas", () => {
  const table = parseCsv(`name,price\n"Chair, Mesh",18999\nMouse,1499`);
  assert.equal(table.length, 3);
  assert.deepEqual(table[1], ["Chair, Mesh", "18999"]);
  assert.deepEqual(table[2], ["Mouse", "1499"]);
});

test("parseCsv handles escaped quotes, CRLF and a BOM", () => {
  const table = parseCsv(`\uFEFFname,note\r\nWidget,"He said ""hi"""\r\n`);
  assert.equal(table.length, 2);
  assert.deepEqual(table[1], ["Widget", 'He said "hi"']);
});

test("parseCsv drops fully-empty trailing rows", () => {
  const table = parseCsv("name,price\nA,1\n\n\n");
  assert.equal(table.length, 2);
});

test("mapProductRows maps header aliases and coerces messy prices", () => {
  const table = parseCsv(`Product,Sale Price,Qty,Category\nWidget,"Rs 1,499.00",40,Gadgets`);
  const { rows, missingRequired } = mapProductRows(table);
  assert.deepEqual(missingRequired, []);
  assert.equal(rows[0].name, "Widget");
  assert.equal(rows[0].sellingPrice, 1499);
  assert.equal(rows[0].stock, 40);
  assert.equal(rows[0].category, "Gadgets");
  assert.equal(rows[0].errors.length, 0);
});

test("mapProductRows flags missing required columns and invalid rows", () => {
  const noPrice = mapProductRows(parseCsv("name\nWidget"));
  assert.deepEqual(noPrice.missingRequired, ["sellingPrice"]);

  // A row present but missing a price is flagged; a fully-empty row is dropped.
  const withErrors = mapProductRows(parseCsv("name,price\nNoPrice,\nOK,500"));
  assert.equal(withErrors.rows.length, 2);
  assert.ok(withErrors.rows[0].errors.length > 0, "row missing price should have errors");
  assert.equal(withErrors.rows[1].errors.length, 0, "valid row should have no errors");
});

test("buildCsv round-trips through parseCsv", () => {
  const csv = buildCsv(["name", "price"], [["Chair, Mesh", 18999], ['Say "hi"', 10]]);
  const table = parseCsv(csv);
  assert.deepEqual(table[1], ["Chair, Mesh", "18999"]);
  assert.deepEqual(table[2], ['Say "hi"', "10"]);
});
