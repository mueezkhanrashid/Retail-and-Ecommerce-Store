"use client";

import * as React from "react";
import useSWR, { mutate } from "swr";
import { Plus, Package, Pencil, Trash2, Download, Copy, Upload, Eye, QrCode, Layers, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/app-shell";
import { DataTable, type Column } from "@/components/admin/data-table";
import { GlassButton } from "@/components/glass/glass-button";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassInput, GlassSelect, GlassTextarea } from "@/components/glass/glass-input";
import { Badge } from "@/components/ui/primitives";
import { QRCodeView, BarcodeView } from "@/components/codes";
import { LabelSheetModal } from "@/components/label-sheet";
import { ImportProductsModal } from "@/components/admin/import-products-modal";
import { Printer } from "lucide-react";
import { formatMoney } from "@/lib/utils";
import { apiPost } from "@/hooks/use-api";
import { buildCsv, downloadCsv } from "@/lib/csv";

export default function ProductsPage() {
  const { data, isLoading } = useSWR("/api/products");
  const { data: catsRes } = useSWR("/api/categories");
  const { data: supsRes } = useSWR("/api/suppliers");
  const allProducts = data?.data ?? [];
  const cats = catsRes?.data ?? [];
  const suppliers = supsRes?.data ?? [];
  const [q, setQ] = React.useState("");
  const products = q
    ? allProducts.filter((p: any) => `${p.name} ${p.sku ?? ""} ${p.category?.name ?? p.category ?? ""}`.toLowerCase().includes(q.toLowerCase()))
    : allProducts;

  const [open, setOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<any>(null);
  const [form, setForm] = React.useState<any>({});
  const [saving, setSaving] = React.useState(false);
  const [view, setView] = React.useState<any>(null);
  const [labelsOpen, setLabelsOpen] = React.useState(false);
  const [importOpen, setImportOpen] = React.useState(false);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const imgRef = React.useRef<HTMLInputElement>(null);

  async function bulkAction(action: "delete" | "activate" | "archive" | "draft", clear: () => void) {
    const ids = Array.from(selected);
    if (!ids.length) return;
    if (action === "delete" && !confirm(`Archive ${ids.length} selected product(s)? They'll be hidden from the store but kept for order history.`)) return;
    setBulkBusy(true);
    const res = await apiPost<{ affected: number }>("/api/products/bulk", { ids, action });
    setBulkBusy(false);
    if (res) {
      toast.success(`${res.affected} product${res.affected === 1 ? "" : "s"} ${action === "delete" || action === "archive" ? "archived" : action === "activate" ? "activated" : "set to draft"}`);
      clear();
      mutate("/api/products");
    }
  }

  function exportSelected() {
    const ids = selected;
    const chosen = products.filter((p: any) => ids.has(p.id));
    if (!chosen.length) return;
    const headers = ["name", "sku", "barcode", "category", "cost", "price", "stock", "status"];
    const rows = chosen.map((p: any) => [p.name, p.sku, p.barcode, p.category?.name ?? "", p.costPrice / 100, p.sellingPrice / 100, p.totalStock, p.status]);
    downloadCsv("products-selected.csv", buildCsv(headers, rows));
  }

  async function uploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const j = await r.json();
    if (j.ok) { setForm((f: any) => ({ ...f, imageUrl: j.data.url })); toast.success("Image uploaded"); }
    else toast.error(j.error || "Upload failed");
  }

  function openNew() {
    setEditing(null);
    setForm({ name: "", costPrice: 0, sellingPrice: 0, taxRate: 17, reorderLevel: 10, status: "ACTIVE", initialStock: 0 });
    setOpen(true);
  }
  function openEdit(p: any) {
    setEditing(p);
    setForm({ ...p, costPrice: p.costPrice / 100, sellingPrice: p.sellingPrice / 100 });
    setOpen(true);
  }
  function duplicate(p: any) {
    setEditing(null);
    setForm({ ...p, id: undefined, sku: "", barcode: "", name: p.name + " (Copy)", costPrice: p.costPrice / 100, sellingPrice: p.sellingPrice / 100, initialStock: 0 });
    setOpen(true);
  }

  async function save() {
    setSaving(true);
    const payload = {
      name: form.name,
      description: form.description,
      categoryId: form.categoryId || null,
      preferredSupplierId: form.preferredSupplierId || null,
      costPrice: Math.round(Number(form.costPrice) * 100),
      sellingPrice: Math.round(Number(form.sellingPrice) * 100),
      taxRate: Number(form.taxRate) || 0,
      reorderLevel: Number(form.reorderLevel) || 10,
      status: form.status,
      isFeatured: !!form.isFeatured,
      tags: form.tags,
      imageUrl: form.imageUrl,
      initialStock: Number(form.initialStock) || 0,
    };
    const res = editing
      ? await apiPost(`/api/products/${editing.id}`, payload, "PATCH")
      : await apiPost("/api/products", payload);
    setSaving(false);
    if (res) {
      toast.success(editing ? "Product updated" : "Product created");
      setOpen(false);
      mutate("/api/products");
    }
  }

  async function remove(p: any) {
    if (!confirm(`Archive "${p.name}"?`)) return;
    const res = await apiPost(`/api/products/${p.id}`, {}, "DELETE");
    if (res) { toast.success("Product archived"); mutate("/api/products"); }
  }

  function exportCsv() {
    // Headers match the import aliases so an exported file can be re-imported.
    const headers = ["name", "sku", "barcode", "category", "cost", "price", "stock", "status"];
    const rows = products.map((p: any) => [
      p.name, p.sku, p.barcode, p.category?.name ?? "",
      p.costPrice / 100, p.sellingPrice / 100, p.totalStock, p.status,
    ]);
    downloadCsv("products.csv", buildCsv(headers, rows));
  }

  const columns: Column<any>[] = [
    {
      key: "name", header: "Product",
      render: (p) => (
        <div className="flex items-center gap-3">
          {p.primaryImage ? <img src={p.primaryImage} alt="" className="size-9 rounded-lg object-cover" /> : <div className="grid size-9 place-items-center rounded-lg bg-white/10"><Package className="size-4" /></div>}
          <div><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.sku}</p></div>
        </div>
      ),
    },
    { key: "category", header: "Category", render: (p) => p.category?.name ?? "—" },
    { key: "sellingPrice", header: "Price", align: "right", render: (p) => formatMoney(p.sellingPrice) },
    { key: "totalStock", header: "Stock", align: "right", render: (p) => <Badge variant={p.totalStock <= 0 ? "destructive" : p.totalStock <= p.reorderLevel ? "warning" : "muted"}>{p.totalStock}</Badge> },
    { key: "status", header: "Status", render: (p) => <Badge variant={p.status === "ACTIVE" ? "success" : "muted"}>{p.status}</Badge> },
    {
      key: "actions", header: "", align: "right",
      render: (p) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <GlassButton variant="ghost" size="icon" onClick={() => setView(p)} aria-label="View"><Eye className="size-4" /></GlassButton>
          <GlassButton variant="ghost" size="icon" onClick={() => duplicate(p)} aria-label="Duplicate"><Copy className="size-4" /></GlassButton>
          <GlassButton variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label="Edit"><Pencil className="size-4" /></GlassButton>
          <GlassButton variant="ghost" size="icon" onClick={() => remove(p)} aria-label="Delete"><Trash2 className="size-4 text-destructive" /></GlassButton>
        </div>
      ),
    },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        title="Products"
        icon={<Package />}
        description="Your catalog — pricing, stock, barcodes and labels."
        stats={[
          { label: "Products", value: allProducts.length, icon: <Package /> },
          { label: "Active", value: allProducts.filter((p: any) => p.status === "ACTIVE").length, tone: "success", icon: <CheckCircle2 /> },
          { label: "Low / out of stock", value: allProducts.filter((p: any) => p.totalStock <= (p.reorderLevel ?? 0)).length, tone: "warning", icon: <AlertTriangle /> },
          { label: "Catalog value", value: formatMoney(allProducts.reduce((s: number, p: any) => s + (p.sellingPrice ?? 0) * (p.totalStock ?? 0), 0)), tone: "primary", icon: <Layers /> },
        ]}
        action={
          <>
            <GlassButton variant="secondary" onClick={() => setImportOpen(true)}><Upload className="size-4" /> Import CSV</GlassButton>
            <GlassButton variant="secondary" onClick={exportCsv}><Download className="size-4" /> Export</GlassButton>
            <GlassButton variant="secondary" onClick={() => setLabelsOpen(true)}><Printer className="size-4" /> Labels</GlassButton>
            <GlassButton onClick={openNew}><Plus className="size-4" /> Add Product</GlassButton>
          </>
        }
      />
      <DataTable
        columns={columns}
        data={products}
        loading={isLoading}
        searchable
        searchPlaceholder="Search products, SKU, category…"
        onSearch={setQ}
        emptyTitle="No products yet"
        rowAction={openEdit}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        bulkBar={(sel, clear) => (
          <>
            <GlassButton variant="secondary" size="sm" disabled={bulkBusy} onClick={exportSelected}><Download className="size-4" /> Export</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkAction("activate", clear)}>Activate</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkAction("draft", clear)}>Draft</GlassButton>
            <GlassButton variant="secondary" size="sm" loading={bulkBusy} onClick={() => bulkAction("delete", clear)}><Trash2 className="size-4 text-destructive" /> Archive</GlassButton>
            <GlassButton variant="ghost" size="sm" onClick={clear}>Clear</GlassButton>
          </>
        )}
      />

      <GlassModal open={open} onOpenChange={setOpen} title={editing ? "Edit Product" : "New Product"} size="lg"
        footer={<><GlassButton variant="ghost" onClick={() => setOpen(false)}>Cancel</GlassButton><GlassButton loading={saving} onClick={save}>Save Product</GlassButton></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><GlassInput label="Product Name" value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <GlassSelect label="Category" value={form.categoryId ?? ""} onChange={(e) => setForm({ ...form, categoryId: e.target.value })}>
            <option value="">— None —</option>
            {cats.filter((c: any) => c.parentId).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </GlassSelect>
          <GlassSelect label="Preferred Supplier" value={form.preferredSupplierId ?? ""} onChange={(e) => setForm({ ...form, preferredSupplierId: e.target.value })}>
            <option value="">— None —</option>
            {suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </GlassSelect>
          <GlassSelect label="Status" value={form.status ?? "ACTIVE"} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="ACTIVE">Active</option><option value="DRAFT">Draft</option><option value="ARCHIVED">Archived</option>
          </GlassSelect>
          <GlassInput label="Cost Price (Rs)" type="number" value={form.costPrice ?? 0} onChange={(e) => setForm({ ...form, costPrice: e.target.value })} />
          <GlassInput label="Selling Price (Rs)" type="number" value={form.sellingPrice ?? 0} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} />
          <GlassInput label="Tax Rate (%)" type="number" value={form.taxRate ?? 17} onChange={(e) => setForm({ ...form, taxRate: e.target.value })} />
          <GlassInput label="Reorder Level" type="number" value={form.reorderLevel ?? 10} onChange={(e) => setForm({ ...form, reorderLevel: e.target.value })} />
          {!editing && <GlassInput label="Initial Stock" type="number" value={form.initialStock ?? 0} onChange={(e) => setForm({ ...form, initialStock: e.target.value })} />}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium text-foreground/90">Product Image</label>
            <div className="flex items-center gap-2">
              <input ref={imgRef} type="file" accept="image/*" onChange={uploadImage} className="hidden" />
              <GlassButton type="button" variant="secondary" size="sm" onClick={() => imgRef.current?.click()}><Upload className="size-4" /> Upload</GlassButton>
              {form.imageUrl && <img src={form.imageUrl} alt="" className="size-10 rounded-lg object-cover" />}
            </div>
            <GlassInput value={form.imageUrl ?? ""} onChange={(e) => setForm({ ...form, imageUrl: e.target.value })} placeholder="or paste image URL…" />
          </div>
          <div className="sm:col-span-2"><GlassInput label="Tags (comma separated)" value={form.tags ?? ""} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
          <div className="sm:col-span-2"><GlassTextarea label="Description" value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
        </div>
      </GlassModal>

      {/* View modal with QR + Barcode */}
      <GlassModal open={!!view} onOpenChange={() => setView(null)} title={view?.name} size="md"
        footer={<GlassButton onClick={() => window.print()}><QrCode className="size-4" /> Print Labels</GlassButton>}>
        {view && (
          <div className="space-y-4">
            <div className="flex gap-4">
              {view.primaryImage ? <img src={view.primaryImage} alt="" className="size-28 rounded-xl object-cover" /> : <div className="grid size-28 place-items-center rounded-xl bg-white/10"><Package className="size-8" /></div>}
              <div className="flex-1 space-y-1 text-sm">
                <p><span className="text-muted-foreground">SKU:</span> {view.sku}</p>
                <p><span className="text-muted-foreground">Barcode:</span> {view.barcode}</p>
                <p><span className="text-muted-foreground">Category:</span> {view.category?.name ?? "—"}</p>
                <p><span className="text-muted-foreground">Price:</span> <span className="font-semibold text-primary">{formatMoney(view.sellingPrice)}</span></p>
                <p><span className="text-muted-foreground">Stock:</span> {view.totalStock}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col items-center gap-2 rounded-xl glass-1 p-4">
                <p className="text-xs text-muted-foreground">QR Code</p>
                <QRCodeView value={`PRODUCT:${view.sku}`} size={120} />
              </div>
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl glass-1 p-4">
                <p className="text-xs text-muted-foreground">Barcode</p>
                <BarcodeView value={view.barcode} />
              </div>
            </div>
          </div>
        )}
      </GlassModal>

      <LabelSheetModal open={labelsOpen} onOpenChange={setLabelsOpen} products={products.map((p: any) => ({ id: p.id, name: p.name, sku: p.sku, barcode: p.barcode, sellingPrice: p.sellingPrice }))} />

      <ImportProductsModal open={importOpen} onOpenChange={setImportOpen} onImported={() => mutate("/api/products")} />
    </div>
  );
}
