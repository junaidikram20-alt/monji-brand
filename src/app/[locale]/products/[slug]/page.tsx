import {notFound} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {localized} from '@/lib/store-types';
import {ProductDetail} from '@/components/store/product-detail';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
export default async function ProductPage({params}: {params: Promise<{locale: string; slug: string}>}) {
  const {locale, slug} = await params; setRequestLocale(locale); const c = await getCatalog(); const p = c.products.find(p => p.slug === slug); if (!p) notFound(); const t = await getTranslations('Store'); const category = c.categories.find(cat => cat.id === p.categoryId);
  return <main id="main" className="container page-main"><Breadcrumbs current={localized(p, locale)} shop/><ProductDetail product={p} category={category ? localized(category, locale) : t('category')}/></main>;
}
