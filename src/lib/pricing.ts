import {fromMinor,toMinor} from './money';
export type DiscountRule = {
  id:string;productId:string;variantId:string|null;nameEn:string;nameUr:string;
  type:'PERCENTAGE'|'FIXED';value:string;enabled:boolean;startsAt:string|null;endsAt:string|null;
};
export function quantityLimit(stock:number,_legacyPurchaseLimit?:number|null) {
  void _legacyPurchaseLimit;
  if(!Number.isSafeInteger(stock)||stock<1)return 0;
  return stock;
}
export function validQuantity(value:number,limit:number) {return Number.isSafeInteger(value)&&value>=1&&value<=limit;}
// Fixed reductions are per bag; percentages are rounded once per line, half up to paisa.
// Select the greatest saving, with a stable ID tie-break. Discounts never stack.
export function priceLine(unitPrice:string|null,quantity:number,productId:string,variantId:string,rules:DiscountRule[]=[],now=Date.now()) {
  if(unitPrice===null||!validQuantity(quantity,Number.MAX_SAFE_INTEGER))throw new Error('INVALID_INPUT');
  const subtotal=toMinor(unitPrice)*BigInt(quantity);let discount=0n,applied:DiscountRule|undefined;
  for(const rule of [...rules].sort((a,b)=>a.id.localeCompare(b.id))) {
    if(!rule.enabled||rule.productId!==productId||(rule.variantId&&rule.variantId!==variantId))continue;
    const start=rule.startsAt===null?null:Date.parse(rule.startsAt),end=rule.endsAt===null?null:Date.parse(rule.endsAt);
    if((start!==null&&(!Number.isFinite(start)||start>now))||(end!==null&&(!Number.isFinite(end)||end<=now)))continue;
    const value=toMinor(rule.value);
    if(value<=0n||(rule.type==='PERCENTAGE'&&value>10000n))continue;
    const reduction=rule.type==='PERCENTAGE'?(subtotal*value+5000n)/10000n:value*BigInt(quantity);
    const capped=reduction>subtotal?subtotal:reduction;
    if(capped>discount){discount=capped;applied=rule;}
  }
  return {subtotal,discount,total:subtotal-discount,applied,subtotalText:fromMinor(subtotal),discountText:fromMinor(discount),totalText:fromMinor(subtotal-discount)};
}
