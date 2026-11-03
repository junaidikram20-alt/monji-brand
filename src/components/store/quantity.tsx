'use client';
import {useTranslations} from 'next-intl';
import {Minus, Plus} from 'lucide-react';
import {useState} from 'react';
import {Link} from '@/i18n/navigation';
import {quantityLimit,validQuantity} from '@/lib/pricing';
export function Quantity({value, max, onChange, id}: {value: number; max: number; onChange: (n: number) => void; id: string}) {
  const t = useTranslations('Store'); const limit = quantityLimit(max);
  const [empty,setEmpty]=useState(false),[error,setError]=useState<'stock'|'invalid'|null>(null);
  function change(n:number){setEmpty(false);if(validQuantity(n,limit)){setError(null);onChange(n);}else setError(Number.isSafeInteger(n)&&n>limit?'stock':'invalid');}
  return <div><div className="quantity-control"><button type="button" aria-label={t('decrease')} disabled={limit<1||value<=1} onClick={()=>change(Math.min(value-1,limit))}><Minus size={13} aria-hidden/></button><input id={id} aria-label={t('quantity')} aria-invalid={!!error} aria-describedby={error?`${id}-error`:undefined} inputMode="numeric" style={{width:`${Math.max(5,String(value).length+2)}ch`}} type="number" min={1} max={limit} step={1} disabled={limit<1} value={empty?'':value} onBlur={()=>setEmpty(false)} onChange={e=>{const raw=e.target.value;if(raw===''){setEmpty(true);setError(null);return;}setEmpty(false);if(/^\d+$/.test(raw))change(Number(raw));else setError('invalid');}}/><button type="button" aria-label={t('increase')} disabled={limit<1||value>=limit} onClick={()=>change(value+1)}><Plus size={13} aria-hidden/></button></div>{error&&<p id={`${id}-error`} role="alert" className="field-error">{error==='stock'?t('quantityShortage',{available:limit}):t('quantityInvalid')}{error==='stock'&&<><br/><Link href="/contact">{t('bulkInquiry')}</Link></>}</p>}</div>;
}
