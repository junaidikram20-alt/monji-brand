import {getWebsiteContent} from '@/lib/website-content';
import {localizedText} from '@/lib/cms';
import {getTranslations,getLocale} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
import {WebsiteImage as RiceImage} from '@/components/store/website-image';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {BusinessLocations} from '@/components/store/business-locations';
import {AboutLeadership} from '@/components/store/about-leadership';
export default async function AboutPage(){
  const t=await getTranslations('Store'),locale=await getLocale(),{pages}=await getWebsiteContent(),content=pages.about,image=content.images.about;
  return <main id="main" className="container page-main about-page">
    <Breadcrumbs current={t('about')}/>
    <section className="about-intro" aria-labelledby="about-heading">
      <div className="page-heading"><p className="eyebrow">MONJI BRAND</p><h1 id="about-heading">{t('aboutTitle')}</h1><p>{t('aboutIntro')}</p></div>
      {image&&<div className="about-photo"><RiceImage src={image.url} alt={localizedText(image.alt,locale)} sizes="(max-width:800px) 94vw, (max-width:1304px) 48vw, 600px" preload/></div>}
    </section>
    <section className="about-story" aria-labelledby="about-selection">
      <div><p className="eyebrow">{t('shopEyebrow')}</p><h2 id="about-selection">{t('shopTitle')}</h2><Link href={content.buttons.shop.href} className="button">{localizedText(content.buttons.shop.label,locale)}</Link></div>
      <div className="about-story-copy"><p>{t('aboutBody')}</p><p>{t('aboutSecond')}</p><p>{t('businessLocationIntro')}</p></div>
    </section>
    <AboutLeadership/>
    {content.gallery.length>0&&<section className="cms-gallery" aria-label={locale==='ur'?'تصویری گیلری':'Photo gallery'}>{content.gallery.map((photo,i)=><div key={i}><RiceImage src={photo.url} alt={localizedText(photo.alt,locale)}/></div>)}</section>}
    <BusinessLocations/>
  </main>;
}
