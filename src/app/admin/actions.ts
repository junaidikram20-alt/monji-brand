'use server';
import {randomUUID} from 'node:crypto';
import {cookies} from 'next/headers';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {z} from 'zod';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {fields} from '@/lib/admin-validation';
import {actionError,type ActionState} from '@/lib/action-state';
import {saveCategory,saveProduct,saveVariant,adjustStock,savePaymentAccount} from '@/services/catalog-admin';
import {reviewPayment} from '@/services/payments';
import {changeOrderStatus,extendReservation,expireReservations} from '@/services/order-management';
import {processEmailOutbox} from '@/services/email-outbox';
import {serializable,assertOwner,audit} from '@/services/transaction';
import {storeImage} from '@/lib/image-storage';
import {saveWebsiteCopy,saveBusinessLocation,saveContact} from '@/services/website-admin';
import {assetSlots} from '@/lib/content-fields';
import {saveDiscount} from '@/services/discounts';
import {createManualSale} from '@/services/manual-sales';
import {recordInventorySelection,setInventoryThreshold} from '@/services/inventory';
import type {InventoryActionState} from '@/lib/inventory';
import {importApprovedProducts} from '@/services/product-import';
import {saveWhatsAppNumber} from '@/services/whatsapp-settings';
const checked=(f:FormData,key:string)=>f.get(key)==='on';
export async function whatsappSettingsAction(_state:ActionState,form:FormData){return run(async id=>{await saveWhatsAppNumber(getDb(),id,String(form.get('whatsappNumber')||''));});}
export async function importProductsAction(){return run(async id=>{const result=await importApprovedProducts(getDb(),id);if(result.conflicts.length)throw new Error('PRODUCT_IMPORT_CONFLICT');});}
export async function inventoryAction(_state:InventoryActionState,form:FormData):Promise<InventoryActionState>{
  try{const owner=await requireOwner();const db=getDb();if(form.get('mode')==='MANUAL_SALE'){const sale=await createManualSale(db,owner.id,fields(form));const item=sale.items[0],variant=await db.productVariant.findUniqueOrThrow({where:{id:item.variantId}});revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true,movement:{productId:variant.productId,variantId:variant.id,nameEn:item.nameEn,nameUr:item.nameUr,weightKg:item.weightKg,quantity:item.quantity,kind:'ADJUSTMENT',availableBags:variant.stockBags},saleReference:sale.reference};}const movement=await recordInventorySelection(db,owner.id,fields(form));revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true,movement};}
  catch(error){const code=error instanceof z.ZodError?'INVALID_INPUT':error instanceof Error&&error.message==='INVENTORY_VARIANT_MISSING'?error.message:actionError(error);if(code==='STOCK_CHANGED')revalidatePath('/admin/inventory');return {ok:false,error:code};}
}
export async function inventoryThresholdAction(_state:ActionState,form:FormData){return run(async id=>{await setInventoryThreshold(getDb(),id,fields(form));});}
async function run(operation:(adminId:string)=>Promise<string|void>):Promise<ActionState> {try{const owner=await requireOwner();const id=await operation(owner.id);revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true,id:id||undefined};}catch(error){return {ok:false,error:error instanceof z.ZodError?'INVALID_INPUT':actionError(error)};}}
export async function setAdminLanguage(form:FormData) {const locale=form.get('locale')==='ur'?'ur':'en';(await cookies()).set('monji_admin_locale',locale,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/admin',maxAge:31536000});const path=String(form.get('path')||'/admin');redirect(/^\/admin(?:\/[^?#]*)?$/.test(path)?path:'/admin');}
export async function categoryAction(_state:ActionState,form:FormData) {return run(async id=>(await saveCategory(getDb(),id,{...fields(form),isActive:checked(form,'isActive'),archived:checked(form,'archived')})).id);}
export async function copyAction(_state:ActionState,form:FormData) {return run(async id=>{await saveWebsiteCopy(getDb(),id,{...fields(form),reset:checked(form,'reset')});});}
export async function locationAction(_state:ActionState,form:FormData) {return run(async id=>{await saveBusinessLocation(getDb(),id,{...fields(form),isMain:checked(form,'isMain'),isActive:checked(form,'isActive')});});}
export async function contactAction(_state:ActionState,form:FormData) {return run(async id=>{await saveContact(getDb(),id,fields(form));});}
export async function websiteImageAction(_state:ActionState,form:FormData) {return run(async id=>{
  const data=z.object({slot:z.enum(assetSlots),altEn:z.string().trim().min(1).max(200),altUr:z.string().trim().min(1).max(200)}).parse(fields(form));
  const db=getDb(),file=form.get('file');
  const upload=!checked(form,'reset')&&file instanceof File&&file.size?await storeImage(db,file,'PRODUCT'):null;
  await serializable(db,async tx=>{await assertOwner(tx,id);
    if(checked(form,'reset'))await tx.websiteAsset.deleteMany({where:{slot:data.slot}});
    else {const existing=await tx.websiteAsset.findUnique({where:{slot:data.slot}});if(!upload&&!existing)throw new Error('INVALID_UPLOAD');const values={...data,url:upload?.publicUrl||existing!.url,key:upload?.key||existing!.key};await tx.websiteAsset.upsert({where:{slot:data.slot},create:values,update:values});}
    await audit(tx,id,'WEBSITE_IMAGE_SAVED','WebsiteAsset',data.slot);
  });
});}
export async function productAction(_state:ActionState,form:FormData) {return run(async id=>(await saveProduct(getDb(),id,{...fields(form),slug:String(form.get('slug')||'')||String(form.get('nameEn')||'rice').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,75)+'-'+randomUUID().slice(0,8),isActive:checked(form,'isActive'),archived:checked(form,'archived')})).id);}
export async function variantAction(_state:ActionState,form:FormData) {return run(async id=>(await saveVariant(getDb(),id,{...fields(form),isActive:checked(form,'isActive')})).id);}
export async function stockAction(_state:ActionState,form:FormData) {return run(async id=>{await adjustStock(getDb(),id,fields(form));});}
export async function discountAction(_state:ActionState,form:FormData) {return run(async id=>{
  function utc(key:string){const value=String(form.get(key)||'');if(!value)return '';if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw new Error('INVALID_INPUT');const date=new Date(`${value}:00Z`);if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,16)!==value)throw new Error('INVALID_INPUT');return date.toISOString();}
  await saveDiscount(getDb(),id,{...fields(form),enabled:checked(form,'enabled'),startsAt:utc('startsAt'),endsAt:utc('endsAt')});
});}
export async function accountAction(_state:ActionState,form:FormData) {return run(async id=>(await savePaymentAccount(getDb(),id,{...fields(form),enabled:checked(form,'enabled')})).id);}
export async function reviewAction(_state:ActionState,form:FormData) {return run(async adminId=>{const data=z.object({claimId:z.string().min(1),status:z.enum(['VERIFIED','REJECTED','MISMATCH','INFORMATION_REQUESTED']),amount:z.string(),notes:z.string(),reference:z.string().max(100)}).parse(fields(form));await reviewPayment(getDb(),adminId,{...data,independentlyChecked:checked(form,'independentlyChecked')});});}
export async function orderStatusAction(_state:ActionState,form:FormData) {return run(async id=>{const data=z.object({orderId:z.string().min(1),status:z.enum(['CONFIRMED','PACKED','SHIPPED','DELIVERED','CANCELLED']),reason:z.string().max(1000)}).parse(fields(form));const decision=data.status==='CONFIRMED'||data.status==='CANCELLED'||data.status==='DELIVERED';if(decision&&form.get('decisionConfirmed')!=='on')throw new Error('INVALID_INPUT');const deliveryFrom=data.status==='DELIVERED'?z.enum(['CONFIRMED','PACKED','SHIPPED']).parse(form.get('expectedFrom')):undefined;const reason=decision?(data.status==='DELIVERED'?'Owner confirmed order delivery':data.status==='CANCELLED'?'OWNER_REJECTED: '+(data.reason.trim()||'No reason supplied'):'Owner confirmed pending order'):data.reason;await changeOrderStatus(getDb(),id,data.orderId,data.status,reason,deliveryFrom??(decision?'PENDING':undefined));});}
export async function reservationAction(_state:ActionState,form:FormData) {return run(async id=>{await extendReservation(getDb(),id,String(form.get('orderId')),Number(form.get('hours')),String(form.get('reason')));});}
export async function settingsAction(_state:ActionState,form:FormData) {return run(async id=>{const data=z.object({deliveryCharge:z.string().regex(/^\d{1,10}(\.\d{1,2})?$/),deliveryRegions:z.string().max(3000),reservationHours:z.coerce.number().int().min(1).max(168)}).parse(fields(form));const regions=data.deliveryRegions.split('\n').map(c=>c.trim()).filter(Boolean);if(!regions.length||regions.some(c=>c.length>80))throw new Error('INVALID_INPUT');await serializable(getDb(),async tx=>{await assertOwner(tx,id);const row={deliveryCharge:data.deliveryCharge,deliveryRegions:regions,reservationHours:data.reservationHours,orderingEnabled:checked(form,'orderingEnabled'),ownerEmailAlerts:checked(form,'ownerEmailAlerts')};await tx.storeSettings.upsert({where:{id:'store'},create:row,update:row});await audit(tx,id,'SETTINGS_UPDATED','StoreSettings','store');});});}
export async function imageAction(_state:ActionState,form:FormData) {return run(async id=>{
  const data=z.object({productId:z.string().min(1),variantId:z.string().default(''),packagingWeightKg:z.preprocess(v=>v===''||v===undefined?null:Number(v),z.union([z.literal(25),z.literal(50)]).nullable()),imageId:z.string(),altEn:z.string().trim().min(1).max(200),altUr:z.string().trim().min(1).max(200),sortOrder:z.coerce.number().int().min(0).max(10000)}).parse(fields(form));
  const db=getDb();const product=await db.product.findUniqueOrThrow({where:{id:data.productId}});const selectedVariant=data.variantId?await db.productVariant.findFirst({where:{id:data.variantId,productId:product.id}}):null;if(data.variantId&&!selectedVariant)throw new Error('INVALID_INPUT');if(selectedVariant&&data.packagingWeightKg&&selectedVariant.weightKg!==data.packagingWeightKg)throw new Error('INVALID_INPUT');const weight=data.packagingWeightKg??selectedVariant?.weightKg??null;const variant=weight?await db.productVariant.findFirst({where:{productId:product.id,weightKg:weight}}):null;
  const file=form.get('file');const upload=file instanceof File&&file.size?await storeImage(db,file,'PRODUCT'):null;
  return serializable(db,async tx=>{await assertOwner(tx,id);const existing=data.imageId?await tx.productImage.findFirst({where:{id:data.imageId,productId:product.id}}):null;if(data.imageId&&(!existing||existing.archivedAt||existing.packagingWeightKg!==weight))throw new Error('INVALID_INPUT');if(!upload&&!existing)throw new Error('INVALID_UPLOAD');if(checked(form,'isPrimary'))await tx.productImage.updateMany({where:{productId:product.id,packagingWeightKg:weight,isPrimary:true,archivedAt:null},data:{isPrimary:false}});
    const values={variantId:variant?.id||null,packagingWeightKg:weight,altEn:data.altEn,altUr:data.altUr,sortOrder:data.sortOrder,isPrimary:checked(form,'isPrimary'),isIllustrative:checked(form,'isIllustrative'),...(upload?{url:upload.publicUrl!,key:upload.key}:{})};
    const saved=existing?await tx.productImage.update({where:{id:existing.id},data:values}):await tx.productImage.create({data:{...values,productId:product.id,url:upload!.publicUrl!,key:upload!.key}});
    await audit(tx,id,'PRODUCT_IMAGE_SAVED','Product',product.id);return saved.id;
  });
});}
export async function removeImageAction(_state:ActionState,form:FormData) {return run(async id=>{await serializable(getDb(),async tx=>{await assertOwner(tx,id);const image=await tx.productImage.findUniqueOrThrow({where:{id:String(form.get('imageId'))}});if(image.archivedAt)return;await tx.productImage.update({where:{id:image.id},data:{archivedAt:new Date(),isPrimary:false}});await audit(tx,id,'PRODUCT_IMAGE_REMOVED','Product',image.productId);});});}
export async function notificationsAction(_state:ActionState,form:FormData) {return run(async id=>{await serializable(getDb(),async tx=>{await assertOwner(tx,id);const notificationId=String(form.get('notificationId')||'');await tx.notification.updateMany({where:{audience:'OWNER',readAt:null,...(notificationId?{id:notificationId}:{})},data:{readAt:new Date()}});await audit(tx,id,'NOTIFICATIONS_READ','Notification',notificationId||'all');});});}
export async function jobsAction() {return run(async id=>{await expireReservations(getDb());await processEmailOutbox(getDb());await serializable(getDb(),async tx=>{await assertOwner(tx,id);await audit(tx,id,'MAINTENANCE_RUN','StoreSettings','store');});});}

