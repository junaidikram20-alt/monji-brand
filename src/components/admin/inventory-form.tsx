'use client';
import Link from 'next/link';
import {useActionState,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {inventoryAction} from '@/app/admin/actions';
import {inventoryToday,type InventoryActionState,type InventoryProductOption} from '@/lib/inventory';
import {manualPaymentMethods,previewSale} from '@/lib/manual-sales';

export function InventoryForm({kind,products,today,initialKey}:{kind:'RECEIPT'|'ADJUSTMENT';products:InventoryProductOption[];today:string;initialKey:string}){
  const t=useTranslations('Admin'),locale=useLocale(),receipt=kind==='RECEIPT';
  const [weight,setWeight]=useState(''),[productId,setProduct]=useState(''),[quantity,setQuantity]=useState(''),[date,setDate]=useState(today),[reason,setReason]=useState(''),[operationKey,setOperationKey]=useState(initialKey),[supplier,setSupplier]=useState(''),[notes,setNotes]=useState('');
  const [mode,setMode]=useState('ADJUSTMENT'),[price,setPrice]=useState(''),[received,setReceived]=useState(''),[customer,setCustomer]=useState(''),[phone,setPhone]=useState(''),[method,setMethod]=useState('CASH'),[reference,setReference]=useState('');
  const manual=!receipt&&mode==='MANUAL_SALE',preview=previewSale(price,quantity,received),saleTotal=previewSale(price,quantity,'0');
  const [state,submit,pending]=useActionState(async(previous:InventoryActionState,data:FormData)=>{
    const result=await inventoryAction(previous,data);
    if(result.ok){setPrice('');setReceived('');setCustomer('');setPhone('');setReference('');setMethod('CASH');setMode('ADJUSTMENT');setSupplier('');setNotes('');setWeight('');setProduct('');setQuantity('');setDate(inventoryToday());setReason('');setOperationKey(crypto.randomUUID());}
    return result;
  },{ok:false});
  const product=products.find(p=>p.id===productId),variant=product?.variants.find(v=>v.weightKg===Number(weight));
  const count=Number(quantity),validQuantity=/^\d+$/.test(quantity)&&Number.isSafeInteger(count)&&count>=1&&count<=1000000;
  const shortage=!receipt&&validQuantity&&!!variant&&count>variant.stockBags;
  const canSubmit=!!variant&&validQuantity&&!shortage&&!!date&&(manual?!!preview&&!!reference.trim()&&received!=='':receipt||reason.trim().length>=5);
  const name=product?(locale==='ur'?product.nameUr:product.nameEn):'';
  const status=state.movement;
  return <section className="admin-card" data-testid={receipt?'stock-in':'stock-out'} aria-labelledby={receipt?'stock-in-heading':'stock-out-heading'}>
    <h2 id={receipt?'stock-in-heading':'stock-out-heading'}>{t(receipt?'stockIn':'stockOut')}</h2>
    <form action={submit} className="admin-form" aria-busy={pending}>
      <fieldset disabled={pending}>
        <input type="hidden" name="kind" value={kind}/><input type="hidden" name="idempotencyKey" value={operationKey}/>
        <input type="hidden" name="mode" value={manual?'MANUAL_SALE':'ADJUSTMENT'}/>
        <label className="field"><span id={`${kind}-weightKg-label`}>{t('selectBagSize')}</span><select aria-labelledby={`${kind}-weightKg-label`} name="weightKg" required value={weight} onChange={e=>setWeight(e.target.value)}><option value="">{t('selectBagSize')}</option>{[25,50].map(w=><option key={w} value={w}>{t('inventoryBagLabel',{weight:w})}</option>)}</select></label>
        <label className="field"><span id={`${kind}-productId-label`}>{t('selectRiceProduct')}</span><select aria-labelledby={`${kind}-productId-label`} name="productId" required value={productId} onChange={e=>setProduct(e.target.value)}><option value="">{t('selectRiceProduct')}</option>{products.map(p=><option key={p.id} value={p.id}>{locale==='ur'?p.nameUr:p.nameEn}</option>)}</select></label>
        {weight&&productId&&!variant&&<p role="alert" className="notice">{t('INVENTORY_VARIANT_MISSING')}</p>}
        <label className="field"><span id={`${kind}-quantity-label`}>{t('numberOfBags')}</span><input aria-labelledby={`${kind}-quantity-label`} name="quantity" type="number" inputMode="numeric" min={1} max={receipt?1000000:variant?.stockBags??0} step={1} required value={quantity} onChange={e=>setQuantity(e.target.value)} aria-invalid={quantity!==''&&(!validQuantity||shortage)} aria-describedby={receipt?'stock-in-quantity-help':'stock-out-quantity-help'}/></label>
        <div id={receipt?'stock-in-quantity-help':'stock-out-quantity-help'}>{quantity!==''&&!validQuantity&&<p role="alert" className="field-error">{t('inventoryQuantityInvalid')}</p>}{shortage&&<p role="alert" className="field-error">{t('inventoryInsufficient',{available:variant!.stockBags})}</p>}</div>
        <label className="field"><span id={`${kind}-date-label`}>{t('inventoryDateLabel')}</span><input aria-labelledby={`${kind}-date-label`} name="date" type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
        {!receipt&&<div className="admin-controls"><button className="button button-outline" type="button" aria-pressed={!manual} onClick={()=>setMode('ADJUSTMENT')}>{t('stockAdjustment')}</button><button className="button button-outline" type="button" aria-pressed={manual} onClick={()=>setMode('MANUAL_SALE')}>{t('manualSale')}</button></div>}
        {manual?<>
          <p>{t('negotiatedPriceNote')}</p>
          <label className="field"><span>{t('actualSalePrice')}</span><input aria-label={t('actualSalePrice')} name="unitPrice" type="number" min="0.01" max="9999999999.99" step="0.01" required value={price} onChange={e=>setPrice(e.target.value)}/></label>
          <p data-testid="sale-total">{t('saleTotal')}: PKR {saleTotal?.total||'—'}</p>
          <label className="field"><span>{t('amountReceived')}</span><input aria-label={t('amountReceived')} name="received" type="number" min="0" step="0.01" required value={received} onChange={e=>setReceived(e.target.value)}/></label>
          <p data-testid="sale-balance">{t('outstandingBalance')}: PKR {preview?.balance||'—'}</p>
          {saleTotal&&received!==''&&!preview&&<p role="alert" className="notice">{t(/^\d+(?:\.\d{1,2})?$/.test(received)?'SALE_OVERPAYMENT':'INVALID_INPUT')}</p>}
          <label className="field"><span>{t('saleCustomerName')}</span><input aria-label={t('saleCustomerName')} name="customerName" maxLength={100} value={customer} onChange={e=>setCustomer(e.target.value)}/></label>
          <label className="field"><span>{t('saleCustomerPhone')}</span><input aria-label={t('saleCustomerPhone')} name="customerPhone" type="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)}/></label>
          <label className="field"><span id="sale-method-label">{t('salePaymentMethod')}</span><select aria-labelledby="sale-method-label" name="method" value={method} onChange={e=>setMethod(e.target.value)}>{manualPaymentMethods.map(m=><option key={m} value={m}>{t('manualMethod'+m)}</option>)}</select></label>
          <label className="field"><span>{t('saleReference')}</span><input aria-label={t('saleReference')} name="reference" required maxLength={100} value={reference} onChange={e=>setReference(e.target.value)}/></label>
        </>:receipt?<label className="field"><span id={`${kind}-supplier-label`}>{t('supplier')}</span><input aria-labelledby={`${kind}-supplier-label`} name="supplier" maxLength={200} value={supplier} onChange={e=>setSupplier(e.target.value)}/></label>:<label className="field"><span id={`${kind}-reason-label`}>{t('inventoryReason')}</span><textarea aria-labelledby={`${kind}-reason-label`} name="reason" required minLength={5} maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} aria-describedby="stock-out-reason-help"/><small id="stock-out-reason-help">{t('inventoryReasonHint')}</small></label>}
        <label className="field"><span id={`${kind}-notes-label`}>{t('inventoryNotes')}</span><textarea aria-labelledby={`${kind}-notes-label`} name="notes" maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
        {product&&variant&&<p className="notice" data-testid={receipt?'stock-in-selection':'stock-out-selection'} aria-live="polite">{t('inventorySelectionSummary',{product:name,weight:variant.weightKg,available:variant.stockBags})}{!receipt&&validQuantity&&!shortage&&<><br/>{t('inventoryOutPreview',{quantity:count,remaining:variant.stockBags-count})}</>}</p>}
        <button type="submit" className="button" disabled={pending||!canSubmit}>{t(pending?'saving':manual?'saveManualSale':receipt?'addStock':'removeStock')}</button>
      </fieldset>
      <div role="status" aria-live="polite">{!pending&&state.ok&&status&&<p className="admin-success">{t(status.kind==='RECEIPT'?'inventoryReceiptSaved':'inventoryRemovalSaved',{product:locale==='ur'?status.nameUr:status.nameEn,weight:status.weightKg,quantity:status.quantity})}{state.saleReference&&<> · {t('manualSaleSaved',{reference:state.saleReference})} <Link href="/admin/inventory/sales">{t('manualSales')}</Link></>}</p>}</div>
      {!pending&&state.error&&<p role="alert" className="notice">{t(state.error)}</p>}
    </form>
  </section>;
}
