import {getBusinessLocations} from './business-locations';
import {getLocale, getTranslations} from 'next-intl/server';
import {ArrowUpRight,Mail,MapPin,Phone} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {getPublicContact} from '@/lib/store-reads';
import {resolveBusinessContact} from '@/lib/business';
import {BrandMark} from './brand-mark';
export async function Footer() {
  const t = await getTranslations('Store');
  const locations=await getBusinessLocations();
  const contact = resolveBusinessContact(await getPublicContact()); const locale = await getLocale();
  return <footer className="site-footer"><div className="container">
    <div className="footer-invitation"><p>{t('footerInvitation')}</p><Link href="/contact">{t('contact')} <ArrowUpRight size={24} className="directional" aria-hidden/></Link></div><div className="footer-grid">
      <div className="footer-brand"><Link href="/" className="wordmark" aria-label={t('brandHome')}><BrandMark placement="footer"/></Link><p>{t('footerLine')}</p><Link className="footer-shop-link" href="/shop">{t('shop')}<ArrowUpRight size={17} className="directional" aria-hidden/></Link></div>
      <nav className="footer-links" aria-label={t('footerNavigation')}><h2>{t('quickLinks')}</h2>{[{href:'/',label:t('home')},{href:'/shop',label:t('shop')},{href:'/categories',label:t('navCategories')},{href:'/about',label:t('about')},{href:'/contact',label:t('contact')},{href:'/cart',label:t('cart')},{href:'/track',label:t('trackOrder')}].map(link=><Link href={link.href} key={link.href}>{link.label}</Link>)}</nav>
      <div className="footer-contact"><h2>{t('contact')}</h2><a href={`tel:${contact.phone}`}><Phone size={16} aria-hidden/><bdi>{contact.phone}</bdi></a><a href={`mailto:${contact.email}`}><Mail size={16} aria-hidden/><bdi>{contact.email}</bdi></a><p>{t('footerContactNote')}</p></div>
      <div className="footer-locations"><h2>{t('ourLocations')}</h2><div className="footer-location-list">{locations.map(location=><div className="footer-location" key={location.id}><MapPin size={16} aria-hidden/><div><h3>{location.isMain&&<span className="footer-location-type">{t('mainOffice')}</span>}{locale==='ur'?location.nameUr:location.nameEn}</h3><address>{locale==='ur'?location.addressUr:location.addressEn}</address></div></div>)}</div></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Monji Brand. {t('rightsReserved')}</span><span>{t('pakistan')}</span></div><p className="footer-disclosure">{t('illustrative')}</p>
  </div></footer>;
}
