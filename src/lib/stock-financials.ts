import {z} from 'zod';
import {toMinor,fromMinor} from './money';

const optionalMoney=(digits:number)=>z.preprocess(value=>value===undefined||value===null||typeof value==='string'&&!value.trim()?null:value,z.string().trim().regex(new RegExp(`^\\d{1,${digits}}(?:\\.\\d{1,2})?$`)).transform(value=>fromMinor(toMinor(value))).nullable());
export const stockFinancialInput=z.object({
  unitPrice:optionalMoney(10),amountPaid:optionalMoney(16),
  customerName:z.string().trim().max(100).optional().default(''),
  customerPhone:z.string().trim().max(30).optional().default('').refine(value=>!value||/^[+\d ()-]+$/.test(value)&&value.replace(/\D/g,'').length>=7&&value.replace(/\D/g,'').length<=15),
});
export function stockFinancialValues(quantity:number,unitPrice:string|null,amountPaid:string|null){
  const total=unitPrice===null?null:toMinor(unitPrice)*BigInt(quantity);
  const paid=amountPaid===null?null:toMinor(amountPaid);
  if(total!==null&&paid!==null&&paid>total)throw new Error('STOCK_PAYMENT_EXCEEDS_TOTAL');
  return {unitPrice,total:total===null?null:fromMinor(total),amountPaid,balance:total===null||paid===null?null:fromMinor(total-paid)};
}
export function previewStockFinancials(quantity:string,price:string,paid:string){
  const parsed=stockFinancialInput.safeParse({unitPrice:price,amountPaid:paid});
  if(!parsed.success||!/^\d+$/.test(quantity)||!Number.isSafeInteger(Number(quantity))||Number(quantity)<1||Number(quantity)>1000000)return null;
  try{return stockFinancialValues(Number(quantity),parsed.data.unitPrice,parsed.data.amountPaid);}catch{return null;}
}
