import { z } from "zod";
import { normalizeTranscriptToIndianEnglish, speechToText, structuredExtraction } from "@/lib/ai-provider";
import { databaseFailure, failure, reply, sameOrigin, staffSession } from "@/lib/inventory-api";
import { voiceMode } from "@/lib/voice-contract";
import { hasUnsupportedScript, normalizeTextToIndianEnglish } from "@/lib/voice-field";
import { normalizeQuantityToSellingUnit } from "@/lib/voice-quantity";
import { normalizeVoiceOrderQuantity } from "@/lib/voice-order-quantity";

export const maxDuration = 60;

const maxBodyBytes = 4 * 1024 * 1024;
const languages = z.enum(["hi", "en", "hinglish", "auto"]);
const statuses = {
  not_configured: 503,
  invalid_input: 400,
  no_speech: 422,
  rate_limited: 429,
  timeout: 504,
  unavailable: 502,
  invalid_response: 502,
};

async function readMultipart(request: Request) {
  if (Number(request.headers.get("content-length")) > maxBodyBytes) return failure("AUDIO_TOO_LARGE", 413);
  const reader = request.body?.getReader();
  if (!reader) return failure("INVALID_INPUT", 400);

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBodyBytes) {
        await reader.cancel().catch(() => undefined);
        return failure("AUDIO_TOO_LARGE", 413);
      }
      chunks.push(value);
    }

    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    const contentType = request.headers.get("content-type") ?? "";
    return await new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
  } catch {
    return failure("INVALID_INPUT", 400);
  } finally {
    reader.releaseLock();
  }
}

function providerFailure(result: { code: keyof typeof statuses; retryAfterSeconds?: number }, transcript?: string) {
  const headers = result.retryAfterSeconds === undefined ? undefined : { "Retry-After": String(result.retryAfterSeconds) };
  return reply({ error: { code: `AI_${result.code.toUpperCase()}` }, transcript }, statuses[result.code], headers);
}

