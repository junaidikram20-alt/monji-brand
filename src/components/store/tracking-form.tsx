'use client';
import {useActionState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {openTracking} from '@/app/actions/tracking';
export function TrackingForm() {const t=useTranslations('Admin'),locale=useLocale();const [state,action,pending]=useActionState(openTracking,{ok:false});return <form action={action} className="checkout-form"><input type="hidden" name="locale" value={locale}/><label className="field"><span>{t('reference')}</span><input name="reference" required autoComplete="off" dir="ltr"/></label><label className="field"><span>{t('trackingToken')}</span><input name="token" type="password" required autoComplete="off" dir="ltr"/></label><button className="button mt-5" disabled={pending}>{t('track')}</button>{state.error&&<p role="alert" className="notice mt-5">{t(state.error)}</p>}</form>;}
