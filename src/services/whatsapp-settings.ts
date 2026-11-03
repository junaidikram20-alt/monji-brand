import type {PrismaClient} from '@/generated/prisma/client';
import {whatsappNumber} from '@/lib/whatsapp-order';
import {serializable,assertOwner,audit} from './transaction';

export async function saveWhatsAppNumber(db:PrismaClient,adminId:string,value:string){
  const number=whatsappNumber(value);
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);
    const existing=await tx.storeSettings.findUnique({where:{id:'store'}});
    const contact=existing?.contactDetails&&typeof existing.contactDetails==='object'&&!Array.isArray(existing.contactDetails)?existing.contactDetails:{};
    await tx.storeSettings.upsert({where:{id:'store'},create:{orderingEnabled:true,contactDetails:{whatsappNumber:number}},update:{contactDetails:{...contact,whatsappNumber:number}}});
    await audit(tx,adminId,'WHATSAPP_DESTINATION_UPDATED','StoreSettings','store');
  });
}
