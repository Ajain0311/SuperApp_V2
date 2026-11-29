import { orderRequest, type OrderStatus } from "@/lib/billing-client";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { Candidate } from "@/components/inventory-model";
import type { BasketItem } from "./basket";
import type { VoiceOrderProduct } from "./voice-preview";

export type SavedOrder = {
  id: string;
  version: number;
  status: OrderStatus;
  created_at: string;
  submitted_at: string | null;
  cancellation_reason: string | null;
  customer_name: string | null;
  customer_mobile: string | null;
  customer_notes: string | null;
};

type Client = NonNullable<ReturnType<typeof createSupabaseBrowserClient>>;

function database() {
  const client = createSupabaseBrowserClient();
  if (!client) throw new Error("The store connection is unavailable.");
  return client;
}

export async function readOwnOrders(storeId: string, userId: string) {
  const client = database();
  const ownOrders = () => client.from("orders")
    .select("id, version, status, created_at, submitted_at, cancellation_reason, customer_name, customer_mobile, customer_notes")
    .eq("store_id", storeId).eq("created_by", userId)
    .order("created_at", { ascending: false }).order("id");
  async function readSavedDrafts() {
    const result: SavedOrder[] = [];
    const pageSize = 100;
    for (let start = 0; ; start += pageSize) {
      const { data, error } = await ownOrders().eq("status", "DRAFT").range(start, start + pageSize - 1);
      if (error) throw new Error("Could not refresh drafts. Try refreshing when connected.");
      result.push(...data as SavedOrder[]);
      if (data.length < pageSize) return result;
    }
  }
  const drafts = readSavedDrafts();
  const history = ownOrders().neq("status", "DRAFT").limit(100);
  const settings = client.from("stores").select("prices_include_tax").eq("id", storeId).single();
  const [savedDrafts, { data, error }, store] = await Promise.all([drafts, history, settings]);
  if (error) throw new Error("Could not refresh orders. Try refreshing when connected.");
  return { orders: [...savedDrafts, ...data as SavedOrder[]], pricesIncludeTax: store.data?.prices_include_tax ?? null };
}

async function readProducts(client: Client, storeId: string, ids: string[]) {
  type CatalogueProduct = VoiceOrderProduct & { gst_rate: string | number };
  if (!ids.length) return new Map<string, CatalogueProduct>();
  const [products, stock] = await Promise.all([
    client.from("products")
      .select("id, sku_code, name, brand, variant, package_size, package_unit, selling_unit, selling_price, gst_rate")
      .eq("store_id", storeId).in("id", ids),
    client.from("inventory").select("product_id, quantity").eq("store_id", storeId).in("product_id", ids),
  ]);
  if (products.error || stock.error) throw new Error("Could not load current catalogue details.");
  const quantities = new Map(stock.data.map((row) => [row.product_id, row.quantity]));
  const result = new Map<string, CatalogueProduct>();
  for (const { id, ...product } of products.data) {
    if (product.selling_unit !== "pc" && product.selling_unit !== "kg" && product.selling_unit !== "l") continue;
    result.set(id, { ...product, product_id: id, quantity_on_hand: quantities.get(id) ?? null });
  }
  return result;
}

export async function findProducts(storeId: string, query: string) {
  const matches = await orderRequest<Candidate[]>({ query });
  const catalogue = await readProducts(database(), storeId, matches.map((candidate) => candidate.product_id));
  return matches.flatMap((candidate) => {
    const product = catalogue.get(candidate.product_id);
    return product ? [product] : [];
  });
}

export async function readBasket(storeId: string, orderId: string): Promise<BasketItem[]> {
  const client = database();
  const { data, error } = await client.from("order_items").select("product_id, quantity")
    .eq("store_id", storeId).eq("order_id", orderId).order("created_at");
  if (error) throw new Error("Could not load the saved order.");
  const catalogue = await readProducts(client, storeId, data.map((line) => line.product_id));
  return data.map((line) => {
    const product = catalogue.get(line.product_id);
    if (!product) throw new Error("A product in this order is no longer available in the catalogue.");
    return { product, quantity: String(line.quantity).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1") };
  });
}
