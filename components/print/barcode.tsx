"use client";

import JsBarcode from "jsbarcode";
import { useEffect, useRef } from "react";

/** CODE128 barcode drawn in the browser (black on white, sharp on thermal paper). */
export function Barcode({ value, height = 38, bar = 1.2 }: { value: string; height?: number; bar?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    JsBarcode(ref.current, value, {
      format: "CODE128",
      height,
      width: bar,
      margin: 0,
      fontSize: 11,
      textMargin: 2,
      font: "monospace",
      background: "#ffffff",
      lineColor: "#000000",
    });
  }, [value, height, bar]);
  return <svg ref={ref} role="img" aria-label={`Barcode ${value}`} className="barcode" />;
}
