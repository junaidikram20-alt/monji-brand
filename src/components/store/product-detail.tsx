'use client';
import {useState} from 'react';
import {useLocale, useTranslations} from 'next-intl';
import {ShoppingBag} from 'lucide-react';
import {localized, type Product} from '@/lib/store-types';
import {isPriced} from '@/lib/money';
import {useCart} from '@/lib/cart';
import {Link,useRouter} from '@/i18n/navigation';
import {RiceImage} from './rice-image';
import {Quantity} from './quantity';
import {galleryForWeight} from '@/lib/product-images';
import {priceLine,quantityLimit} from '@/lib/pricing';
import {Price} from './price';
import {ImageViewer} from './image-viewer';
export function ProductDetail({product: p, category,compact=false,initialWeightKg}: {product: Product; category: string;compact?:boolean;initialWeightKg?:number}) {
  const t = useTranslations('Store'); const locale = useLocale(); const cart = useCart(); const router=useRouter();const [weightKg, setWeight] = useState(initialWeightKg&&[25,50].includes(initialWeightKg)?initialWeightKg:p.variants.find(v => [25,50].includes(v.weightKg))?.weightKg || 25); const [quantity, setQuantity] = useState(1); const [image, setImage] = useState(0); const [message, setMessage] = useState('');
  const variant = p.variants.find(v => v.weightKg === weightKg); const priced = !!variant && isPriced(variant.price); const available = priced && variant.isActive && variant.stockBags > 0;
  const limit=variant?quantityLimit(variant.stockBags,variant.purchaseLimit):0;
  const selectedQuantity=Math.min(quantity,Math.max(1,limit));
  const unit=priced?priceLine(variant.price,1,p.id,variant.id,p.discounts):null;
  const line=priced?priceLine(variant.price,selectedQuantity,p.id,variant.id,p.discounts):null;
  const images = galleryForWeight(p, weightKg); const currentImage = images[image] || images[0];
  const hasPackagingImage = images.some(i => i.weightKg === weightKg || (!!variant && i.variantId === variant.id));
  const Title=compact?'h2':'h1';
  return <div className={compact?'product-detail product-detail-compact':'product-detail'}><div><div className="gallery-main"><RiceImage key={currentImage.url} src={currentImage.url} alt={locale === 'ur' ? currentImage.altUr : currentImage.altEn} sizes="(max-width:800px) 100vw, 50vw" preload/><ImageViewer key={'viewer-'+currentImage.url} src={currentImage.url} alt={locale==='ur'?currentImage.altUr:currentImage.altEn}/></div>{images.length > 1 && <div className="gallery-thumbs">{images.map((img, n) => <button key={`${img.url}-${n}`} onClick={() => setImage(n)} aria-label={t('productImage', {number: n+1})} aria-pressed={image === n}><RiceImage src={img.url} alt="" sizes="65px"/></button>)}</div>}<p className="packaging-status" aria-live="polite">{!hasPackagingImage ? t('packagingImagePending') : currentImage.isIllustrative ? t('temporaryPackaging') : ''}</p></div>
    <div className="product-info"><p className="eyebrow">{category}</p><Title>{localized(p, locale)}</Title><p>{(locale === 'ur' ? p.descriptionUr : p.descriptionEn) || (p.isPreview ? t('previewDescription', {name: localized(p, locale)}) : t('descriptionPending'))}</p><div className="product-price" data-testid="variant-price" aria-live="polite">{unit ? <Price original={unit.subtotalText} discount={unit.discountText} final={unit.totalText}/> : t('pricePending')}{priced && <small>{t('perBag')} · {t('polyBag')}</small>}</div>
      <fieldset><legend className="field-label">{t('selectBag')}</legend><div className="variant-options">{[25,50].map(weight => <button key={weight} className={p.variants.some(v => v.weightKg === weight) ? '' : 'unconfigured-option'} type="button" aria-pressed={weightKg === weight} onClick={() => {setWeight(weight); setImage(0); const target=p.variants.find(v=>v.weightKg===weight);setQuantity(q=>Math.min(q,Math.max(1,target?quantityLimit(target.stockBags,target.purchaseLimit):1))); setMessage('');}}>{t('weight', {weight})}</button>)}</div></fieldset>
      <p className="purchase-note" aria-live="polite">{t('selectedPackaging', {weight: weightKg})}</p>
      {available ? <span className="stock-label">{t('stockBags', {count: variant.stockBags})}</span> : <p className="notice">{t(priced ? 'unavailable' : 'packagingUnconfigured')}</p>}
      <p className="field-label mt-5">{t('quantity')}</p><div className="buy-row"><fieldset disabled={!available}><Quantity key={variant?.id||weightKg} id="bag-quantity" value={selectedQuantity} max={limit} onChange={setQuantity}/></fieldset><button className="button" disabled={!available} onClick={() => {if (available) setMessage(cart.add(variant.id, selectedQuantity, limit,{productId:p.id,imageUrl:currentImage.url}) ? 'added' : 'addFailed');}}><ShoppingBag size={17} aria-hidden/>{t('addToCart')}</button></div><p className="purchase-note" data-testid="variant-total">{t('totalWeight', {weight: selectedQuantity * weightKg})} · {t('lineTotal')}: {line ? <Price original={line.subtotalText} discount={line.discountText} final={line.totalText}/> : '—'}</p>
      {!compact&&<button type="button" className="button order-now" disabled={!available} onClick={()=>{if(available)router.push(`/checkout?variant=${encodeURIComponent(variant.id)}&quantity=${selectedQuantity}`);}}>{t('orderNow')}</button>}
      <div role="status" aria-live="polite" className={message==='added'?'cart-feedback purchase-note':'purchase-note'}>{message && <>{t(message)} {message === 'added' && <Link className="text-link" href="/cart" prefetch={compact?false:undefined}>{t('viewCart')}</Link>}</>}</div><p className="purchase-note border-t border-border pt-5">{t('priceNotice')}</p>
    </div></div>;
}
