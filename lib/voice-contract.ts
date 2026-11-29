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

export const voiceOrderAction = z.enum(["ADD", "REMOVE", "SET_QUANTITY"]);

const voiceItem = z.strictObject({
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
});

export const inventoryVoiceExtraction = z.strictObject({
  spoken_mode: voiceMode.nullable(),
  normalized_transcript: z.string().min(1).max(12_000).nullable(),
  items: z.array(voiceItem).max(100),
});

export const voiceExtraction = inventoryVoiceExtraction.extend({
  items: z.array(voiceItem.extend({ order_action: voiceOrderAction.nullable().optional() })).max(100),
});

export const voiceOrderExtraction = inventoryVoiceExtraction.extend({
  items: z.array(voiceItem.extend({ order_action: voiceOrderAction.nullable() })).max(100),
});

export type VoiceMode = z.infer<typeof voiceMode>;
export type VoiceExtraction = z.infer<typeof voiceExtraction>;
