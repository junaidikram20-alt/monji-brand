import Link from 'next/link';
import {manualSalesReport} from '@/services/manual-sales';
import {getDb} from '@/lib/db';
import {manualMoney as money} from '@/lib/manual-sales';
import type en from '../../../messages/admin.en.json';
export async function ManualSalesSummary({owner,locale,t,from,to}:{owner:string;locale:string;t:typeof en.Admin;from?:string;to?:string}){
  const report=await manualSalesReport(getDb(),owner,from,to);
  return <section className="admin-card"><h2><Link href="/admin/inventory/sales">{t.manualSales}</Link></h2><p>{t.salePeriodNote} {report.from} – {report.to}</p><div className="admin-stats">{([[t.manualSalesValue,report.net],[t.manualPaymentsReceived,report.received],[t.customerOutstanding,report.outstanding]] as const).map(([label,amount])=><article key={String(label)}><h3>{String(label)}</h3><strong>{money(amount.toFixed(2),locale)}</strong></article>)}</div><p>{t.saleGross}: {money(report.gross.toFixed(2),locale)} · {t.saleReturns}: {money(report.returns.toFixed(2),locale)}</p></section>;
}
