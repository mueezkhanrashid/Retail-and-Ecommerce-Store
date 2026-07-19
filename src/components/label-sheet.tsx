"use client";

import * as React from "react";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";
import { GlassModal } from "@/components/glass/glass-modal";
import { GlassButton } from "@/components/glass/glass-button";
import { Printer } from "lucide-react";
import { formatMoney } from "@/lib/utils";

interface LabelProduct { id: string; name: string; sku: string; barcode: string; sellingPrice: number; }

function Label({ p, mode }: { p: LabelProduct; mode: "barcode" | "qr" }) {
  const ref = React.useRef<HTMLCanvasElement & SVGSVGElement>(null);
  React.useEffect(() => {
    if (!ref.current) return;
    try {
      if (mode === "barcode") {
        JsBarcode(ref.current as any, p.barcode, { format: "CODE128", displayValue: true, width: 1.6, height: 44, fontSize: 11, margin: 4 });
      } else {
        QRCode.toCanvas(ref.current as any, `PRODUCT:${p.sku}`, { width: 90, margin: 1 });
      }
    } catch { /* ignore */ }
  }, [p, mode]);

  return (
    <div className="label-cell flex flex-col items-center justify-center gap-0.5 rounded border border-black/20 bg-white p-2 text-center text-black">
      <p className="line-clamp-1 w-full text-[11px] font-semibold">{p.name}</p>
      {mode === "barcode" ? <svg ref={ref as any} /> : <canvas ref={ref as any} />}
      <p className="text-[11px] font-bold">{formatMoney(p.sellingPrice)}</p>
    </div>
  );
}

export function LabelSheetModal({ open, onOpenChange, products }: { open: boolean; onOpenChange: (o: boolean) => void; products: LabelProduct[]; }) {
  const [mode, setMode] = React.useState<"barcode" | "qr">("barcode");

  function print() {
    window.print();
  }

  return (
    <GlassModal open={open} onOpenChange={onOpenChange} title="Print Label Sheet" size="xl"
      footer={<><GlassButton variant="ghost" onClick={() => onOpenChange(false)}>Close</GlassButton><GlassButton onClick={print}><Printer className="size-4" /> Print</GlassButton></>}>
      <div className="mb-4 flex gap-2">
        <GlassButton size="sm" variant={mode === "barcode" ? "primary" : "secondary"} onClick={() => setMode("barcode")}>Barcodes</GlassButton>
        <GlassButton size="sm" variant={mode === "qr" ? "primary" : "secondary"} onClick={() => setMode("qr")}>QR Codes</GlassButton>
        <span className="ml-auto self-center text-sm text-muted-foreground">{products.length} labels</span>
      </div>
      <div id="label-sheet" className="grid max-h-[60vh] grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3 md:grid-cols-4">
        {products.map((p) => <Label key={p.id} p={p} mode={mode} />)}
      </div>
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #label-sheet, #label-sheet * { visibility: visible; }
          #label-sheet { position: fixed; inset: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 12px; max-height: none; overflow: visible; background: white; }
          .label-cell { break-inside: avoid; }
        }
      `}</style>
    </GlassModal>
  );
}
