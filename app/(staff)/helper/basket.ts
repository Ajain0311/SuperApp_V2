import { isCountableUnit } from "@/components/catalogue/units";
import type { VoiceOrderChange, VoiceOrderProduct } from "./voice-preview";

export type BasketItem = {
  product: VoiceOrderProduct;
  quantity: string;
};

export function validQuantity(value: string, unit: VoiceOrderProduct["selling_unit"]) {
  const format = isCountableUnit(unit) ? /^\d{1,12}$/ : /^\d{1,12}(?:\.\d{1,3})?$/;
  return format.test(value) && /[1-9]/.test(value);
}

function scaled(value: string | number, places: number) {
  const [whole, fraction = ""] = String(value).split(".");
  return BigInt(whole + fraction.padEnd(places, "0"));
}

function decimal(value: bigint, places: number) {
  const digits = value.toString().padStart(places + 1, "0");
  return `${digits.slice(0, -places)}.${digits.slice(-places)}`;
}

export function stepQuantity(value: string, unit: VoiceOrderProduct["selling_unit"], direction: 1 | -1) {
  const current = validQuantity(value, unit) ? scaled(value, 3) : BigInt(0);
  const step = BigInt(isCountableUnit(unit) ? 1000 : 100);
  const next = current + BigInt(direction) * step;
  if (next <= BigInt(0)) return null;
  const formatted = decimal(next, 3).replace(/\.?0+$/, "");
  return validQuantity(formatted, unit) ? formatted : null;
}

export function estimatedLineAmount(product: VoiceOrderProduct, quantity: string, pricesIncludeTax = true) {
  if (!validQuantity(quantity, product.selling_unit) || product.selling_price == null) return null;
  let amount = (scaled(product.selling_price, 2) * scaled(quantity, 3) + BigInt(500)) / BigInt(1000);
  if (!pricesIncludeTax) {
    if (product.gst_rate == null) return null;
    amount += (amount * scaled(product.gst_rate, 2) + BigInt(5000)) / BigInt(10000);
  }
  return decimal(amount, 2);
}

export function estimatedTotal(items: BasketItem[], pricesIncludeTax = true) {
  let cents = BigInt(0);
  for (const { product, quantity } of items) {
    const line = estimatedLineAmount(product, quantity, pricesIncludeTax);
    if (line == null) return null;
    cents += scaled(line, 2);
  }
  return decimal(cents, 2);
}

/** Same product added again combines into one line by summing quantity. */
export function applyBasketChanges(items: BasketItem[], changes: VoiceOrderChange[]) {
  const basket = new Map(items.map((item) => [item.product.product_id, item]));
  for (const { action, product, quantity } of changes) {
    const previous = basket.get(product.product_id);
    if (action !== "ADD" && !previous) {
      return { error: `${product.name} is not on this bill.` };
    }
    if (action === "REMOVE") {
      basket.delete(product.product_id);
      continue;
    }
    if (!quantity || !validQuantity(quantity, product.selling_unit)) {
      return { error: `Check the quantity for ${product.name}.` };
    }
    let nextQuantity = quantity;
    if (action === "ADD" && previous) {
      if (!validQuantity(previous.quantity, product.selling_unit)) {
        return { error: `Correct the existing quantity for ${product.name} before adding more.` };
      }
      nextQuantity = decimal(scaled(previous.quantity, 3) + scaled(quantity, 3), 3)
        .replace(/\.?0+$/, "");
    }
    if (!validQuantity(nextQuantity, product.selling_unit)) {
      return { error: `The quantity for ${product.name} exceeds the allowed limit.` };
    }
    basket.set(product.product_id, { product, quantity: nextQuantity });
  }
  if (basket.size > 100) return { error: "A bill can contain up to 100 product lines." };
  return { items: [...basket.values()] };
}
