import {getTranslations} from 'next-intl/server';
import {TrackingForm} from '@/components/store/tracking-form';
export default async function Track() {const t=await getTranslations('Admin');return <main id="main" className="container page-main receipt"><div className="page-heading"><h1>{t('track')}</h1><p>{t('trackIntro')}</p></div><TrackingForm/></main>;}
