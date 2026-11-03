import {notFound} from 'next/navigation';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {localized} from '@/lib/store-types';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {ProductGrid} from '@/components/store/product-grid';
export default async function CategoryPage({params}: {params: Promise<{locale: string; slug: string}>}) {
  const {locale, slug} = await params; setRequestLocale(locale); const c = await getCatalog(); const category = c.categories.find(c => c.slug === slug); if (!category) notFound();
  const t = await getTranslations('Store'); const name = localized(category, locale);
  return <main id="main" className="container page-main"><Breadcrumbs current={name} shop/><div className="page-heading"><p className="eyebrow">{t('collectionEyebrow')}</p><h1>{name}</h1><p>{t('categoryIntro', {name})}</p></div><ProductGrid categoryEmpty products={c.products.filter(p => p.categoryId === category.id)}/></main>;
}
