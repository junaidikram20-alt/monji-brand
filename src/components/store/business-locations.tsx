import {getLocale, getTranslations} from 'next-intl/server';
import {Building2, MapPin} from 'lucide-react';
import {getWebsiteContent} from '@/lib/website-content';

export async function getBusinessLocations() {
  const {locations} = await getWebsiteContent(), t = await getTranslations('Store');
  return locations.length ? locations.filter(l => l.isActive) : [
    {id:'default-shop',isMain:false,nameEn:t('warburtonShop'),nameUr:t('warburtonShop'),addressEn:t('warburtonAddress'),addressUr:t('warburtonAddress')},
    {id:'default-office',isMain:true,nameEn:t('faisalabadOffice'),nameUr:t('faisalabadOffice'),addressEn:t('officeAddress'),addressUr:t('officeAddress')},
  ];
}

export async function BusinessLocations() {
  const t = await getTranslations('Store');
  const locale = await getLocale(), locations = await getBusinessLocations();
  return <section className="business-locations" aria-labelledby="business-locations-title">
    <div className="section-heading"><div><p className="eyebrow">MONJI BRAND</p><h2 id="business-locations-title">{t('ourLocations')}</h2></div></div>
    <div className="location-grid">
      {locations.map(location => <article className={`location-card ${location.isMain?'main-office':''}`} key={location.id}>{location.isMain?<Building2 size={27} strokeWidth={1.3} aria-hidden/>:<MapPin size={27} strokeWidth={1.3} aria-hidden/>}<p className="eyebrow">{t(location.isMain?'mainOffice':'shopLocation')}</p><h3>{locale==='ur'?location.nameUr:location.nameEn}</h3><address>{locale==='ur'?location.addressUr:location.addressEn}</address></article>)}
    </div>
  </section>;
}
