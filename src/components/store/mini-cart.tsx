'use client';
import {useEffect,useState} from 'react';
import {useTranslations} from 'next-intl';
import type {Catalog} from '@/lib/store-types';
import {useCart} from '@/lib/cart';
import {CartView,EmptyCart} from './cart-view';
import {ShoppingLoading} from './shopping-dialog';
type State={status:'loading'}|{status:'error'}|{status:'ready';catalog:Catalog};
export function MiniCart(){
  const cart=useCart();
  return cart.items.length?<LoadedCart/>:<EmptyCart preview/>;
}
function LoadedCart(){
  const t=useTranslations('Store'),[attempt,setAttempt]=useState(0),[state,setState]=useState<State>({status:'loading'});
  useEffect(()=>{
    const controller=new AbortController();
    fetch('/api/storefront/catalog',{cache:'no-store',signal:controller.signal}).then(async response=>{if(!response.ok)throw Error('CATALOG_UNAVAILABLE');return await response.json() as Catalog;}).then(catalog=>{if(!controller.signal.aborted)setState(catalog.connected?{status:'ready',catalog}:{status:'error'});}).catch(()=>{if(!controller.signal.aborted)setState({status:'error'});});
    return()=>controller.abort();
  },[attempt]);
  if(state.status==='loading')return <ShoppingLoading/>;
  if(state.status==='error')return <div className="shopping-retry"><ShoppingLoading failed/><button type="button" className="button button-outline" onClick={()=>{setState({status:'loading'});setAttempt(value=>value+1);}}>{t('retryShopping')}</button></div>;
  return <CartView catalog={state.catalog} preview/>;
}
