'use client';
import {useEffect,useId,useRef,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {useTranslations} from 'next-intl';
import {X} from 'lucide-react';

export function ShoppingDialog({title,kind,onClose,children}:{title:string;kind:'quick-view'|'cart-drawer';onClose:()=>void;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null),titleId=useId(),t=useTranslations('Store');
  useEffect(()=>{
    const modal=dialog.current!,previous=document.activeElement as HTMLElement|null,overflow=document.body.style.overflow;
    modal.showModal();document.body.style.overflow='hidden';
    return()=>{modal.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
  },[]);
  return createPortal(<dialog ref={dialog} className={`shopping-dialog ${kind}`} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>{if(event.target===event.currentTarget)onClose();}} onClickCapture={event=>{if(!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey&&(event.target as Element).closest('a[href]'))onClose();}}>
    <section className="shopping-panel"><header className="shopping-dialog-heading"><h2 id={titleId}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label={t('closeShopping')}><X size={21} aria-hidden/></button></header><div className="shopping-dialog-body">{children}</div></section>
  </dialog>,document.querySelector('.storefront')||document.body);
}

export function ShoppingLoading({failed=false}:{failed?:boolean}){
  const t=useTranslations('Store');
  return <div className="shopping-loading" role={failed?'alert':'status'}>{!failed&&<span className="shopping-spinner" aria-hidden/>}<p>{t(failed?'shoppingLoadError':'loadingShopping')}</p></div>;
}
