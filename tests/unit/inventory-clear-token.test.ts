import {describe,it,expect,vi,afterEach} from 'vitest';
import {randomBytes,randomUUID} from 'node:crypto';
import {signClearToken,verifyClearToken,type ClearToken} from '../../src/lib/inventory-clear-token';
afterEach(()=>vi.unstubAllEnvs());
function payload():ClearToken{return {owner:'owner-fixture',operation:randomUUID(),stage:1,expires:Date.now()+300000,snapshot:{variantId:'variant-fixture',nameEn:'Adwar',nameUr:'Fixture',weightKg:25,quantity:12,reserved:0,updatedAt:new Date().toISOString(),movements:2}};}
describe('two-stage owner inventory confirmation tokens',()=>{
  it('binds the signed review to the owner, exact variant and stage',()=>{vi.stubEnv('BETTER_AUTH_SECRET',randomBytes(40).toString('hex'));const p=payload(),token=signClearToken(p);expect(verifyClearToken(token,p.owner,1)).toEqual(p);expect(()=>verifyClearToken(token,'another-owner',1)).toThrow('CLEAR_CONFIRMATION_REQUIRED');expect(()=>verifyClearToken(token,p.owner,2)).toThrow('CLEAR_CONFIRMATION_REQUIRED');});
  it('rejects a changed quantity or forged stage before any database action',()=>{vi.stubEnv('BETTER_AUTH_SECRET',randomBytes(40).toString('hex'));const p=payload(),token=signClearToken(p),signature=token.split('.')[1];for(const extra of [{stage:2},{snapshot:{...p.snapshot,quantity:1}}]){const forged=Buffer.from(JSON.stringify({...p,...extra})).toString('base64url')+'.'+signature;expect(()=>verifyClearToken(forged,p.owner,2)).toThrow('CLEAR_CONFIRMATION_REQUIRED');}});
  it('rejects expired reviews and malformed tokens',()=>{vi.stubEnv('BETTER_AUTH_SECRET',randomBytes(40).toString('hex'));const p={...payload(),expires:Date.now()-1};expect(()=>verifyClearToken(signClearToken(p),p.owner,1)).toThrow('CLEAR_REVIEW_EXPIRED');for(const token of ['', 'a.b','a.b.c','x'.repeat(12001)])expect(()=>verifyClearToken(token,p.owner,1)).toThrow('CLEAR_CONFIRMATION_REQUIRED');});
  it('fails closed when signing is unconfigured',()=>{vi.stubEnv('BETTER_AUTH_SECRET','');expect(()=>signClearToken(payload())).toThrow('UNAVAILABLE');});
});
