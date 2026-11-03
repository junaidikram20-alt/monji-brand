import {randomUUID} from 'node:crypto';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {SimpleProductEditor} from '@/components/admin/simple-product-editor';
export default async function NewProduct(){const {t,locale}=await adminContext(),categories=await getDb().category.findMany({where:{isActive:true,archivedAt:null},select:{id:true,nameEn:true,nameUr:true}});return <div className="simple-editor"><h1>{t.addNewProduct}</h1><section className="admin-card"><SimpleProductEditor key={locale} categories={categories} initialKey={randomUUID()}/></section></div>;}
