import {beforeEach,describe,expect,it,vi} from 'vitest';
import type {DBAdapter} from 'better-auth';
vi.mock('server-only',()=>({}));
import {changeOwnerEmail,ownerEmailFreshnessMs} from '@/lib/owner-email';
const now=new Date('2026-11-16T12:00:00Z');
const owner={id:'owner',isOwner:true,email:'owner@example.test',twoFactorEnabled:false};
const session={id:'session',userId:'owner',createdAt:new Date(now.getTime()-60000),expiresAt:new Date(now.getTime()+60000)};
const tx={findOne:vi.fn(),deleteMany:vi.fn(),updateMany:vi.fn(),create:vi.fn()};
const adapter={transaction:vi.fn(async fn=>fn(tx))} as unknown as DBAdapter;
beforeEach(()=>{vi.clearAllMocks();tx.findOne.mockResolvedValueOnce(session).mockResolvedValueOnce(owner).mockResolvedValue(null);tx.deleteMany.mockResolvedValue(1);tx.updateMany.mockResolvedValue(1);});
describe('recent owner-only email change',()=>{
  it('changes only email/verification state, consumes the session, revokes sessions and audits in one transaction',async()=>{
    await changeOwnerEmail(adapter,'owner','session','new@example.test',now);
    expect(adapter.transaction).toHaveBeenCalledTimes(1);
    expect(tx.updateMany).toHaveBeenCalledWith(expect.objectContaining({model:'user',update:{email:'new@example.test',emailVerified:false,updatedAt:now}}));
    expect(tx.deleteMany).toHaveBeenCalledWith({model:'session',where:[{field:'userId',value:'owner'}]});
    expect(tx.create).toHaveBeenCalledWith(expect.objectContaining({model:'auditLog',data:expect.objectContaining({adminId:'owner',action:'OWNER_EMAIL_CHANGED_UNVERIFIED'})}));
  });
  it.each([null,{...owner,isOwner:false}])('rejects a missing or unauthorized owner',async identity=>{
    tx.findOne.mockReset().mockResolvedValueOnce(session).mockResolvedValueOnce(identity);
    await expect(changeOwnerEmail(adapter,'owner','session','new@example.test',now)).rejects.toMatchObject({code:'REAUTH_REQUIRED'});
    expect(tx.deleteMany).not.toHaveBeenCalled();
  });
  it.each([null,{...session,expiresAt:new Date(0)}])('rejects missing or expired sessions',async value=>{
    tx.findOne.mockReset().mockResolvedValueOnce(value).mockResolvedValueOnce(owner);
    await expect(changeOwnerEmail(adapter,'owner','session','new@example.test',now)).rejects.toMatchObject({code:'REAUTH_REQUIRED'});
    expect(tx.updateMany).not.toHaveBeenCalled();
  });
  it.each([ownerEmailFreshnessMs,ownerEmailFreshnessMs+1,-1,NaN])('rejects old, future or invalid creation times (%s)',async age=>{
    tx.findOne.mockReset().mockResolvedValueOnce({...session,createdAt:new Date(now.getTime()-age),updatedAt:now}).mockResolvedValueOnce(owner);
    await expect(changeOwnerEmail(adapter,'owner','session','new@example.test',now)).rejects.toMatchObject({code:'RECENT_LOGIN_REQUIRED'});
    expect(tx.deleteMany).not.toHaveBeenCalled();
  });
  it('does not let an incomplete MFA session authorize email changes',async()=>{
    tx.findOne.mockReset().mockResolvedValueOnce(session).mockResolvedValueOnce({...owner,twoFactorEnabled:true});
    await expect(changeOwnerEmail(adapter,'owner','session','new@example.test',now)).rejects.toMatchObject({code:'REAUTH_REQUIRED'});
  });
  it('rejects unchanged email',async()=>{
    await expect(changeOwnerEmail(adapter,'owner','session',owner.email,now)).rejects.toMatchObject({code:'INVALID_INPUT'});
    expect(tx.deleteMany).not.toHaveBeenCalled();
  });
  it('rejects a session already consumed by a concurrent request',async()=>{
    tx.deleteMany.mockResolvedValueOnce(0);
    await expect(changeOwnerEmail(adapter,'owner','session','new@example.test',now)).rejects.toMatchObject({code:'REAUTH_REQUIRED'});
    expect(tx.updateMany).not.toHaveBeenCalled();
  });
  it('checks duplicate addresses case-insensitively and never updates them',async()=>{
    tx.findOne.mockReset().mockResolvedValueOnce(session).mockResolvedValueOnce(owner).mockResolvedValueOnce({...owner,id:'other'});
    await expect(changeOwnerEmail(adapter,'owner','session','other@example.test',now)).rejects.toMatchObject({code:'EMAIL_IN_USE'});
    expect(tx.findOne).toHaveBeenCalledWith({model:'user',where:[{field:'email',value:'other@example.test',mode:'insensitive'}]});
    expect(tx.updateMany).not.toHaveBeenCalled();
  });
});
