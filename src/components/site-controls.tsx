'use client';
import {useSyncExternalStore} from 'react';
import {useTheme} from 'next-themes';
import {useLocale, useTranslations} from 'next-intl';
import {Moon, Sun} from 'lucide-react';
import {Link, usePathname} from '@/i18n/navigation';
import {Button} from '@/components/ui/button';
const subscribe = () => () => {};
export function SiteControls() {
  const t = useTranslations('Foundation');
  const locale = useLocale();
  const pathname = usePathname();
  const {resolvedTheme, setTheme} = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const dark = mounted && resolvedTheme === 'dark';
  return <div className="flex items-center gap-2">
    <Button asChild variant="outline"><Link href={pathname} locale={locale === 'en' ? 'ur' : 'en'} lang={locale === 'en' ? 'ur' : 'en'}>{locale === 'en' ? 'اردو' : 'English'}</Link></Button>
    <Button variant="outline" size="icon" disabled={!mounted} onClick={() => setTheme(dark ? 'light' : 'dark')} aria-label={dark ? t('lightTheme') : t('darkTheme')}>
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </Button>
  </div>;
}
