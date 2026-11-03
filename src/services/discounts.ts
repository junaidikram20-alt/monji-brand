import {z} from 'zod';
import {Prisma,type PrismaClient} from '@/generated/prisma/client';
import {serializable,assertOwner,audit} from './transaction';
import {toMinor} from '@/lib/money';
const date=z.preprocess(v=>v===''||v==null?null:v,z.iso.datetime({offset:true}).nullable());
const input=z.object({id:z.string().max(128),productId:z.string().min(1).max(128),variantId:z.string().max(128),nameEn:z.string().trim().min(1).max(150),nameUr:z.string().trim().min(1).max(150),type:z.enum(['PERCENTAGE','FIXED']),value:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),enabled:z.boolean(),startsAt:date,endsAt:date}).superRefine((v,ctx)=>{
  const amount=toMinor(v.value);
  if(amount<=0n||(v.type==='PERCENTAGE'&&amount>10000n))ctx.addIssue({code:'custom',path:['value'],message:'INVALID_INPUT'});
  if(v.startsAt&&v.endsAt&&new Date(v.endsAt)<=new Date(v.startsAt))ctx.addIssue({code:'custom',path:['endsAt'],message:'INVALID_INPUT'});
});
export async function saveDiscount(db:PrismaClient,adminId:string,raw:unknown) {
  const data=input.parse(raw);
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);
    if(!await tx.product.findUnique({where:{id:data.productId}}))throw new Error('INVALID_INPUT');
    if(data.variantId&&!await tx.productVariant.findFirst({where:{id:data.variantId,productId:data.productId}}))throw new Error('INVALID_INPUT');
    const {id, ...rest}=data;
    const values={...rest,variantId:data.variantId||null,value:new Prisma.Decimal(data.value),startsAt:data.startsAt?new Date(data.startsAt):null,endsAt:data.endsAt?new Date(data.endsAt):null};
    const row=id?await tx.discount.update({where:{id},data:values}):await tx.discount.create({data:values});
    await audit(tx,adminId,'DISCOUNT_SAVED','Discount',row.id);
    return row;
  });
}
