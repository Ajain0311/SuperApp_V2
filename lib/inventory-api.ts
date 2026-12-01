import "server-only";
import { createHash } from "node:crypto";
import { getStaff, type Staff, type StaffRole } from "@/lib/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export function reply(body: unknown, status = 200, extraHeaders?: HeadersInit) {
  const headers = new Headers(extraHeaders);
  headers.set("Cache-Control", "private, no-store");
  return Response.json(body, { status, headers });
}

export function failure(code: string, status: number) {
  return reply({ error: { code } }, status);
}

export async function staffSession(roles?: StaffRole[]) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { response: failure("SUPABASE_NOT_CONFIGURED", 503) };
  const staff = await getStaff(supabase);
  if (!staff) return { response: failure("STAFF_REQUIRED", 401) };
  if (roles && !roles.includes(staff.role)) return { response: failure("FORBIDDEN", 403) };
  return { staff, supabase };
}

export function sameOrigin(request: Request) {
  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site" || secFetchSite === "same-site") return false;
  const origin = request.headers.get("origin");
  if (!origin) return secFetchSite === "same-origin" || !secFetchSite;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
  return URL.canParse(origin) && new URL(origin).host === host;
}

export function databaseFailure(code?: string | null, message?: string | null) {
  const detail = `${code ?? ""} ${message ?? ""}`.toLowerCase();
  // PostgREST / Postgres: RPC not installed on hosted DB yet
  if (
    code === "PGRST202" ||
    code === "42883" ||
    detail.includes("could not find the function") ||
    detail.includes("function public.create_direct_bill") ||
    detail.includes("function create_direct_bill")
  ) {
    return failure("BILLING_NOT_READY", 503);
  }
  if (!code) return failure("DATABASE_ERROR", 500);
  if (code === "42501") return failure("FORBIDDEN", 403);
  if (code === "P0002") return failure("NOT_FOUND", 404);
  if (["23505", "40001", "55000", "P0001"].includes(code)) return failure("OPERATION_CONFLICT", 409);
  if (code.startsWith("22") || ["23502", "23503", "23514"].includes(code)) return failure("INVALID_INPUT", 400);
  return failure("DATABASE_ERROR", 500);
}

export function registrationSku(staff: Staff, key: string, slot: "single" | number) {
  const digest = createHash("sha256")
    .update(JSON.stringify([staff.store_id, staff.id, key.toLowerCase(), slot]))
    .digest("hex");
  return `SKU-${digest.slice(0, 24).toUpperCase()}`;
}