export async function imagePrimaryAction(_state:ActionState,form:FormData){return run(async id=>{await serializable(getDb(),async tx=>{await assertOwner(tx,id);const image=await tx.productImage.findUniqueOrThrow({where:{id:String(form.get('imageId'))}});if(image.archivedAt)throw new Error('INVALID_INPUT');await tx.productImage.updateMany({where:{productId:image.productId,packagingWeightKg:image.packagingWeightKg,archivedAt:null},data:{isPrimary:false}});await tx.productImage.update({where:{id:image.id},data:{isPrimary:true}});await audit(tx,id,'PRODUCT_IMAGE_PRIMARY','Product',image.productId);});});}
export async function imageOrderAction(_state:ActionState,form:FormData){return run(async id=>{await serializable(getDb(),async tx=>{await assertOwner(tx,id);const image=await tx.productImage.findUniqueOrThrow({where:{id:String(form.get('imageId'))}});if(image.archivedAt)throw new Error('INVALID_INPUT');const direction=z.enum(['up','down']).parse(form.get('direction'));const rows=await tx.productImage.findMany({where:{productId:image.productId,packagingWeightKg:image.packagingWeightKg,archivedAt:null},orderBy:[{sortOrder:'asc'},{id:'asc'}]});const index=rows.findIndex(i=>i.id===image.id),target=index+(direction==='up'?-1:1);if(target<0||target>=rows.length)return;[rows[index],rows[target]]=[rows[target],rows[index]];for(const [sortOrder,row] of rows.entries())await tx.productImage.update({where:{id:row.id},data:{sortOrder}});await audit(tx,id,'PRODUCT_IMAGE_REORDERED','Product',image.productId);});});}
