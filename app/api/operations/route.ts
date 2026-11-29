import { matchQuery, mutation } from "@/lib/contracts";
import { databaseFailure, failure, registrationSku, reply, sameOrigin, staffSession } from "@/lib/inventory-api";

const maxJsonBodyBytes = 1024 * 1024;

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("ORIGIN_REJECTED", 403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return failure("JSON_REQUIRED", 415);
  }
  if (Number(request.headers.get("content-length")) > maxJsonBodyBytes) return failure("PAYLOAD_TOO_LARGE", 413);
  const session = await staffSession();
  if (session.response) return session.response;
  const { staff, supabase } = session;

  const body = await request.json().catch(() => null);
  const match = matchQuery.safeParse(body);
  if (match.success) {
    const { query, brand, variant, package_size, package_unit } = match.data;
    const result = await supabase.rpc("match_inventory_products", {
      p_query: query, p_brand: brand, p_variant: variant,
      p_package_size: package_size, p_package_unit: package_unit,
    });
    return result.error ? databaseFailure(result.error.code) : reply({ data: result.data });
  }

  const parsed = mutation.safeParse(body);
  if (!parsed.success) return failure("INVALID_INPUT", 400);
  const input = parsed.data;
  const billingOperation = input.operation === "FINALIZE_INVOICE" || input.operation === "REVIEW_ORDER";
  if (staff.role === "HELPER" && (billingOperation || (input.operation === "TRANSITION_ORDER" && input.action !== "CANCEL"))) {
    return failure("FORBIDDEN", 403);
  }
  if (!billingOperation && input.operation !== "SAVE_ORDER" && input.operation !== "TRANSITION_ORDER" && staff.role !== "ADMIN") {
    return failure("FORBIDDEN", 403);
  }

  const result = await (async () => {
    switch (input.operation) {
      case "REGISTER_PRODUCT":
        return supabase.rpc("register_product", {
          p_key: input.key, p_opening_quantity: input.openingQuantity,
          p_product: { ...input.product, sku_code: input.product.sku_code ?? registrationSku(staff, input.key, "single") },
        });
      case "BULK_REGISTER_PRODUCTS":
        return supabase.rpc("register_products_bulk", {
          p_key: input.key,
          p_items: input.items.map(({ product, openingQuantity }, index) => ({
            product: { ...product, sku_code: product.sku_code ?? registrationSku(staff, input.key, index) },
            openingQuantity,
          })),
        });
      case "RESTOCK":
        return supabase.rpc("restock", { p_key: input.key, p_product_id: input.productId, p_quantity: input.quantity });
      case "RECONCILE_STOCK":
        return supabase.rpc("reconcile_stock", { p_key: input.key, p_product_id: input.productId, p_quantity: input.quantity });
      case "UPDATE_PRICE":
        return supabase.rpc("update_product_prices", { p_key: input.key, p_product_id: input.productId, p_prices: input.prices });
      case "UPDATE_PRODUCT_IDENTITY":
        return supabase.rpc("update_product_identity", { p_key: input.key, p_product_id: input.productId, p_identity: input.identity });
      case "PUT_PRODUCT_ALIAS":
        return supabase.rpc("put_product_alias", { p_key: input.key, p_product_id: input.productId, p_alias: input.alias, p_language: input.language });
      case "SAVE_ORDER":
        return supabase.rpc("save_order", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_items: input.items, p_submit: input.submit });
      case "TRANSITION_ORDER":
        return supabase.rpc("transition_order", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_action: input.action, p_reason: input.reason });
      case "REVIEW_ORDER":
        return supabase.rpc("review_order", { p_order_id: input.orderId });
      case "SET_STAFF_ACCESS":
        return supabase.rpc("set_staff_access", { p_profile_id: input.profileId, p_role: input.role, p_active: input.active });
      case "FINALIZE_INVOICE":
        return supabase.rpc("finalize_invoice", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_price_token: input.priceToken });
    }
  })();

  if (!result.error) return reply({ data: result.data });
  if (input.operation === "FINALIZE_INVOICE" || input.operation === "SAVE_ORDER" || input.operation === "TRANSITION_ORDER" || input.operation === "REVIEW_ORDER") {
    const conflict = {
      "order_price_changed": "PRICE_CHANGED",
      "invalid_order_state": "INVALID_ORDER_STATE",
      "order_already_claimed": "ORDER_ALREADY_CLAIMED",
      "order_claim_required": "ORDER_CLAIM_REQUIRED",
      "insufficient stock": "INSUFFICIENT_STOCK",
    }[result.error.message.toLowerCase()];
    if (conflict) return failure(conflict, 409);
  }
  return databaseFailure(result.error.code);
}
