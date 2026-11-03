import {getTranslations} from 'next-intl/server';
import {getCatalog} from '@/lib/catalog';
import {CheckoutForm} from '@/components/store/checkout-form';
import {Breadcrumbs} from '@/components/store/breadcrumbs';
export const dynamic='force-dynamic';
export default async function Checkout({searchParams}:{searchParams:Promise<{variant?:string;quantity?:string}>}){const t=await getTranslations('Store'),catalog=await getCatalog(),params=await searchParams,q=Number(params.quantity);return <main id="main" className="container page-main"><Breadcrumbs current={t('orderNow')}/><div className="page-heading"><h1>{t('orderNow')}</h1></div><CheckoutForm catalog={catalog} initialVariant={typeof params.variant==='string'?params.variant:undefined} initialQuantity={Number.isSafeInteger(q)&&q>0?q:1}/></main>;}
