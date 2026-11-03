import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({categories:vi.fn(),products:vi.fn(),settings:vi.fn(),accounts:vi.fn(),local:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('react',()=>({cache:(fn:unknown)=>fn}));
vi.mock('@/lib/db',()=>({getDb:()=>({category:{findMany:mocks.categories},product:{findMany:mocks.products},storeSettings:{findUnique:mocks.settings},paymentAccount:{findMany:mocks.accounts}})}));
vi.mock('@/lib/local-product-images',()=>({readLocalProductImages:mocks.local}));
vi.mock('@/lib/website-content',()=>({getWebsiteContent:async()=>({locations:[]})}));
import {getCatalog} from '../../src/lib/catalog';
beforeEach(()=>{vi.stubEnv('DATABASE_URL','postgresql://fixture/fixture');vi.stubEnv('CATALOG_PREVIEW_MODE','false');vi.clearAllMocks();mocks.categories.mockResolvedValue([]);mocks.products.mockResolvedValue([]);mocks.settings.mockResolvedValue(null);mocks.accounts.mockResolvedValue([]);mocks.local.mockResolvedValue({});});afterEach(()=>vi.unstubAllEnvs());
describe('PostgreSQL catalog authority',()=>{
  it('does not replace a valid empty database with four demonstration products',async()=>{const catalog=await getCatalog();expect(catalog.connected).toBe(true);expect(catalog.products).toEqual([]);expect(mocks.local).not.toHaveBeenCalled();});
  it('fails closed on database errors even if explicit preview mode was enabled',async()=>{vi.stubEnv('CATALOG_PREVIEW_MODE','true');mocks.products.mockRejectedValue(new Error('fixture unavailable'));const catalog=await getCatalog();expect(catalog.products).toEqual([]);expect(catalog.settings.orderingEnabled).toBe(false);});
  it('requires explicit preview mode with no configured database',async()=>{vi.stubEnv('DATABASE_URL','');expect((await getCatalog()).products).toEqual([]);vi.stubEnv('CATALOG_PREVIEW_MODE','true');const catalog=await getCatalog();expect(catalog.products).toHaveLength(4);expect(catalog.products.every(p=>p.isPreview&&!p.variants.length)).toBe(true);expect(catalog.settings.orderingEnabled).toBe(false);});
  it('uses only database image records and their independent bag weights',async()=>{mocks.categories.mockResolvedValue([{id:'cat',slug:'toota'}]);mocks.products.mockResolvedValue([{id:'product',slug:'toota',nameEn:'Owner name',nameUr:'مالک',categoryId:'cat',descriptionEn:'Owner description',descriptionUr:'تفصیل',images:[{url:'/api/product-images/fixture.webp',altEn:'Owner photograph',altUr:'اصل تصویر',packagingWeightKg:25,isIllustrative:false}],variants:[],discounts:[]}]);const catalog=await getCatalog();expect(catalog.products[0].images).toHaveLength(1);expect(catalog.products[0].images[0]).toMatchObject({weightKg:25,isIllustrative:false});expect(catalog.products[0].nameEn).toBe('Owner name');expect(mocks.local).not.toHaveBeenCalled();});
});
