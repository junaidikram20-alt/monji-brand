import {getTranslations} from 'next-intl/server';
import {Link} from '@/i18n/navigation';
export async function Breadcrumbs({current, shop = false}: {current: string; shop?: boolean}) {
  const t = await getTranslations('Store');
  return <nav aria-label={t('navigation')} className="breadcrumbs"><Link href="/">{t('home')}</Link><span aria-hidden>/</span>{shop && <><Link href="/shop">{t('shop')}</Link><span aria-hidden>/</span></>}<span aria-current="page">{current}</span></nav>;
}
