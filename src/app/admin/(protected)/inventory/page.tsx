import {ReportExport} from '@/components/admin/report-export';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {ResetHistory} from '@/components/admin/reset-history';
import {inventoryHistory} from '@/services/inventory-history';
import {SimpleStockForm} from '@/components/admin/simple-stock-form';
import {inventoryToday} from '@/lib/inventory';
import {ProductStockControls} from '@/components/admin/product-stock-controls';
import {ResetAllInventory} from '@/components/admin/reset-all-inventory';
import {inventoryResetEnabled} from '@/lib/all-inventory-reset';
export default async function Inventory({searchParams}:{searchParams:Promise<{productId?:string;historyPage?:string}>}){
  const {owner,t,locale}=await adminContext(),db=getDb(),params=await searchParams;
  const productId=typeof params.productId==='string'?params.productId:undefined,page=/^\d{1,5}$/.test(params.historyPage||'')?Math.max(1,Number(params.historyPage)):1;
  const historyPromise=inventoryHistory(db,owner.id,productId,page);
  const products=await db.product.findMany({select:{id:true,nameEn:true,nameUr:true,variants:{where:{weightKg:{in:[25,50]}},select:{id:true,weightKg:true,stockBags:true}}},orderBy:{nameEn:'asc'}});
  const history=await historyPromise;
  const visible=products.filter(p=>!productId||p.id===productId),historyHref=(number:number)=>`/admin/inventory?${new URLSearchParams({...(productId?{productId}:{}),historyPage:String(number)})}#stock-history`;
  return <div className="inventory-page"><div className="admin-title"><h1>{t.inventory}</h1><details className="inventory-actions-menu"><summary>{t.inventoryActions}</summary><ResetAllInventory enabled={inventoryResetEnabled()}/></details></div><div className="table-scroll simple-inventory-table" data-testid="inventory-product-balances"><table><colgroup><col className="inventory-product-column"/><col className="inventory-bags-column"/><col className="inventory-bags-column"/><col className="inventory-actions-column"/></colgroup><thead><tr>{[t.product,t.stockBags25,t.stockBags50,t.inventoryActions].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{visible.map(product=><tr key={product.id} data-product-id={product.id}><td>{locale==='ur'?product.nameUr:product.nameEn}</td>{[25,50].map(size=>{const variant=product.variants.find(v=>v.weightKg===size);return <td key={size} className="inventory-numeric" data-variant-id={variant?.id} data-weight={size}>{variant?variant.stockBags:'—'}</td>;})}<td><ProductStockControls product={product}/></td></tr>)}</tbody></table></div>{!visible.length&&<p>{t.empty}</p>}
    {params.productId&&<Link href="/admin/inventory">{t.allProducts}</Link>}
    <ReportExport types={['inventory','purchases','supplier-balances']} filters={{productId}}/><div className="admin-grid">{(['RECEIPT','ADJUSTMENT'] as const).map(kind=><SimpleStockForm products={products} kind={kind} initialKey={randomUUID()} today={inventoryToday()} key={kind}/>)}</div>
    <details className="admin-card" id="stock-history" open={params.historyPage!==undefined}><summary>{t.stockViewHistory}</summary><div className="admin-controls"><ResetHistory scope={productId??null} scopeLabel={visible.length===1?(locale==='ur'?visible[0].nameUr:visible[0].nameEn):t.allProducts}/></div><div className="table-scroll"><table><thead><tr>{[t.inventoryDateLabel,t.product,t.bagSize,t.stockOperation,t.stockDelta,t.remainingBags].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{history.rows.map(m=><tr key={m.id}><td>{m.occurredAt.toISOString().slice(0,10)}</td><td>{locale==='ur'?m.nameUr:m.nameEn}</td><td>{m.weightKg} {t.kgBag}</td><td>{m.idempotencyKey?.startsWith('inventory-clear:')||m.idempotencyKey?.startsWith('test-reset:')?t.resetStock:m.idempotencyKey?.startsWith('inventory-edit:')?t.editStock:m.movementType==='RECEIPT'?t.addStock:m.movementType==='ADJUSTMENT'&&m.quantity<0?t.recordSale:t[m.movementType as keyof typeof t]??m.movementType}</td><td>{m.quantity>0?'+':''}{m.quantity}</td><td>{m.remaining}</td></tr>)}</tbody></table></div>{!history.rows.length&&<p>{t.empty}</p>}<nav className="stock-history-pages" aria-label={t.stockViewHistory}>{page>1&&<Link href={historyHref(page-1)}>{t.stockPrevious}</Link>}{history.hasMore&&<Link href={historyHref(page+1)}>{t.stockNext}</Link>}</nav><ReportExport types={['history','stock-in','stock-out','adjustments']} filters={{productId,visible:'1'}}/><a download="monji-inventory.csv" href={`/admin/inventory/export?${new URLSearchParams(productId?{productId}:{})}`}>{t.exportCsv}</a></details>
  </div>;
}
