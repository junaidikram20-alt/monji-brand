'use server';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {addWebsiteMedia,removeWebsiteMedia,savePage} from '@/services/website-cms';
import {pageSlugs,validateDocument} from '@/lib/cms';
function safeError(error:unknown){const message=error instanceof Error?error.message:'';return message==='UNAUTHORIZED'||message==='MFA_REQUIRED'||/^CMS_[A-Z_]+$/.test(message)?message:error instanceof z.ZodError?'CMS_INVALID':'CMS_FAILED';}
export async function saveWebsitePage(input:unknown){
  try{const owner=await requireOwner(),data=z.object({slug:z.enum(pageSlugs),document:z.unknown(),version:z.number().int().positive(),mode:z.enum(['draft','publish','restore','defaults']),confirmed:z.boolean().default(false)}).parse(input);
    const row=await savePage(getDb(),owner.id,data.slug,data.document,data.version,data.mode,data.confirmed);
    revalidatePath('/admin/website-content');if(data.mode==='publish')revalidatePath('/[locale]','layout');
    return {ok:true as const,version:row.version,document:validateDocument(data.slug,row.draft)};
  }catch(error){return {ok:false as const,error:safeError(error)};}
}
export async function uploadWebsiteMedia(form:FormData){
  try{const owner=await requireOwner(),file=form.get('file');if(!(file instanceof File))throw new Error('CMS_UPLOAD');
    const media=await addWebsiteMedia(getDb(),owner.id,file,String(form.get('altEn')||''),String(form.get('altUr')||''),form.has('operation')?z.uuid().parse(form.get('operation')):undefined);
    return {ok:true as const,media:{id:media.id,url:media.url,fileName:media.fileName,width:media.width,height:media.height,altEn:media.altEn,altUr:media.altUr,managed:media.managed}};
  }catch(error){return {ok:false as const,error:safeError(error)};}
}
export async function deleteWebsiteMedia(id:string){
  try{const owner=await requireOwner();await removeWebsiteMedia(getDb(),owner.id,z.string().max(80).parse(id));revalidatePath('/admin/website-content');return {ok:true as const};}catch(error){return {ok:false as const,error:safeError(error)};}
}
