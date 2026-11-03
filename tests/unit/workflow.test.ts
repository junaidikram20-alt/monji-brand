import {describe,it,expect} from 'vitest';
import {assertTransition,normalizedReference,trackingStage,claimSchema} from '../../src/lib/workflow';
import {serializationConflict} from '../../src/services/transaction';
describe('payment and order policy',()=>{
  it('normalizes reused references consistently',()=>{expect(normalizedReference(' abc-123 ')).toBe(normalizedReference('ABC 123'));expect(()=>normalizedReference('---')).toThrow();});
  it('requires every explicit status transition',()=>{expect(()=>assertTransition('PENDING','CONFIRMED')).not.toThrow();expect(()=>assertTransition('PENDING','DELIVERED')).toThrow();expect(()=>assertTransition('CANCELLED','CONFIRMED')).toThrow();expect(()=>assertTransition('SHIPPED','CANCELLED')).toThrow();});
  it('never treats a submitted claim as verified or confirmed',()=>{expect(trackingStage({status:'PENDING',paymentMethod:'JAZZCASH',total:'100.00',verified:'0.00',hasClaim:true})).toBe('PAYMENT_UNDER_REVIEW');expect(trackingStage({status:'PENDING',paymentMethod:'JAZZCASH',total:'100.00',verified:'100.00',hasClaim:true})).toBe('AWAITING_CONFIRMATION');});
  it('keeps partial funds due and uses actual dispatched state',()=>{expect(trackingStage({status:'PENDING',paymentMethod:'BANK_TRANSFER',total:'100.00',verified:'0.01',hasClaim:true})).toBe('PARTIAL_PAYMENT');expect(trackingStage({status:'SHIPPED',paymentMethod:'BANK_TRANSFER',total:'100.00',verified:'100.00',hasClaim:true})).toBe('SHIPPED');});
  it('does not accept a fake verified flag in the customer claim contract',()=>{const parsed=claimSchema.parse({idempotencyKey:crypto.randomUUID(),transactionReference:'ABC123',amount:'100.00',paidAt:'2026-10-27',verified:true,status:'VERIFIED'});expect(parsed).not.toHaveProperty('status');expect(parsed).not.toHaveProperty('verified');});
  it('recognizes both Prisma and PostgreSQL raw serialization errors',()=>{expect(serializationConflict({code:'P2034'})).toBe(true);expect(serializationConflict({code:'P2010',meta:{driverAdapterError:{cause:{originalCode:'40001'}}}})).toBe(true);expect(serializationConflict({code:'P2002'})).toBe(false);});
});
