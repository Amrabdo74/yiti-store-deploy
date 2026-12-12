import { z } from "zod";

/**
 * Request bodies the web sends and the API accepts.
 *
 * The same schema object is used on both sides, so a form and the endpoint it
 * posts to can never drift apart. Field rules that the shopper sees as Arabic
 * messages live in ./checkout.ts; these schemas only guard the transport.
 */

export const cartItemSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(99),
});

export const cartItemsSchema = z.array(cartItemSchema).max(100);

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().max(96),
  password: z.string().min(1).max(200),
});

export const signUpSchema = z.object({
  firstname: z.string().trim().min(2).max(32),
  lastname: z.string().trim().min(2).max(32),
  email: z.string().trim().toLowerCase().max(96),
  telephone: z.string().trim().min(8).max(32),
  password: z.string().min(6).max(200),
});

export const checkoutFieldsSchema = z.object({
  name: z.string().trim().max(80),
  phone: z.string().trim().max(32),
  email: z.string().trim().max(96),
  address: z.string().trim().max(200),
  city: z.string().trim().max(80),
  notes: z.string().trim().max(500),
  company: z.string().trim().max(40).optional(),
  address2: z.string().trim().max(128).optional(),
  postcode: z.string().trim().max(10).optional(),
  countryId: z.number().int().positive().optional(),
  zoneId: z.number().int().min(0).optional(),
});

export const paymentCodeSchema = z.enum(["thawani", "cod"]);

export const placeOrderSchema = z.object({
  items: cartItemsSchema,
  fields: checkoutFieldsSchema,
  /** How the shopper chose to pay; defaults to cash on delivery. */
  paymentCode: paymentCodeSchema.optional(),
  /** Optional coupon code; the API checks it again before it is applied. */
  couponCode: z.string().trim().max(20).optional(),
  /** Optional gift certificate code, checked and spent in the same transaction. */
  voucherCode: z.string().trim().max(20).optional(),
});

export const productSortSchema = z.enum([
  "default",
  "name-asc",
  "name-desc",
  "price-asc",
  "price-desc",
  "rating-desc",
  "rating-asc",
  "model-asc",
  "model-desc",
  // Older callers still send these two; they keep working.
  "newest",
  "popular",
]);

export type CartItemInput = z.infer<typeof cartItemSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type PaymentCode = z.infer<typeof paymentCodeSchema>;
