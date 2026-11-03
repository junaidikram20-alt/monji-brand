import {z} from 'zod';
export const inventoryKinds=['OPENING','RECEIPT','ADJUSTMENT','RESERVATION','RELEASE','DISPATCH'] as const;
export function inventoryToday(now=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{const d=new Date(`${v}T00:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v&&v<=inventoryToday();});
export const inventoryInput=z.object({
  variantId:z.string().min(1).max(128),kind:z.enum(['RECEIPT','ADJUSTMENT']),
  quantity:z.coerce.number().int().min(1).max(1000000),date,
  supplier:z.string().trim().max(200).optional(),reference:z.string().trim().max(150).optional(),
  notes:z.string().trim().max(1000).optional(),reason:z.string().trim().min(5).max(500),idempotencyKey:z.uuid(),
});
export const inventorySelectionInput=inventoryInput.omit({variantId:true,reason:true,reference:true}).extend({
  productId:z.string().min(1).max(128),weightKg:z.coerce.number().refine(n=>n===25||n===50),reason:z.string().trim().max(500).default(''),
}).superRefine((data,context)=>{if(data.kind==='ADJUSTMENT'&&data.reason.length<5)context.addIssue({code:'custom',path:['reason'],message:'INVALID_INPUT'});});
export type InventoryProductOption={id:string;nameEn:string;nameUr:string;variants:{id:string;weightKg:number;stockBags:number}[]};
export type InventoryChange={productId:string;variantId:string;nameEn:string;nameUr:string;weightKg:number;quantity:number;kind:'RECEIPT'|'ADJUSTMENT';availableBags:number};
export type InventoryActionState={ok:boolean;error?:string;saleReference?:string;movement?:InventoryChange};
export function inventoryStatus(available:number,threshold:number){return available===0?'OUT_OF_STOCK':threshold>0&&available<threshold?'LOW_STOCK':'NONE';}
export function inventoryTotals(rows:{stockBags:number;reservedBags:number;weightKg:number}[]){return rows.reduce((s,v)=>({available:s.available+v.stockBags,reserved:s.reserved+v.reservedBags,physical:s.physical+v.stockBags+v.reservedBags,weightKg:s.weightKg+(v.stockBags+v.reservedBags)*v.weightKg}),{available:0,reserved:0,physical:0,weightKg:0});}
export const inventoryFilters=z.object({productId:z.string().max(128).optional(),categoryId:z.string().max(128).optional(),weight:z.enum(['','25','50']).optional(),status:z.enum(['','IN_STOCK','LOW_STOCK','OUT_OF_STOCK']).optional(),type:z.enum(['',...inventoryKinds]).optional(),from:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional(),to:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal('')).optional(),q:z.string().trim().max(100).optional(),after:z.string().max(128).optional()});
export function csvCell(value:unknown){const raw=String(value??'');const safe=/^[\s]*[=+@-]/.test(raw)?`'${raw}`:raw;return `"${safe.replace(/"/g,'""')}"`;}
