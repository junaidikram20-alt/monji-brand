import {getTranslations, setRequestLocale} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {localized} from '@/lib/store-types';
import {toMinor,isPriced} from '@/lib/money';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {ProductGrid} from '@/components/store/product-grid';
export default async function Shop({params, searchParams}: {params: Promise<{locale: string}>; searchParams: Promise<Record<string, string | string[] | undefined>>}) {
  const {locale} = await params; setRequestLocale(locale); const t = await getTranslations('Store'); const c = await getCatalog(); const query = await searchParams;
  const value = (key: string) => typeof query[key] === 'string' ? (query[key] as string).slice(0, 100) : '';
  const q = value('q'), category = value('category'), size = value('size'), availability = value('availability'), sort = value('sort');
  const filtered = !!(q || category || size || availability || sort);
  const products = c.products.filter(p => {
    const match = p.variants.filter(v => (!size || v.weightKg === Number(size)) && isPriced(v.price));
    return (!q || `${p.nameEn} ${p.nameUr}`.toLocaleLowerCase().includes(q.toLocaleLowerCase())) && (!category || p.categoryId === category) && (!size || match.length > 0) && (!availability || (availability === 'stock' ? match.some(v => v.stockBags > 0) : match.every(v => v.stockBags === 0)));
  });
  const lowest = (p: typeof products[number]) => p.variants.reduce((n, v) => isPriced(v.price) && toMinor(v.price) < n ? toMinor(v.price) : n, 999999999999999999n);
  if (sort === 'low' || sort === 'high') products.sort((a, b) => { const x = lowest(a), y = lowest(b); return (x < y ? -1 : x > y ? 1 : 0) * (sort === 'high' ? -1 : 1); });
  return <main id="main" className="container page-main"><Breadcrumbs current={t('shop')}/><div className="page-heading"><p className="eyebrow">{t('shopEyebrow')}</p><h1>{t('shopTitle')}</h1><p>{t('shopDescription')}</p></div>
    <form className="catalog-toolbar" method="get" action={`/${locale}/shop`}>
      <div className="field search-field"><label htmlFor="q">{t('search')}</label><input id="q" name="q" defaultValue={q} placeholder={t('searchPlaceholder')}/></div>
      <div className="field"><label htmlFor="category">{t('category')}</label><select id="category" name="category" defaultValue={category}><option value="">{t('allCategories')}</option>{c.categories.map(cat => <option key={cat.id} value={cat.id}>{localized(cat, locale)}</option>)}</select></div>
      <div className="field"><label htmlFor="size">{t('packSize')}</label><select id="size" name="size" defaultValue={size}><option value="">{t('allSizes')}</option>{[25,50].map(weight => <option key={weight} value={weight}>{t('weight', {weight})}</option>)}</select></div>
      <div className="field"><label htmlFor="availability">{t('availability')}</label><select id="availability" name="availability" defaultValue={availability}><option value="">{t('allAvailability')}</option><option value="stock">{t('inStock')}</option><option value="out">{t('outOfStock')}</option></select></div>
      <div className="field"><label htmlFor="sort">{t('sort')}</label><select id="sort" name="sort" defaultValue={sort}><option value="">{t('newest')}</option><option value="low">{t('priceLow')}</option><option value="high">{t('priceHigh')}</option></select></div>
      <button className="button" type="submit">{t('search')}</button>
    </form><p className="catalog-count">{t('resultCount', {count: products.length})}</p><ProductGrid products={products} filtered={filtered && c.products.length > 0}/>
  </main>;
}
