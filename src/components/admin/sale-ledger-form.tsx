'use client';
import {useActionState,useState} from 'react';
import {useTranslations} from 'next-intl';
import {manualLedgerAction} from '@/app/admin/manual-sale-actions';
import {manualPaymentMethods} from '@/lib/manual-sales';
import {inventoryToday} from '@/lib/inventory';
export function SaleLedgerForm({saleId,paymentId,operation,initialKey}:{saleId:string;paymentId?:string;operation:'PAYMENT'|'PAYMENT_REVERSAL'|'SALE_REVERSAL';initialKey:string}){
  const t=useTranslations('Admin'),[key,setKey]=useState(initialKey),[amount,setAmount]=useState(''),[date,setDate]=useState(inventoryToday()),[reference,setReference]=useState(''),[reason,setReason]=useState(''),[method,setMethod]=useState('CASH');
  const [state,submit,pending]=useActionState(async(previous:{ok:boolean;error?:string},data:FormData)=>{const result=await manualLedgerAction(previous,data);if(result.ok){setKey(crypto.randomUUID());setAmount('');setReference('');setReason('');setDate(inventoryToday());}return result;},{ok:false});
  const payment=operation==='PAYMENT',label=payment?'receivePayment':operation==='PAYMENT_REVERSAL'?'reversePayment':'reverseSale';
  return <form action={submit} className="admin-form" data-testid={operation+(paymentId||'')}><fieldset disabled={pending}>
    <input type="hidden" name="operation" value={operation}/><input type="hidden" name="saleId" value={saleId}/><input type="hidden" name="idempotencyKey" value={key}/>{paymentId&&<input type="hidden" name="paymentId" value={paymentId}/>}
    {payment&&<><label className="field"><span>{t('amountReceived')}</span><input aria-label={t('amountReceived')} name="amount" required type="number" min="0.01" max="9999999999999999.99" step="0.01" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="field"><span>{t('salePaymentMethod')}</span><select aria-label={t('salePaymentMethod')} name="method" value={method} onChange={e=>setMethod(e.target.value)}>{manualPaymentMethods.map(m=><option key={m} value={m}>{t('manualMethod'+m)}</option>)}</select></label><label className="field"><span>{t('paymentReference')}</span><input aria-label={t('paymentReference')} name="reference" maxLength={100} value={reference} onChange={e=>setReference(e.target.value)}/></label></>}
    <label className="field"><span>{t('inventoryDateLabel')}</span><input aria-label={t('inventoryDateLabel')} name="date" type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
    {!payment&&<><p>{t(operation==='SALE_REVERSAL'?'saleReversalNote':'paymentReversalNote')}</p><label className="field"><span>{t('inventoryReason')}</span><textarea aria-label={t('inventoryReason')} name="reason" minLength={5} maxLength={500} required value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
    <button className="button" disabled={pending}>{t(pending?'saving':label)}</button>
  </fieldset><div role="status">{state.ok&&!pending&&t('saved')}</div>{state.error&&!pending&&<p role="alert" className="notice">{t(state.error)}</p>}</form>;
}
