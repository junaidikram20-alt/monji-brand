import {timingSafeEqual} from 'node:crypto';
import {getDb} from '@/lib/db';
import {expireReservations} from '@/services/order-management';
import {processEmailOutbox} from '@/services/email-outbox';
export async function POST(request:Request) {
  const expected=process.env.CRON_SECRET;const supplied=request.headers.get('authorization')?.replace(/^Bearer /,'')||'';
  if(!expected||expected.length<32||Buffer.byteLength(supplied)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(supplied),Buffer.from(expected)))return Response.json({error:'Unauthorized'},{status:401});
  try{const db=getDb();return Response.json({expired:await expireReservations(db),email:await processEmailOutbox(db)});}catch{return Response.json({error:'Job failed'},{status:503});}
}
