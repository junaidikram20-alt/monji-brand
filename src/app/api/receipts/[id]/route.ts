import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {customerOrder} from '@/lib/customer-order';
import {readReceipt} from '@/lib/image-storage';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}) {
  try{
    const {id}=await params;const file=await getDb().storedUpload.findFirst({where:{id,scope:'RECEIPT'},include:{order:{select:{reference:true}}}});if(!file?.order)return new Response(null,{status:404});
    let authorized=false;try{await requireOwner();authorized=true;}catch{authorized=!!await customerOrder(file.order.reference);}
    if(!authorized)return new Response(null,{status:404});
    const bytes=await readReceipt(file.key);return new Response(Buffer.from(bytes),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
  }catch{return new Response(null,{status:404});}
}
