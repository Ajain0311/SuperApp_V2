import { matchQuery, mutation } from "@/lib/contracts";
import { buildCatalogueProductPayload } from "@/lib/catalogue-ops";
import type { StaffRole } from "@/lib/auth";
import { databaseFailure, failure, registrationSku, reply, sameOrigin, staffSession } from "@/lib/inventory-api";

const maxJsonBodyBytes = 1024 * 1024;

const allowedRoles: Record<(typeof mutation)["_output"]["operation"], readonly StaffRole[]> = {
  REGISTER_PRODUCT: ["ADMIN"],
  BULK_REGISTER_PRODUCTS: ["ADMIN"],
  UPSERT_CATALOGUE_PRODUCT: ["ADMIN"],
  RESTOCK: ["ADMIN"],
  RECONCILE_STOCK: ["ADMIN"],
  UPDATE_PRICE: ["ADMIN"],
  PUT_PRODUCT_ALIAS: ["ADMIN"],
  UPDATE_PRODUCT_IDENTITY: ["ADMIN"],
  SET_STAFF_ACCESS: ["ADMIN"],
  SAVE_ORDER: ["ADMIN", "HELPER", "BILLER"],
  TRANSITION_ORDER: ["ADMIN", "HELPER", "BILLER"],
  REVIEW_ORDER: ["ADMIN", "BILLER"],
  FINALIZE_INVOICE: ["ADMIN", "BILLER"],
  CREATE_DIRECT_BILL: ["ADMIN", "HELPER", "BILLER"],
};

async function readBoundedJson(request: Request) {
  if (Number(request.headers.get("content-length")) > maxJsonBodyBytes) return failure("PAYLOAD_TOO_LARGE", 413);
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxJsonBodyBytes) {
        await reader.cancel().catch(() => undefined);
        return failure("PAYLOAD_TOO_LARGE", 413);
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("ORIGIN_REJECTED", 403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "application/json") {
    return failure("JSON_REQUIRED", 415);
  }
  if (Number(request.headers.get("content-length")) > maxJsonBodyBytes) return failure("PAYLOAD_TOO_LARGE", 413);
  const session = await staffSession();
  if (session.response) return session.response;
  const { staff, supabase } = session;

  const body = await readBoundedJson(request);
  if (body instanceof Response) return body;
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
  if (!allowedRoles[input.operation].includes(staff.role)) return failure("FORBIDDEN", 403);
  if (staff.role === "HELPER" && input.operation === "TRANSITION_ORDER" && input.action !== "CANCEL") {
    return failure("FORBIDDEN", 403);
  }

  let catalogueProduct: Record<string, unknown> | null = null;
  if (input.operation === "UPSERT_CATALOGUE_PRODUCT") {
    catalogueProduct = buildCatalogueProductPayload(input.product);
    if (!catalogueProduct) return failure("INVALID_INPUT", 400);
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
      case "UPSERT_CATALOGUE_PRODUCT":
        return supabase.rpc("upsert_catalogue_product", {
          p_operation_key: input.key,
          p_product: catalogueProduct,
          p_product_id: input.productId ?? null,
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
        return supabase.rpc("save_order", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_items: input.items, p_submit: input.submit, ...(input.customer && { p_customer: input.customer }) });
      case "TRANSITION_ORDER":
        return supabase.rpc("transition_order", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_action: input.action, p_reason: input.reason });
      case "REVIEW_ORDER":
        return supabase.rpc("review_order", { p_order_id: input.orderId });
      case "SET_STAFF_ACCESS":
        return supabase.rpc("set_staff_access", { p_profile_id: input.profileId, p_role: input.role, p_active: input.active });
      case "FINALIZE_INVOICE":
        return supabase.rpc("finalize_invoice", { p_operation_key: input.key, p_order_id: input.orderId, p_expected_version: input.expectedVersion, p_price_token: input.priceToken });
      case "CREATE_DIRECT_BILL":
        // Stock-free path: RPC must not require inventory qty or call change_stock.
        return supabase.rpc("create_direct_bill", { p_operation_key: input.key, p_items: input.items });
    }
  })();

  if (!result) return failure("DATABASE_ERROR", 500);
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
  if (input.operation === "CREATE_DIRECT_BILL") {
    const conflict = {
      "product_not_found": "NOT_FOUND",
      "product_inactive": "INVALID_INPUT",
      "invalid_quantity": "INVALID_INPUT",
    }[result.error.message.toLowerCase()];
    if (conflict === "NOT_FOUND") return failure(conflict, 404);
    if (conflict) return failure(conflict, 400);
  }
  return databaseFailure(result.error.code, result.error.message);
}
