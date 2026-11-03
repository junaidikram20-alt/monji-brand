import {getTranslations, setRequestLocale} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {localized} from '@/lib/store-types';
import {shopProducts} from '@/lib/shop-products';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {ProductGrid} from '@/components/store/product-grid';
export default async function Shop({params, searchParams}: {params: Promise<{locale: string}>; searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const {locale} = await params; setRequestLocale(locale); const t = await getTranslations('Store'); const c = await getCatalog(); const query = await searchParams;
  const value = (key: string) => typeof query[key] === 'string' ? (query[key] as string).slice(0, 100) : '';
  const q = value('q'), category = value('category'), size = value('size'), availability = value('availability'), sort = value('sort');
  const filtered = !!(q || category || size || availability || sort);
  const products=shopProducts(c.products,{q,category,size,availability,sort},locale);
  return <main id="main" className="container page-main"><Breadcrumbs current={t('shop')}/><div className="page-heading"><p className="eyebrow">{t('shopEyebrow')}</p><h1>{t('shopTitle')}</h1><p>{t('shopDescription')}</p></div>
    <form className="catalog-toolbar" method="get" action={`/${locale}/shop`}>
      <div className="field search-field"><label htmlFor="q">{t('search')}</label><input id="q" name="q" defaultValue={q} placeholder={t('searchPlaceholder')}/></div>
      <div className="field"><label htmlFor="category">{t('category')}</label><select id="category" name="category" defaultValue={category}><option value="">{t('allCategories')}</option>{c.categories.map(cat => <option key={cat.id} value={cat.id}>{localized(cat, locale)}</option>)}</select></div>
      <div className="field"><label htmlFor="size">{t('packSize')}</label><select id="size" name="size" defaultValue={size}><option value="">{t('allSizes')}</option>{[25,50].map(weight => <option key={weight} value={weight}>{t('weight', {weight})}</option>)}</select></div>
      <div className="field"><label htmlFor="availability">{t('availability')}</label><select id="availability" name="availability" defaultValue={availability}><option value="">{t('allAvailability')}</option><option value="stock">{t('inStock')}</option><option value="out">{t('outOfStock')}</option></select></div>
      <div className="field"><label htmlFor="sort">{t('sort')}</label><select id="sort" name="sort" defaultValue={sort}><option value="">{t('newest')}</option><option value="name">{t('nameAscending')}</option><option value="name-desc">{t('nameDescending')}</option><option value="low">{t('priceLow')}</option><option value="high">{t('priceHigh')}</option></select></div>
      <button className="button" type="submit">{t('search')}</button>
    </form><p className="catalog-count">{t('resultCount', {count: products.length})}</p><ProductGrid products={products} weightKg={['25','50'].includes(size)?Number(size):undefined} filtered={filtered && c.products.length > 0}/>
  </main>;
}
