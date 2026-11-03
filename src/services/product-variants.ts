import type {Prisma} from '@/generated/prisma/client';
export async function ensureBagVariants(tx:Prisma.TransactionClient,productId:string){
  for(const weightKg of [25,50]){
    const variant=await tx.productVariant.upsert({where:{productId_weightKg:{productId,weightKg}},update:{},create:{productId,weightKg,sku:`MB-${productId}-${weightKg}`,price:null,isActive:false}});
    await tx.productImage.updateMany({where:{productId,packagingWeightKg:weightKg,variantId:null},data:{variantId:variant.id}});
  }
}
