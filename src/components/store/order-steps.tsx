import {getTranslations} from 'next-intl/server';
export async function OrderSteps({step}:{step:1|2}){
  const t=await getTranslations('Store');
  return <ol className="order-steps" aria-label={t('checkoutEyebrow')}>{(['orderStep1','orderStep2','orderStep3'] as const).map((key,index)=><li key={key} aria-current={index+1===step?'step':undefined}><span aria-hidden>{String(index+1).padStart(2,'0')}</span>{t(key)}</li>)}</ol>;
}
