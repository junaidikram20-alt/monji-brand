import {ReportExport} from '@/components/admin/report-export';
import {productFilters} from '@/lib/product-management';
import Link from 'next/link';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {listOwnerProducts} from '@/services/product-management';
import {RiceImage} from '@/components/store/rice-image';
import {safeImage} from '@/lib/catalog';
import {money} from '@/lib/money';
export default async function Products({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
  const {owner,t,locale}=await adminContext(),parsed=productFilters.safeParse(await searchParams);if(!parsed.success)return <p role="alert">{t.INVALID_INPUT}</p>;const params=parsed.data,result=await listOwnerProducts(getDb(),owner.id,params);
  return <div className="product-management"><div className="admin-title"><h1>{t.products}</h1><Link href="/admin/products/new" className="button">{t.addNewProduct}</Link></div>
    <ReportExport types={['products']} filters={{q:params.q,visibility:params.status,categoryId:params.categoryId}}/><form method="get" className="admin-form simple-product-search"><label className="field"><span>{t.searchProducts}</span><input name="q" defaultValue={params.q}/></label><button className="button button-outline">{t.searchProducts}</button></form>
    <div className="table-scroll"><table><thead><tr>{[t.product,t.price25,t.price50,t.productVisibility,t.productActions].map(s=><th key={s}>{s}</th>)}</tr></thead><tbody>{result.products.map(p=><tr key={p.id}><td><div className="simple-product-label"><div className="simple-product-thumb"><RiceImage src={p.images[0]?safeImage(p.images[0].url):'/images/rice-hero.png'} alt={locale==='ur'?p.nameUr:p.nameEn} sizes="64px"/></div><span>{locale==='ur'?p.nameUr:p.nameEn}</span></div></td>{[25,50].map(w=><td key={w}>{p.variants.find(v=>v.weightKg===w)?.price?money(p.variants.find(v=>v.weightKg===w)!.price!.toFixed(2),locale):t.priceNotSet}</td>)}<td>{p.archivedAt?t.archived:p.isActive&&p.category.isActive&&!p.category.archivedAt?t.published:t.hiddenProduct}</td><td><Link className="button button-outline" href={`/admin/products/${p.id}`}>{t.editProduct}</Link></td></tr>)}</tbody></table></div>{!result.products.length&&<p>{t.empty}</p>}
    <div className="admin-controls">{result.page>1&&<Link href={`/admin/products?${new URLSearchParams({q:params.q||'',page:String(result.page-1)})}`}>{t.previousProducts}</Link>}{result.hasMore&&<Link href={`/admin/products?${new URLSearchParams({q:params.q||'',page:String(result.page+1)})}`}>{t.nextProducts}</Link>}</div>
  </div>;
}
