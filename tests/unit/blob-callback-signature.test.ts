import {describe,it,expect} from 'vitest';
import {handleUpload} from '@vercel/blob/client';
describe('actual Vercel SDK callback verification',()=>{
 it('rejects a callback without its signature before any application callback runs',async()=>{await expect(handleUpload({request:new Request('https://demo.example/admin/uploads/blob'),body:{type:'blob.upload-completed',payload:{blob:{url:'https://fixture.private.blob.vercel-storage.com/fixture',pathname:'fixture',contentType:'image/png',contentDisposition:'attachment',downloadUrl:'https://fixture.private.blob.vercel-storage.com/fixture',etag:'fixture-etag'},tokenPayload:null}},token:'isolated-signature-token',onBeforeGenerateToken:async()=>{throw Error('must not generate');}})).rejects.toThrow(/signature/i);});
});
