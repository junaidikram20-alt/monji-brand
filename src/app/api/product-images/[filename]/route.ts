import {getDb} from '@/lib/db';
import {readLocalProductImage,productImageFilename} from '@/lib/local-image-storage';
export async function GET(_request:Request,{params}:{params:Promise<{filename:string}>}){
  try{
    const filename=productImageFilename((await params).filename);
    const upload=await getDb().storedUpload.findUnique({where:{key:`product/${filename}`}});
    if(!upload||upload.scope!=='PRODUCT'||upload.publicUrl!==`/api/product-images/${filename}`)throw new Error('NOT_FOUND');
    const bytes=await readLocalProductImage(filename);
    return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
  }catch{return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});}
}
