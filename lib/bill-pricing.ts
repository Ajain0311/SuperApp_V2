/** Client display helpers for quantity normalization and INR line amounts. Server remains authoritative. */

export type SellingUnit = "kg" | "l" | "pc" | "pouch" | "packet";
export type QuantityUnit = SellingUnit | "g" | "ml";

const COUNTABLE = new Set<QuantityUnit>(["pc", "pouch", "packet"]);

function scaled(value: string | number, places: number) {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole + fraction.padEnd(places, "0"));
}

function decimal(value: bigint, places: number) {
  const digits = value.toString().padStart(places + 1, "0");
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

function parsePositiveQuantity(quantity: string | number) {
  const text = String(quantity).trim();
  if (!/^\d{1,12}(?:\.\d{1,6})?$/.test(text) || !/[1-9]/.test(text)) {
    throw new Error("Quantity must be greater than zero.");
  }
  return text;
}

function family(unit: QuantityUnit): "mass" | "volume" | "count" {
  if (unit === "g" || unit === "kg") return "mass";
  if (unit === "ml" || unit === "l") return "volume";
  if (COUNTABLE.has(unit)) return "count";
  throw new Error(`Unsupported unit: ${unit}`);
}

/** Convert spoken/entered quantity into the catalogue selling unit (g↔kg, ml↔l, countable same unit). */
export function normalizeQuantityToSellingUnit({
  quantity,
  fromUnit,
  sellingUnit,
}: {
  quantity: string | number;
  fromUnit: QuantityUnit;
  sellingUnit: SellingUnit;
}): string {
  const raw = parsePositiveQuantity(quantity);
  if (family(fromUnit) !== family(sellingUnit)) {
    throw new Error(`Incompatible units: ${fromUnit} cannot convert to ${sellingUnit}.`);
  }

  if (COUNTABLE.has(fromUnit)) {
    if (fromUnit !== sellingUnit) {
      throw new Error(`Incompatible countable units: ${fromUnit} cannot convert to ${sellingUnit}.`);
    }
    if (!/^\d{1,12}$/.test(raw)) {
      throw new Error("Countable quantities must be positive whole numbers.");
    }
    return String(Number(raw));
  }

  const milli = scaled(raw, 3);
  let inSellingMilli: bigint;
  if (fromUnit === sellingUnit) {
    inSellingMilli = milli;
  } else if (
    (fromUnit === "g" && sellingUnit === "kg") ||
    (fromUnit === "ml" && sellingUnit === "l")
  ) {
    if (milli % BigInt(1000) !== BigInt(0)) {
      throw new Error(`Quantity ${raw} ${fromUnit} is not an exact ${sellingUnit} conversion.`);
    }
    inSellingMilli = milli / BigInt(1000);
  } else {
    throw new Error(`Incompatible units: ${fromUnit} cannot convert to ${sellingUnit}.`);
  }

  if (inSellingMilli <= BigInt(0)) {
    throw new Error("Quantity must be greater than zero.");
  }
  return decimal(inSellingMilli, 3).replace(/\.?0+$/, "");
}

/** INR line amount: round(qty × unitPrice, 2) using the same half-up scaled decimal path as basket totals. */
export function lineAmount(qty: string | number, unitPrice: string | number): string {
  const quantity = parsePositiveQuantity(qty);
  const price = String(unitPrice).trim();
  if (!/^\d{1,12}(?:\.\d{1,2})?$/.test(price)) {
    throw new Error("Unit price must be a non-negative INR amount with up to 2 decimals.");
  }
  const cents = (scaled(price, 2) * scaled(quantity, 3) + BigInt(500)) / BigInt(1000);
  return decimal(cents, 2);
}
