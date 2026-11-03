'use client';
import {useState} from 'react';
import {Check,Plus} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {useCart} from '@/lib/cart';
export function CardAdd({variantId,stock,productId,imageUrl,weight}:{variantId:string;stock:number;productId:string;imageUrl:string;weight:number}){
  const t=useTranslations('Store'),cart=useCart(),[result,setResult]=useState<'added'|'addFailed'|null>(null);
  return <div className="card-quick-add"><button type="button" className="button button-outline" onClick={()=>setResult(cart.add(variantId,1,stock,{productId,imageUrl})?'added':'addFailed')}>{result==='added'?<Check size={16} aria-hidden/>:<Plus size={16} aria-hidden/>}{t('quickAdd',{weight})}</button><span role="status" aria-live="polite">{result&&t(result)}</span></div>;
}
