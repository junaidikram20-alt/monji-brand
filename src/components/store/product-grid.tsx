import {getLocale,getTranslations} from 'next-intl/server';
import {ArrowUpRight,PackageOpen} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {localized,type Product} from '@/lib/store-types';
import {money,isPriced} from '@/lib/money';
import {galleryForWeight} from '@/lib/product-images';
import {RiceImage} from './rice-image';
import {priceLine} from '@/lib/pricing';
import {Price} from './price';
import {CardAdd} from './card-add';
import {QuickView} from './quick-view';
export async function ProductGrid({products,filtered=false,categoryEmpty=false,weightKg}:{products:Product[];filtered?:boolean;categoryEmpty?:boolean;weightKg?:number}){
  const t=await getTranslations('Store'),locale=await getLocale();
  if(!products.length)return <div className="empty-state"><PackageOpen size={35} strokeWidth={1} aria-hidden/><h2>{t(categoryEmpty?'noCategoryProductsTitle':filtered?'noResultsTitle':'noProductsTitle')}</h2><p>{t(categoryEmpty?'noCategoryProductsBody':filtered?'noResultsBody':'noProductsBody')}</p><Link className="text-link" href={filtered?'/shop':'/categories'}>{t(filtered?'clearFilters':'browseVarieties')}</Link></div>;
  return <div className="product-grid">{products.map(p=>{
    const variants=p.variants.filter(v=>v.isActive&&isPriced(v.price)&&(!weightKg||v.weightKg===weightKg));
    const cheapest=variants.map(v=>priceLine(v.price,1,p.id,v.id,p.discounts)).reduce<ReturnType<typeof priceLine>|null>((min,price)=>min===null||price.total<min.total?price:min,null);
    const available=variants.some(v=>v.stockBags>0);
    const quick=variants.filter(v=>v.stockBags>0).sort((a,b)=>{const x=priceLine(a.price,1,p.id,a.id,p.discounts).total,y=priceLine(b.price,1,p.id,b.id,p.discounts).total;return x<y?-1:x>y?1:0;})[0];
    const photo=weightKg?galleryForWeight(p,weightKg)[0]:p.images[0];
    return <article key={p.id} className="product-card"><div className="product-media"><Link href={`/products/${p.slug}`} className="product-photo" aria-label={t('detailsFor',{name:localized(p,locale)})}><RiceImage src={photo?.url||'/images/rice-hero.png'} alt={photo?(locale==='ur'?photo.altUr:photo.altEn):t('ricePhoto')}/><div className="product-badges">{cheapest&&cheapest.discount>0n&&<span className="discount-badge">{t('saveAmount',{amount:money(cheapest.discountText,locale)})}</span>}{(!photo||photo.isIllustrative)&&<span className="illustrative-badge">{t('illustrativeShort')}</span>}</div><span className="product-photo-arrow"><ArrowUpRight size={20} className="directional" aria-hidden/></span></Link><QuickView product={p} weightKg={weightKg}/></div>
      <div className="product-card-body"><h3><Link href={`/products/${p.slug}`}>{localized(p,locale)}</Link></h3><p className="product-packaging">{variants.length?variants.map(v=><span key={v.id}>{t('weight',{weight:v.weightKg})}</span>):t('previewListing')}</p><p className="price">{cheapest?<Price from compact original={cheapest.subtotalText} discount={cheapest.discountText} final={cheapest.totalText}/>:t('pricePending')}</p>
        <div className="product-card-footer"><span className="product-availability" data-state={variants.length?(available?'available':'unavailable'):'pending'}>{t(variants.length?(available?'inStock':'outOfStock'):'availabilityPending')}</span><Link className="text-link" href={`/products/${p.slug}`}>{t('productDetails')}<ArrowUpRight size={15} className="directional" aria-hidden/></Link></div>
        {quick&&<CardAdd variantId={quick.id} stock={quick.stockBags} productId={p.id} imageUrl={galleryForWeight(p,quick.weightKg)[0].url} weight={quick.weightKg}/>}
      </div></article>;
  })}</div>;
}
