"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Upload, FileSpreadsheet, Download, CheckCircle2, AlertTriangle, Trash2, Info, ArrowLeft,
} from "lucide-react";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassButton } from "@/components/glass/glass-button";
import { Badge } from "@/components/ui/primitives";
import { apiPost } from "@/hooks/use-api";
import { parseCsv, mapProductRows, buildCsv, downloadCsv, type ParsedProductRow } from "@/lib/csv";
import { formatMoney } from "@/lib/utils";

/** Downloadable starter template so users know the exact expected columns. */
const TEMPLATE_HEADERS = ["name", "price", "cost", "stock", "category", "sku", "barcode"];
const TEMPLATE_SAMPLE = [
  ["Wireless Mouse", "1499", "900", "40", "Accessories", "", ""],
  ["USB-C Cable 1m", "499", "220", "120", "Accessories", "", ""],
  ['Office Chair, Mesh', "18999", "12500", "15", "Home & Living", "CHR-001", ""],
];

const COLUMN_GUIDE: { col: string; required: boolean; desc: string }[] = [
  { col: "name", required: true, desc: "Product name. Required." },
  { col: "price", required: true, desc: "Selling price in rupees (e.g. 1499 or 1,499.00). Required." },
  { col: "cost", required: false, desc: "Purchase/cost price in rupees. Optional (defaults to 0)." },
  { col: "stock", required: false, desc: "Opening stock quantity at the main branch. Optional (defaults to 0)." },
  { col: "category", required: false, desc: "Category name — matched to an existing category if found." },
  { col: "sku", required: false, desc: "Stock-keeping unit. Auto-generated if left blank." },
  { col: "barcode", required: false, desc: "Barcode/EAN. Auto-generated if left blank." },
];

type Step = "upload" | "review";

