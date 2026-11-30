import { z } from "zod";

export const packageUnit = z.enum(["g", "kg", "ml", "l", "pc", "pouch", "packet"]);
export const sellingUnit = z.enum(["pc", "kg", "l", "pouch", "packet"]);

function decimal(places: number, digits: number) {
  return z.string().regex(new RegExp(`^\\d{1,${digits}}(?:\\.\\d{1,${places}})?$`));
}

const quantity = decimal(3, 12);
const positiveQuantity = quantity.refine((value) => Number(value) > 0);
const packageSize = decimal(6, 12).refine((value) => Number(value) > 0);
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
  sku_code: text.optional(),
  name: text,
  brand: z.string().trim().max(200),
  category: text,
  variant: z.string().trim().max(200),
  package_size: packageSize,
  package_unit: packageUnit,
  selling_unit: sellingUnit,
  barcode: text.nullable().optional(),
  ...prices,
});

/** Stock-free catalogue upsert: no openingQuantity; prices/package filled server-side defaults. */
export const catalogueProductInput = z.strictObject({
  name: text,
  brand: z.string().trim().max(200).optional(),
  category: text,
  subcategory: z.string().trim().max(200).optional(),
  variant: z.string().trim().max(200).optional(),
  selling_price: money,
  selling_unit: sellingUnit,
  package_size: packageSize.optional(),
  package_unit: packageUnit.optional(),
  aliases: z.array(z.strictObject({
    alias: text,
    language: z.enum(["hi", "en", "hinglish", "local"]),
  })).max(50).optional(),
  active: z.boolean().optional(),
});

const registration = { product: productInput, openingQuantity: quantity };
const productIdentity = productInput.pick({ name: true, brand: true, category: true, variant: true, barcode: true })
  .partial().refine((value) => Object.keys(value).length > 0);

export const mutation = z.discriminatedUnion("operation", [
  z.strictObject({ operation: z.literal("REGISTER_PRODUCT"), ...key, ...registration }),
  z.strictObject({ operation: z.literal("BULK_REGISTER_PRODUCTS"), ...key, items: z.array(z.strictObject(registration)).min(1).max(100) }),
  z.strictObject({
    operation: z.literal("UPSERT_CATALOGUE_PRODUCT"), ...key,
    product: catalogueProductInput,
    productId: z.uuid().optional(),
  }),
  z.strictObject({ operation: z.literal("RESTOCK"), ...key, productId: z.uuid(), quantity: positiveQuantity }),
  z.strictObject({ operation: z.literal("RECONCILE_STOCK"), ...key, productId: z.uuid(), quantity }),
  z.strictObject({ operation: z.literal("UPDATE_PRICE"), ...key, productId: z.uuid(), prices: priceUpdate }),
  z.strictObject({ operation: z.literal("UPDATE_PRODUCT_IDENTITY"), ...key, productId: z.uuid(), identity: productIdentity }),
  z.strictObject({ operation: z.literal("PUT_PRODUCT_ALIAS"), ...key, productId: z.uuid(), alias: text, language: z.enum(["hi", "en", "hinglish", "local"]) }),
  z.strictObject({
    operation: z.literal("SAVE_ORDER"), ...key,
    customer: z.strictObject({
      name: z.string().trim().max(120).nullish(),
      mobile: z.string().trim().regex(/^(?:[0-9]{10})?$/).nullish(),
      notes: z.string().trim().max(500).nullish(),
    }).optional(),
    orderId: z.uuid().nullable(), expectedVersion: z.int().min(1).max(2147483647).nullable(),
    items: z.array(z.strictObject({ product_id: z.uuid(), quantity: positiveQuantity })).max(100),
    submit: z.boolean(),
  }).refine(({ items, submit }) => !submit || items.length > 0),
  z.strictObject({
    operation: z.literal("TRANSITION_ORDER"), ...key, orderId: z.uuid(), expectedVersion: z.int().min(1).max(2147483647),
    action: z.enum(["CLAIM", "RELEASE", "CANCEL"]), reason: z.string().trim().min(1).max(500).nullable(),
  }).refine(({ action, reason }) => (action === "CANCEL") === Boolean(reason)),
  z.strictObject({ operation: z.literal("REVIEW_ORDER"), orderId: z.uuid() }),
  z.strictObject({ operation: z.literal("SET_STAFF_ACCESS"), profileId: z.uuid(), role: z.enum(["HELPER", "BILLER"]), active: z.boolean() }),
  z.strictObject({
    operation: z.literal("FINALIZE_INVOICE"), ...key, orderId: z.uuid(), expectedVersion: z.int().min(1).max(2147483647),
    priceToken: z.string().min(1).max(256),
  }),
  z.strictObject({
    operation: z.literal("CREATE_DIRECT_BILL"), ...key,
    items: z.array(z.strictObject({ product_id: z.uuid(), quantity: positiveQuantity })).min(1).max(100),
  }),
]);

export const matchQuery = z.strictObject({
  query: text,
  brand: text.optional(),
  variant: text.optional(),
  package_size: packageSize.optional(),
  package_unit: packageUnit.optional(),
}).refine((input) => Boolean(input.package_size) === Boolean(input.package_unit));
