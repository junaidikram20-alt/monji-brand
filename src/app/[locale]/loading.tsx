import {getTranslations} from 'next-intl/server';
export default async function Loading() { const t = await getTranslations('Foundation'); return <p role="status" className="p-10">{t('loading')}</p>; }
