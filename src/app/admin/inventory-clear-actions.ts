'use server';
import {revalidatePath} from 'next/cache';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {prepareInventoryClear,continueInventoryClear,clearInventoryVariant,correctInventoryVariant,inventoryFailure} from '@/services/inventory-clear';
import type {InventoryClearResult,InventoryClearComplete} from '@/lib/inventory-clear';
const failure=inventoryFailure;
export async function reviewInventoryEditAction(variantId:string):Promise<InventoryClearResult>{try{const owner=await requireOwner();return {ok:true,review:await prepareInventoryClear(getDb(),owner.id,variantId,true)};}catch(error){return failure(error);}}
export async function correctInventoryAction(input:unknown):Promise<InventoryClearComplete>{try{const owner=await requireOwner();const result=await correctInventoryVariant(getDb(),owner.id,input);revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true,...result};}catch(error){return failure(error);}}
export async function reviewInventoryClearAction(variantId:string):Promise<InventoryClearResult>{try{const owner=await requireOwner();return {ok:true,review:await prepareInventoryClear(getDb(),owner.id,variantId)};}catch(error){return failure(error);}}
export async function continueInventoryClearAction(token:string):Promise<InventoryClearResult>{try{const owner=await requireOwner();return {ok:true,review:await continueInventoryClear(getDb(),owner.id,token)};}catch(error){return failure(error);}}
export async function clearInventoryAction(token:string,confirmation:string):Promise<InventoryClearComplete>{try{const owner=await requireOwner();const result=await clearInventoryVariant(getDb(),owner.id,token,confirmation);revalidatePath('/admin','layout');revalidatePath('/[locale]','layout');return {ok:true,...result};}catch(error){return failure(error);}}
