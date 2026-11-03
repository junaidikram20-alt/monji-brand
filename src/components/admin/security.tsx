'use client';
import {useState} from 'react';
import {useTranslations} from 'next-intl';
import {useRouter} from 'next/navigation';
export function AdminSecurity({enabled}: {enabled: boolean}) {
  const t = useTranslations('Admin');
  const router = useRouter();
  const [setup, setSetup] = useState<{totpURI?: string; backupCodes?: string[]}>({});
  const [busy, setBusy] = useState(false), [error, setError] = useState(false);
  async function send(path: string, body: object) {
    setBusy(true); setError(false);
    try {
      const response = await fetch(`/api/auth/two-factor/${path}`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (path === 'verify-totp') {router.replace('/admin/login');router.refresh();}
      else setSetup(data);
    } catch { setError(true); } finally { setBusy(false); }
  }
  return <section className="admin-card"><h2>{t('security')}</h2><p>{t(enabled ? 'mfaEnabled' : 'mfaIntro')}</p>
    {(!setup.totpURI || enabled) && <form className="admin-form" onSubmit={event => {event.preventDefault(); const form = new FormData(event.currentTarget); void send(enabled ? 'generate-backup-codes' : 'enable', {password: form.get('password')});}}><fieldset disabled={busy}><label className="field"><span>{t('password')}</span><input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label><button className="button">{t(enabled ? 'regenerateBackup' : 'enrollMfa')}</button></fieldset></form>}
    {setup.totpURI && <><p>{t('authenticatorSecret')}</p><code style={{overflowWrap: 'anywhere'}}>{new URL(setup.totpURI).searchParams.get('secret')}</code><form className="admin-form" onSubmit={event => {event.preventDefault(); const form = new FormData(event.currentTarget); void send('verify-totp', {code: form.get('code')});}}><fieldset disabled={busy}><label className="field"><span>{t('mfaCode')}</span><input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required/></label><button className="button">{t('verifyMfa')}</button></fieldset></form></>}
    {setup.backupCodes && <div role="status"><p className="notice">{t('backupWarning')}</p><ul>{setup.backupCodes.map(code => <li key={code}><code>{code}</code></li>)}</ul></div>}
    {error && <p role="alert" className="notice">{t('loginFailed')}</p>}
  </section>;
}
