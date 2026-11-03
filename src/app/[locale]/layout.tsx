import type {Metadata} from 'next';
import {DM_Sans, Noto_Nastaliq_Urdu, Cormorant_Garamond} from 'next/font/google';
import {hasLocale, NextIntlClientProvider} from 'next-intl';
import {setRequestLocale} from 'next-intl/server';
import {notFound} from 'next/navigation';
import {routing} from '@/i18n/routing';
import {Providers} from '@/components/providers';
import {Header} from '@/components/store/header';
import {Footer} from '@/components/store/footer';
import {BackToTop} from '@/components/store/back-to-top';
import {connection} from 'next/server';
import {getWebsiteContent} from '@/lib/website-content';
import {BrandingProvider} from '@/components/store/brand-mark';
import '../globals.css';
import '../storefront.css';
const latin = DM_Sans({subsets: ['latin'], variable: '--font-dm-sans', display: 'swap'});
const urdu = Noto_Nastaliq_Urdu({subsets: ['arabic'], variable: '--font-noto-urdu', display: 'swap'});
const editorial = Cormorant_Garamond({subsets: ['latin'], weight: ['400', '500', '600'], style: ['normal', 'italic'], variable: '--font-editorial', display: 'swap'});
export const metadata: Metadata = {title: {default: 'Monji Brand | Rice for your table', template: '%s | Monji Brand'}, description: 'Explore Monji Brand rice varieties and choose 25 kg or 50 kg bags.', robots: {index: false, follow: false}};
export function generateStaticParams() { return routing.locales.map(locale => ({locale})); }
export default async function LocaleLayout({children, params}: {children: React.ReactNode; params: Promise<{locale: string}>}) {
  await connection();
  const {locale} = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const {pages}=await getWebsiteContent(),images={logoLight:pages.other.images.logoLight,logoDark:pages.other.images.logoDark};
  return <html lang={locale} dir={locale === 'ur' ? 'rtl' : 'ltr'} suppressHydrationWarning>
    <body className={`storefront ${latin.variable} ${urdu.variable} ${editorial.variable} font-sans antialiased`}>
      <NextIntlClientProvider><Providers><BrandingProvider images={images}><Header/>{children}<Footer/><BackToTop/></BrandingProvider></Providers></NextIntlClientProvider>
    </body>
  </html>;
}
