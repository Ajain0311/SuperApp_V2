/**
 * Shared fuzzy catalogue ranking for all products (voice + search + preview).
 * Always prefer the single highest-scoring match; only keep equal top scores for disambiguation.
 */

export type MatchableProduct = {
  name?: string | null;
  brand?: string | null;
  variant?: string | null;
  selling_price?: string | number | null;
  sku_code?: string | null;
  barcode?: string | null;
  package_size?: string | number | null;
  package_unit?: string | null;
  selling_unit?: string | null;
  aliases?: string[] | null;
};

const normalize = (value: string) => value.normalize("NFKC").toLowerCase().trim();
const compact = (value: string) => normalize(value).replace(/[^a-z0-9]+/g, "");

function tokensOf(value: string) {
  return normalize(value).split(/\s+/).filter(Boolean);
}

/** Cheap 1-edit check for short kirana misspellings (good↔gud already handled upstream). */
function withinOneEdit(a: string, b: string): boolean {
  if (a === b) return true;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > 1 || Math.min(la, lb) < 4) return false;
  if (la === lb) {
    let diff = 0;
    for (let i = 0; i < la; i++) if (a[i] !== b[i] && ++diff > 1) return false;
    return diff === 1;
  }
  const [shorter, longer] = la < lb ? [a, b] : [b, a];
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i++;
      j++;
      continue;
    }
    if (skipped) return false;
    skipped = true;
    j++;
  }
  return true;
}

/**
 * Short needles (oil/tel/g) must match whole tokens — never mid-word
 * (Toilet contains "oil", Parle-G needs bare "g").
 */
function hasTokenOrSafeSubstring(haystack: string, needle: string, haystackCompact?: string, needleCompact?: string): boolean {
  if (!needle) return false;
  const tokens = tokensOf(haystack);
  const nCompact = needleCompact ?? compact(needle);
  if (tokens.includes(needle) || tokens.some((t) => compact(t) === nCompact)) return true;
  if (needle.length <= 3 || nCompact.length <= 3) return false;
  const hCompact = haystackCompact ?? compact(haystack);
  return haystack.includes(needle) || (!!hCompact && !!nCompact && hCompact.includes(nCompact));
}

export function priceMatchTokens(sellingPrice: string | number | null | undefined): string[] {
  if (sellingPrice == null || sellingPrice === "") return [];
  const raw = String(sellingPrice).trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return [];
  const asNumber = Number(raw);
  const whole = Number.isInteger(asNumber) ? String(asNumber) : raw.replace(/\.?0+$/, "");
  return [raw, whole, `₹${whole}`, `${whole}rs`, `${whole}rupees`].map(normalize);
}

export function catalogueSearchBlob(product: MatchableProduct, identifiers: string[] = []): string {
  const priceTokens = priceMatchTokens(product.selling_price);
  const aliasList = (product.aliases ?? []).map((alias) => normalize(String(alias)));
  return normalize([
    product.name,
    product.brand,
    product.variant,
    product.package_size,
    product.package_unit,
    product.package_size != null && product.package_unit != null
      ? `${product.package_size}${product.package_unit}`
      : null,
    product.selling_unit,
    product.selling_price,
    ...priceTokens,
    ...identifiers,
    ...aliasList,
  ].filter(Boolean).join(" "));
}

export function catalogueIdentifiers(product: MatchableProduct): string[] {
  return [
    product.sku_code,
    product.barcode,
    ...(product.aliases ?? []),
  ].filter(Boolean).map((value) => normalize(String(value)));
}

