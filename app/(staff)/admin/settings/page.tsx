import { revalidatePath } from "next/cache";
import { FieldMic } from "@/components/field-mic";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supportsStoreTimeZone } from "@/lib/store-timezone";

const fields = [
  ["name", "Store name", 120], ["address", "Address", 500], ["contact", "Contact number", 80],
  ["gstin", "GSTIN (optional)", 15], ["invoice_header", "Invoice header", 500], ["invoice_footer", "Invoice footer", 500],
  ["timezone", "Time zone", 100],
] as const;

async function saveSettings(form: FormData) {
  "use server";
  await requireStaff("ADMIN");
  const supabase = await createSupabaseServerClient();
  if (!supabase) redirect("/admin/settings?result=failed");
  const settings = Object.fromEntries(fields.map(([key, , length]) => [key, z.string().trim().max(length).safeParse(form.get(key))]));
  const format = z.enum(["thermal", "standard"]).safeParse(form.get("default_print_format"));
  if (Object.values(settings).some(value => !value.success) || !format.success) redirect("/admin/settings?result=invalid");
  if (!supportsStoreTimeZone(settings.timezone.data ?? "")) redirect("/admin/settings?result=invalid");
  const { error } = await supabase.rpc("update_store_settings", { p_settings: {
    ...Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, value.data || null])),
    default_print_format: format.data, currency: "INR",
  } });
  if (error) redirect(`/admin/settings?result=${error.code.startsWith("22") ? "invalid" : "failed"}`);
  revalidatePath("/admin/dashboard");
  redirect("/admin/settings?result=saved");
}

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ result?: string }> }) {
  const staff = await requireStaff("ADMIN");
  const supabase = await createSupabaseServerClient();
  if (!supabase) return <p>Store connection unavailable.</p>;
  const { data, error } = await supabase.from("stores")
    .select("name,address,contact,gstin,invoice_header,invoice_footer,timezone,default_print_format,currency")
    .eq("id", staff.store_id).single();
  const { result } = await searchParams;
  if (error) return <p role="alert">Could not load store settings.</p>;

  const fieldClass = "mt-1 block w-full rounded-lg border border-input bg-card px-3 py-2";
  return <div className="max-w-3xl space-y-4">
    <h1 className="text-3xl font-semibold">Store settings</h1>
    {result === "saved" && <p role="status" className="text-green-800">Settings saved.</p>}
    {result === "invalid" && <p role="alert" className="text-destructive">Check the store name, GSTIN and time zone. Use a time zone such as Asia/Kolkata.</p>}
    {result === "failed" && <p role="alert" className="text-destructive">Could not save store settings. Try again.</p>}
    <form action={saveSettings} className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
      {fields.map(([key, label, length]) => <div className="flex items-end gap-1" key={key}><label className="flex-1 text-sm font-medium">
        {label}
        {length === 500 ? <textarea className={fieldClass} name={key} defaultValue={data[key] ?? ""} maxLength={length} rows={3} />
          : <input className={fieldClass} name={key} defaultValue={data[key] ?? ""} maxLength={length} required={key === "name" || key === "timezone"} />}
      </label>{key !== "timezone" && <FieldMic name={key} label={label} />}</div>)}
      <label className="text-sm font-medium">Currency<input className={fieldClass} value={data.currency} readOnly /></label>
      <label className="text-sm font-medium">Default print format<select className={fieldClass} name="default_print_format" defaultValue={data.default_print_format}>
        <option value="thermal">80 mm receipt</option><option value="standard">A4 invoice</option>
      </select></label>
      <div className="sm:col-span-2"><button className="min-h-11 rounded-lg bg-primary px-4 font-semibold text-primary-foreground">Save settings</button></div>
    </form>
  </div>;
}
