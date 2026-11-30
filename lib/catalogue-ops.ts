import { z } from "zod";
import { catalogueProductInput, packageUnit, sellingUnit } from "@/lib/contracts";

type SellingUnit = z.infer<typeof sellingUnit>;
type PackageUnit = z.infer<typeof packageUnit>;
type CatalogueProductInput = z.infer<typeof catalogueProductInput>;

export function defaultPackageUnit(unit: SellingUnit): PackageUnit {
  switch (unit) {
    case "kg":
      return "kg";
    case "l":
      return "l";
    case "pc":
      return "pc";
    case "pouch":
      return "pouch";
    case "packet":
      return "packet";
  }
}

export function packageUnitFitsSellingUnit(selling: SellingUnit, pack: PackageUnit): boolean {
  if (selling === "kg") return pack === "g" || pack === "kg";
  if (selling === "l") return pack === "ml" || pack === "l";
  if (selling === "pc") return pack === "pc";
  if (selling === "pouch") return pack === "pouch";
  if (selling === "packet") return pack === "packet";
  return false;
}

/** Fill catalogue defaults for upsert_catalogue_product. Server still revalidates prices on bill. */
export function buildCatalogueProductPayload(input: CatalogueProductInput) {
  const selling_unit = input.selling_unit;
  const package_unit = input.package_unit ?? defaultPackageUnit(selling_unit);
  const package_size = input.package_size ?? "1";
  if (!packageUnitFitsSellingUnit(selling_unit, package_unit)) {
    return null;
  }
  return {
    name: input.name,
    brand: input.brand ?? "",
    category: input.category,
    subcategory: input.subcategory ?? "",
    variant: input.variant ?? "",
    selling_price: input.selling_price,
    mrp: input.selling_price,
    purchase_price: "0",
    selling_unit,
    package_size,
    package_unit,
    aliases: input.aliases ?? [],
    active: input.active ?? true,
  };
}
