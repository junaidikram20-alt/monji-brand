import {describe,it,expect,vi,afterEach,beforeEach} from 'vitest';
import {randomUUID} from 'node:crypto';
import {issueBlobTicket,readBlobTicket,quarantinePath,blobFinalPath} from '../../src/lib/blob-upload-ticket';
const input=()=>({purpose:'PRODUCT' as const,operation:randomUUID(),fileName:'rice.png',size:5*1024*1024,contentType:'image/png',sha256:'a'.repeat(64)});
beforeEach(()=>vi.stubEnv('BETTER_AUTH_SECRET','isolated-ticket-secret-with-at-least-32-characters'));
afterEach(()=>vi.unstubAllEnvs());
describe('scoped owner image tickets',()=>{
 it('accepts exactly 5 MiB with a five-minute owner-bound path',()=>{const ticket=issueBlobTicket('owner-a',input(),1000),value=readBlobTicket(ticket,'owner-a',1001);expect(value.size).toBe(5242880);expect(value.expires).toBe(301000);expect(quarantinePath(value)).toBe('quarantine/product/'+value.operation);});
 it('rejects oversized, empty, unsupported and unknown upload fields',()=>{for(const change of [{size:5242881},{size:0},{contentType:'image/svg+xml'},{pathname:'../../other'},{sha256:'not-a-digest'}])expect(()=>issueBlobTicket('owner-a',{...input(),...change})).toThrow();});
 it('rejects altered tickets, other owners, expiration and weak secrets',()=>{const ticket=issueBlobTicket('owner-a',input(),1000);expect(()=>readBlobTicket(ticket,'owner-b',1001)).toThrow();expect(()=>readBlobTicket(ticket,'owner-a',301000)).toThrow();expect(()=>readBlobTicket(ticket+'x','owner-a',1001)).toThrow();vi.stubEnv('BETTER_AUTH_SECRET','short');expect(()=>issueBlobTicket('owner-a',input())).toThrow();});
 it('requires bilingual website alt text and never accepts arbitrary object paths',()=>{expect(()=>issueBlobTicket('owner-a',{...input(),purpose:'WEBSITE'})).toThrow();expect(()=>blobFinalPath('vercel-blob:https://attacker.invalid/a')).toThrow();expect(()=>blobFinalPath('vercel-blob:website/../../a')).toThrow();expect(blobFinalPath('vercel-blob:website/'+randomUUID()+'.webp')).toMatch(/^website\//);});
});
