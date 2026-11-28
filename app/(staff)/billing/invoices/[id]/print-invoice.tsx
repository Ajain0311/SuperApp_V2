"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";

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

export function PrintInvoice({ defaultFormat }: { defaultFormat: "thermal" | "standard" }) {
  useEffect(() => () => {
    document.getElementById("invoice-paper-size")?.remove();
    delete document.body.dataset.invoicePrint;
  }, []);
  const otherFormat = defaultFormat === "thermal" ? "standard" : "thermal";
  const label = { thermal: "Print 80 mm receipt", standard: "Print A4 invoice" };
  return <>
    <button className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 py-2 font-semibold text-primary-foreground" onClick={() => print(defaultFormat)}>
      <Printer className="size-4" aria-hidden />{label[defaultFormat]}
    </button>
    <button className="min-h-11 rounded-lg border border-border px-3 py-2 font-semibold" onClick={() => print(otherFormat)}>{label[otherFormat]}</button>
  </>;
}
