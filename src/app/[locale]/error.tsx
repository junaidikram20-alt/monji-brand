'use client';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
export default function ErrorPage({reset}: {reset: () => void}) { const t = useTranslations('Foundation'); return <main className="mx-auto max-w-xl space-y-5 p-10"><h1 className="text-2xl">{t('errorTitle')}</h1><p>{t('errorBody')}</p><Button onClick={reset}>{t('retry')}</Button></main>; }
