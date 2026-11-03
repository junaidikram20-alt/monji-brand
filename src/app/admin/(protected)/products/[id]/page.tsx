import {notFound} from 'next/navigation';
import {randomUUID} from 'node:crypto';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {safeImage} from '@/lib/catalog';
import {SimpleProductEditor} from '@/components/admin/simple-product-editor';
export default async function EditProduct({params}:{params:Promise<{id:string}>}){
  const {t,locale}=await adminContext(),{id}=await params,db=getDb();
  const [p,categories]=await Promise.all([db.product.findUnique({where:{id},include:{variants:true,images:{where:{archivedAt:null},orderBy:[{isPrimary:'desc'},{sortOrder:'asc'}]}}}),db.category.findMany({where:{archivedAt:null},select:{id:true,nameEn:true,nameUr:true}})]);
  if(!p)notFound();
  return <div className="simple-editor"><h1>{t.editProduct}</h1><section className="admin-card"><SimpleProductEditor key={locale} initialKey={randomUUID()} categories={categories} product={{id:p.id,nameEn:p.nameEn,nameUr:p.nameUr,descriptionEn:p.descriptionEn,descriptionUr:p.descriptionUr,isActive:p.isActive,categoryId:p.categoryId,archived:!!p.archivedAt,image:p.images[0]?safeImage(p.images[0].url):null,price25:p.variants.find(v=>v.weightKg===25)?.price?.toFixed(2)||'',price50:p.variants.find(v=>v.weightKg===50)?.price?.toFixed(2)||''}}/></section></div>;
}
