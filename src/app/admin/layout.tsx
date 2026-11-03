import {cookies} from 'next/headers';
import {DM_Sans,Noto_Nastaliq_Urdu} from 'next/font/google';
import {NextIntlClientProvider} from 'next-intl';
import {Providers} from '@/components/providers';
import '../globals.css';
import './admin.css';
const latin=DM_Sans({subsets:['latin'],variable:'--font-dm-sans',display:'swap'});
const urdu=Noto_Nastaliq_Urdu({subsets:['arabic'],variable:'--font-noto-urdu',display:'swap'});
export const metadata={title:'Monji Brand — Owner',robots:{index:false,follow:false}};
export default async function AdminLayout({children}:{children:React.ReactNode}) {const locale=(await cookies()).get('monji_admin_locale')?.value==='ur'?'ur':'en';const messages=(await import(`../../../messages/admin.${locale}.json`)).default;return <html lang={locale} dir={locale==='ur'?'rtl':'ltr'} suppressHydrationWarning><body className={`owner-ui ${latin.variable} ${urdu.variable} font-sans antialiased`}><NextIntlClientProvider locale={locale} messages={messages}><Providers>{children}</Providers></NextIntlClientProvider></body></html>;}
