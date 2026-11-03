import {notFound} from 'next/navigation';
import Link from 'next/link';
import {NextIntlClientProvider} from 'next-intl';
import {getMessages,setRequestLocale} from 'next-intl/server';
import {adminContext} from '@/lib/admin-context';
import Home from '@/app/[locale]/page';
import About from '@/app/[locale]/about/page';
import Contact from '@/app/[locale]/contact/page';
import {Header} from '@/components/store/header';
import {Footer} from '@/components/store/footer';
import {cmsLabels} from '@/lib/cms-labels';
import {getWebsiteContent} from '@/lib/website-content';
import {BrandingProvider} from '@/components/store/brand-mark';
import '@/app/storefront.css';
export default async function ContentPreview({params}:{params:Promise<{locale:string;page:string}>}){
  await adminContext();const {locale,page}=await params;if(!['en','ur'].includes(locale)||!['home','about','contact','other'].includes(page))notFound();
  setRequestLocale(locale);const t=cmsLabels[locale as 'en'|'ur'];
  const {pages}=await getWebsiteContent(),images={logoLight:pages.other.images.logoLight,logoDark:pages.other.images.logoDark};
  return <NextIntlClientProvider locale={locale} messages={await getMessages()}><BrandingProvider images={images}><div className="storefront cms-preview" dir={locale==='ur'?'rtl':'ltr'} lang={locale}><aside className="cms-preview-banner">{t.preview} — {t.draftNote} <Link href="/admin/website-content">{t.title}</Link></aside><Header/>{page==='home'||page==='other'?<Home params={Promise.resolve({locale})}/>:page==='about'?<About/>:<Contact/>}<Footer/></div></BrandingProvider></NextIntlClientProvider>;
}
