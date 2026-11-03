import {z} from 'zod';
import {decimalInput,manualMethods} from './workflow';
const id=z.string().max(128);const text=z.string().trim().min(1).max(150);const slug=z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
export const categoryInput=z.object({id,slug,nameEn:text,nameUr:text,sortOrder:z.coerce.number().int().min(0).max(100000),isActive:z.boolean(),archived:z.boolean()});
export const productInput=z.object({id,slug,categoryId:id.min(1),nameEn:text,nameUr:text,descriptionEn:z.string().max(10000),descriptionUr:z.string().max(10000),isActive:z.boolean(),archived:z.boolean()});
export const variantInput=z.object({id,productId:id.min(1),weightKg:z.coerce.number().refine(n=>n===25||n===50),sku:text.optional(),price:z.preprocess(v=>v===''?null:v,decimalInput.nullable()),isActive:z.boolean()});
export const stockInput=z.object({variantId:id.min(1),delta:z.coerce.number().int().min(-1000000).max(1000000).refine(n=>n!==0),reason:z.string().trim().min(5).max(500),idempotencyKey:z.uuid()});
export const accountInput=z.object({method:z.enum(manualMethods),accountName:text,accountNumber:z.string().trim().min(3).max(100),providerName:text,instructionsEn:z.string().trim().min(5).max(2000),instructionsUr:z.string().trim().min(5).max(2000),enabled:z.boolean()});
export function fields(form:FormData) {return Object.fromEntries(form.entries());}
