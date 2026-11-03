'use server';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {getDb} from '@/lib/db';
import {customerOrder} from '@/lib/customer-order';
import {tokenHash} from '@/lib/tracking-token';
import {actionError,type ActionState} from '@/lib/action-state';
import {storeImage} from '@/lib/image-storage';
import {submitPaymentClaim} from '@/services/payments';
export async function openTracking(_state:ActionState,form:FormData):Promise<ActionState> {
  const parsed=z.object({reference:z.string().regex(/^MJ-[A-F0-9]{20}$/),token:z.string().regex(/^[a-f0-9]{64}$/),locale:z.enum(['en','ur'])}).safeParse(Object.fromEntries(form));
  if(!parsed.success||!process.env.DATABASE_URL)return {ok:false,error:'trackingUnavailable'};
  const {reference,token,locale}=parsed.data;
  const order=await getDb().order.findFirst({where:{reference,trackingTokenHash:tokenHash(token)},select:{id:true}}).catch(()=>null);
  if(!order)return {ok:false,error:'trackingUnavailable'};
  (await cookies()).set('monji_receipt',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:2592000});
  redirect(`/${locale}/order/${reference}`);
}
export async function claimAction(_state:ActionState,form:FormData):Promise<ActionState> {
  try{
    const reference=String(form.get('reference')||'');const order=await customerOrder(reference);if(!order)throw new Error('UNAUTHORIZED');
    const rawKey=z.uuid().parse(form.get('idempotencyKey'));const key=createHash('sha256').update(`${order.id}:${rawKey}`).digest('hex');const db=getDb();
    if(await db.paymentClaim.findUnique({where:{idempotencyKey:key}}))return {ok:true};
    const file=form.get('receipt');const upload=file instanceof File&&file.size?await storeImage(db,file,'RECEIPT',order.id):null;
    await submitPaymentClaim(db,order.id,{idempotencyKey:rawKey,transactionReference:form.get('transactionReference'),amount:form.get('amount'),paidAt:form.get('paidAt'),receiptId:upload?.id});
    revalidatePath('/[locale]/order/[reference]','page');return {ok:true};
  }catch(error){return {ok:false,error:error instanceof z.ZodError?'INVALID_INPUT':actionError(error)};}
}
