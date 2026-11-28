import { z } from "zod";
import { packageUnit } from "./contracts";

export const voiceMode = z.enum([
  "REGISTER_PRODUCT",
  "RESTOCK",
  "RECONCILE_STOCK",
  "UPDATE_PRICE",
  "CREATE_ORDER",
]);

const spokenText = z.string().min(1).max(200).nullable();
const quantity = z.string().regex(/^\d{1,12}(?:\.\d{1,3})?$/).nullable();
const price = z.string().regex(/^\d{1,12}(?:\.\d{1,2})?$/).nullable();

export const voiceExtraction = z.strictObject({
  spoken_mode: voiceMode.nullable(),
  items: z.array(z.strictObject({
    product_name: spokenText,
    brand: spokenText,
    variant: spokenText,
    package_size: quantity,
    package_unit: packageUnit.nullable(),
    quantity,
    quantity_unit: packageUnit.nullable(),
    mrp: price,
    selling_price: price,
    purchase_price: price,
  })).max(100),
});

export type VoiceMode = z.infer<typeof voiceMode>;
export type VoiceExtraction = z.infer<typeof voiceExtraction>;
