import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {randomUUID} from 'node:crypto';
const sdk=vi.hoisted(()=>({get:vi.fn(),head:vi.fn(),put:vi.fn(),del:vi.fn()}));
vi.mock('server-only',()=>({}));
vi.mock('@vercel/blob',()=>({...sdk,BlobNotFoundError:class extends Error{}}));
import {readReceipt} from '../../src/lib/image-storage';
import {readWebsiteObject,deleteWebsiteObject} from '../../src/lib/website-media-storage';
import {blobTokens,putFinalBlob} from '../../src/lib/blob-storage';
import {localProductStorage} from '../../src/lib/local-image-storage';
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('BLOB_READ_WRITE_TOKEN','isolated-public-token');vi.stubEnv('BLOB_PRIVATE_READ_WRITE_TOKEN','isolated-private-token');});afterEach(()=>vi.unstubAllEnvs());
describe('storage access separation and legacy compatibility',()=>{
 it('requires distinct private/public credentials and recognizes the opt-in provider',()=>{expect(blobTokens().publicToken).toBe('isolated-public-token');vi.stubEnv('BLOB_PRIVATE_READ_WRITE_TOKEN','isolated-public-token');expect(blobTokens).toThrow('STORAGE_UNAVAILABLE');vi.stubEnv('IMAGE_STORAGE_DRIVER','vercel-blob');expect(localProductStorage()).toBe(false);});
 it('does not expose private receipts through the public website-image reader',async()=>{await expect(readWebsiteObject('vercel-blob:receipt/'+randomUUID()+'.webp')).rejects.toThrow('CMS_MEDIA');expect(sdk.get).not.toHaveBeenCalled();});
 it('reads receipt objects with the private token and rejects other purposes',async()=>{sdk.get.mockResolvedValue({statusCode:200,stream:new ReadableStream({start(c){c.enqueue(new Uint8Array([1,2,3]));c.close();}}),blob:{size:3,pathname:'receipt/fixture.webp',contentType:'image/webp'}});expect((await readReceipt('vercel-blob:receipt/'+randomUUID()+'.webp')).length).toBe(3);expect(sdk.get).toHaveBeenCalledWith(expect.stringMatching(/^receipt\//),expect.objectContaining({access:'private',token:'isolated-private-token'}));await expect(readReceipt('vercel-blob:website/'+randomUUID()+'.webp')).rejects.toThrow();});
 it('deletes only website objects using the public-store token',async()=>{const key='website/'+randomUUID()+'.webp';await deleteWebsiteObject('vercel-blob:'+key);expect(sdk.del).toHaveBeenCalledWith(key,{token:'isolated-public-token'});await expect(deleteWebsiteObject('vercel-blob:receipt/'+randomUUID()+'.webp')).rejects.toThrow();expect(sdk.del).toHaveBeenCalledTimes(1);});
 it('never overwrites an existing object with different bytes',async()=>{sdk.head.mockResolvedValue({contentType:'image/webp'});sdk.get.mockResolvedValue({statusCode:200,stream:new ReadableStream({start(c){c.enqueue(new Uint8Array([1,2,3]));c.close();}}),blob:{size:3,pathname:'product/fixture.webp',contentType:'image/webp'}});await expect(putFinalBlob('product/'+randomUUID()+'.webp',Buffer.from([4,5,6]),'public')).rejects.toThrow('INVALID_UPLOAD');expect(sdk.put).not.toHaveBeenCalled();});
});