/** Fuzzy score for any catalogue product. Higher is better. */
export function scoreCatalogueProduct(
  product: MatchableProduct,
  rawQuery: string,
  priceIdentity?: string | null,
  prebuilt?: { text?: string; identifiers?: string[] },
): number {
  const query = normalize(rawQuery);
  const qCompact = compact(query);
  if (!query && !priceIdentity) return 0;

  const identifiers = prebuilt?.identifiers ?? catalogueIdentifiers(product);
  const text = prebuilt?.text ?? catalogueSearchBlob(product, identifiers);
  const name = normalize(String(product.name ?? ""));
  const brand = normalize(String(product.brand ?? ""));
  const variant = normalize(String(product.variant ?? ""));
  const nameCompact = compact(name);
  const brandCompact = compact(brand);
  const textCompact = compact(text);
  const idCompacts = identifiers.map(compact).filter(Boolean);
  const words = query ? tokensOf(query) : [];

  let score = 0;

  if (query) {
    if (identifiers.includes(query) || idCompacts.includes(qCompact)) score += 10_000;
    if (name === query || nameCompact === qCompact) score += 8_000;
    else if (
      (query.length > 3 && (name.startsWith(query) || nameCompact.startsWith(qCompact))) ||
      (query.length <= 3 && (tokensOf(name)[0] === query || compact(tokensOf(name)[0] ?? "") === qCompact))
    ) {
      score += 6_000;
    } else if (
      hasTokenOrSafeSubstring(name, query, nameCompact, qCompact) ||
      (nameCompact && qCompact.length > 3 && qCompact.includes(nameCompact))
    ) {
      score += 4_500 + Math.min(500, nameCompact.length);
    }

    if (
      brand && (
        brand === query || brandCompact === qCompact ||
        hasTokenOrSafeSubstring(brand, query, brandCompact, qCompact) ||
        (query.length > 3 && query.includes(brand))
      )
    ) {
      score += 1_200;
    }
    if (variant && hasTokenOrSafeSubstring(variant, query, compact(variant), qCompact)) score += 400;
    else if (variant && query.length > 3 && query.includes(variant)) score += 400;

    if (qCompact && qCompact.length > 3 && textCompact.includes(qCompact)) score += 2_000;
    else if (qCompact && qCompact.length <= 3 && tokensOf(text).some((t) => compact(t) === qCompact)) score += 2_000;

    let hitWords = 0;
    for (const word of words) {
      const wCompact = compact(word);
      if (!wCompact) continue;
      if (
        identifiers.some((id) => id === word || compact(id) === wCompact) ||
        name === word || nameCompact === wCompact ||
        tokensOf(name).includes(word) ||
        (wCompact.length > 3 && nameCompact.includes(wCompact))
      ) {
        hitWords += 1;
        score += 900;
      } else if (
        tokensOf(brand).includes(word) ||
        (wCompact.length > 3 && brandCompact.includes(wCompact)) ||
        (wCompact.length <= 3 && tokensOf(brand).some((t) => compact(t) === wCompact))
      ) {
        hitWords += 1;
        score += 700;
      } else if (
        tokensOf(variant).includes(word) ||
        (wCompact.length > 3 && compact(variant).includes(wCompact)) ||
        (wCompact.length <= 3 && tokensOf(variant).some((t) => compact(t) === wCompact))
      ) {
        hitWords += 1;
        score += 650;
      } else if (hasTokenOrSafeSubstring(text, word, textCompact, wCompact)) {
        hitWords += 1;
        score += 300;
      } else if (
        tokensOf(name).some((n) => withinOneEdit(wCompact, compact(n))) ||
        tokensOf(brand).some((n) => withinOneEdit(wCompact, compact(n))) ||
        tokensOf(variant).some((n) => withinOneEdit(wCompact, compact(n)))
      ) {
        hitWords += 1;
        score += 500;
      }
    }
    if (words.length) score += Math.round((hitWords / words.length) * 1_500);
  }

  if (priceIdentity) {
    const price = normalize(priceIdentity);
    const tokens = priceMatchTokens(product.selling_price);
    if (tokens.includes(price) || tokens.includes(normalize(String(Number(price))))) score += 3_000;
    else return 0;
  }

  if (score < 300) return 0;
  return score;
}

export type RankedMatch<T> = { item: T; score: number };

type RankOptions<T> = {
  priceIdentity?: string | null;
  getProduct: (item: T) => MatchableProduct;
  getText?: (item: T) => string;
  getIdentifiers?: (item: T) => string[];
  limit?: number;
};

function scoreAllMatches<T>(items: T[], query: string, options: RankOptions<T>): RankedMatch<T>[] {
  const priceIdentity = options.priceIdentity ?? null;
  return items
    .map((item) => {
      const product = options.getProduct(item);
      const identifiers = options.getIdentifiers?.(item) ?? catalogueIdentifiers(product);
      const text = options.getText?.(item) ?? catalogueSearchBlob(product, identifiers);
      return {
        item,
        score: scoreCatalogueProduct(product, query, priceIdentity, { text, identifiers }),
      };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score);
}

/**
 * Rank items by fuzzy score. Returns only the best score group
 * (single best product for every clear winner; ties only when scores are equal).
 * Use for auto-select — not for browse/pick lists.
 */
export function rankByBestFuzzyMatch<T>(
  items: T[],
  query: string,
  options?: RankOptions<T>,
): RankedMatch<T>[] {
  const limit = options?.limit ?? 10;
  const scored = scoreAllMatches(items, query, options!);
  if (!scored.length) return [];
  const best = scored[0].score;
  return scored.filter((row) => row.score === best).slice(0, limit);
}

/**
 * Similar-item list for live voice + search pickers.
 * Keeps the best match first, then nearby scores so workers can tap the right SKU.
 */
export function rankSimilarFuzzyMatches<T>(
  items: T[],
  query: string,
  options?: RankOptions<T> & { minScoreRatio?: number },
): RankedMatch<T>[] {
  const limit = options?.limit ?? 10;
  const minScoreRatio = options?.minScoreRatio ?? 0.22;
  const scored = scoreAllMatches(items, query, options!);
  if (!scored.length) return [];
  const best = scored[0].score;
  const floor = Math.max(300, Math.floor(best * minScoreRatio));
  return scored.filter((row) => row.score >= floor).slice(0, limit);
}

export function bestFuzzyProduct<T>(
  items: T[],
  query: string,
  options: {
    priceIdentity?: string | null;
    getProduct: (item: T) => MatchableProduct;
    getText?: (item: T) => string;
    getIdentifiers?: (item: T) => string[];
  },
): T | null {
  const ranked = rankByBestFuzzyMatch(items, query, { ...options, limit: 1 });
  return ranked[0]?.item ?? null;
}
