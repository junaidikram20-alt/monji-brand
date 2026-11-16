'use client';
import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {useRouter} from 'next/navigation';
import {useHydrated} from '@/lib/use-hydrated';

async function submit(body:object){const r=await fetch('/admin/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(['PASSWORD_MISMATCH','EMAIL_UNAVAILABLE','INVALID_LINK','TRY_LATER','INVALID_INPUT','RECENT_LOGIN_REQUIRED','EMAIL_IN_USE'].includes(data.error)?data.error:'REAUTH_REQUIRED');return data as {status:string};}
const errorKeys:Record<string,string>={PASSWORD_MISMATCH:'accountPasswordMismatch',EMAIL_UNAVAILABLE:'accountEmailUnavailable',INVALID_LINK:'accountInvalidLink',TRY_LATER:'accountTryLater',INVALID_INPUT:'accountInvalidInput',REAUTH_REQUIRED:'accountRequestFailed',EMAIL_IN_USE:'accountEmailInUse'};
export function AccountSecurity({email}:{email:string}){
  const t=useTranslations('Admin'),router=useRouter(),ready=useHydrated();
  const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
  async function run(form:HTMLFormElement,action:'email'|'password'|'revokeSessions'){
    if(busy)return;setBusy(true);setMessage('');setError('');
    const data=new FormData(form);
    try{const result=await submit({action,...Object.fromEntries(data)});form.reset();if(result.status==='passwordChanged'||result.status==='emailChanged'){router.replace('/admin/login?account='+ (result.status==='emailChanged'?'email-changed':'password-changed'));router.refresh();}else{setMessage(result.status==='emailRequested'?'accountEmailRequested':'accountSessionsRevoked');router.refresh();}}
    catch(e){if(e instanceof Error&&e.message==='RECENT_LOGIN_REQUIRED'){router.replace('/admin/login?account=reauth-required');router.refresh();}else setError(errorKeys[e instanceof Error?e.message:'']||'accountRequestFailed');}
    finally{setBusy(false);}
  }
  return <section className="admin-card"><h2>{t('accountSecurity')}</h2><p>{t('accountCurrentEmail')}: <b dir="ltr">{email}</b></p><p>{t('accountSensitiveNotice')}</p>
    <h3>{t('accountChangeEmail')}</h3><p className="notice">{t('accountEmailUnverifiedWarning')}</p>
    <form className="admin-form" method="post" action="/admin/account" onSubmit={e=>{e.preventDefault();void run(e.currentTarget,'email');}}><fieldset disabled={busy||!ready}>
      <label className="field"><span>{t('accountNewEmail')}</span><input name="newEmail" type="email" autoComplete="email" required maxLength={254}/></label>
      <button className="button">{t('accountChangeEmail')}</button>
    </fieldset></form>
    <h3>{t('accountChangePassword')}</h3><form className="admin-form" method="post" action="/admin/account" onSubmit={e=>{e.preventDefault();void run(e.currentTarget,'password');}}><fieldset disabled={busy||!ready}>
      <label className="field"><span>{t('accountCurrentPassword')}</span><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128}/></label>
      <label className="field"><span>{t('accountNewPassword')}</span><input name="newPassword" type="password" autoComplete="new-password" required minLength={16} maxLength={128}/><small>{t('accountPasswordHelp')}</small></label>
      <label className="field"><span>{t('accountConfirmPassword')}</span><input name="confirmation" type="password" autoComplete="new-password" required minLength={16} maxLength={128}/></label><button className="button">{t('accountChangePassword')}</button>
    </fieldset></form>
    <h3>{t('accountOtherSessions')}</h3><p>{t('accountRevokeHelp')}</p><form className="admin-form" method="post" action="/admin/account" onSubmit={e=>{e.preventDefault();void run(e.currentTarget,'revokeSessions');}}><fieldset disabled={busy||!ready}>
      <label className="field"><span>{t('accountCurrentPassword')}</span><input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128}/></label><button className="button">{t('accountRevokeSessions')}</button>
    </fieldset></form>
    {busy&&<p role="status">{t('saving')}</p>}{message&&<p role="status" className="notice">{t(message)}</p>}{error&&<p role="alert" className="notice">{t(error)}</p>}
  </section>;
}
