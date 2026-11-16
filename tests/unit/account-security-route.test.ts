import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
vi.mock('server-only',()=>({}));
const mocks=vi.hoisted(()=>({requireOwner:vi.fn(),manageOwnerAccount:vi.fn()}));
vi.mock('@/lib/auth',()=>({requireOwner:mocks.requireOwner}));
vi.mock('@/services/account-security',()=>({AccountSecurityError:class extends Error{},manageOwnerAccount:mocks.manageOwnerAccount}));
import {POST} from '@/app/admin/account/route';
const make=(body='{}',headers:Record<string,string>={origin:'http://localhost:3000','content-type':'application/json'})=>new Request('http://localhost:3000/admin/account',{method:'POST',headers,body});
beforeEach(()=>{vi.resetAllMocks();vi.stubEnv('BETTER_AUTH_URL','http://localhost:3000');mocks.requireOwner.mockResolvedValue({id:'owner'});mocks.manageOwnerAccount.mockResolvedValue({status:'sessionsRevoked'});});afterEach(()=>vi.unstubAllEnvs());
describe('account security endpoint boundary',()=>{
 it('rejects anonymous, expired and MFA-unverified access without calling the mutation',async()=>{for(const code of ['UNAUTHORIZED','MFA_REQUIRED']){mocks.requireOwner.mockRejectedValue(Error(code));expect((await POST(make())).status).toBe(401);}expect(mocks.manageOwnerAccount).not.toHaveBeenCalled();});
 it('rejects absent or foreign Origin and cross-site requests',async()=>{for(const h of ([{},{origin:'https://attacker.example'},{origin:'http://localhost:3000','sec-fetch-site':'cross-site'}] as Record<string,string>[]))expect((await POST(make('{}',h))).status).toBe(403);expect(mocks.requireOwner).not.toHaveBeenCalled();});
 it('bounds streamed JSON even without Content-Length',async()=>{expect((await POST(make('x'.repeat(8193)))).status).toBe(400);expect(mocks.manageOwnerAccount).not.toHaveBeenCalled();});
 it('rejects malformed JSON and non-JSON form posts',async()=>{expect((await POST(make('{'))).status).toBe(400);expect((await POST(make('password=fixture',{origin:'http://localhost:3000','content-type':'application/x-www-form-urlencoded'}))).status).toBe(400);});
 it('does not echo internal exception messages or credentials',async()=>{mocks.manageOwnerAccount.mockRejectedValue(Error('fixture-private-password-or-token'));const r=await POST(make());expect(r.headers.get('cache-control')).toBe('no-store');expect(await r.text()).not.toContain('fixture-private');});
 it('returns only a status and preserves secure cookie headers',async()=>{mocks.manageOwnerAccount.mockResolvedValue({status:'passwordChanged',cookies:['session=; Path=/; HttpOnly; SameSite=Lax']});const r=await POST(make());expect(await r.json()).toEqual({status:'passwordChanged'});expect(r.headers.get('set-cookie')).toContain('HttpOnly');});
});
