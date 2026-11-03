'use client';
import {useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
type ProductOption={id:string;nameEn:string;nameUr:string;variants:{id:string;weightKg:number}[]};
export function DiscountTargets({products,productId,variantId}:{products:ProductOption[];productId?:string;variantId?:string|null}) {
  const t=useTranslations('Admin'),locale=useLocale();
  const [selected,setSelected]=useState(productId||products[0]?.id||''),[variant,setVariant]=useState(variantId||'');
  const product=products.find(p=>p.id===selected);
  return <><label className="field"><span>{t('product')}</span><select aria-label={t('product')} name="productId" value={selected} required onChange={event=>{setSelected(event.target.value);setVariant('');}}>{products.map(p=><option key={p.id} value={p.id}>{locale==='ur'?p.nameUr:p.nameEn}</option>)}</select></label><label className="field"><span>{t('discountPackaging')}</span><select aria-label={t('discountPackaging')} name="variantId" value={variant} onChange={event=>setVariant(event.target.value)}><option value="">{t('allPackaging')}</option>{product?.variants.map(v=><option key={v.id} value={v.id}>{v.weightKg} {t('kgBag')}</option>)}</select></label></>;
}
