import {z} from 'zod';
export const manualMethods = ['BANK_TRANSFER','JAZZCASH','EASYPAISA'] as const;
export const decimalInput = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/);
export const amountInput=z.string().regex(/^\d{1,30}(\.\d{1,2})?$/);
export const claimSchema = z.object({idempotencyKey:z.uuid(),transactionReference:z.string().trim().min(3).max(100),amount:amountInput,paidAt:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),receiptId:z.string().max(128).optional()});
export function normalizedReference(value:string) {const normalized=value.normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g,'');if(normalized.length<3)throw new Error('INVALID_INPUT');return normalized;}
export const transitions:Record<string,readonly string[]> = {PENDING:['CONFIRMED','CANCELLED'],CONFIRMED:['DELIVERED','PACKED','CANCELLED'],PACKED:['DELIVERED','SHIPPED','CANCELLED'],SHIPPED:['DELIVERED'],DELIVERED:[],CANCELLED:[]};
export function assertTransition(from:string,to:string) {if(!transitions[from]?.includes(to))throw new Error('INVALID_TRANSITION');}
export function trackingStage(order:{status:string;paymentMethod:string;total:string;verified:string;hasClaim:boolean}) {
  if(['CANCELLED','DELIVERED','SHIPPED','PACKED','CONFIRMED'].includes(order.status))return order.status;
  if(order.paymentMethod==='COD')return 'AWAITING_CONFIRMATION';
  const minor=(v:string)=>{const [a,b='']=v.split('.');return BigInt(a)*100n+BigInt(b.padEnd(2,'0'));};
  if(minor(order.verified)>=minor(order.total))return 'AWAITING_CONFIRMATION';
  if(minor(order.verified)>0n)return 'PARTIAL_PAYMENT';
  if(order.paymentMethod==='ARRANGED'&&!order.hasClaim)return 'AWAITING_CONTACT';
  return order.hasClaim?'PAYMENT_UNDER_REVIEW':'AWAITING_PAYMENT';
}
