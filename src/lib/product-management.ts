import {z} from 'zod';
import type {Prisma} from '@/generated/prisma/client';
export const productFilters=z.object({q:z.string().trim().max(100).optional(),categoryId:z.string().max(128).optional(),status:z.enum(['','all','published','hidden','archived']).optional(),weight:z.enum(['','25','50']).optional(),page:z.coerce.number().int().min(1).max(100000).default(1)});
export function productListWhere(raw:unknown){
  const filters=productFilters.parse(raw);
  const where:Prisma.ProductWhereInput={...(filters.q?{OR:[{nameEn:{contains:filters.q,mode:'insensitive'}},{nameUr:{contains:filters.q,mode:'insensitive'}},{slug:{contains:filters.q,mode:'insensitive'}}]}:{}),...(filters.categoryId?{categoryId:filters.categoryId}:{}),...(filters.weight?{variants:{some:{weightKg:Number(filters.weight)}}}:{}),...(filters.status==='archived'?{archivedAt:{not:null}}:filters.status==='published'?{archivedAt:null,isActive:true}:filters.status==='hidden'?{archivedAt:null,isActive:false}:{})};
  return {where,filters};
}
