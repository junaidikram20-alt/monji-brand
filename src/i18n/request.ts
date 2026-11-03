import {getRequestConfig} from 'next-intl/server';
import {hasLocale} from 'next-intl';
import {routing} from './routing';
import {getWebsiteContent} from '@/lib/website-content';
export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const store = (await import(`../../messages/store.${locale}.json`)).default;
  const {copy} = await getWebsiteContent();
  const overrides = Object.fromEntries(copy.map(row => [row.key, locale === 'ur' ? row.textUr : row.textEn]));
  return {locale, messages: {...(await import(`../../messages/${locale}.json`)).default, ...store, Store: {...store.Store, ...overrides}, ...(await import(`../../messages/admin.${locale}.json`)).default}};
});
