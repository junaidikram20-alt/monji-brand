import {describe,it,expect,vi,beforeEach} from 'vitest';
const mocks=vi.hoisted(()=>({owner:vi.fn(),change:vi.fn(),db:{fixture:true}}));
vi.mock('@/lib/auth',()=>({requireOwner:mocks.owner}));
vi.mock('@/lib/db',()=>({getDb:()=>mocks.db}));
vi.mock('@/lib/image-storage',()=>({storeImage:vi.fn()}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}));
vi.mock('next/headers',()=>({cookies:vi.fn()}));
vi.mock('next/navigation',()=>({redirect:vi.fn()}));
vi.mock('@/services/order-management',()=>({changeOrderStatus:mocks.change,extendReservation:vi.fn(),expireReservations:vi.fn()}));
import {orderStatusAction} from '../../src/app/admin/actions';
function form(status='CONFIRMED',confirmed=false,reason=''){const data=new FormData();data.set('orderId','fixture-order');data.set('status',status);data.set('reason',reason);if(confirmed)data.set('decisionConfirmed','on');return data;}
beforeEach(()=>{vi.clearAllMocks();mocks.owner.mockResolvedValue({id:'owner-fixture'});mocks.change.mockResolvedValue(undefined);});
describe('explicit owner order decisions',()=>{
  it('requires explicit confirmation before either Pending decision',async()=>{for(const status of ['CONFIRMED','CANCELLED','DELIVERED'])expect(await orderStatusAction({ok:false},form(status))).toMatchObject({ok:false,error:'INVALID_INPUT'});expect(mocks.change).not.toHaveBeenCalled();});
  it('confirms only from Pending without any client-supplied payment change',async()=>{expect((await orderStatusAction({ok:false},form('CONFIRMED',true))).ok).toBe(true);expect(mocks.change).toHaveBeenCalledWith(mocks.db,'owner-fixture','fixture-order','CONFIRMED','Owner confirmed pending order','PENDING');});
  it('accepts an optional rejection reason and preserves the existing cancellation workflow',async()=>{await orderStatusAction({ok:false},form('CANCELLED',true));expect(mocks.change).toHaveBeenLastCalledWith(mocks.db,'owner-fixture','fixture-order','CANCELLED','OWNER_REJECTED: No reason supplied','PENDING');await orderStatusAction({ok:false},form('CANCELLED',true,' Unable to deliver '));expect(mocks.change).toHaveBeenLastCalledWith(mocks.db,'owner-fixture','fixture-order','CANCELLED','OWNER_REJECTED: Unable to deliver','PENDING');});
  it('requires a valid source status for delivery and explicit confirmation',async()=>{expect(await orderStatusAction({ok:false},form('DELIVERED',true))).toMatchObject({ok:false,error:'INVALID_INPUT'});const data=form('DELIVERED',true);data.set('expectedFrom','CONFIRMED');expect((await orderStatusAction({ok:false},data)).ok).toBe(true);expect(mocks.change).toHaveBeenCalledWith(mocks.db,'owner-fixture','fixture-order','DELIVERED','Owner confirmed order delivery','CONFIRMED');});
  it('rejects expired or unauthorized owners before making a decision',async()=>{mocks.owner.mockRejectedValue(new Error('UNAUTHORIZED'));expect(await orderStatusAction({ok:false},form('CONFIRMED',true))).toEqual({ok:false,error:'UNAUTHORIZED'});expect(mocks.change).not.toHaveBeenCalled();});
});
