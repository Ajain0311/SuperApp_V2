import { requireStaff } from "@/lib/auth";
import { formatInr } from "@/lib/billing-money";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { storeTimeZone } from "@/lib/store-timezone";
import { ArrowRight, Boxes, ClipboardList, PackageMinus, Receipt, Wallet } from "lucide-react";
import Link from "next/link";

export default async function DashboardPage() {
  const staff = await requireStaff("ADMIN");
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Store connection unavailable.</p>;
  const [overview, settings, invoices, movements, orders] = await Promise.all([
    supabase.rpc("owner_dashboard"),
    supabase.from("stores").select("name,timezone").eq("id", staff.store_id).single(),
    supabase.from("invoices").select("id,created_at,total:total::text,biller_name").eq("store_id", staff.store_id).order("created_at", { ascending: false }).limit(5),
    supabase.from("stock_movements").select("id,created_at,movement_type,quantity_delta:quantity_delta::text").eq("store_id", staff.store_id).order("created_at", { ascending: false }).limit(5),
    supabase.from("orders").select("id,helper_name,status,updated_at").eq("store_id", staff.store_id).neq("status", "DRAFT").order("updated_at", { ascending: false }).limit(5),
  ]);
  const summary = overview.error ? null : overview.data;
  const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "short", timeStyle: "short", timeZone: storeTimeZone(settings.data?.timezone) });
  const metrics = [
    { label: "Sales today", value: summary?.sales_total == null ? null : formatInr(summary.sales_total), icon: Wallet },
    { label: "Invoices today", value: summary?.invoice_count, icon: Receipt },
    { label: "Pending orders", value: summary?.pending_count, icon: ClipboardList },
    { label: "Active products", value: summary?.active_count, icon: Boxes },
    { label: "Low stock", value: summary?.low_stock_count, icon: PackageMinus },
  ];
  return <div className="space-y-6">
    <header><h1 className="text-3xl font-semibold">Store dashboard</h1><p className="mt-1 text-muted-foreground">{settings.data?.name}</p></header>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {metrics.map(({ label, value, icon: Icon }) => <div key={label} className="rounded-xl border border-border bg-card p-4">
        <dt className="flex items-center gap-2 text-sm text-muted-foreground"><Icon size={16} aria-hidden />{label}</dt>
        <dd className="mt-2 break-words text-xl font-semibold">{value ?? "Unavailable"}</dd>
      </div>)}
    </dl>
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">Recent invoices</h2>
        {invoices.error ? <p>Could not load invoices.</p> : !invoices.data.length ? <p>No invoices yet.</p> : <ul className="divide-y divide-border">
          {invoices.data.map(invoice => <li key={invoice.id} className="py-3">
            <Link className="flex items-center gap-2 font-medium text-primary" href={`/billing/invoices/${invoice.id}`}>{formatInr(invoice.total)} <ArrowRight size={14} aria-hidden /></Link>
            <p className="text-sm text-muted-foreground">{invoice.biller_name} · {date.format(new Date(invoice.created_at))}</p>
          </li>)}
        </ul>}
      </section>
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">Recent stock movements</h2>
        {movements.error ? <p>Could not load stock movements.</p> : !movements.data.length ? <p>No movements yet.</p> : <ul className="divide-y divide-border">
          {movements.data.map(item => <li className="py-3" key={item.id}>
            <p>{item.movement_type.replaceAll("_", " ")} · {item.quantity_delta}</p>
            <p className="text-sm text-muted-foreground">{date.format(new Date(item.created_at))}</p>
          </li>)}
        </ul>}
      </section>
      <section className="rounded-xl border border-border bg-card p-4">
        <h2 className="font-semibold">Recent helper activity</h2>
        {orders.error ? <p>Could not load orders.</p> : !orders.data.length ? <p>No submitted orders yet.</p> : <ul className="divide-y divide-border">
          {orders.data.map(order => <li className="py-3" key={order.id}>
            <p>{order.helper_name} · {order.status}</p>
            <p className="text-sm text-muted-foreground">{date.format(new Date(order.updated_at))}</p>
          </li>)}
        </ul>}
      </section>
    </div>
  </div>;
}
