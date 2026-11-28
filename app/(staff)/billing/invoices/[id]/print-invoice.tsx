"use client";

import { useEffect } from "react";

function print(format: "thermal" | "standard") {
  const previous = document.getElementById("invoice-paper-size");
  const style = previous ?? document.createElement("style");
  style.id = "invoice-paper-size";
  style.textContent = format === "thermal"
    ? "@page { size: auto; margin: 3mm; }"
    : "@page { size: A4; margin: 12mm; }";
  if (!previous) document.head.append(style);
  document.body.dataset.invoicePrint = format;
  window.print();
}

export function PrintInvoice() {
  useEffect(() => () => {
    document.getElementById("invoice-paper-size")?.remove();
    delete document.body.dataset.invoicePrint;
  }, []);
  return <>
    <button className="rounded-lg bg-primary px-3 py-2 text-primary-foreground" onClick={() => print("thermal")}>Print 80 mm receipt</button>
    <button className="rounded-lg border border-border px-3 py-2" onClick={() => print("standard")}>Print A4 invoice</button>
  </>;
}
