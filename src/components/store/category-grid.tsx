import {getLocale, getTranslations} from 'next-intl/server';
import {ArrowUpRight} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {localized, type Category} from '@/lib/store-types';
import {WebsiteImage as RiceImage} from './website-image';
import {getWebsiteContent} from '@/lib/website-content';
import {collectionArtwork,collectionImageSlot,localizedText} from '@/lib/cms';
import {Reveal} from './reveal';
export function categoryImage(slug: string) { return collectionArtwork(slug); }
export async function CategoryGrid({categories}: {categories: Category[]}) {
  const t = await getTranslations('Store'); const locale = await getLocale();const {pages}=await getWebsiteContent();
  return <div className="category-grid">{categories.map((c, i) => <Reveal key={c.id}><Link href={`/categories/${c.slug}`} className="category-card"><div className="category-photo"><>{pages.home.images[collectionImageSlot(c.id)]!==null&&<RiceImage src={pages.home.images[collectionImageSlot(c.id)]?.url||categoryImage(c.slug)} alt={pages.home.images[collectionImageSlot(c.id)]?localizedText(pages.home.images[collectionImageSlot(c.id)]!.alt,locale):t('ricePhoto')} sizes="(max-width: 600px) 80vw, (max-width: 1000px) 45vw, 23vw"/>}</><span className="category-index">{String(i + 1).padStart(2, '0')}</span><span className="category-arrow"><ArrowUpRight size={20} aria-hidden/></span></div><div className="category-content"><h3>{localized(c, locale)}</h3><p>{t(['toota', 'kainat-kacha', 'kainat-steam', 'adwar'].includes(c.slug) ? `desc_${c.slug}` : 'desc_other')}</p><span className="text-link">{t('viewProducts')} <ArrowUpRight size={15} className="directional" aria-hidden/></span></div></Link></Reveal>)}</div>;
}
