'use client';
import {useState} from 'react';
import dynamic from 'next/dynamic';
import {ShoppingBag} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Link} from '@/i18n/navigation';
import {ShoppingDialog,ShoppingLoading} from './shopping-dialog';
const MiniCart=dynamic(()=>import('./mini-cart').then(module=>module.MiniCart),{ssr:false,loading:({error})=><ShoppingLoading failed={!!error}/>});
export function CartPreview({count}:{count:number}){
  const t=useTranslations('Store'),[open,setOpen]=useState(false);
  return <><Link href="/cart" prefetch={false} className="cart-link" aria-label={t('cartCount',{count})} aria-haspopup="dialog" aria-expanded={open} onClick={event=>{if(event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();setOpen(true);}}><ShoppingBag size={20} strokeWidth={1.5} aria-hidden/><span className="cart-count" key={count}>{count}</span></Link>
    {open&&<ShoppingDialog title={t('miniCartTitle')} kind="cart-drawer" onClose={()=>setOpen(false)}><Link className="text-link shopping-full-link" href="/cart">{t('viewCart')}</Link><MiniCart/></ShoppingDialog>}
  </>;
}
