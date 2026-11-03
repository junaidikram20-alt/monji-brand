import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {AdminForm} from '@/components/admin/form';
import {Input,Check} from '@/components/admin/fields';
import {categoryAction} from '../../actions';
export default async function Categories() {const {t}=await adminContext();const categories=await getDb().category.findMany({orderBy:{sortOrder:'asc'}});return <><h1>{t.categories}</h1>{[null,...categories].map((c,i)=><section className="admin-card" key={c?.id||'new'}><h2>{c?.nameEn||t.newCategory}</h2><AdminForm action={categoryAction}><input type="hidden" name="id" value={c?.id||''}/><div className="admin-grid"><Input name="nameEn" label={t.nameEn} value={c?.nameEn}/><Input name="nameUr" label={t.nameUr} value={c?.nameUr}/><Input name="slug" label={t.slug} value={c?.slug}/><Input name="sortOrder" label={t.sortOrder} value={c?.sortOrder??i} type="number" min={0}/></div><Check name="isActive" label={t.active} value={c?.isActive??true}/><Check name="archived" label={t.archived} value={!!c?.archivedAt}/></AdminForm></section>)}</>;}
