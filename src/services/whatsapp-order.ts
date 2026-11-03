import type {PrismaClient} from '@/generated/prisma/client';
import {ownerWhatsApp,orderWhatsAppUrl,type WhatsAppOrder} from '@/lib/whatsapp-order';
import {createOrder} from './orders';

type SavedOrder=Omit<WhatsAppOrder,'total'|'shippingCharge'|'discountAmount'|'items'>&{total:{toFixed(n:number):string};shippingCharge:{toFixed(n:number):string};discountAmount:{toFixed(n:number):string};items:(Omit<WhatsAppOrder['items'][number],'unitPrice'|'lineTotal'>&{unitPrice:{toFixed(n:number):string};lineTotal:{toFixed(n:number):string}})[]};
export function savedOrderWhatsApp(destination:string,order:SavedOrder,locale:string){
  return orderWhatsAppUrl(destination,{...order,total:order.total.toFixed(2),shippingCharge:order.shippingCharge.toFixed(2),discountAmount:order.discountAmount.toFixed(2),items:order.items.map(i=>({...i,unitPrice:i.unitPrice.toFixed(2),lineTotal:i.lineTotal.toFixed(2)}))},locale);
}
export async function createWhatsAppOrder(db:PrismaClient,input:unknown,session:string,locale:string){
  const settings=await db.storeSettings.findUnique({where:{id:'store'},select:{contactDetails:true}});
  const destination=ownerWhatsApp(settings?.contactDetails);
  const saved=await createOrder(db,input,session);
  const order=await db.order.findUniqueOrThrow({where:{idempotencyKey:saved.idempotencyKey},include:{items:true}});
  return {...saved,whatsappUrl:savedOrderWhatsApp(destination,order,locale)};
}
