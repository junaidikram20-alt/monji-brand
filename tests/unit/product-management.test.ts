import {afterEach,describe,it,expect,vi} from 'vitest';
import {productListWhere} from '../../src/lib/product-management';
import {localProductStorage,productImageFilename} from '../../src/lib/local-image-storage';
afterEach(()=>vi.unstubAllEnvs());
describe('product management filters',()=>{
  it('includes drafts and archived products in the default owner list',()=>{expect(productListWhere({}).where).toEqual({});});
  it('combines search, category, bag and publication filters',()=>{const result=productListWhere({q:'Steam',categoryId:'category',weight:'25',status:'published',page:'2'});expect(result.where).toMatchObject({categoryId:'category',isActive:true,archivedAt:null,variants:{some:{weightKg:25}}});expect(result.where.OR).toHaveLength(3);expect(result.filters.page).toBe(2);});
  it.each([{page:'0'},{page:'1.5'},{weight:'100'},{status:'deleted'},{q:'x'.repeat(101)}])('rejects invalid filters %o',input=>{expect(()=>productListWhere(input)).toThrow();});
});
describe('product upload storage boundary',()=>{
  it('uses persistent local images in development and defaults to S3 in production',()=>{vi.stubEnv('IMAGE_STORAGE_DRIVER','');vi.stubEnv('S3_ACCESS_KEY_ID','');vi.stubEnv('NODE_ENV','development');expect(localProductStorage()).toBe(true);vi.stubEnv('NODE_ENV','production');expect(localProductStorage()).toBe(false);vi.stubEnv('IMAGE_STORAGE_DRIVER','local');expect(localProductStorage()).toBe(true);vi.stubEnv('IMAGE_STORAGE_DRIVER','invalid');expect(()=>localProductStorage()).toThrow('STORAGE_UNAVAILABLE');});
  it.each(['../secret.webp','receipt/123.webp','test.svg','%2e%2e.webp','00000000-0000-0000-0000-000000000000.webp'])('rejects unsafe image filenames %s',value=>{expect(()=>productImageFilename(value)).toThrow('INVALID_UPLOAD');});
  it('accepts only generated UUID v4 WebP filenames',()=>{const value='550e8400-e29b-41d4-a716-446655440000.webp';expect(productImageFilename(value)).toBe(value);});
});
