'use client';
import {useState} from 'react';
import dynamic from 'next/dynamic';
import {Eye} from 'lucide-react';
import {useLocale,useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {localized,type Product} from '@/lib/store-types';
import {ShoppingDialog,ShoppingLoading} from './shopping-dialog';
const Preview=dynamic(()=>import('./product-detail').then(module=>module.ProductDetail),{ssr:false,loading:({error})=><ShoppingLoading failed={!!error}/>});
export function QuickView({product,weightKg}:{product:Product;weightKg?:number}){
  const t=useTranslations('Store'),locale=useLocale(),[open,setOpen]=useState(false);
  return <><button type="button" className="quick-view-trigger" aria-haspopup="dialog" aria-expanded={open} aria-label={t('quickViewFor',{name:localized(product,locale)})} onClick={()=>setOpen(true)}><Eye size={18} aria-hidden/><span>{t('quickView')}</span></button>
    {open&&<ShoppingDialog kind="quick-view" title={t('quickView')} onClose={()=>setOpen(false)}><Link className="text-link shopping-full-link" href={`/products/${product.slug}`} prefetch={false}>{t('productDetails')}</Link><Preview product={product} category={t('riceProduct')} compact initialWeightKg={weightKg}/></ShoppingDialog>}
  </>;
}
