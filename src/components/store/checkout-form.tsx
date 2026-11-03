'use client';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {customerSchema,type CustomerInput} from '@/lib/validation';
import {useCart} from '@/lib/cart';
import {summarizeOfflineRequest} from '@/lib/cart-totals';
import {canRequestOffline,localized,type Catalog} from '@/lib/store-types';
import {money,fromMinor} from '@/lib/money';
import {quantityLimit} from '@/lib/pricing';
import {initializeCheckout,submitOrder} from '@/app/actions/checkout';
import {Link,useRouter} from '@/i18n/navigation';
export function CheckoutForm({catalog,initialVariant,initialQuantity=1}:{catalog:Catalog;initialVariant?:string;initialQuantity?:number}){
  const t=useTranslations('Store'),locale=useLocale(),cart=useCart(),router=useRouter(),[sessionReady,setSessionReady]=useState(false),[error,setError]=useState(''),submitting=useRef(false),key=useRef<string|null>(null);
  const initial=catalog.products.find(p=>p.variants.some(v=>v.id===initialVariant));
  const [productId,setProduct]=useState(initial?.id||catalog.products[0]?.id||''),[weight,setWeight]=useState(initial?.variants.find(v=>v.id===initialVariant)?.weightKg||25),[quantity,setQuantity]=useState(String(initialQuantity));
  const direct=!!initialVariant||!cart.items.length,product=catalog.products.find(p=>p.id===productId),variant=product?.variants.find(v=>v.weightKg===weight);
  const items=direct&&variant?[{variantId:variant.id,productId:product!.id,quantity:Number(quantity)}]:direct?[]:cart.items;
  const summary=summarizeOfflineRequest(items,catalog.products,catalog.settings),ready=summary.valid&&canRequestOffline(catalog.settings)&&sessionReady;
  const {register,handleSubmit,formState:{errors,isSubmitting}}=useForm<CustomerInput>({resolver:zodResolver(customerSchema),defaultValues:{customerName:'',phone:'',city:'',deliveryAddress:'',areaLandmark:'',note:'',addressReviewed:true}});
  useEffect(()=>{let active=true;initializeCheckout().then(()=>{if(active)setSessionReady(true);}).catch(()=>setError('TRY_AGAIN'));return()=>{active=false;};},[]);
  async function send(data:CustomerInput){
    if(!ready||submitting.current||summary.total===null)return;
    submitting.current=true;setError('');
    // Reserve a window while the customer gesture is active, before awaiting the server.
    let chat:Window|null=null;try{chat=window.open('about:blank','_blank');if(chat)chat.opener=null;}catch{/* The receipt keeps a normal reopen link when popups are unavailable. */}
    try{
      try{key.current||=sessionStorage.getItem('monji-checkout-key');}catch{}
      key.current||=crypto.randomUUID();try{sessionStorage.setItem('monji-checkout-key',key.current);}catch{}
      const result=await submitOrder({...data,addressReviewed:true,items,paymentMethod:'ARRANGED',acceptedTotal:summary.total,idempotencyKey:key.current},locale);
      if(result.ok){
        try{if(chat&&!chat.closed)chat.location.replace(result.whatsappUrl);}catch{/* The saved receipt remains available if the browser blocks navigation. */}
        if(!direct)cart.clear();try{sessionStorage.removeItem('monji-checkout-key');}catch{}
        router.push(`/order/${result.reference}`);
      }else{chat?.close();setError(result.error);if(['STOCK_CHANGED','PRICE_CHANGED','UNAVAILABLE'].includes(result.error))router.refresh();}
    }catch{chat?.close();setError('TRY_AGAIN');}finally{submitting.current=false;}
  }
  function fieldError(name:keyof CustomerInput){const message=errors[name]?.message;return message?<p className="field-error" role="alert">{t(message)}</p>:null;}
  const limit=variant?quantityLimit(variant.stockBags,variant.purchaseLimit):0;
  return <form className="checkout-form simple-order-form" noValidate onSubmit={event=>{void handleSubmit(send)(event);}} data-testid="simple-order-request"><fieldset disabled={!sessionReady||isSubmitting}>
    {(['customerName','phone'] as const).map(name=><label className="field" key={name}><span>{t(name)}</span><input aria-label={t(name)} type={name==='phone'?'tel':'text'} {...register(name)} autoComplete={name==='phone'?'tel':'name'} required/>{fieldError(name)}</label>)}
    <label className="field"><span>{t('city')}</span>{catalog.settings.deliveryRegions.length?<select aria-label={t('city')} {...register('city')} required><option value="">{t('chooseCity')}</option>{catalog.settings.deliveryRegions.map(city=><option key={city} value={city}>{city}</option>)}</select>:<input aria-label={t('city')} {...register('city')} autoComplete="address-level2" required/>}{fieldError('city')}</label>
    <label className="field"><span>{t('deliveryAddress')}</span><textarea aria-label={t('deliveryAddress')} {...register('deliveryAddress')} required/>{fieldError('deliveryAddress')}</label>
    {direct?<><label className="field"><span>{t('riceProduct')}</span><select aria-label={t('riceProduct')} value={productId} onChange={e=>setProduct(e.target.value)}>{catalog.products.map(p=><option key={p.id} value={p.id}>{localized(p,locale)}</option>)}</select></label><label className="field"><span>{t('packSize')}</span><select aria-label={t('packSize')} value={weight} onChange={e=>setWeight(Number(e.target.value))}>{[25,50].map(w=><option key={w} value={w}>{t('weight',{weight:w})}</option>)}</select></label><label className="field"><span>{t('quantity')}</span><input aria-label={t('quantity')} type="number" min="1" max={limit} step="1" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label><p>{t('stockBags',{count:limit})}</p><p>{t('pricePerBag')}: {variant?.price&&money(variant.price,locale)}</p></>:summary.lines.map(line=><section key={line.variantId} className="simple-order-line"><p>{line.product&&localized(line.product,locale)} · {line.variant&&t('weight',{weight:line.variant.weightKg})}</p><p>{t('pricePerBag')}: {line.variant?.price&&money(line.variant.price,locale)} · {t('total')}: {money(fromMinor(line.amount),locale)}</p><label className="field"><span>{t('quantity')}</span><input aria-label={t('quantity')} type="number" min="1" max={line.variant?.stockBags||0} step="1" value={line.quantity} onChange={e=>{if(!cart.update(line.variantId,Number(e.target.value),line.variant?.stockBags||0))setError('STOCK_CHANGED');}}/></label></section>)}
    {!summary.valid&&<p role="alert" className="notice">{t('stockChanged')}</p>}{!canRequestOffline(catalog.settings)&&<p className="notice">{t('orderingUnavailable')}</p>}
    <div className="summary-row"><span>{t('subtotal')}</span><span>{money(summary.subtotal,locale)}</span></div>{summary.discount!=='0.00'&&<div className="summary-row"><span>{t('discountAmount')}</span><span>−{money(summary.discount,locale)}</span></div>}<div className="summary-row"><span>{t('delivery')}</span><span>{summary.shipping===null?t('deliveryArranged'):money(summary.shipping,locale)}</span></div><div className="summary-row summary-total" data-testid="order-request-total"><strong>{t(summary.deliveryPending?'riceTotal':'total')}</strong><strong>{summary.total===null?'—':money(summary.total,locale)}</strong></div>
    <p className="purchase-note">{t('whatsappCheckoutNote')}</p><button className="button" disabled={!ready||isSubmitting}>{t(isSubmitting?'submitting':'placeOrderWhatsApp')}</button>
  </fieldset>{error&&<p role="alert" className="notice">{t(error)}</p>}<Link href="/shop">{t('continueShopping')}</Link></form>;
}
