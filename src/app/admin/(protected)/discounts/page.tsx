import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {AdminForm} from '@/components/admin/form';
import {Input,Check} from '@/components/admin/fields';
import {discountAction} from '../../actions';
import {DiscountTargets} from '@/components/admin/discount-targets';
export default async function Discounts() {
  const {t,locale}=await adminContext();
  const [discounts,products]=await Promise.all([getDb().discount.findMany({orderBy:{createdAt:'desc'}}),getDb().product.findMany({include:{variants:{orderBy:{weightKg:'asc'}}},orderBy:{nameEn:'asc'}})]);
  return <><h1>{t.discounts}</h1><p className="notice">{t.discountPolicy}</p>{[null,...discounts].map(d=><section className="admin-card" key={d?.id||'new'}><h2>{d?(locale==='ur'?d.nameUr:d.nameEn):t.newDiscount}</h2><AdminForm action={discountAction}><input type="hidden" name="id" value={d?.id||''}/><Input name="nameEn" label={t.nameEn} value={d?.nameEn}/><Input name="nameUr" label={t.nameUr} value={d?.nameUr}/><DiscountTargets products={products.map(p=>({id:p.id,nameEn:p.nameEn,nameUr:p.nameUr,variants:p.variants.map(v=>({id:v.id,weightKg:v.weightKg}))}))} productId={d?.productId} variantId={d?.variantId}/><p className="purchase-note">{t.discountPackagingHelp}</p><label className="field"><span>{t.discountType}</span><select aria-label={t.discountType} name="type" defaultValue={d?.type||'PERCENTAGE'}><option value="PERCENTAGE">{t.percentageDiscount}</option><option value="FIXED">{t.fixedDiscount}</option></select></label><Input name="value" label={t.discountValue} value={d?.value.toFixed(2)} type="number" min={0.01} step="0.01"/><Input name="startsAt" label={t.discountStart} type="datetime-local" required={false} value={d?.startsAt?.toISOString().slice(0,16)}/><Input name="endsAt" label={t.discountEnd} type="datetime-local" required={false} value={d?.endsAt?.toISOString().slice(0,16)}/><Check name="enabled" label={t.discountEnabled} value={d?.enabled??false}/></AdminForm></section>)}</>;
}
