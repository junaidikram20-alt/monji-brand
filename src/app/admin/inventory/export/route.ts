import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {inventoryWhere} from '@/services/inventory';
import {csvCell} from '@/lib/inventory';
import {serializable,assertOwner} from '@/services/transaction';
export async function GET(request:Request){
  try{
    const owner=await requireOwner(),url=new URL(request.url),where=inventoryWhere(Object.fromEntries(url.searchParams),getDb());
    const rows=await serializable(getDb(),async tx=>{
      await assertOwner(tx,owner.id);
      return tx.stockMovement.findMany({where:where.movement,include:{variant:{include:{product:{include:{category:true}}}},order:{select:{reference:true}},admin:{select:{name:true}}},orderBy:[{occurredAt:'asc'},{id:'asc'}],take:10001});
    });
    if(rows.length>10000)return Response.json({error:'Narrow the date range; export limit is 10000 movements.'},{status:400,headers:{'Cache-Control':'no-store'}});
    const header=['Movement ID','Effective date UTC','Recorded at UTC','Product EN','Product UR','Category EN','Category UR','Bag weight kg','Movement type','Bag quantity delta','Physical bag delta','Movement weight kg','Supplier','Reference','Reason / notes','Actor','Order'];
    const body=rows.map(m=>[m.id,m.occurredAt.toISOString(),m.createdAt.toISOString(),m.variant.product.nameEn,m.variant.product.nameUr,m.variant.product.category.nameEn,m.variant.product.category.nameUr,m.variant.weightKg,m.movementType,m.quantity,m.physicalDelta,Math.abs(m.quantity)*m.variant.weightKg,m.supplier,m.reference,m.note,m.admin?.name||'System / customer',m.order?.reference]);
    return new Response('\uFEFF'+[header,...body].map(row=>row.map(csvCell).join(',')).join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="monji-inventory.csv"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch(error){const unauthorized=error instanceof Error&&['UNAUTHORIZED','MFA_REQUIRED'].includes(error.message);return Response.json({error:unauthorized?'Owner authorization required':'Invalid inventory report request'},{status:unauthorized?401:400,headers:{'Cache-Control':'no-store'}});}
}
