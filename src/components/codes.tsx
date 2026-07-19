"use client";

import * as React from "react";
import QRCode from "qrcode";
import JsBarcode from "jsbarcode";

/** Renders a QR code for products, orders or invoices. */
export function QRCodeView({ value, size = 140 }: { value: string; size?: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    if (ref.current) {
      QRCode.toCanvas(ref.current, value, { width: size, margin: 1, color: { dark: "#0b0e1a", light: "#ffffff" } });
    }
  }, [value, size]);
  return <canvas ref={ref} className="rounded-lg bg-white p-1" />;
}

/** Renders a scannable barcode (CODE128) for a product. */
export function BarcodeView({ value }: { value: string }) {
  const ref = React.useRef<SVGSVGElement>(null);
  React.useEffect(() => {
    if (ref.current) {
      try {
        JsBarcode(ref.current, value, { format: "CODE128", displayValue: true, background: "#ffffff", lineColor: "#0b0e1a", width: 2, height: 60 });
      } catch { /* invalid value */ }
    }
  }, [value]);
  return <svg ref={ref} className="rounded-lg bg-white p-1" />;
}
