import {describe,it,expect} from 'vitest';
import {generateKeyPair,SignJWT} from 'jose';
import {hostDecision,verifyAccessToken} from '../../src/lib/admin-boundary';
const env={PUBLIC_SITE_ORIGIN:'https://www.monjibrand.com',ADMIN_SITE_ORIGIN:'https://admin.monjibrand.com'};
describe('private hostname boundary',()=>{
  it('isolates owner routes and authentication while preserving customer receipts',()=>{
    for(const path of ['/admin','/admin/orders','/admin/security','/api/auth/sign-in/email']) expect(hostDecision('www.monjibrand.com',path,'POST',env)).toBe('deny');
    expect(hostDecision('www.monjibrand.com','/en','GET',env)).toBe('allow');
    expect(hostDecision('www.monjibrand.com','/api/receipts/test','GET',env)).toBe('allow');
    expect(hostDecision('admin.monjibrand.com','/admin/products','POST',env)).toBe('allow');
    expect(hostDecision('admin.monjibrand.com','/','GET',env)).toBe('admin');
    expect(hostDecision('admin.monjibrand.com','/en/shop','GET',env)).toBe('public');
    expect(hostDecision('admin.monjibrand.com','/en/checkout','POST',env)).toBe('deny');
  });
  it('fails closed for unknown hosts, incomplete configuration and invalid origins',()=>{
    expect(hostDecision('attacker.test','/admin','GET',env)).toBe('deny');
    expect(hostDecision(null,'/admin','GET',env)).toBe('deny');
    expect(hostDecision('www.monjibrand.com','/admin','GET',{PUBLIC_SITE_ORIGIN:env.PUBLIC_SITE_ORIGIN})).toBe('deny');
    expect(hostDecision('admin.monjibrand.com','/admin','GET',{...env,ADMIN_SITE_ORIGIN:'http://admin.monjibrand.com'})).toBe('deny');
    expect(hostDecision('localhost:3000','/admin','GET',{} as NodeJS.ProcessEnv)).toBe('allow');
  });
});
describe('origin-side zero-trust verification',()=>{
  it('accepts only a signed, unexpired token for the configured owner, issuer and audience',async()=>{
    const pair=await generateKeyPair('RS256'),config={issuer:'https://team.cloudflareaccess.com',audience:'app-test-aud',email:'owner@example.test'};
    const sign=async(overrides:Record<string,unknown>={})=>new SignJWT({email:config.email,...overrides}).setProtectedHeader({alg:'RS256'}).setIssuer(config.issuer).setAudience(config.audience).setSubject('owner-sub').setIssuedAt().setExpirationTime('5m').sign(pair.privateKey);
    expect((await verifyAccessToken(await sign(),config,async()=>pair.publicKey)).email).toBe(config.email);
    await expect(verifyAccessToken(await sign({email:'outsider@example.test'}),config,async()=>pair.publicKey)).rejects.toThrow();
    await expect(verifyAccessToken(await sign(),{...config,audience:'another-app'},async()=>pair.publicKey)).rejects.toThrow();
    await expect(verifyAccessToken(await sign(),{...config,issuer:'https://other.cloudflareaccess.com'},async()=>pair.publicKey)).rejects.toThrow();
    const expired=await new SignJWT({email:config.email}).setProtectedHeader({alg:'RS256'}).setIssuer(config.issuer).setAudience(config.audience).setSubject('owner-sub').setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)-10).sign(pair.privateKey);
    await expect(verifyAccessToken(expired,config,async()=>pair.publicKey)).rejects.toThrow();
    const other=await generateKeyPair('RS256');
    await expect(verifyAccessToken(await sign(),config,async()=>other.publicKey)).rejects.toThrow();
    await expect(verifyAccessToken('unsigned-or-forged',config,async()=>pair.publicKey)).rejects.toThrow();
  });
});
