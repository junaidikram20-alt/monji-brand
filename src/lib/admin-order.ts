import {whatsappNumber} from './whatsapp-order';
export function adminOrderStatus(order:{status:string;cancellationReason:string|null}){return order.status==='CANCELLED'&&order.cancellationReason?.startsWith('OWNER_REJECTED:')?'orderRejected':order.status;}
export function customerContactLinks(phone:string){try{const number=whatsappNumber(phone);return {call:`tel:+${number}`,whatsapp:`https://wa.me/${number}`};}catch{return null;}}
