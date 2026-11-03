import {ReportExport} from '@/components/admin/report-export';
import Link from 'next/link';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {manualSalesReport} from '@/services/manual-sales';
import {manualMoney as money} from '@/lib/manual-sales';
import {inventoryToday} from '@/lib/inventory';
export default async function Sales({searchParams}:{searchParams:Promise<{from?:string;to?:string}>}){
  const {owner,t,locale}=await adminContext(),params=await searchParams;
  let report:Awaited<ReturnType<typeof manualSalesReport>>;
  try{report=await manualSalesReport(getDb(),owner.id,params.from,params.to);}catch(error){if(error instanceof Error&&error.message==='INVALID_INPUT')return <p role="alert">{t.INVALID_INPUT}</p>;throw error;}
  return <><div className="admin-title"><h1>{t.manualSales}</h1><Link href="/admin/inventory">{t.inventory}</Link></div>
    <form className="admin-form admin-card" method="get"><div className="admin-grid"><label className="field"><span>{t.dateFrom}</span><input type="date" name="from" required defaultValue={report.from}/></label><label className="field"><span>{t.dateTo}</span><input type="date" name="to" required defaultValue={report.to} max={inventoryToday()}/></label></div><button className="button">{t.filterInventory}</button></form>
    <ReportExport types={['sales','customer-balances']} filters={{from:report.from,to:report.to}}/><p>{t.salePeriodNote} {report.from} – {report.to}</p><div className="admin-stats">{([[t.manualSalesValue,report.net],[t.manualPaymentsReceived,report.received],[t.customerOutstanding,report.outstanding]] as const).map(([label,value])=><article key={String(label)}><h2>{String(label)}</h2><strong>{money(value.toFixed(2),locale)}</strong></article>)}</div><p>{t.saleGross}: {money(report.gross.toFixed(2),locale)} · {t.saleReturns}: {money(report.returns.toFixed(2),locale)}</p>
    <h2>{t.customerBalances}</h2><p>{t.customerBalanceNote}</p><div className="table-scroll"><table><thead><tr><th>{t.saleCustomer}</th><th>{t.saleCustomerPhone}</th><th>{t.outstandingBalance}</th></tr></thead><tbody>{report.customers.map((c,i)=><tr key={i}><td>{c.name||t.unnamedCustomer}</td><td>{c.phone||'—'}</td><td>{money(c.balance.toFixed(2),locale)}</td></tr>)}</tbody></table></div>
    <h2>{t.salesHistory}</h2><p>{t.saleHistoryNote}</p><div className="table-scroll"><table><thead><tr>{[t.saleReference,t.inventoryDateLabel,t.saleCustomer,t.saleTotal,t.amountReceived,t.outstandingBalance,t.status].map((s,i)=><th key={i}>{s}</th>)}</tr></thead><tbody>{report.sales.map(s=><tr key={s.id}><td><Link href={`/admin/inventory/sales/${s.id}`}>{s.reference}</Link></td><td>{s.saleDate.toISOString().slice(0,10)}</td><td>{s.customerName||t.unnamedCustomer}<br/>{s.customerPhone}</td><td>{money(s.total.toFixed(2),locale)}</td><td>{money(s.paid.toFixed(2),locale)}</td><td>{money(s.balance.toFixed(2),locale)}</td><td>{t['manualStatus'+s.status as keyof typeof t]}</td></tr>)}</tbody></table></div>{!report.sales.length&&<p>{t.empty}</p>}
  </>;
}
