'use client';
import {useTheme} from 'next-themes';
import {useLocale,useTranslations} from 'next-intl';
import {usePathname,useRouter} from 'next/navigation';
import {useState} from 'react';
import {useHydrated} from '@/lib/use-hydrated';
import {setAdminLanguage} from '@/app/admin/actions';
export function AdminControls({logout=false}:{logout?:boolean}) {
  const t=useTranslations('Admin');const locale=useLocale(),pathname=usePathname(),router=useRouter();const {resolvedTheme,setTheme}=useTheme();const ready=useHydrated();const dark=ready&&resolvedTheme==='dark';const [error,setError]=useState(false);
  return <div className="admin-controls"><form action={setAdminLanguage}><input type="hidden" name="locale" value={locale==='en'?'ur':'en'}/><input type="hidden" name="path" value={pathname}/><button className="button button-outline">{locale==='en'?'اردو':'English'}</button></form><button className="button button-outline" disabled={!ready} onClick={()=>setTheme(resolvedTheme==='dark'?'light':'dark')}>{t(dark?'light':'dark')}</button>{logout&&<button className="button button-outline" onClick={async()=>{try{const res=await fetch('/api/auth/sign-out',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!res.ok)throw new Error();router.replace('/admin/login');router.refresh();}catch{setError(true);}}}>{t('logout')}</button>}{error&&<span role="alert">{t('ACTION_FAILED')}</span>}</div>;
}
