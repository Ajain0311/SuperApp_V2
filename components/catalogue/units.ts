export const catalogueSellingUnits = ["kg", "l", "pc", "pouch", "packet"] as const;
export type CatalogueSellingUnit = (typeof catalogueSellingUnits)[number];

export const aliasLanguages = ["en", "hi", "hinglish", "local"] as const;
export type AliasLanguage = (typeof aliasLanguages)[number];

export function packageDefaults(sellingUnit: CatalogueSellingUnit) {
  if (sellingUnit === "kg") return { package_size: "1", package_unit: "kg" as const };
  if (sellingUnit === "l") return { package_size: "1", package_unit: "l" as const };
  return { package_size: "1", package_unit: "pc" as const };
}

export function isCountableUnit(unit: string) {
  return unit === "pc" || unit === "pouch" || unit === "packet";
}
