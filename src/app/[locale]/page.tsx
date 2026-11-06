import {getWebsiteContent} from '@/lib/website-content';
import {localizedText} from '@/lib/cms';
import {HeroSlider} from '@/components/store/hero-slider';
import {getTranslations, setRequestLocale} from 'next-intl/server';
import {ArrowRight, Package, Languages, ShoppingBag} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {getCatalog} from '@/lib/catalog';
import {WebsiteImage as RiceImage} from '@/components/store/website-image';
import {CategoryGrid} from '@/components/store/category-grid';
import {ProductGrid} from '@/components/store/product-grid';
import {Reveal} from '@/components/store/reveal';
export default async function Home({params}: {params: Promise<{locale: string}>}) {
  const {locale} = await params; setRequestLocale(locale); const t = await getTranslations('Store'); const catalog = await getCatalog();
  const foundation=await getTranslations('Foundation');
  const {pages}=await getWebsiteContent(),content=pages.home,story=content.images.story;
  const configuredProducts = catalog.products.filter(p => !p.isPreview);
  return <main id="main">
    <HeroSlider slides={content.slides} settings={content.slider} locale={locale} eyebrow={t('heroEyebrow')} note={t('heroNote')} presentation={{shopLabel:t('shop'),shopNowLabel:foundation('heroShopNow'),quality:foundation('heroPremiumQuality'),bags:foundation('heroBagSizes'),delivery:foundation('heroReliableDelivery')}}/>
    <div className="container cms-secondary"><Link className="text-link" href={content.buttons.heroSecondary.href}>{localizedText(content.buttons.heroSecondary.label,locale)} <ArrowRight size={16} aria-hidden/></Link></div>
    <div className="benefits"><div className="container benefits-inner">{[{Icon: Package, title: 'benefitPack', text: 'benefitPackNote'}, {Icon: ShoppingBag, title: 'benefitBags', text: 'benefitBagsNote'}, {Icon: Languages, title: 'benefitLanguage', text: 'benefitLanguageNote'}].map(({Icon,title,text}) => <div key={title}><Icon size={25} strokeWidth={1.3} aria-hidden/><span><strong>{t(title)}</strong><small>{t(text)}</small></span></div>)}</div></div>
    <section id="varieties" className="section container"><Reveal><div className="section-heading"><div><p className="eyebrow"><span className="section-number" aria-hidden>01</span>{t('collectionEyebrow')}</p><h2>{t('collectionTitle')} <em>{t('collectionAccent')}</em></h2></div><Link href={content.buttons.collection.href} className="text-link">{localizedText(content.buttons.collection.label,locale)} <ArrowRight size={16} className="directional" aria-hidden/></Link></div>{localizedText(content.copy.collectionSupportingText,locale)&&<p>{localizedText(content.copy.collectionSupportingText,locale)}</p>}<CategoryGrid categories={catalog.categories}/></Reveal></section>
    {configuredProducts.length > 0 && <section className="section section-tinted"><div className="container"><div className="section-heading"><div><p className="eyebrow">{t('shopEyebrow')}</p><h2>{t('shopTitle')}</h2></div><Link className="text-link" href="/shop">{t('viewAll')} <ArrowRight size={16} aria-hidden/></Link></div><ProductGrid products={configuredProducts.slice(0, 4)}/></div></section>}
    <section className="container story-section"><Reveal className="story-grid">{story&&<div className="story-image"><RiceImage src={story.url} alt={localizedText(story.alt,locale)} sizes="(max-width: 800px) 94vw, (max-width: 1304px) 48vw, 600px"/><span className="story-image-caption">{t('storyCaption')}</span></div>}<div className="story-copy"><p className="eyebrow"><span className="section-number" aria-hidden>02</span>{t('storyEyebrow')}</p><h2>{t('storyTitle')} <em>{t('storyAccent')}</em></h2><p>{t('storyBody')}</p><Link href={content.buttons.story.href} className="text-link">{localizedText(content.buttons.story.label,locale)} <ArrowRight size={16} className="directional" aria-hidden/></Link><div className="story-detail"><span>01 —</span><p>{t('storyDetail')}</p></div></div></Reveal></section>
    <section className="closing-section"><div className="container"><p className="eyebrow">{t('closingEyebrow')}</p><h2>{t('closingTitle')}</h2><Link href={content.buttons.closing.href} className="button button-gold">{localizedText(content.buttons.closing.label,locale)} <ArrowRight size={17} className="directional" aria-hidden/></Link></div></section>
  </main>;
}
