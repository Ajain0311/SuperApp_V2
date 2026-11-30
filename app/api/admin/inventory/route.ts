import { z } from "zod";
import { databaseFailure, failure, reply, staffSession } from "@/lib/inventory-api";

const pageSize = 50;
const filters = z.object({
  q: z.string().trim().max(200),
  category: z.string().trim().max(200),
  brand: z.string().trim().max(200),
  lowStock: z.enum(["true", "false"]),
  page: z.coerce.number().int().min(1).max(10000),
});

export async function GET(request: Request) {
  const session = await staffSession(["ADMIN"]);
  if (session.response) return session.response;
  const { supabase, staff } = session;
  const params = new URL(request.url).searchParams;
  const filter = filters.safeParse({
    q: params.get("q") ?? "",
    category: params.get("category") ?? "",
    brand: params.get("brand") ?? "",
    lowStock: params.get("lowStock") ?? "false",
    page: params.get("page") ?? "1",
  });
  if (!filter.success) return failure("INVALID_INPUT", 400);

  const { q, category, brand, lowStock, page } = filter.data;
  // Catalogue listing remains store-scoped; stock history is best-effort for stock-free UX.
  const catalogue = await supabase.rpc("admin_inventory_filtered", {
    p_query: q, p_category: category || null, p_brand: brand || null, p_low_stock: lowStock === "true",
    p_offset: (page - 1) * pageSize, p_limit: pageSize,
  });
  if (catalogue.error) return databaseFailure(catalogue.error.code);
  const data = z.object({ items: z.array(z.unknown()), total: z.number().int(), categories: z.array(z.string()), brands: z.array(z.string()) })
    .safeParse(catalogue.data);
  if (!data.success) return failure("DATABASE_ERROR", 500);

  const history = await supabase.from("stock_movements")
    .select("id,product_id,actor_id,movement_type,previous_quantity,quantity_delta,resulting_quantity,reference_id,created_at")
    .eq("store_id", staff.store_id)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(50);
  const movements = history.error ? [] : history.data;

  return reply({ data: {
    products: data.data.items,
    movements,
    categories: data.data.categories,
    brands: data.data.brands,
    total: data.data.total,
    hasMore: data.data.total > page * pageSize,
  } });
}
