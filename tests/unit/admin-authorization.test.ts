import {describe,it,expect,vi} from 'vitest';
import type {ActionState} from '../../src/lib/action-state';
const mocks=vi.hoisted(()=>({owner:vi.fn().mockRejectedValue(new Error('UNAUTHORIZED')),db:vi.fn(),upload:vi.fn()}));
vi.mock('@/lib/auth',()=>({requireOwner:mocks.owner}));
vi.mock('@/lib/db',()=>({getDb:mocks.db}));
vi.mock('@/lib/image-storage',()=>({storeImage:mocks.upload}));
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}));
vi.mock('next/headers',()=>({cookies:vi.fn()}));
vi.mock('next/navigation',()=>({redirect:vi.fn()}));
import {imagePrimaryAction,imageOrderAction,importProductsAction,inventoryAction,inventoryThresholdAction,categoryAction,productAction,variantAction,stockAction,accountAction,reviewAction,orderStatusAction,reservationAction,settingsAction,imageAction,removeImageAction,notificationsAction,jobsAction,copyAction,locationAction,contactAction,websiteImageAction,discountAction} from '../../src/app/admin/actions';
describe('admin action authorization',()=>{
  const actions:((state:ActionState,form:FormData)=>Promise<ActionState>)[]=[imagePrimaryAction,imageOrderAction,importProductsAction,inventoryAction,inventoryThresholdAction,categoryAction,productAction,variantAction,stockAction,accountAction,reviewAction,orderStatusAction,reservationAction,settingsAction,imageAction,removeImageAction,notificationsAction,jobsAction,copyAction,locationAction,contactAction,websiteImageAction,discountAction];
  it.each(actions.map((action,index)=>({action,index})))('rejects unauthorized admin mutation $index before database or upload access',async({action})=>{expect(await action({ok:false},new FormData())).toEqual({ok:false,error:'UNAUTHORIZED'});expect(mocks.db).not.toHaveBeenCalled();expect(mocks.upload).not.toHaveBeenCalled();});
});
