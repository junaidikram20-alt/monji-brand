import type {PrismaClient} from '@/generated/prisma/client';
import {approvedRiceVarieties} from '@/lib/approved-products';
import {scanLocalProductImages} from '@/lib/product-image-files';
import {ensureBagVariants} from './product-variants';
import {serializable,assertOwner} from './transaction';
export async function importApprovedProducts(db:PrismaClient,adminId:string){
  return serializable(db,async tx=>{
    await assertOwner(tx,adminId);
    const localImages=await scanLocalProductImages();
    const summary={created:[] as string[],preserved:[] as string[],conflicts:[] as string[]};
    const identities=new Map<string,{id:string;slug:string}[]>();
    const links=new Map<string,string[]>();
    for(const item of approvedRiceVarieties){
      const known=await tx.auditLog.findMany({where:{entity:'Product',action:{in:['INITIAL_PRODUCT_IMPORTED','INITIAL_PRODUCT_LINKED']},metadata:{path:['approvedSlug'],equals:item.slug}},select:{entityId:true}});
      links.set(item.slug,known.map(row=>row.entityId));
      const matches=await tx.product.findMany({where:{OR:[{id:{in:links.get(item.slug)!}},{slug:item.slug},{nameEn:{equals:item.nameEn,mode:'insensitive'}},{nameUr:item.nameUr}]},select:{id:true,slug:true}});
      identities.set(item.slug,matches);if(matches.length>1)summary.conflicts.push(item.slug);
    }
    if(summary.conflicts.length)return summary;
    for(const [sortOrder,item] of approvedRiceVarieties.entries()){
      const existing=identities.get(item.slug)![0];
      if(existing){
        await ensureBagVariants(tx,existing.id);summary.preserved.push(item.slug);
        if(!links.get(item.slug)!.includes(existing.id))await tx.auditLog.create({data:{adminId,action:'INITIAL_PRODUCT_LINKED',entity:'Product',entityId:existing.id,metadata:{approvedSlug:item.slug}}});
        continue;
      }
      const category=await tx.category.upsert({where:{slug:item.slug},update:{},create:{slug:item.slug,nameEn:item.nameEn,nameUr:item.nameUr,sortOrder}});
      const images=localImages[item.slug]||[];
      const product=await tx.product.create({data:{slug:item.slug,nameEn:item.nameEn,nameUr:item.nameUr,categoryId:category.id,descriptionEn:'',descriptionUr:'',isActive:false,images:{create:(images.length?images:[{url:item.illustration,altEn:`${item.nameEn} illustrative rice image`,altUr:`${item.nameUr} — چاول کی نمائشی تصویر`,weightKg:null}]).map((image,index)=>({url:image.url,key:`initial-catalog:${item.slug}:${index}`,altEn:image.altEn,altUr:image.altUr,packagingWeightKg:image.weightKg??null,isIllustrative:true,isPrimary:index===0,sortOrder:index}))}},select:{id:true}});
      await ensureBagVariants(tx,product.id);await tx.auditLog.create({data:{adminId,action:'INITIAL_PRODUCT_IMPORTED',entity:'Product',entityId:product.id,metadata:{approvedSlug:item.slug}}});summary.created.push(item.slug);
    }
    return summary;
  });
}
