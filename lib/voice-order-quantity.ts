export function normalizeVoiceOrderQuantity(
  quantity: string | null,
  spokenUnit: string | null,
  sellingUnit: string,
) {
  if (!quantity || !/^\d{1,12}(?:\.\d{1,3})?$/.test(quantity)) return "";
  const [whole, fraction = ""] = quantity.split(".");
  const milliunits = Number(whole) * 1000 + Number(fraction.padEnd(3, "0"));
  if (milliunits === 0) return "";
  if (sellingUnit === "pc") return spokenUnit === "pc" && milliunits % 1000 === 0 ? String(milliunits / 1000) : "";
  if (sellingUnit !== "kg" && sellingUnit !== "l") return "";
  if (spokenUnit === sellingUnit) return String(milliunits / 1000);
  const smallerUnit = sellingUnit === "kg" ? "g" : "ml";
  return spokenUnit === smallerUnit && milliunits % 1000 === 0 ? String(milliunits / 1_000_000) : "";
}
