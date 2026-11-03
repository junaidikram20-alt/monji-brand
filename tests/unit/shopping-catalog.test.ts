import {beforeEach,describe,expect,it,vi} from 'vitest';
const read=vi.hoisted(()=>vi.fn());
vi.mock('@/lib/catalog',()=>({getCatalog:read}));
import {GET} from '../../src/app/api/storefront/catalog/route';
beforeEach(()=>vi.clearAllMocks());
describe('On-demand mini-cart published catalog response',()=>{
  it('returns existing published product data without owner/payment configuration and forbids caching',async()=>{const products=[{id:'published-fixture',variants:[]}];read.mockResolvedValue({connected:true,categories:[],products,settings:{orderingEnabled:true,codEnabled:false,deliveryCharge:null,deliveryRegions:['fixture'],contact:{email:'private@example.test'},paymentMethods:[{instructionsEn:'Private fixture instructions'}]}});const response=await GET();expect(response.status).toBe(200);expect(response.headers.get('cache-control')).toContain('no-store');expect(await response.json()).toEqual({connected:true,categories:[],products,settings:{orderingEnabled:true,codEnabled:false,deliveryCharge:null,deliveryRegions:[],contact:{}}});expect(read).toHaveBeenCalledTimes(1);});
  it('returns an honest error instead of stale/preview products when the database is unavailable',async()=>{read.mockResolvedValue({connected:false,products:[{id:'preview-fixture'}],settings:{}});const response=await GET();expect(response.status).toBe(503);expect(await response.json()).toEqual({error:'CATALOG_UNAVAILABLE'});});
});
