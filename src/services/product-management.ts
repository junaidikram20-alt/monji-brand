import type {PrismaClient} from '@/generated/prisma/client';
import {productListWhere} from '@/lib/product-management';
import {serializable,assertOwner} from './transaction';
export async function listOwnerProducts(db:PrismaClient,owner:string,raw:unknown){
  const {where,filters}=productListWhere(raw);
  return serializable(db,async tx=>{
    await assertOwner(tx,owner);
    const total=await tx.product.count({where});
    const products=await tx.product.findMany({where,include:{category:true,variants:{orderBy:{weightKg:'asc'}},images:{where:{archivedAt:null},orderBy:[{isPrimary:'desc'},{sortOrder:'asc'}],take:1}},orderBy:[{createdAt:'desc'},{id:'desc'}],skip:(filters.page-1)*50,take:50});
    return {products,total,page:filters.page,hasMore:filters.page*50<total};
  });
}
