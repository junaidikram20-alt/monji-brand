'use client';
import {useLocale,useTranslations} from 'next-intl';
import {money,toMinor} from '@/lib/money';
export function Price({original,discount,final,from=false,compact=false}:{original:string;discount:string;final:string;from?:boolean;compact?:boolean}) {
  const locale=useLocale(),t=useTranslations('Store');
  const selling=from?t('fromPrice',{price:money(final,locale)}):money(final,locale);
  return <span className={`price-breakdown${compact?' price-compact':''}`}>{toMinor(discount)>0n?<><span className="price-original"><span className={compact?'sr-only':''}>{t('originalPrice')}: </span><del>{money(original,locale)}</del></span>{!compact&&<><span className="price-separator"> · </span><span className="price-discount">{t('discountAmount')}: −{money(discount,locale)}</span><span className="price-separator"> · </span></>}<strong className="price-final">{from?selling:<>{t('sellingPrice')}: {selling}</>}</strong></>:selling}</span>;
}