function cleanLatin(text: string | null | undefined): string | null {
  if (!text) return null;
  const normalized = normalizeTextToIndianEnglish(text);
  return normalized && !hasUnsupportedScript(normalized) ? normalized : null;
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return failure("ORIGIN_REJECTED", 403);
  if (request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !== "multipart/form-data") {
    return failure("MULTIPART_REQUIRED", 415);
  }
  const session = await staffSession();
  if (session.response) return session.response;
  const { staff, supabase } = session;
  const form = await readMultipart(request);
  if (form instanceof Response) return form;

  const dictating = form.get("mode") === "DICTATE_FIELD";
  const mode = voiceMode.safeParse(dictating ? "CREATE_ORDER" : form.get("mode"));
  const language = languages.safeParse(form.get("language") ?? "hinglish");
  const audio = form.get("audio");
  const suppliedTranscript = form.get("transcript");
  const hasSuppliedTranscript = typeof suppliedTranscript === "string" && suppliedTranscript.trim().length > 0 && suppliedTranscript.length <= 12_000;
  if (!mode.success || !language.success || (!(audio instanceof File) && !hasSuppliedTranscript)) return failure("INVALID_INPUT", 400);
  if (mode.data !== "CREATE_ORDER" && staff.role !== "ADMIN") return failure("FORBIDDEN", 403);

  const processingStarted = performance.now();
  let rawTranscript = "";
  if (hasSuppliedTranscript) {
    rawTranscript = suppliedTranscript.trim();
  } else if (audio instanceof File) {
    const speech = await speechToText.transcribe(audio, language.data);
    if (!speech.ok) return providerFailure(speech);
    rawTranscript = speech.data.text;
  }

  if (dictating) {
    let normalized = normalizeTextToIndianEnglish(rawTranscript);
    let normDur = 0;
    const sttDur = performance.now() - processingStarted;
    if (hasUnsupportedScript(normalized)) {
      const normStart = performance.now();
      const fallback = await normalizeTranscriptToIndianEnglish(rawTranscript);
      normDur = performance.now() - normStart;
      if (!fallback.ok) return providerFailure(fallback);
      normalized = normalizeTextToIndianEnglish(fallback.data);
    }
    if (!normalized || hasUnsupportedScript(normalized)) return failure("AI_UNSUPPORTED_SCRIPT", 422);
    const timing = normDur ? `stt;dur=${sttDur.toFixed(1)}, norm;dur=${normDur.toFixed(1)}` : `stt;dur=${sttDur.toFixed(1)}`;
    return reply({ data: { transcript: normalized } }, 200, { "Server-Timing": timing });
  }
  let normalizedInput = rawTranscript;
  if (hasUnsupportedScript(normalizedInput)) {
    const preclean = normalizeTextToIndianEnglish(normalizedInput);
    normalizedInput = preclean;
  }
  const parsed = await structuredExtraction.extract(normalizedInput, mode.data);
  if (!parsed.ok) return providerFailure(parsed, cleanLatin(normalizedInput) ?? undefined);
  const matchingStarted = performance.now();
  const transcript = cleanLatin(parsed.data.normalized_transcript) ?? cleanLatin(rawTranscript);
  if (!transcript) return failure("AI_UNSUPPORTED_SCRIPT", 422);
  const sanitizedItems = parsed.data.items.map((item) => ({
    ...item,
    product_name: cleanLatin(item.product_name),
    brand: cleanLatin(item.brand),
    variant: cleanLatin(item.variant),
    // CREATE_ORDER: keep selling_price only as spoken price-identity hint; never as override.
    ...(mode.data === "CREATE_ORDER" && { mrp: null, purchase_price: null }),
  }));
  const extraction = { ...parsed.data, normalized_transcript: transcript, items: sanitizedItems };
  const modeMatches = !extraction.spoken_mode || extraction.spoken_mode === mode.data;
  const quantityCompatible = (
    quantity: string | null,
    quantityUnit: string | null,
    sellingUnit: string,
    orderAction: string | null | undefined,
  ) => {
    if (!quantityUnit || orderAction === "REMOVE") return true;
    if (normalizeQuantityToSellingUnit(quantity, quantityUnit, sellingUnit) !== "") return true;
    return normalizeVoiceOrderQuantity(quantity, quantityUnit, sellingUnit) !== "";
  };
  const lookup = async (item: (typeof extraction.items)[number]) => {
    const query = item.product_name?.trim() || item.brand?.trim();
    if (!query) return { candidates: [], selectedProductId: null };
    const fullPackage = item.package_size && Number(item.package_size) > 0 && item.package_unit;
    const unresolvedPackage = !fullPackage && Boolean(item.package_size || item.package_unit);
    const packageUnit = fullPackage && item.package_unit && ["g", "kg", "ml", "l", "pc"].includes(item.package_unit)
      ? item.package_unit
      : null;
    const result = await supabase.rpc("match_inventory_products", {
      p_query: query,
      p_brand: item.brand,
      p_variant: item.variant,
      p_package_size: fullPackage && packageUnit ? item.package_size : null,
      p_package_unit: packageUnit,
    });
    if (result.error) return databaseFailure(result.error.code);
    const candidates: { product_id: string; exact_match: boolean; selling_unit: string }[] = result.data ?? [];
    const exact = candidates.filter((candidate) => candidate.exact_match);
    let selected = exact.length === 1 && modeMatches && !unresolvedPackage ? exact[0] : null;
    if (mode.data !== "CREATE_ORDER" || !candidates.length) {
      return { candidates, selectedProductId: selected?.product_id ?? null };
    }

    const ids = candidates.map((candidate) => candidate.product_id);
    const catalogue = await supabase.from("products")
      .select("id,selling_price,gst_rate")
      .eq("store_id", staff.store_id)
      .eq("active", true)
      .in("id", ids);
    if (catalogue.error) return databaseFailure(catalogue.error.code);

    // Inventory is optional for stock-free billing; never gate CREATE_ORDER on quantity_on_hand.
    const stock = await supabase.from("inventory")
      .select("product_id,quantity")
      .eq("store_id", staff.store_id)
      .in("product_id", ids);
    const stockById = new Map(
      (!stock.error && stock.data ? stock.data : []).map((product) => [product.product_id, product.quantity]),
    );

    const catalogueById = new Map(catalogue.data.map((product) => [product.id, product]));
    const priceHint = item.selling_price?.trim() || null;
    const available = candidates.flatMap((candidate) => {
      const product = catalogueById.get(candidate.product_id);
      return !product ? [] : [{
        ...candidate,
        selling_price: product.selling_price,
        gst_rate: product.gst_rate ?? undefined,
        quantity_on_hand: stockById.get(candidate.product_id) ?? null,
      }];
    });

    if (priceHint) {
      const priced = available.filter((candidate) => {
        const price = String(candidate.selling_price ?? "");
        return price === priceHint || Number(price) === Number(priceHint);
      });
      if (priced.length === 1 && modeMatches && !unresolvedPackage) {
        selected = priced[0];
      } else if (priced.length > 1) {
        const pricedExact = priced.filter((candidate) => candidate.exact_match);
        selected = pricedExact.length === 1 && modeMatches && !unresolvedPackage ? pricedExact[0] : null;
      } else if (selected && !priced.some((candidate) => candidate.product_id === selected?.product_id)) {
        selected = null;
      }
    }

    const selectedProductId = selected && catalogueById.has(selected.product_id) ? selected.product_id : null;
    const compatible = !selected || quantityCompatible(
      item.quantity,
      item.quantity_unit,
      selected.selling_unit,
      item.order_action,
    );
    return { candidates: available, selectedProductId: compatible ? selectedProductId : null };
  };

  const matches = [];
  const batchSize = 8;
  for (let index = 0; index < extraction.items.length; index += batchSize) {
    const results = await Promise.all(extraction.items.slice(index, index + batchSize).map(lookup));
    for (const result of results) {
      if (result instanceof Response) return result;
      matches.push(result);
    }
  }

  return reply({ data: { transcript, extraction, matches } }, 200, {
    "Server-Timing": `voice;dur=${(matchingStarted - processingStarted).toFixed(1)}, match;dur=${(performance.now() - matchingStarted).toFixed(1)}`,
  });
}
