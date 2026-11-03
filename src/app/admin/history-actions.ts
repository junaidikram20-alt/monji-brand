'use server';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {revalidatePath} from 'next/cache';
import {prepareHistoryReset,continueHistoryReset,resetHistoryView} from '@/services/inventory-history-reset';
type Review={token:string;count:number;scope:string|null};
export type HistoryResult={ok:true;review:Review}|{ok:true;count:number}|{ok:false;error:string};
function failure(e:unknown):HistoryResult{const message=e instanceof Error?e.message:'';return {ok:false,error:/^HISTORY_[A-Z_]+$/.test(message)||['UNAUTHORIZED','MFA_REQUIRED','INVALID_INPUT'].includes(message)?message:'ACTION_FAILED'};}
export async function reviewHistoryAction(scope:string|null):Promise<HistoryResult>{try{const owner=await requireOwner();return {ok:true,review:await prepareHistoryReset(getDb(),owner.id,scope)};}catch(e){return failure(e);}}
export async function continueHistoryAction(token:string):Promise<HistoryResult>{try{const owner=await requireOwner();return {ok:true,review:await continueHistoryReset(getDb(),owner.id,token)};}catch(e){return failure(e);}}
export async function resetHistoryAction(token:string,confirmation:string):Promise<HistoryResult>{try{const owner=await requireOwner();const result=await resetHistoryView(getDb(),owner.id,token,confirmation);revalidatePath('/admin/inventory');return {ok:true,...result};}catch(e){return failure(e);}}
