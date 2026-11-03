'use server';
import {revalidatePath} from 'next/cache';
import {createHash} from 'node:crypto';
import {z} from 'zod';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {fields} from '@/lib/admin-validation';
import {actionError,type ActionState} from '@/lib/action-state';
import {inventoryToday,type InventoryActionState} from '@/lib/inventory';
import {recordInventorySelection} from '@/services/inventory';
import {inventoryFailure} from '@/services/inventory-clear';
import {simpleProductInput} from '@/lib/simple-product';
import {saveSimpleProduct,archiveSimpleProduct} from '@/services/simple-product';
import {storeImage} from '@/lib/image-storage';
const refresh=()=>{revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');};
const errorCode=(error:unknown)=>error instanceof z.ZodError?'INVALID_INPUT':actionError(error);
export async function simpleStockAction(_state:InventoryActionState,form:FormData):Promise<InventoryActionState>{try{const owner=await requireOwner();const movement=await recordInventorySelection(getDb(),owner.id,{...fields(form),date:form.get('date')||inventoryToday(),reason:form.get('kind')==='RECEIPT'?'Shop stock received':'Shop bags sold',supplier:'',notes:''});refresh();return {ok:true,movement};}catch(error){refresh();return {ok:false,error:inventoryFailure(error).error==='INVENTORY_BUSY'?'INVENTORY_BUSY':errorCode(error)};}}
export async function simpleProductAction(_state:ActionState,form:FormData):Promise<ActionState>{try{
  const owner=await requireOwner(),db=getDb(),data=simpleProductInput.parse({...fields(form),published:form.get('published')==='on'||form.get('intent')==='PUBLISH'}),file=form.get('file');
  const hasFile=file instanceof File&&file.size>0;if(!data.id&&!hasFile)throw new Error('INVALID_UPLOAD');
  const imageDigest=hasFile?createHash('sha256').update(Buffer.from(await (file as File).arrayBuffer())).digest('hex'):'';
  const upload=hasFile?await storeImage(db,file as File,'PRODUCT'):null;
  const product=await saveSimpleProduct(db,owner.id,{...data,imageDigest,uploadId:upload?.id});refresh();return {ok:true,id:product.id};
}catch(error){return {ok:false,error:errorCode(error)};}}
export async function simpleArchiveAction(_state:ActionState,form:FormData):Promise<ActionState>{try{const owner=await requireOwner();await archiveSimpleProduct(getDb(),owner.id,String(form.get('id')||''));refresh();return {ok:true};}catch(error){return {ok:false,error:errorCode(error)};}}
