'use client';
import {quantityLimit} from '@/lib/pricing';
import {Price} from './price';
import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ShoppingBag} from 'lucide-react';
import {useCart} from '@/lib/cart';
import {summarizeOfflineRequest} from '@/lib/cart-totals';
import {canRequestOffline, localized, type Catalog} from '@/lib/store-types';
import {fromMinor,money, isPriced} from '@/lib/money';
import {Link} from '@/i18n/navigation';
import {Quantity} from './quantity';
import {RiceImage} from './rice-image';
import {galleryForWeight} from '@/lib/product-images';
export function CartView({catalog,preview=false}: {catalog: Catalog;preview?:boolean}) {
  const t = useTranslations('Store'); const locale = useLocale(); const cart = useCart(); const [error, setError] = useState(false); const summary = summarizeOfflineRequest(cart.items, catalog.products, catalog.settings);
  const ready = summary.valid && canRequestOffline(catalog.settings);
  if (!cart.items.length) return <EmptyCart preview={preview}/>;
  return <div className="cart-layout"><div>{summary.lines.map(line => <article className="cart-line" key={line.variantId}><div className="cart-line-image"><RiceImage src={line.product && line.variant ? (galleryForWeight(line.product,line.variant.weightKg).find(i=>i.url===line.imageUrl)||galleryForWeight(line.product,line.variant.weightKg)[0]).url : '/images/rice-hero.png'} alt="" sizes="80px"/></div><div><h2>{line.product ? <Link href={`/products/${line.product.slug}`} prefetch={preview?false:undefined}>{localized(line.product, locale)}</Link> : t('itemUnavailable')}</h2>
    {line.variant && line.product && <><label className="sr-only" htmlFor={`size-${line.variantId}`}>{t('packSize')}</label><select id={`size-${line.variantId}`} value={line.variantId} onChange={e => {const v = line.product!.variants.find(v => v.id === e.target.value)!; setError(!cart.replace(line.variantId, v.id, quantityLimit(v.stockBags,v.purchaseLimit),{productId:line.product!.id,imageUrl:galleryForWeight(line.product!,v.weightKg)[0].url}));}}>{line.product.variants.map(v => <option key={v.id} value={v.id} disabled={!v.isActive || v.stockBags < 1 || !isPriced(v.price)}>{t('weight', {weight: v.weightKg})}</option>)}</select><div><Quantity id={`quantity-${line.variantId}`} value={line.quantity} max={quantityLimit(line.variant.stockBags,line.variant.purchaseLimit)} onChange={n => setError(!cart.update(line.variantId, n,quantityLimit(line.variant!.stockBags,line.variant!.purchaseLimit)))}/></div><p className="mt-2">{t('totalWeight', {weight: line.quantity * line.variant.weightKg})}</p></>}
    {!line.valid && <p className="field-error">{line.variant&&line.quantity>line.variant.stockBags?t('quantityShortage',{available:line.variant.stockBags}):t(line.variant ? 'stockChanged' : 'itemUnavailable')}</p>}</div><div className="line-aside"><span>{line.variant&&isPriced(line.variant.price) ? <><span>{money(line.variant.price,locale)} {"\u00d7"} {line.quantity}</span><br/><Price original={fromMinor(line.originalAmount)} discount={fromMinor(line.discount)} final={fromMinor(line.amount)}/></> : "\u2014"}</span><button className="remove-button" onClick={() => setError(!cart.remove(line.variantId))}>{t('remove')}</button></div></article>)}{error && <p role="alert" className="notice">{t('cartStorageError')}</p>}<Link className="text-link mt-6" href="/shop">{t('continueShopping')}</Link></div>
    <aside className="order-summary"><h2>{t('summary')}</h2><div className="summary-row"><span>{t('subtotal')}</span><span>{money(summary.subtotal, locale)}</span></div><div className="summary-row"><span>{t('discountAmount')}</span><span>{"\u2212"}{money(summary.discount,locale)}</span></div><div className="summary-row"><span>{t('delivery')}</span><span>{summary.shipping !== null ? money(summary.shipping, locale) : t('deliveryArranged')}</span></div><div className="summary-row summary-total"><strong>{t(summary.deliveryPending?'riceTotal':'total')}</strong><strong>{summary.total !== null ? money(summary.total, locale) : '—'}</strong></div>{ready ? <Link href="/checkout" prefetch={preview?false:undefined} className="button">{t('checkout')}</Link> : <><p className="notice">{t('orderingUnavailable')}</p><button className="button" disabled>{t('checkout')}</button></>}<p className="purchase-note">{t('priceNotice')}</p></aside>
  </div>;
}

export function EmptyCart({preview=false}:{preview?:boolean}={}){
  const t=useTranslations('Store');
  return <div className="empty-state"><ShoppingBag size={35} strokeWidth={1} aria-hidden/><h2>{t('emptyCart')}</h2><p>{t('emptyCartBody')}</p><Link href="/shop" prefetch={preview?false:undefined} className="button">{t('shop')}</Link></div>;
}
