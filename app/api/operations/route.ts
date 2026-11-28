import { getStaff } from "@/lib/auth";
import { matchQuery, mutation } from "@/lib/contracts";
import { createSupabaseServerClient } from "@/lib/supabase/server";

function reply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function failure(code: string, status: number) {
  return reply({ error: { code } }, status);
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== host)) return failure("ORIGIN_REJECTED", 403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return failure("JSON_REQUIRED", 415);
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) return failure("SUPABASE_NOT_CONFIGURED", 503);
  const staff = await getStaff(supabase);
  if (!staff) return failure("STAFF_REQUIRED", 401);

  const body = await request.json().catch(() => null);
  const match = matchQuery.safeParse(body);
  if (match.success) {
    const result = await supabase.rpc("match_products", { p_query: match.data.query });
    return result.error ? databaseFailure(result.error.code) : reply({ data: result.data });
  }

  const parsed = mutation.safeParse(body);
  if (!parsed.success) return failure("INVALID_INPUT", 400);
  const input = parsed.data;
  if (input.operation === "FINALIZE_INVOICE" && staff.role === "HELPER") return failure("FORBIDDEN", 403);
  if (input.operation !== "SAVE_ORDER" && input.operation !== "FINALIZE_INVOICE" && staff.role !== "ADMIN") {
    return failure("FORBIDDEN", 403);
  }

  const result = await (async () => {
    switch (input.operation) {
      case "REGISTER_PRODUCT":
        return supabase.rpc("register_product", { p_key: input.key, p_product: input.product, p_opening_quantity: input.openingQuantity });
      case "RESTOCK":
        return supabase.rpc("restock", { p_key: input.key, p_product_id: input.productId, p_quantity: input.quantity });
      case "RECONCILE_STOCK":
        return supabase.rpc("reconcile_stock", { p_key: input.key, p_product_id: input.productId, p_quantity: input.quantity });
      case "UPDATE_PRICE":
        return supabase.rpc("update_product_prices", { p_key: input.key, p_product_id: input.productId, p_prices: input.prices });
      case "PUT_PRODUCT_ALIAS":
        return supabase.rpc("put_product_alias", { p_key: input.key, p_product_id: input.productId, p_alias: input.alias, p_language: input.language });
      case "SAVE_ORDER":
        return supabase.rpc("save_order", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_items: input.items, p_submit: input.submit });
      case "FINALIZE_INVOICE":
        return supabase.rpc("finalize_invoice", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion });
    }
  })();

  return result.error ? databaseFailure(result.error.code) : reply({ data: result.data });
}

function databaseFailure(code: string) {
  if (code === "42501") return failure("FORBIDDEN", 403);
  if (code === "P0002") return failure("NOT_FOUND", 404);
  if (["23505", "40001", "55000", "P0001"].includes(code)) return failure("OPERATION_CONFLICT", 409);
  if (code.startsWith("22") || ["23502", "23503", "23514"].includes(code)) return failure("INVALID_INPUT", 400);
  return failure("DATABASE_ERROR", 500);
}
