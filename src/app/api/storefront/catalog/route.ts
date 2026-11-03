import {getCatalog} from '@/lib/catalog';
export const dynamic='force-dynamic';
// Read-only published data, requested only when a customer opens the mini cart.
// Never return bank instructions, business contacts or owner configuration here.
export async function GET(){
  const catalog=await getCatalog(),headers={'Cache-Control':'private, no-store'};
  if(!catalog.connected)return Response.json({error:'CATALOG_UNAVAILABLE'},{status:503,headers});
  const {orderingEnabled,codEnabled,deliveryCharge}=catalog.settings;
  return Response.json({connected:true,categories:[],products:catalog.products,settings:{orderingEnabled,codEnabled,deliveryCharge,deliveryRegions:[],contact:{}}},{headers});
}
