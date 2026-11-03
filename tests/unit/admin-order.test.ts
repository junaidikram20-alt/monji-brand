import {describe,it,expect} from 'vitest';
import {adminOrderStatus,customerContactLinks} from '../../src/lib/admin-order';
describe('owner order details',()=>{
  it('distinguishes owner rejection using the existing cancellation state',()=>{expect(adminOrderStatus({status:'CANCELLED',cancellationReason:'OWNER_REJECTED: Not available'})).toBe('orderRejected');expect(adminOrderStatus({status:'CANCELLED',cancellationReason:'RESERVATION_EXPIRED'})).toBe('CANCELLED');expect(adminOrderStatus({status:'CONFIRMED',cancellationReason:null})).toBe('CONFIRMED');});
  it('builds call/WhatsApp links from the actual customer number',()=>{for(const phone of ['03001234567','+923001234567'])expect(customerContactLinks(phone)).toEqual({call:'tel:+923001234567',whatsapp:'https://wa.me/923001234567'});});
  it('does not create unsafe contact links for malformed historic numbers',()=>{for(const phone of ['','javascript:alert(1)','https://evil.test','+123'])expect(customerContactLinks(phone)).toBeNull();});
});
