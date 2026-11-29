import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { VoiceOrderProduct } from "@/app/(staff)/helper/voice-preview";

type Entry = { text: string; identifiers: string[]; product: VoiceOrderProduct };
const normalize = (value: string) => value.normalize("NFKC").toLowerCase().trim();

// Keep only a complete small catalogue in the mounted helper workspace.
export async function loadHelperCatalogue(store: string, signal: AbortSignal): Promise<Entry[] | null> {
  const client = createSupabaseBrowserClient();
  if (!client) return null;
  const { data, error } = await client.from("products")
    .select("id,name,brand,variant,sku_code,barcode,package_size,package_unit,selling_unit,selling_price,gst_rate,product_aliases(alias),inventory(quantity)")
    .eq("store_id", store).eq("active", true).order("sku_code").limit(201).abortSignal(signal);
  if (error || !data || data.length > 200) return null;
  return data.map(({ id, barcode, product_aliases, inventory, ...fields }) => {
    const identifiers = [fields.sku_code, barcode, ...product_aliases.map(a => a.alias)].filter(Boolean).map(normalize);
    const stock = Array.isArray(inventory) ? inventory[0] : inventory;
    return { identifiers, text: normalize([fields.name, fields.brand, fields.variant,
      fields.package_size, fields.package_unit, String(fields.package_size) + fields.package_unit, ...identifiers].join(" ")),
      product: { ...fields, product_id: id, quantity_on_hand: stock?.quantity ?? null } };
  });
}

export function localMatches(entries: Entry[], raw: string) {
  const query = normalize(raw);
  const words = query.split(/\s+/);
  const exact = entries.filter(row => row.identifiers.includes(query));
  return (exact.length ? exact : entries.filter(row => words.every(word => row.text.includes(word))))
    .slice(0, 10).map(row => row.product);
}
