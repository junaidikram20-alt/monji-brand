import {getLocale, getTranslations} from 'next-intl/server';
import {Mail, MapPin, Phone} from 'lucide-react';
import {getPublicContact} from '@/lib/store-reads';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
import {BusinessLocations} from '@/components/store/business-locations';
import {resolveBusinessContact} from '@/lib/business';
import {getWebsiteContent} from '@/lib/website-content';
import {localizedText} from '@/lib/cms';
import {WebsiteImage as RiceImage} from '@/components/store/website-image';
export default async function ContactPage() {
  const t = await getTranslations('Store'); const locale = await getLocale(); const c = resolveBusinessContact(await getPublicContact());const image=(await getWebsiteContent()).pages.contact.images.contact;
  return <main id="main" className="container page-main"><Breadcrumbs current={t('contact')}/><div className="page-heading"><p className="eyebrow">MONJI BRAND</p><h1>{t('contactTitle')}</h1><p>{t('contactIntro')}</p></div>
    {image&&<div className="cms-contact-image"><RiceImage src={image.url} alt={localizedText(image.alt,locale)} sizes="100vw"/></div>}
    <div className="contact-list">
      <div><Phone size={25} strokeWidth={1.3} aria-hidden/><h2>{t('contactPhone')}</h2><a className="contact-action" dir="ltr" href={`tel:${c.phone}`}>{c.phone}</a></div>
      <div><Mail size={25} strokeWidth={1.3} aria-hidden/><h2>{t('contactEmail')}</h2><a className="contact-action" dir="ltr" href={`mailto:${c.email}`}>{c.email}</a></div>
      <div><MapPin size={25} strokeWidth={1.3} aria-hidden/><h2>{t('mainOffice')}</h2><address>{locale === 'ur' ? c.addressUr : c.addressEn}</address></div>
    </div><BusinessLocations/>
  </main>;
}
