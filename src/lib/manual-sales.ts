import {z} from 'zod';
import {inventoryToday} from './inventory';
import {money} from './money';

export const manualPaymentMethods=['CASH','BANK_TRANSFER','JAZZCASH','EASYPAISA','OTHER'] as const;
// Refunds and prior-period sale reversals are signed ledger values. Keep the
// checkout formatter's nonnegative invariant unchanged.
export function manualMoney(value:string,locale='en'){return value.startsWith('-')?'-'+money(value.slice(1),locale):money(value,locale);}
export function paisa(value:string){if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw new Error('INVALID_INPUT');const [whole,fraction='']=value.split('.');return BigInt(whole)*100n+BigInt(fraction.padEnd(2,'0'));}
export function currency(value:bigint){return `${value/100n}.${(value%100n).toString().padStart(2,'0')}`;}
const amount=z.string().trim().regex(/^\d{1,16}(?:\.\d{1,2})?$/).transform(v=>currency(paisa(v)));
const day=z.string().refine(v=>/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v&&v<=inventoryToday());
export const manualSaleInput=z.object({
  productId:z.string().min(1).max(128),weightKg:z.coerce.number().refine(v=>v===25||v===50),quantity:z.coerce.number().int().min(1).max(1000000),
  unitPrice:amount.refine(v=>paisa(v)>0n&&paisa(v)<=999999999999n),received:amount,date:day,reference:z.string().trim().min(1).max(100),notes:z.string().trim().max(1000).default(''),
  customerName:z.string().trim().max(100).default(''),customerPhone:z.string().trim().max(30).default('').refine(v=>!v||/^[+\d ()-]+$/.test(v)&&v.replace(/\D/g,'').length>=7&&v.replace(/\D/g,'').length<=15),
  method:z.enum(manualPaymentMethods),idempotencyKey:z.uuid(),
}).superRefine((v,ctx)=>{if(!/^\d+(?:\.\d{1,2})?$/.test(v.received)||!/^\d+(?:\.\d{1,2})?$/.test(v.unitPrice)||!Number.isSafeInteger(v.quantity))return;if(paisa(v.received)>paisa(v.unitPrice)*BigInt(v.quantity))ctx.addIssue({code:'custom',path:['received'],message:'SALE_OVERPAYMENT'});});
export const manualPaymentInput=z.object({saleId:z.string().min(1),amount:amount.refine(v=>paisa(v)>0n),method:z.enum(manualPaymentMethods),date:day,reference:z.string().trim().max(100).default(''),idempotencyKey:z.uuid()});
export const manualReversalInput=z.object({saleId:z.string().min(1),paymentId:z.string().min(1).optional(),reason:z.string().trim().min(5).max(500),date:day,idempotencyKey:z.uuid()});
export function saleStatus(total:string,received:string){return paisa(received)===0n?'UNPAID':paisa(received)===paisa(total)?'PAID':'PARTIALLY_PAID';}
export function previewSale(price:string,quantity:string,received:string){try{if(!/^\d+$/.test(quantity)||BigInt(quantity)<1n||BigInt(quantity)>1000000n)return null;const total=paisa(price)*BigInt(quantity),paid=paisa(received||'0');if(total<=0n||paid>total)return null;return {total:currency(total),balance:currency(total-paid)};}catch{return null;}}
