'use client';
import {useActionState,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {simpleStockAction} from '@/app/admin/simple-actions';
import type {InventoryProductOption,InventoryActionState} from '@/lib/inventory';
import {inventoryToday} from '@/lib/inventory';
import {previewStockFinancials} from '@/lib/stock-financials';
import {inventoryRequest} from '@/lib/inventory-request';
export function SimpleStockForm({products,kind,initialKey,today}:{products:InventoryProductOption[];kind:'RECEIPT'|'ADJUSTMENT';initialKey:string;today:string}){
  const t=useTranslations('Admin'),locale=useLocale(),[productId,setProduct]=useState(''),[weight,setWeight]=useState(''),[quantity,setQuantity]=useState(''),[key,setKey]=useState(initialKey);
  const [date,setDate]=useState(today),[price,setPrice]=useState(''),[paid,setPaid]=useState(''),[customer,setCustomer]=useState(''),[phone,setPhone]=useState('');
  const preview=previewStockFinancials(quantity,price,paid),totalPreview=previewStockFinancials(quantity,price,'');
  const overpaid=!!totalPreview?.total&&paid!==''&&!preview;
  const [state,submit,pending]=useActionState(async(previous:InventoryActionState,data:FormData):Promise<InventoryActionState>=>{const result=await inventoryRequest(simpleStockAction(previous,data)).catch(error=>({ok:false,error:error instanceof Error&&error.message==='INVENTORY_TIMEOUT'?error.message:'ACTION_FAILED'}));if(result.ok){setQuantity('');setDate(inventoryToday());setPrice('');setPaid('');setCustomer('');setPhone('');setKey(crypto.randomUUID());}return result;},{ok:false});
  const product=products.find(p=>p.id===productId),variant=product?.variants.find(v=>v.weightKg===Number(weight));
  const valid=/^\d+$/.test(quantity)&&Number(quantity)>0&&Number(quantity)<=1000000&&!!variant&&(kind==='RECEIPT'||Number(quantity)<=variant.stockBags);
  return <section className="admin-card" data-testid={kind==='RECEIPT'?'simple-stock-in':'simple-stock-out'}><h2>{t(kind==='RECEIPT'?'addStock':'recordSoldBags')}</h2><form action={submit} className="admin-form" onReset={event=>event.preventDefault()}><fieldset disabled={pending}>
    <input type="hidden" name="kind" value={kind}/><input type="hidden" name="idempotencyKey" value={key}/>
    <label className="field"><span>{t('selectRiceProduct')}</span><select aria-label={t('selectRiceProduct')} name="productId" value={productId} onChange={e=>setProduct(e.target.value)} required><option value="">{t('selectRiceProduct')}</option>{products.map(p=><option value={p.id} key={p.id}>{locale==='ur'?p.nameUr:p.nameEn}</option>)}</select></label>
    <label className="field"><span>{t('selectBagSize')}</span><select aria-label={t('selectBagSize')} name="weightKg" value={weight} onChange={e=>setWeight(e.target.value)} required><option value="">{t('selectBagSize')}</option>{[25,50].map(w=><option value={w} key={w}>{t('inventoryBagLabel',{weight:w})}</option>)}</select></label>
    {productId&&weight&&!variant&&<p role="alert">{t('INVENTORY_VARIANT_MISSING')}</p>}
    <label className="field"><span>{t(kind==='RECEIPT'?'numberOfBags':'bagsSold')}</span><input aria-label={t(kind==='RECEIPT'?'numberOfBags':'bagsSold')} name="quantity" type="number" min="1" max={kind==='RECEIPT'?1000000:variant?.stockBags||0} step="1" required value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
    {quantity&&!valid&&<p role="alert" className="notice">{t(kind==='ADJUSTMENT'&&variant&&Number(quantity)>variant.stockBags?'inventoryInsufficient':'inventoryQuantityInvalid',{available:variant?.stockBags||0})}</p>}
    <label className="field"><span>{t(kind==='RECEIPT'?'stockDateReceived':'stockDateSold')}</span><input aria-label={t(kind==='RECEIPT'?'stockDateReceived':'stockDateSold')} name="date" type="date" max={today} required value={date} onChange={e=>setDate(e.target.value)}/></label>
    <details className="stock-optional-details"><summary>{t('stockOptionalDetails')}</summary>
    <label className="field"><span>{t(kind==='RECEIPT'?'stockPurchasePrice':'stockSellingPrice')}</span><input aria-label={t(kind==='RECEIPT'?'stockPurchasePrice':'stockSellingPrice')} name="unitPrice" type="number" min="0" max="9999999999.99" step="0.01" value={price} onChange={e=>setPrice(e.target.value)}/></label>
    <label className="field"><span>{t(kind==='RECEIPT'?'stockPurchaseTotal':'stockSaleTotal')}</span><input aria-label={t(kind==='RECEIPT'?'stockPurchaseTotal':'stockSaleTotal')} name="totalValue" readOnly value={totalPreview?.total??''} placeholder={t('stockNotRecorded')}/></label>
    <label className="field"><span>{t(kind==='RECEIPT'?'stockSupplierPaid':'stockCustomerReceived')}</span><input aria-label={t(kind==='RECEIPT'?'stockSupplierPaid':'stockCustomerReceived')} name="amountPaid" type="number" min="0" max="9999999999999999.99" step="0.01" value={paid} onChange={e=>setPaid(e.target.value)}/></label>
    <label className="field"><span>{t(kind==='RECEIPT'?'stockSupplierBalance':'stockCustomerBalance')}</span><input aria-label={t(kind==='RECEIPT'?'stockSupplierBalance':'stockCustomerBalance')} name="remainingBalance" readOnly value={preview?.balance??''} placeholder={t('stockNotRecorded')}/></label>
    {overpaid&&<p role="alert" className="notice">{t('STOCK_PAYMENT_EXCEEDS_TOTAL')}</p>}
    {kind==='ADJUSTMENT'&&<><label className="field"><span>{t('saleCustomerName')}</span><input aria-label={t('saleCustomerName')} name="customerName" maxLength={100} value={customer} onChange={e=>setCustomer(e.target.value)}/></label><label className="field"><span>{t('saleCustomerPhone')}</span><input aria-label={t('saleCustomerPhone')} name="customerPhone" type="tel" maxLength={30} value={phone} onChange={e=>setPhone(e.target.value)}/></label></>}
    </details><button className="button" disabled={pending||!valid||overpaid}>{t(pending?'saving':kind==='RECEIPT'?'addStock':'recordSale')}</button>
  </fieldset><div role="status">{!pending&&state.ok&&state.movement&&t(kind==='RECEIPT'?'simpleStockAdded':'simpleStockSold',{product:locale==='ur'?state.movement.nameUr:state.movement.nameEn,weight:state.movement.weightKg,quantity:state.movement.quantity})}</div>{!pending&&state.error&&<p role="alert" className="notice">{t(state.error)}</p>}</form></section>;
}
