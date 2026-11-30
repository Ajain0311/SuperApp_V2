import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getStaff, roleHome } from "@/lib/auth";
import { formatInr } from "@/lib/billing-money";
import { storeTimeZone } from "@/lib/store-timezone";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { PrintInvoice } from "./print-invoice";

export const metadata: Metadata = { title: "Invoice" };

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const staff = await getStaff();
  if (!staff) redirect("/login");
  // HELPER may view invoices from CREATE_DIRECT_BILL; BILLER/ADMIN also use this route.
  if (staff.role !== "HELPER" && staff.role !== "BILLER" && staff.role !== "ADMIN") {
    redirect(roleHome(staff.role));
  }
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const supabase = await createSupabaseServerClient();
  if (!supabase) notFound();

  const [invoiceResult, linesResult] = await Promise.all([
    supabase.from("invoices").select("id,order_id,created_at,store_name,store_contact,store_address,store_gstin,invoice_header,invoice_footer,store_timezone,default_print_format,biller_name,helper_name,customer_name,customer_mobile,currency,prices_include_tax,subtotal:subtotal::text,tax_total:tax_total::text,total:total::text")
      .eq("store_id", staff.store_id).eq("id", id).maybeSingle(),
    supabase.from("invoice_items").select("id,sku_code,product_name,brand,variant,package_size:package_size::text,package_unit,selling_unit,quantity:quantity::text,unit_price:unit_price::text,gst_rate:gst_rate::text,gst_code,line_tax:line_tax::text,line_total:line_total::text")
      .eq("store_id", staff.store_id).eq("invoice_id", id).order("sku_code"),
  ]);
  if (invoiceResult.error || linesResult.error) throw new Error("The invoice could not be loaded.");
  const invoice = invoiceResult.data;
  if (!invoice) notFound();

  const showTax = Number(invoice.tax_total) > 0;
  const billNumber = invoice.id.slice(0, 8).toUpperCase();

  return (
    <div className="mx-auto max-w-3xl">
      <nav className="mb-6 flex flex-wrap items-center gap-3 print:hidden">
        <Link className="rounded-lg bg-primary px-4 py-3 font-semibold text-primary-foreground" href="/helper">New Bill</Link>
        <Link className="rounded-lg border border-border px-4 py-3 font-semibold" href="/billing">Billing queue</Link>
        <PrintInvoice defaultFormat={invoice.default_print_format === "standard" ? "standard" : "thermal"} />
      </nav>
      <article id="print-invoice" className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-8">
        <header>
          <h1 className="text-2xl font-semibold">{invoice.store_name}</h1>
          {invoice.store_address && <p className="whitespace-pre-line">{invoice.store_address}</p>}
          {invoice.store_contact && <p className="whitespace-pre-line">{invoice.store_contact}</p>}
          {invoice.store_gstin && <p>GSTIN {invoice.store_gstin}</p>}
          {invoice.invoice_header && <p className="mt-2 whitespace-pre-line">{invoice.invoice_header}</p>}
          <h2 className="mt-3 text-lg font-semibold">Bill #{billNumber}</h2>
          <p className="break-all text-sm text-muted-foreground">{invoice.id}</p>
          <p>{new Intl.DateTimeFormat("en-IN", {
            year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
            timeZoneName: "short", timeZone: storeTimeZone(invoice.store_timezone),
          }).format(new Date(invoice.created_at))}</p>
          {invoice.biller_name && <p>Biller {invoice.biller_name}</p>}
          {invoice.helper_name && <p>Prepared by {invoice.helper_name}</p>}
          {(invoice.customer_name || invoice.customer_mobile) && (
            <div className="mt-2 space-y-0.5">
              {invoice.customer_name && <p>Customer {invoice.customer_name}</p>}
              {invoice.customer_mobile && <p>Mobile {invoice.customer_mobile}</p>}
            </div>
          )}
        </header>
        <table className="w-full text-left text-sm">
          <thead><tr className="border-b border-border">
            <th scope="col">Product</th><th scope="col">Qty</th><th scope="col" className="text-right">Unit price</th><th scope="col" className="text-right">Total</th>
          </tr></thead>
          <tbody>
            {linesResult.data.map((item) => <tr className="border-b border-border align-top" key={item.id}>
              <td className="py-2 pr-2">
                <div>{[item.brand, item.product_name, item.variant].filter(Boolean).join(" · ")}</div>
                <div className="break-all text-xs text-muted-foreground">{item.sku_code} · {item.package_size} {item.package_unit}</div>
                {showTax && item.gst_rate !== null && Number(item.gst_rate) > 0 && (
                  <div className="text-xs">GST {item.gst_rate}% · {formatInr(item.line_tax)}{item.gst_code ? ` ${item.gst_code}` : ""}</div>
                )}
              </td>
              <td className="py-2">{item.quantity} {item.selling_unit}</td>
              <td className="py-2 text-right">{formatInr(item.unit_price)}</td>
              <td className="py-2 text-right">{formatInr(item.line_total)}</td>
            </tr>)}
          </tbody>
        </table>
        <dl className="ml-auto max-w-xs space-y-1">
          <div className="flex justify-between gap-3"><dt>Subtotal</dt><dd>{formatInr(invoice.subtotal)}</dd></div>
          {showTax && <div className="flex justify-between gap-3"><dt>Tax</dt><dd>{formatInr(invoice.tax_total)}</dd></div>}
          <div className="flex justify-between gap-3 font-semibold"><dt>Total ({invoice.currency})</dt><dd>{formatInr(invoice.total)}</dd></div>
        </dl>
        {showTax && <p className="text-sm">Unit prices {invoice.prices_include_tax ? "include" : "exclude"} configured taxes.</p>}
        {invoice.invoice_footer && <footer className="border-t border-border pt-3 text-sm whitespace-pre-line">{invoice.invoice_footer}</footer>}
      </article>
    </div>
  );
}
