import { z } from "zod";

export const packageUnit = z.enum(["g", "kg", "ml", "l", "pc"]);
export const sellingUnit = z.enum(["pc", "kg", "l"]);

function decimal(places: number, digits: number) {
  return z.string().regex(new RegExp(`^\\d{1,${digits}}(?:\\.\\d{1,${places}})?$`));
}

const quantity = decimal(3, 12);
const positiveQuantity = quantity.refine((value) => Number(value) > 0);
const money = decimal(2, 12);
const gst = decimal(2, 3).refine((value) => Number(value) <= 100);
const text = z.string().trim().min(1).max(200);
const key = { key: z.uuid() };
const prices = {
  mrp: money, selling_price: money, purchase_price: money,
  gst_rate: gst.optional(), gst_code: text.nullable().optional(),
};
const priceUpdate = z.strictObject(prices).partial().refine((value) => Object.keys(value).length > 0);

export const productInput = z.strictObject({
  sku_code: text,
  name: text,
  brand: z.string().trim().max(200),
  category: text,
  variant: z.string().trim().max(200),
  package_size: decimal(6, 12).refine((value) => Number(value) > 0),
  package_unit: packageUnit,
  selling_unit: sellingUnit,
  barcode: text.nullable().optional(),
  ...prices,
});

export const mutation = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("REGISTER_PRODUCT"), ...key, product: productInput, openingQuantity: quantity }),
  z.strictObject({ operation: z.literal("RESTOCK"), ...key, productId: z.uuid(), quantity: positiveQuantity }),
  z.strictObject({ operation: z.literal("RECONCILE_STOCK"), ...key, productId: z.uuid(), quantity }),
  z.strictObject({ operation: z.literal("UPDATE_PRICE"), ...key, productId: z.uuid(), prices: priceUpdate }),
  z.strictObject({ operation: z.literal("PUT_PRODUCT_ALIAS"), ...key, productId: z.uuid(), alias: text, language: z.enum(["hi", "en", "hinglish", "local"]) }),
  z.strictObject({
    operation: z.literal("SAVE_ORDER"), ...key,
    orderId: z.uuid().nullable(), expectedVersion: z.int().min(1).max(2147483647).nullable(),
    items: z.array(z.strictObject({ product_id: z.uuid(), quantity: positiveQuantity })).min(1).max(100),
    submit: z.boolean(),
  }),
  z.strictObject({ operation: z.literal("FINALIZE_INVOICE"), ...key, orderId: z.uuid(), expectedVersion: z.int().min(1).max(2147483647) }),
]);

export const matchQuery = z.strictObject({ query: text });
