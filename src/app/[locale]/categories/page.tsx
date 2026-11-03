import {getTranslations,setRequestLocale} from 'next-intl/server';
import {getCategoriesPageData} from '@/lib/store-reads';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {CategoryGrid} from '@/components/store/category-grid';

export default async function Categories({params}:{params:Promise<{locale:string}>}){
  const {locale}=await params;setRequestLocale(locale);
  const t=await getTranslations('Store'),catalog=await getCategoriesPageData();
  const categories=catalog.connected?catalog.categories:[];
  return <main id="main" className="container page-main" data-testid="categories-page">
    <Breadcrumbs current={t('navCategories')}/>
    <div className="page-heading"><p className="eyebrow">{t('collectionEyebrow')}</p><h1>{t('navCategories')}</h1><p>{t('categoriesIntro')}</p></div>
    {categories.length?<CategoryGrid categories={categories}/>:<div className="empty-state"><h2>{t(catalog.connected?'noCategoriesTitle':'categoriesUnavailableTitle')}</h2><p>{t(catalog.connected?'noCategoriesBody':'categoriesUnavailableBody')}</p></div>}
  </main>;
}
