'use server';
import {cookies} from 'next/headers';
import {randomBytes} from 'node:crypto';
import {getDb} from '@/lib/db';
import {checkoutSchema} from '@/lib/validation';
import {OrderError,orderKey} from '@/services/orders';
import {createWhatsAppOrder} from '@/services/whatsapp-order';
const cookieOptions = {httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/', maxAge: 86400};
export async function initializeCheckout() {
  const jar = await cookies(); if (!jar.get('monji_guest')?.value) jar.set('monji_guest', randomBytes(32).toString('hex'), cookieOptions);
  return true;
}
export async function submitOrder(input: unknown,locale:string='en'): Promise<{ok: true; reference: string;whatsappUrl:string} | {ok: false; error: string}> {
  const parsed = checkoutSchema.safeParse(input); if (!parsed.success) return {ok: false, error: 'INVALID_INPUT'};
  const jar = await cookies(); const session = jar.get('monji_guest')?.value;
  if (!process.env.DATABASE_URL || !session || !/^[a-f0-9]{64}$/.test(session)) return {ok: false, error: 'UNAVAILABLE'};
  try {
    const saved = await createWhatsAppOrder(getDb(), parsed.data, session,locale==='ur'?'ur':'en');
    jar.set('monji_receipt', saved.trackingToken, {...cookieOptions,maxAge:2592000});
    return {ok: true, reference: saved.reference,whatsappUrl:saved.whatsappUrl};
  } catch (error) {
    // A failed submission has no fabricated order row. Retried requests create
    // just one owner alert, linked to a real order only if one was committed.
    try{const key=orderKey(session,parsed.data.idempotencyKey);const existing=await getDb().order.findUnique({where:{idempotencyKey:key},select:{id:true}});await getDb().notification.upsert({where:{idempotencyKey:`failed:${key}`},update:{},create:{idempotencyKey:`failed:${key}`,audience:'OWNER',kind:'ORDER_FAILED',orderId:existing?.id}});}catch{}
    if (error instanceof OrderError) return {ok: false, error: error.message};
    console.error('Order submission failed; no customer data logged.');
    return {ok: false, error: 'TRY_AGAIN'};
  }
}
