'use server';
import {revalidatePath} from 'next/cache';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import type {ActionState} from '@/lib/action-state';
import type {AllResetResult} from '@/lib/all-inventory-reset';
import {reviewAllInventoryReset,backUpAllInventoryReset,finishAllInventoryReset} from '@/services/inventory-reset-workflow';
import {inventoryFailure} from '@/services/inventory-clear';
function failure(error:unknown){if(inventoryFailure(error).error==='INVENTORY_BUSY')return {ok:false as const,error:'INVENTORY_BUSY'};const code=error instanceof Error?error.message:'';return {ok:false as const,error:['RESET_DISABLED','RESET_CONFIRMATION_REQUIRED','RESET_BACKUP_INVALID','RESET_BACKUP_FAILED','RESET_ACTIVE_ORDERS','RESET_PLAN_CHANGED','RESET_REVIEW_EXPIRED','RESET_UNSUPPORTED_VARIANTS','UNAUTHORIZED'].includes(code)?code:'ACTION_FAILED'};}
export async function reviewAllResetAction():Promise<AllResetResult>{try{const owner=await requireOwner();return {ok:true,review:await reviewAllInventoryReset(getDb(),owner.id)};}catch(error){return failure(error);}}
export async function backupAllResetAction(token:string):Promise<AllResetResult>{try{const owner=await requireOwner();return {ok:true,review:await backUpAllInventoryReset(getDb(),owner.id,token)};}catch(error){return failure(error);}}
export async function resetInventoryAction(_state:ActionState,form:FormData):Promise<ActionState>{try{const owner=await requireOwner();await finishAllInventoryReset(getDb(),owner.id,String(form.get('token')||''),String(form.get('confirmation')||''));revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true};}catch(error){return failure(error);}}
