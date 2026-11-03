import type {PrismaClient} from '@/generated/prisma/client';
export interface OwnerEmailProvider {send(input:{key:string;reference:string;kind:string}):Promise<string>;}
export function configuredEmailProvider():OwnerEmailProvider|null {
  if(!process.env.RESEND_API_KEY||!process.env.OWNER_EMAIL_FROM)return null;
  return {async send(input){const response=await fetch('https://api.resend.com/emails',{method:'POST',signal:AbortSignal.timeout(15000),headers:{Authorization:`Bearer ${process.env.RESEND_API_KEY}`,'Content-Type':'application/json','Idempotency-Key':input.key},body:JSON.stringify({from:process.env.OWNER_EMAIL_FROM,to:['usamaqasim@gmail.com'],subject:`Monji Brand: ${input.reference}`,text:`${input.kind}\nOrder: ${input.reference}\nSign in to the owner dashboard to review. This email does not confirm a payment or order.`})});if(!response.ok)throw new Error(`PROVIDER_${response.status}`);const data=await response.json();if(typeof data.id!=='string')throw new Error('PROVIDER_INVALID_RESPONSE');return data.id;}};
}
export async function processEmailOutbox(db:PrismaClient,provider:OwnerEmailProvider|null=configuredEmailProvider()) {
  if(!provider)return {accepted:0,failed:0,configured:false};
  const now=new Date(),stale=new Date(Date.now()-120000);
  const rows=await db.notification.findMany({where:{audience:'OWNER',emailAttempts:{lt:5},createdAt:{gte:new Date(Date.now()-20*3600000)},OR:[{emailStatus:'PENDING',emailAvailableAt:{lte:now}},{emailStatus:'PROCESSING',emailLeaseAt:{lt:stale}}]},include:{order:{select:{reference:true}}},take:25,orderBy:{createdAt:'asc'}});
  let accepted=0,failed=0;
  for(const row of rows){const claim=await db.notification.updateMany({where:{id:row.id,emailAttempts:row.emailAttempts,OR:[{emailStatus:'PENDING'},{emailStatus:'PROCESSING',emailLeaseAt:{lt:stale}}]},data:{emailStatus:'PROCESSING',emailLeaseAt:now,emailAttempts:{increment:1}}});if(!claim.count)continue;
    try{const id=await provider.send({key:row.id,reference:row.order?.reference||'Dashboard',kind:row.kind});await db.notification.update({where:{id:row.id},data:{emailStatus:'ACCEPTED',providerMessageId:id,lastEmailError:null,emailLeaseAt:null}});accepted++;}
    catch{await db.notification.update({where:{id:row.id},data:{emailStatus:row.emailAttempts+1>=5?'FAILED':'PENDING',lastEmailError:'PROVIDER_REQUEST_FAILED',emailAvailableAt:new Date(Date.now()+Math.min(3600000,60000*2**row.emailAttempts)),emailLeaseAt:null}});failed++;}
  }
  // Do not retry beyond the provider's idempotency retention window.
  await db.notification.updateMany({where:{emailStatus:{in:['PENDING','PROCESSING']},createdAt:{lt:new Date(Date.now()-20*3600000)}},data:{emailStatus:'FAILED',lastEmailError:'RETRY_WINDOW_EXPIRED'}});
  return {accepted,failed,configured:true};
}