export function ImportProductsModal({
  open,
  onOpenChange,
  onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onImported: () => void;
}) {
  const [step, setStep] = React.useState<Step>("upload");
  const [rows, setRows] = React.useState<ParsedProductRow[]>([]);
  const [fileName, setFileName] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [mode, setMode] = React.useState<"create" | "upsert">("create");
  const fileRef = React.useRef<HTMLInputElement>(null);

  const validRows = rows.filter((r) => r.errors.length === 0);
  const invalidCount = rows.length - validRows.length;

  function reset() {
    setStep("upload");
    setRows([]);
    setFileName("");
    setMode("create");
    if (fileRef.current) fileRef.current.value = "";
  }

  function handleClose(o: boolean) {
    if (!o) reset();
    onOpenChange(o);
  }

  async function ingestFile(file: File) {
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") {
      toast.error("Please choose a .csv file");
      return;
    }
    try {
      const text = await file.text();
      const table = parseCsv(text);
      if (table.length < 2) {
        toast.error("The CSV has no data rows (needs a header row + at least one product).");
        return;
      }
      const { rows: mapped, missingRequired, unknownHeaders } = mapProductRows(table);
      if (missingRequired.length) {
        toast.error(`Missing required column(s): ${missingRequired.map((f) => (f === "sellingPrice" ? "price" : f)).join(", ")}. Download the template for the correct format.`);
        return;
      }
      if (unknownHeaders.length) {
        toast.message(`Ignored unrecognised column(s): ${unknownHeaders.join(", ")}`);
      }
      setRows(mapped);
      setFileName(file.name);
      setStep("review");
    } catch {
      toast.error("Could not read that CSV file.");
    }
  }

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) ingestFile(f);
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const f = e.dataTransfer.files?.[0];
    if (f) ingestFile(f);
  }

  function updateCell(idx: number, field: keyof ParsedProductRow, value: string) {
    setRows((prev) => {
      const next = [...prev];
      const row = { ...next[idx] } as any;
      if (field === "sellingPrice" || field === "costPrice" || field === "stock") {
        row[field] = value === "" ? 0 : Number(value.replace(/[^0-9.\-]/g, ""));
      } else {
        row[field] = value;
      }
      // Re-validate this row.
      const errors: string[] = [];
      if (!String(row.name).trim()) errors.push("Name is required");
      if (Number.isNaN(row.sellingPrice) || row.sellingPrice < 0) errors.push("Price must be ≥ 0");
      row.errors = errors;
      next[idx] = row;
      return next;
    });
  }

  function removeRow(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  }

  function downloadTemplate() {
    downloadCsv("product-import-template.csv", buildCsv(TEMPLATE_HEADERS, TEMPLATE_SAMPLE));
  }

  async function doImport() {
    if (!validRows.length) { toast.error("There are no valid rows to import."); return; }
    setImporting(true);
    const payload = validRows.map((r) => ({
      name: r.name, sellingPrice: r.sellingPrice, costPrice: r.costPrice,
      stock: r.stock, category: r.category || undefined, sku: r.sku || undefined, barcode: r.barcode || undefined,
    }));
    const res = await apiPost<{ created: number; updated: number; failed: number }>("/api/products/import", { rows: payload, mode });
    setImporting(false);
    if (res) {
      const parts: string[] = [];
      if (res.created) parts.push(`${res.created} created`);
      if (res.updated) parts.push(`${res.updated} updated`);
      if (res.failed) parts.push(`${res.failed} failed`);
      toast.success(parts.length ? `Import done · ${parts.join(" · ")}` : "Nothing to import");
      onImported();
      handleClose(false);
    }
  }

  return (
    <GlassModal
      open={open}
      onOpenChange={handleClose}
      title="Import products from CSV"
      description={step === "upload" ? "Upload a spreadsheet to add many products at once." : `Review & edit ${rows.length} row${rows.length === 1 ? "" : "s"} before importing.`}
      size="xl"
      footer={
        step === "upload" ? (
          <>
            <GlassButton variant="ghost" onClick={() => handleClose(false)}>Cancel</GlassButton>
            <GlassButton variant="secondary" onClick={downloadTemplate}><Download className="size-4" /> Download template</GlassButton>
            <GlassButton onClick={() => fileRef.current?.click()}><Upload className="size-4" /> Choose CSV file</GlassButton>
          </>
        ) : (
          <>
            <GlassButton variant="ghost" onClick={() => setStep("upload")}><ArrowLeft className="size-4" /> Back</GlassButton>
            <GlassButton loading={importing} disabled={!validRows.length} onClick={doImport}>
              <CheckCircle2 className="size-4" /> {mode === "upsert" ? "Import / update" : "Import"} {validRows.length} product{validRows.length === 1 ? "" : "s"}
            </GlassButton>
          </>
        )
      }
    >
      <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={onFileChange} className="hidden" />

      {step === "upload" ? (
        <div className="space-y-5">
          {/* Mode selector: create new vs update existing (by SKU) */}
          <div>
            <p className="mb-2 text-sm font-medium">What should this import do?</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setMode("create")}
                className={`rounded-xl border p-3 text-left transition ${mode === "create" ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-white/10 hover:border-primary/30 hover:bg-white/[0.03]"}`}
              >
                <p className="text-sm font-semibold">Add new products</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Create a product for every row.</p>
              </button>
              <button
                type="button"
                onClick={() => setMode("upsert")}
                className={`rounded-xl border p-3 text-left transition ${mode === "upsert" ? "border-primary bg-primary/10 ring-1 ring-primary/30" : "border-white/10 hover:border-primary/30 hover:bg-white/[0.03]"}`}
              >
                <p className="text-sm font-semibold">Update existing (by SKU)</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Match rows to products by SKU to update price/cost/stock; new SKUs are created.</p>
              </button>
            </div>
          </div>

          {/* Dropzone */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileRef.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition ${
              dragOver ? "border-primary bg-primary/10" : "border-white/15 hover:border-primary/40 hover:bg-white/[0.03]"
            }`}
          >
            <span className="grid size-12 place-items-center rounded-xl bg-primary/15 text-primary">
              <FileSpreadsheet className="size-6" />
            </span>
            <p className="font-medium">Drag & drop your CSV here, or click to browse</p>
            <p className="text-xs text-muted-foreground">Only .csv files · you can review & fix rows before anything is saved</p>
          </div>

          {/* Guide */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Info className="size-4 text-primary" /> How to format your CSV
            </p>
            <ul className="mb-3 space-y-1.5 text-xs text-muted-foreground">
              <li>• The <strong>first row must be the column headers</strong> (any order).</li>
              <li>• Only <code className="rounded bg-white/10 px-1">name</code> and <code className="rounded bg-white/10 px-1">price</code> are required — the rest are optional.</li>
              <li>• Prices are in <strong>rupees</strong> (e.g. <code className="rounded bg-white/10 px-1">1499</code> or <code className="rounded bg-white/10 px-1">1,499.00</code>). No need to add “Rs”.</li>
              <li>• Wrap any value that contains a comma in double quotes, e.g. <code className="rounded bg-white/10 px-1">"Chair, Mesh"</code>.</li>
              <li>• Unknown columns are ignored; blank <code className="rounded bg-white/10 px-1">sku</code>/<code className="rounded bg-white/10 px-1">barcode</code> are generated automatically.</li>
            </ul>
            <div className="overflow-hidden rounded-lg border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-muted-foreground">
                  <tr><th className="px-3 py-2 font-medium">Column</th><th className="px-3 py-2 font-medium">Required</th><th className="px-3 py-2 font-medium">Description</th></tr>
                </thead>
                <tbody>
                  {COLUMN_GUIDE.map((g) => (
                    <tr key={g.col} className="border-t border-white/5">
                      <td className="px-3 py-2"><code className="rounded bg-white/10 px-1.5 py-0.5 font-semibold text-foreground">{g.col}</code></td>
                      <td className="px-3 py-2">{g.required ? <Badge variant="warning">Required</Badge> : <Badge variant="muted">Optional</Badge>}</td>
                      <td className="px-3 py-2 text-muted-foreground">{g.desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Tip: click <strong>Download template</strong> below to get a ready-to-fill file with example rows.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Summary bar */}
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="inline-flex items-center gap-1.5 text-muted-foreground"><FileSpreadsheet className="size-4" /> {fileName}</span>
            <Badge variant="success">{validRows.length} ready</Badge>
            {invalidCount > 0 && <Badge variant="destructive">{invalidCount} need fixing</Badge>}
            {invalidCount > 0 && (
              <span className="flex items-center gap-1 text-xs text-warning"><AlertTriangle className="size-3.5" /> Rows with errors are highlighted and will be skipped unless you fix them.</span>
            )}
          </div>

          {/* Editable preview table */}
          <div className="max-h-[52vh] overflow-auto rounded-xl border border-white/10">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead className="sticky top-0 z-10 bg-[hsl(var(--card))] text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Name *</th>
                  <th className="px-3 py-2 font-medium">Price *</th>
                  <th className="px-3 py-2 font-medium">Cost</th>
                  <th className="px-3 py-2 font-medium">Stock</th>
                  <th className="px-3 py-2 font-medium">Category</th>
                  <th className="px-3 py-2 font-medium">SKU</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const bad = r.errors.length > 0;
                  return (
                    <tr key={i} className={`border-t border-white/5 ${bad ? "bg-destructive/[0.07]" : ""}`}>
                      <td className="px-2 py-1.5">
                        <CellInput value={r.name} onChange={(v) => updateCell(i, "name", v)} invalid={r.errors.some((e) => e.includes("Name"))} className="min-w-[160px]" />
                      </td>
                      <td className="px-2 py-1.5">
                        <CellInput value={String(r.sellingPrice)} onChange={(v) => updateCell(i, "sellingPrice", v)} invalid={r.errors.some((e) => e.includes("Price"))} className="w-24" inputMode="decimal" />
                      </td>
                      <td className="px-2 py-1.5"><CellInput value={String(r.costPrice)} onChange={(v) => updateCell(i, "costPrice", v)} className="w-24" inputMode="decimal" /></td>
                      <td className="px-2 py-1.5"><CellInput value={String(r.stock)} onChange={(v) => updateCell(i, "stock", v)} className="w-20" inputMode="numeric" /></td>
                      <td className="px-2 py-1.5"><CellInput value={r.category} onChange={(v) => updateCell(i, "category", v)} className="min-w-[120px]" /></td>
                      <td className="px-2 py-1.5"><CellInput value={r.sku} onChange={(v) => updateCell(i, "sku", v)} placeholder="auto" className="w-28" /></td>
                      <td className="px-2 py-1.5 text-right">
                        <button onClick={() => removeRow(i)} aria-label="Remove row" className="press text-muted-foreground transition hover:text-destructive">
                          <Trash2 className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground">
            Preview shows the mapped data — edit any cell to fix it. Prices are shown in rupees; the first valid row imports as {validRows[0] ? formatMoney(Math.round(validRows[0].sellingPrice * 100)) : "—"}.
          </p>
        </div>
      )}
    </GlassModal>
  );
}

function CellInput({
  value, onChange, invalid, className = "", placeholder, inputMode,
}: {
  value: string; onChange: (v: string) => void; invalid?: boolean; className?: string; placeholder?: string;
  inputMode?: "text" | "decimal" | "numeric";
}) {
  return (
    <input
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode={inputMode}
      className={`h-8 rounded-md border bg-white/[0.03] px-2 text-sm outline-none transition focus:ring-2 focus:ring-primary/30 ${
        invalid ? "border-destructive/60" : "border-white/10"
      } ${className}`}
    />
  );
}
