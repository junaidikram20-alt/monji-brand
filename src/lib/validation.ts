import {z} from 'zod';
export const cartLineSchema = z.object({variantId: z.string().min(1).max(128), productId:z.string().max(128).optional(),imageUrl:z.string().max(2000).optional(), quantity: z.number().int().min(1).max(Number.MAX_SAFE_INTEGER)});
export const cartSchema = z.array(cartLineSchema).max(50).refine(lines => new Set(lines.map(l => l.variantId)).size === lines.length, 'DUPLICATE_ITEM');
export type CartLine = z.infer<typeof cartLineSchema>;
export const customerSchema = z.object({
  customerName: z.string().trim().min(2, 'nameError').max(100, 'nameError'),
  phone: z.string().trim().regex(/^(03\d{9}|\+923\d{9})$/, 'phoneError'),
  city: z.string().trim().min(2, 'cityError').max(80, 'cityError'),
  deliveryAddress: z.string().trim().min(10, 'addressError').max(500, 'addressError'),
  areaLandmark: z.string().trim().max(200, 'landmarkError'),
  note: z.string().trim().max(500, 'noteError'),
  addressReviewed: z.boolean().refine(v => v, 'reviewError'),
});
export const checkoutSchema = customerSchema.extend({
  paymentMethod: z.enum(['ARRANGED','BANK_TRANSFER','JAZZCASH','EASYPAISA']).default('ARRANGED'),
  items: cartSchema.refine(lines => lines.length > 0, 'EMPTY_CART'),
  idempotencyKey: z.uuid(),
  acceptedTotal: z.string().regex(/^\d{1,30}\.\d{2}$/),
});
export type CustomerInput = z.infer<typeof customerSchema>;
