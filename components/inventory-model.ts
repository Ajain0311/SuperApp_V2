import type { VoiceExtraction } from "@/lib/voice-contract";
import { broadcastStoreCatalogueChange } from "@/lib/billing-client";
import { mutation } from "@/lib/contracts";

type Numeric = number | string;

export type Product = {
  id: string;
  sku_code: string;
  name: string;
  brand: string;
  category: string;
  variant: string;
  package_size: Numeric;
  package_unit: string;
  selling_unit: string;
  barcode: string | null;
  mrp: Numeric;
  selling_price: Numeric;
  purchase_price: Numeric;
  gst_rate: Numeric | null;
  gst_code: string | null;
  active: boolean;
  quantity: Numeric;
};

export type Candidate = Pick<Product, "sku_code" | "name" | "brand" | "variant" | "package_size" | "package_unit" | "selling_unit">
  & { product_id: string };

export type InventoryData = {
  products: Product[];
  movements: {
    id: string;
    product_id: string;
    movement_type: string;
    previous_quantity: Numeric;
    quantity_delta: Numeric;
    resulting_quantity: Numeric;
    created_at: string;
  }[];
  categories: string[];
  brands: string[];
  total: number;
  hasMore: boolean;
};

export type VoicePreview = {
  transcript: string;
  extraction: VoiceExtraction;
  matches: { candidates: Candidate[]; selectedProductId: string | null }[];
};

export function productLabel(product: Pick<Product, "name" | "brand" | "variant" | "package_size" | "package_unit">) {
  return [product.name, product.brand, product.variant, `${product.package_size} ${product.package_unit}`].filter(Boolean).join(" · ");
}

const errors: Record<string, string> = {
  AI_NOT_CONFIGURED: "Voice processing is not configured. You can still enter details manually.",
  AI_RATE_LIMITED: "The voice provider is busy. Wait before retrying.",
  AI_INVALID_RESPONSE: "The voice provider returned an unreadable result. Try another recording.",
  AI_TIMEOUT: "Voice processing timed out. Try again.",
  AI_INVALID_INPUT: "This recording could not be read. Try a new recording or find the product manually.",
  AI_NO_SPEECH: "No speech was detected. Speak closer to the microphone and record again.",
  AI_UNSUPPORTED_SCRIPT: "Could not convert speech to Indian English. Speak clearly or enter it manually.",
  AI_UNAVAILABLE: "Voice processing is temporarily unavailable. Try again or find the product manually.",
  AUDIO_TOO_LARGE: "This recording is too large. Try a shorter recording.",
  INVALID_TRANSCRIPT: "Enter a shorter transcript and try again.",
  INVALID_INPUT: "Check the values and units before confirming.",
  CONFLICT: "This request conflicts with existing data. Review the product and try again.",
  OPERATION_CONFLICT: "This request conflicts with existing data or an earlier submission. Review the product before trying again.",
  STAFF_REQUIRED: "Sign in with an active staff account to continue.",
  FORBIDDEN: "Your account cannot perform this action.",
  UNAUTHORIZED: "Sign in again to continue.",
  SUPABASE_NOT_CONFIGURED: "Store connection is not configured yet.",
  DATABASE_ERROR: "Could not complete the database request. Try again.",
  MULTIPART_REQUIRED: "Audio upload format was invalid. Try recording again.",
  ORIGIN_REJECTED: "Request blocked for security. Reload the page and try again.",
};

export function operationError(code: string | undefined, fallback: string) {
  return code && errors[code] ? errors[code] : fallback;
}

export function audioExtension(mimeType: string) {
  const clean = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
  if (clean.includes("mp4") || clean.includes("m4a")) return "m4a";
  if (clean.includes("ogg")) return "ogg";
  if (clean.includes("mpeg") || clean.includes("mp3")) return "mp3";
  if (clean.includes("wav")) return "wav";
  return "webm";
}

export async function readVoiceResponse(response: Response, fallback: string) {
  const isJson = response.headers.get("content-type")?.toLowerCase().includes("application/json");
  const body = isJson ? await response.json().catch(() => null) : null;
  if (response.ok && body) return { ok: true as const, data: body };
  const retryAfter = response.headers.get("Retry-After");
  const code = body?.error?.code as string | undefined;
  let message = operationError(
    code,
    response.status === 413
      ? "This recording is too large. Record a shorter clip."
      : response.status === 504
        ? "Voice processing timed out. Try a shorter recording or search manually."
        : response.status === 502 || response.status === 503
          ? "Voice processing is unavailable right now. Use manual entry instead."
          : fallback,
  );
  if (code === "AI_RATE_LIMITED" && retryAfter) {
    message = `Voice provider is busy. Wait ${retryAfter}s before retrying.`;
  }
  return { ok: false as const, message, code, transcript: typeof body?.transcript === "string" ? body.transcript : "" };
}

export async function submitOperation(input: Record<string, unknown>, retry: { current: { payload: string; key: string } | undefined }) {
  const payload = JSON.stringify(input);
  const key = retry.current?.payload === payload ? retry.current.key : crypto.randomUUID();
  const parsed = mutation.safeParse({ ...input, key });
  if (!parsed.success) throw new Error(errors.INVALID_INPUT);
  retry.current = { payload, key };
  const response = await fetch("/api/operations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(parsed.data),
  });
  const result = await response.json();
  if (!response.ok) {
    if (response.status < 500) retry.current = undefined;
    throw new Error(operationError(result.error?.code, response.status === 409
      ? "The selected SKU conflicts with existing data."
      : "Could not confirm the save. Submit the same values to retry safely."));
  }
  retry.current = undefined;
  void broadcastStoreCatalogueChange();
  return result.data;
}
