import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {manualSaleDetail} from '@/services/manual-sales';
import {manualMoney as money} from '@/lib/manual-sales';
import {SaleLedgerForm} from '@/components/admin/sale-ledger-form';
export default async function Sale({params}:{params:Promise<{id:string}>}){
  const {owner,t,locale}=await adminContext(),{id}=await params,sale=await manualSaleDetail(getDb(),owner.id,id);
  return <><h1>{t.manualSale}: {sale.reference}</h1><Link href="/admin/inventory/sales">{t.manualSales}</Link><section className="admin-card"><p>{t.inventoryDateLabel}: {sale.saleDate.toISOString().slice(0,10)} · {t['manualStatus'+sale.status as keyof typeof t]}</p><p>{sale.customerName||t.unnamedCustomer} {sale.customerPhone}</p>{sale.items.map(i=><p key={i.id}>{locale==='ur'?i.nameUr:i.nameEn} · {i.weightKg} {t.kgBag} · {i.quantity} × {money(i.unitPrice.toFixed(2),locale)} = {money(i.total.toFixed(2),locale)}</p>)}<p>{t.saleTotal}: {money(sale.total.toFixed(2),locale)}</p><p>{t.amountReceived}: {money(sale.paid.toFixed(2),locale)}</p><p data-testid="sale-detail-balance">{t.outstandingBalance}: {money(sale.balance.toFixed(2),locale)}</p></section>
    <h2>{t.paymentHistory}</h2>{!sale.payments.length&&<p>{t.empty}</p>}{sale.payments.map(p=><section className="admin-card" key={p.id}><p>{money(p.amount.toFixed(2),locale)} · {t['manualMethod'+p.method as keyof typeof t]} · {p.paidAt.toISOString().slice(0,10)}</p><p>{p.reference} {p.reason} · {p.admin.name}<br/>{t.recordedAt}: {p.createdAt.toISOString()} · {p.id}</p>{p.reversesId&&<p>{t.reversesPayment}: {p.reversesId}</p>}{!sale.reversal&&p.amount.gt(0)&&!sale.payments.some(r=>r.reversesId===p.id)&&<details><summary>{t.reversePayment}</summary><SaleLedgerForm saleId={id} paymentId={p.id} operation="PAYMENT_REVERSAL" initialKey={randomUUID()}/></details>}</section>)}
    {!sale.reversal&&<div className="admin-grid">{sale.balance.gt(0)&&<section className="admin-card"><h2>{t.receivePayment}</h2><SaleLedgerForm saleId={id} operation="PAYMENT" initialKey={randomUUID()}/></section>}<section className="admin-card"><h2>{t.reverseSale}</h2><p>{t.saleReversalNote}</p>{sale.paid.isZero()?<SaleLedgerForm saleId={id} operation="SALE_REVERSAL" initialKey={randomUUID()}/>:<p>{t.SALE_REFUND_FIRST}</p>}</section></div>}
    {sale.reversal&&<section className="admin-card"><h2>{t.manualStatusREVERSED}</h2><p>{sale.reversal.reason} · {sale.reversal.reversedAt.toISOString().slice(0,10)}</p></section>}
  </>;
}
