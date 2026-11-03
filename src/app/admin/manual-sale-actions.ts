'use server';
import {revalidatePath} from 'next/cache';
import {z} from 'zod';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {fields} from '@/lib/admin-validation';
import {actionError,type ActionState} from '@/lib/action-state';
import {receiveManualPayment,reverseManualPayment,reverseManualSale} from '@/services/manual-sales';
export async function manualLedgerAction(_state:ActionState,form:FormData):Promise<ActionState>{
  try{
    const owner=await requireOwner(),db=getDb(),data=fields(form),operation=form.get('operation');
    if(operation==='PAYMENT')await receiveManualPayment(db,owner.id,data);
    else if(operation==='PAYMENT_REVERSAL')await reverseManualPayment(db,owner.id,data);
    else if(operation==='SALE_REVERSAL')await reverseManualSale(db,owner.id,data);
    else throw new Error('INVALID_INPUT');
    revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true};
  }catch(error){return {ok:false,error:error instanceof z.ZodError?'INVALID_INPUT':actionError(error)};}
}
