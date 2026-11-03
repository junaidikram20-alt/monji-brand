import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const mock=vi.hoisted(()=>({getSession:vi.fn(),user:vi.fn(),session:vi.fn(),boundary:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('better-auth',()=>({betterAuth:()=>({api:{getSession:mock.getSession}})}));
vi.mock('better-auth/adapters/prisma',()=>({prismaAdapter:vi.fn()}));
vi.mock('better-auth/plugins',()=>({twoFactor:vi.fn()}));
vi.mock('next/headers',()=>({headers:async()=>new Headers()}));
vi.mock('@/lib/admin-boundary',()=>({assertAdminBoundary:mock.boundary}));
vi.mock('@/lib/db',()=>({getDb:()=>({user:{findUnique:mock.user},session:{findUnique:mock.session}})}));
import {requireOwner} from '../../src/lib/auth';
beforeEach(()=>{
  vi.stubEnv('DATABASE_URL','postgresql://test/test');vi.stubEnv('BETTER_AUTH_SECRET','test-secret-32-characters-or-longer');vi.stubEnv('BETTER_AUTH_URL','http://localhost:3000');vi.stubEnv('ADMIN_REQUIRE_MFA','true');
  mock.boundary.mockResolvedValue(undefined);mock.getSession.mockResolvedValue({user:{id:'owner',isOwner:true},session:{id:'session'}});
  mock.user.mockResolvedValue({id:'owner',isOwner:true,twoFactorEnabled:true});mock.session.mockResolvedValue({expiresAt:new Date(Date.now()+60000),mfaVerifiedAt:new Date()});
});
afterEach(()=>vi.unstubAllEnvs());
describe('fresh server owner authorization',()=>{
  it('rejects anonymous sessions',async()=>{mock.getSession.mockResolvedValue(null);await expect(requireOwner()).rejects.toThrow('UNAUTHORIZED');});
  it('ignores a forged or stale owner flag in session data',async()=>{mock.user.mockResolvedValue({id:'owner',isOwner:false});await expect(requireOwner()).rejects.toThrow('UNAUTHORIZED');});
  it('rejects expired and revoked sessions',async()=>{mock.session.mockResolvedValue({expiresAt:new Date(0),mfaVerifiedAt:new Date()});await expect(requireOwner()).rejects.toThrow('UNAUTHORIZED');mock.session.mockResolvedValue(null);await expect(requireOwner()).rejects.toThrow('UNAUTHORIZED');});
  it('rejects password-only sessions once MFA is enabled',async()=>{mock.session.mockResolvedValue({expiresAt:new Date(Date.now()+60000),mfaVerifiedAt:null});await expect(requireOwner({allowEnrollment:true})).rejects.toThrow('UNAUTHORIZED');});
  it('limits unenrolled owners to setup when MFA is required',async()=>{mock.user.mockResolvedValue({id:'owner',isOwner:true,twoFactorEnabled:false});await expect(requireOwner()).rejects.toThrow('MFA_REQUIRED');expect((await requireOwner({allowEnrollment:true})).id).toBe('owner');});
  it('requires both the access boundary and a verified owner session',async()=>{expect((await requireOwner()).id).toBe('owner');mock.boundary.mockRejectedValue(new Error('UNAUTHORIZED'));await expect(requireOwner()).rejects.toThrow('UNAUTHORIZED');});
});
