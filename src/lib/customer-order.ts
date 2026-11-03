import 'server-only';
import {cookies} from 'next/headers';
import {getDb} from './db';
import {tokenHash} from './tracking-token';
export async function customerOrder(reference:string) {
  if(!process.env.DATABASE_URL||!/^MJ-[A-F0-9]{20}$/.test(reference))return null;
  const token=(await cookies()).get('monji_receipt')?.value;if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
  return getDb().order.findFirst({where:{reference,OR:[{trackingTokenHash:tokenHash(token)},{trackingTokenHash:null,idempotencyKey:token}]},include:{items:true,claims:{orderBy:{createdAt:'desc'},include:{reviews:{orderBy:{createdAt:'desc'}}}},paymentEntries:true,statusHistory:{orderBy:{createdAt:'asc'}},notifications:{where:{audience:'CUSTOMER'},orderBy:{createdAt:'desc'}}}}).catch(()=>null);
}
