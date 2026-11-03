import {OrderSteps} from '@/components/store/order-steps';
import {getTranslations} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {CartView} from '@/components/store/cart-view';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
export const dynamic = 'force-dynamic';
export default async function CartPage() {const t = await getTranslations('Store'); const catalog = await getCatalog(); return <main id="main" className="container page-main"><Breadcrumbs current={t('cart')}/><div className="page-heading"><p className="eyebrow">{t('cartEyebrow')}</p><h1>{t('cartTitle')}</h1><p>{t('cartDescription')}</p></div><OrderSteps step={1}/><CartView catalog={catalog}/></main>;}
