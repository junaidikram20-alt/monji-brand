import {businessContact} from './business';
import {money} from './money';

export function whatsappNumber(value:string):string {
  let digits=value.trim().replace(/[+ ()-]/g,'');
  if(/^03\d{9}$/.test(digits))digits=`92${digits.slice(1)}`;
  if(!/^[1-9]\d{7,14}$/.test(digits))throw new Error('INVALID_INPUT');
  return digits;
}
export function ownerWhatsApp(contact:unknown):string {
  const value=contact&&typeof contact==='object'&&!Array.isArray(contact)?(contact as Record<string,unknown>).whatsappNumber:undefined;
  return whatsappNumber(typeof value==='string'&&value.trim()?value:businessContact.phone);
}
export type WhatsAppOrder={reference:string;customerName:string;phone:string;city:string;deliveryAddress:string;total:string;shippingCharge:string;discountAmount:string;deliveryPending:boolean;items:{nameEn:string;nameUr:string;weightKg:number;bagQuantity:number;unitPrice:string;lineTotal:string}[]};
export function orderWhatsAppUrl(destination:string,order:WhatsAppOrder,locale='en'):string {
  const ur=locale==='ur',label=(en:string,urdu:string)=>ur?urdu:en;
  const lines=[label('MONJI BRAND — NEW ORDER','مونجی برانڈ — نیا آرڈر'),'',`${label('Order Reference','آرڈر حوالہ')}: ${order.reference}`,'',`${label('Customer Name','گاہک کا نام')}: ${order.customerName}`,'',`${label('Customer Phone','گاہک کا فون')}: ${order.phone}`,'',`${label('City','شہر')}: ${order.city}`,'',`${label('Delivery Address','مکمل پتہ')}: ${order.deliveryAddress}`,'',label('ORDER DETAILS','آرڈر کی تفصیلات'),''];
  for(const item of order.items)lines.push(ur?item.nameUr:item.nameEn,`${label('Bag Size','توڑے کا وزن')}: ${item.weightKg} kg`,`${label('Quantity','توڑوں کی تعداد')}: ${item.bagQuantity}`,`${label('Price per Bag','فی توڑا قیمت')}: ${money(item.unitPrice,locale)}`,`${label('Line Total (after discounts)','رعایت کے بعد رقم')}: ${money(item.lineTotal,locale)}`,'');
  lines.push(`${label('Discount','رعایت')}: ${money(order.discountAmount,locale)}`,`${label('Delivery','ترسیل')}: ${order.deliveryPending?label('To be arranged with owner','مالک کے ساتھ طے کی جائے گی'):money(order.shippingCharge,locale)}`,'',`${label('TOTAL','کل رقم')}: ${money(order.total,locale)}${order.deliveryPending?label(' (rice total; delivery to be arranged)',' (چاول کی رقم؛ ترسیل الگ طے ہوگی)'):''}`,'',label('Payment Status: Pending','ادائیگی کی حیثیت: زیرِ التوا'),'',label('Please confirm my order.','براہ کرم میرے آرڈر کی تصدیق کریں۔'));
  return `https://wa.me/${whatsappNumber(destination)}?text=${encodeURIComponent(lines.join('\n'))}`;
}
