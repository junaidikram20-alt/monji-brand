import {createHash} from 'node:crypto';
import type {PrismaClient} from '@/generated/prisma/client';
import {simpleProductInput} from '@/lib/simple-product';
import {serializable,assertOwner,audit} from './transaction';
import {ensureBagVariants} from './product-variants';
const digest=(value:unknown)=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export async function saveSimpleProduct(db:PrismaClient,owner:string,raw:unknown){
  const data=simpleProductInput.parse(raw),newId='rice-'+digest([owner,data.idempotencyKey]).slice(0,32),requestHash=digest({...data,uploadId:undefined});
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);
    const receipt=await tx.auditLog.findFirst({where:{adminId:owner,action:'SIMPLE_PRODUCT_SAVED',entityId:data.id||newId,metadata:{path:['key'],equals:data.idempotencyKey}}});
    if(receipt){if((receipt.metadata as {hash?:string}).hash!==requestHash)throw new Error('INVALID_INPUT');return tx.product.findUniqueOrThrow({where:{id:data.id||newId}});}
    const current=data.id?await tx.product.findUniqueOrThrow({where:{id:data.id},include:{images:{where:{archivedAt:null}}}}):null;
    const nameEn=data.locale==='en'?data.name:data.otherName||current?.nameEn||data.name,nameUr=data.locale==='ur'?data.name:data.otherName||current?.nameUr||data.name;
    const descriptionEn=data.locale==='en'?data.description:data.otherDescription||current?.descriptionEn||data.description,descriptionUr=data.locale==='ur'?data.description:data.otherDescription||current?.descriptionUr||data.description;
    let categoryId=data.categoryId||current?.categoryId;
    if(!categoryId){let category=await tx.category.findFirst({where:{archivedAt:null,isActive:true,OR:[{nameEn:{equals:nameEn,mode:'insensitive'}},{nameUr:{equals:nameUr,mode:'insensitive'}}]}});if(!category)category=await tx.category.create({data:{slug:'rice-'+digest(nameEn).slice(0,24),nameEn,nameUr,isActive:true}});categoryId=category.id;}
    const category=await tx.category.findUniqueOrThrow({where:{id:categoryId}});if(data.published&&(!category.isActive||category.archivedAt))throw new Error('CATEGORY_UNAVAILABLE');
    const upload=data.uploadId?await tx.storedUpload.findUniqueOrThrow({where:{id:data.uploadId}}):null;
    if(upload&&(upload.scope!=='PRODUCT'||!upload.publicUrl))throw new Error('INVALID_UPLOAD');
    if(!upload&&!current?.images.length)throw new Error('INVALID_UPLOAD');
    const values={nameEn,nameUr,descriptionEn,descriptionUr,categoryId,isActive:data.published};
    const product=current?await tx.product.update({where:{id:current.id},data:values}):await tx.product.create({data:{id:newId,slug:nameEn.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,65)+'-'+newId.slice(-8),...values}});
    if(current?.archivedAt)throw new Error('INVALID_TRANSITION');
    await ensureBagVariants(tx,product.id);
    for(const weightKg of [25,50])await tx.productVariant.update({where:{productId_weightKg:{productId:product.id,weightKg}},data:{price:weightKg===25?data.price25:data.price50,isActive:true}});
    if(upload){await tx.productImage.updateMany({where:{productId:product.id,archivedAt:null},data:{archivedAt:new Date(),isPrimary:false}});await tx.productImage.create({data:{productId:product.id,url:upload.publicUrl!,key:upload.key,altEn:nameEn,altUr:nameUr,isIllustrative:false,isPrimary:true}});}
    await tx.auditLog.create({data:{adminId:owner,action:'SIMPLE_PRODUCT_SAVED',entity:'Product',entityId:product.id,metadata:{key:data.idempotencyKey,hash:requestHash}}});return product;
  });
}
export async function archiveSimpleProduct(db:PrismaClient,owner:string,id:string){return serializable(db,async tx=>{await assertOwner(tx,owner);const current=await tx.product.findUniqueOrThrow({where:{id}});if(current.archivedAt)return current;const product=await tx.product.update({where:{id},data:{archivedAt:new Date(),isActive:false}});await audit(tx,owner,'PRODUCT_ARCHIVED','Product',id);return product;});}
