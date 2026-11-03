'use client';
import {useActionState} from 'react';
import {useTranslations} from 'next-intl';
import type {ActionState} from '@/lib/action-state';
export function AdminForm({action,children,label='save',className=''}:{action:(state:ActionState,form:FormData)=>Promise<ActionState>;children?:React.ReactNode;label?:string;className?:string}) {
  const t=useTranslations('Admin');const [state,submit,pending]=useActionState(action,{ok:false});
  return <form action={submit} className={`admin-form ${className}`}><fieldset disabled={pending}>{children}<button type="submit" className="button">{t(pending?'saving':label)}</button></fieldset><div role="status" aria-live="polite">{!pending&&state.ok?<p className="admin-success">{t('saved')}{state.id&&<a className="text-link" href={`/admin/products/${state.id}`}>{label==='createProduct'?t('editProduct'):''}</a>}</p>:!pending&&state.error?<p role="alert" className="notice">{t(state.error)}</p>:null}</div></form>;
}
