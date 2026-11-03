import type {CartLine} from './validation';
import type {Product, StoreConfig} from './store-types';
import {toMinor, fromMinor} from './money';
import {isPriced} from './money';
import {priceLine,quantityLimit,validQuantity} from './pricing';
export function summarizeOfflineRequest(items:CartLine[],products:Product[],settings:StoreConfig){
  const pending=settings.deliveryCharge===null;
  const summary=summarizeCart(items,products,{...settings,deliveryCharge:settings.deliveryCharge??'0.00'});
  return {...summary,shipping:pending?null:summary.shipping,deliveryPending:pending};
}
export function summarizeCart(items: CartLine[], products: Product[], settings: StoreConfig) {
  const lines = items.map(item => {
    const product = products.find(p => p.variants.some(v => v.id === item.variantId));
    const variant = product?.variants.find(v => v.id === item.variantId);
    const valid = !!variant && variant.isActive && isPriced(variant.price) && validQuantity(item.quantity,quantityLimit(variant.stockBags,variant.purchaseLimit));
    const pricing=variant&&isPriced(variant.price)&&validQuantity(item.quantity,Number.MAX_SAFE_INTEGER)?priceLine(variant.price,item.quantity,product!.id,variant.id,product!.discounts):null;
    return {...item, product, variant, valid, amount:pricing?.total??0n,originalAmount:pricing?.subtotal??0n,discount:pricing?.discount??0n,appliedDiscount:pricing?.applied};
  });
  const subtotal = lines.reduce((n, line) => n + line.originalAmount, 0n);
  const discount = lines.reduce((n, line) => n + line.discount, 0n);
  const shipping = settings.deliveryCharge === null ? null : toMinor(settings.deliveryCharge);
  return {lines, valid: lines.length > 0 && lines.every(l => l.valid), subtotal: fromMinor(subtotal),discount:fromMinor(discount), shipping: shipping === null ? null : fromMinor(shipping), total: shipping === null ? null : fromMinor(subtotal - discount + shipping)};
}
