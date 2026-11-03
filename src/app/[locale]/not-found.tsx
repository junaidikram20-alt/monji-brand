import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
export default async function NotFound() {const t = await getTranslations('Store'); return <main id="main" className="container page-main"><div className="empty-state"><h1>{t('notFoundTitle')}</h1><p>{t('notFoundBody')}</p><Link className="button" href="/shop">{t('backToShop')}</Link></div></main>;}
