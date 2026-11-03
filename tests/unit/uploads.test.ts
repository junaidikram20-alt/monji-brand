import {afterEach,describe,it,expect,vi} from 'vitest';
import sharp from 'sharp';
import {randomBytes} from 'node:crypto';
import type {PrismaClient} from '../../src/generated/prisma/client';
vi.mock('server-only',()=>({}));
const state=vi.hoisted(()=>({send:vi.fn().mockResolvedValue({})}));
vi.mock('@aws-sdk/client-s3',()=>({S3Client:class{send=state.send;},PutObjectCommand:class{constructor(public input:unknown){}},GetObjectCommand:class{constructor(public input:unknown){}}}));
import {imageType,storeImage} from '../../src/lib/image-storage';
import {readLocalProductImage,writeLocalProductImage} from '../../src/lib/local-image-storage';
afterEach(()=>{vi.unstubAllEnvs();state.send.mockClear();});
describe('safe persistent images',()=>{
  it('rejects files above 5 MB before decoding or storage',async()=>{await expect(storeImage({}as PrismaClient,{size:5*1024*1024+1}as File,'PRODUCT')).rejects.toThrow('INVALID_UPLOAD');expect(state.send).not.toHaveBeenCalled();});
  it('rejects a PNG header with invalid image contents before storage',async()=>{const file=new File([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0])],'fake.png',{type:'image/png'});await expect(storeImage({}as PrismaClient,file,'PRODUCT')).rejects.toThrow('INVALID_UPLOAD');expect(state.send).not.toHaveBeenCalled();});
  it('persists local public product WebP files outside build output without overwriting',async()=>{
    vi.stubEnv('IMAGE_STORAGE_DRIVER','local');vi.stubEnv('LOCAL_IMAGE_STORAGE_SUBDIR','unit-'+randomBytes(8).toString('hex'));
    const bytes=await sharp({create:{width:2,height:2,channels:3,background:'#ffffff'}}).png().toBuffer();
    const db={storedUpload:{create:vi.fn(async({data})=>({id:'fixture',...data}))}}as unknown as PrismaClient;
    const upload=await storeImage(db,new File([new Uint8Array(bytes)],'fixture.png',{type:'image/png'}),'PRODUCT');
    expect(upload.publicUrl).toMatch(/^\/api\/product-images\/[a-f0-9-]+\.webp$/);const filename=upload.key.slice('product/'.length);
    const saved=await readLocalProductImage(filename);expect((await sharp(saved).metadata()).format).toBe('webp');
    await expect(writeLocalProductImage(filename,Buffer.from('replacement'))).rejects.toMatchObject({code:'EEXIST'});expect(await readLocalProductImage(filename)).toEqual(saved);expect(state.send).not.toHaveBeenCalled();
  });
  it('refuses local upload subdirectories that could escape the dedicated root',async()=>{vi.stubEnv('LOCAL_IMAGE_STORAGE_SUBDIR','../../outside');await expect(writeLocalProductImage('550e8400-e29b-41d4-a716-446655440000.webp',Buffer.from('fixture'))).rejects.toThrow('STORAGE_UNAVAILABLE');});
  it('rejects HTML/SVG disguised as an image',()=>{expect(imageType(Buffer.from('<svg onload="bad()"/>'))).toBeNull();expect(imageType(Buffer.from('<html>not an image</html>'))).toBeNull();});
  it('stores decoded receipts in the private bucket under unpredictable names',async()=>{vi.stubEnv('S3_ACCESS_KEY_ID',randomBytes(16).toString('hex'));vi.stubEnv('S3_SECRET_ACCESS_KEY',randomBytes(32).toString('hex'));vi.stubEnv('S3_PUBLIC_BUCKET','test-public');vi.stubEnv('S3_PRIVATE_BUCKET','test-private');const bytes=await sharp({create:{width:2,height:2,channels:3,background:'#ffffff'}}).png().toBuffer();const db={storedUpload:{create:vi.fn(async({data})=>({id:'test-upload',...data}))}} as unknown as PrismaClient;const file=new File([new Uint8Array(bytes)],'../../spoof.svg',{type:'image/png'});const upload=await storeImage(db,file,'RECEIPT','test-order');expect(upload.key).toMatch(/^receipt\/[a-f0-9-]+\.webp$/);expect(upload.publicUrl).toBeNull();expect(state.send.mock.calls[0][0].input.Bucket).toBe('test-private');expect(upload.mimeType).toBe('image/webp');});
  it('rejects MIME mismatch before making a storage call',async()=>{const file=new File([new Uint8Array([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0])],'fake.jpg',{type:'image/jpeg'});await expect(storeImage({}as PrismaClient,file,'PRODUCT')).rejects.toThrow('INVALID_UPLOAD');expect(state.send).not.toHaveBeenCalled();});
});
