'use client';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import type {ActionState} from '@/lib/action-state';
import {AdminForm} from './form';
import {Input,Check} from './fields';
import {imageAction,removeImageAction,imagePrimaryAction,imageOrderAction} from '@/app/admin/actions';
import {directAdminImage} from '@/lib/admin-image-upload';
export type BagImage={id:string;url:string;altEn:string;altUr:string;isIllustrative:boolean;isPrimary:boolean;sortOrder:number};
export function BagImages({productId,nameEn,nameUr,weight,images,maxBytes}:{productId:string;nameEn:string;nameUr:string;weight:number|null;images:BagImage[];maxBytes:number}){
  const locale=useLocale(),t=useTranslations('Admin'),version=images.map(i=>`${i.id}:${i.url}:${i.sortOrder}:${i.isPrimary}`).join('|');
  const preferred=images.find(i=>i.isPrimary)||images[0];
  const [selection,setSelection]=useState({version,id:preferred?.id||'',adding:false});
  const [preview,setPreview]=useState<{url:string;version:string}|null>(null),[error,setError]=useState(false);const file=useRef<HTMLInputElement>(null);
  const selected=selection.adding&&selection.version!==version?preferred:images.find(i=>i.id===selection.id)||preferred;const adding=selection.version===version&&selection.adding;
  const previewUrl=preview?.version===version?preview.url:null;
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview,version]);
  function choose(add:boolean){setSelection({version,id:selected?.id||'',adding:add});setError(false);file.current?.click();}
  return <div className="bag-images"><div className="bag-photo">{previewUrl||selected?<Image src={previewUrl||selected!.url} alt={previewUrl?t('imagePreview'):locale==='ur'?selected!.altUr:selected!.altEn} fill sizes="(max-width:800px) 90vw, 40vw" unoptimized={!!previewUrl||selected?.url.startsWith('https:')}/>:<p>{t('noBagImage')}</p>}</div>
    {selected?.isIllustrative&&!previewUrl&&<p className="purchase-note">{t('illustrative')}</p>}
    {images.length>1&&<div className="bag-thumbs">{images.map(i=><button type="button" key={i.id} data-image-id={i.id} aria-label={`${t('selectImage')} ${i.sortOrder+1}`} aria-pressed={selected?.id===i.id} onClick={()=>{setSelection({version,id:i.id,adding:false});setPreview(null);}}><Image src={i.url} alt="" width={64} height={64} unoptimized={i.url.startsWith('https:')}/></button>)}</div>}
    <AdminForm action={async(state:ActionState,form:FormData)=>{try{const chosen=form.get('file');if(chosen instanceof File&&chosen.size){const uploaded=await directAdminImage(chosen,{purpose:'PRODUCT'});if(uploaded?.purpose==='PRODUCT'){form.delete('file');form.set('blobUploadId',uploaded.upload.id);}}}catch(error){return {ok:false,error:error instanceof Error&&['UNAUTHORIZED','STORAGE_UNAVAILABLE','INVALID_UPLOAD'].includes(error.message)?error.message:'ACTION_FAILED'};}const result=await imageAction(state,form);if(result.ok&&result.id){setSelection({version,id:result.id,adding:false});setPreview(null);}return result;}} label="saveImage"><input type="hidden" name="productId" value={productId}/><input type="hidden" name="imageId" value={adding?'':selected?.id||''}/><input type="hidden" name="packagingWeightKg" value={weight??''}/>
      <div className="bag-image-actions"><button type="button" className="button button-outline" onClick={()=>choose(true)}>{t('addImage')}</button><button type="button" className="button button-outline" disabled={!selected} onClick={()=>choose(false)}>{t('replaceImage')}</button></div>
      <input ref={file} aria-label={t('photoFile')} type="file" name="file" accept="image/jpeg,image/png,image/webp" className="sr-only" required={adding||!selected} onChange={e=>{const chosen=e.target.files?.[0];if(!chosen)return;if(chosen.size>maxBytes){setError(true);e.target.value='';return;}setError(false);setPreview({url:URL.createObjectURL(chosen),version});}}/>
      <p className="purchase-note">{t('imageFileLimit',{mb:maxBytes/(1024*1024)})}</p>
      <details><summary>{t('imageOptions')}</summary><Input key={`${selected?.id}-en-${adding}`} name="altEn" label={t('altEn')} value={adding?`${nameEn} ${weight||''} kg Bag`:selected?.altEn||`${nameEn} ${weight||''} kg Bag`}/><Input key={`${selected?.id}-ur-${adding}`} name="altUr" label={t('altUr')} value={adding?`${nameUr} ${weight||''} کلو کا توڑا`:selected?.altUr||`${nameUr} ${weight||''} کلو کا توڑا`}/></details>
      <input type="hidden" name="sortOrder" value={adding?images.length:selected?.sortOrder||0}/><Check key={`${selected?.id}-${adding}-${selected?.isPrimary}`} name="isPrimary" label={t('primary')} value={adding||selected?.isPrimary||!selected}/><Check key={`${selected?.id}-illustration-${adding}-${selected?.isIllustrative}`} name="isIllustrative" label={t('illustrative')} value={!adding&&selected?.isIllustrative}/>
    </AdminForm>{error&&<p role="alert" className="notice">{t('INVALID_UPLOAD')}</p>}
    {selected&&<div className="bag-image-actions"><AdminForm action={removeImageAction} label="removeImage"><input type="hidden" name="imageId" value={selected.id}/></AdminForm><AdminForm action={imagePrimaryAction} label="makePrimary"><input type="hidden" name="imageId" value={selected.id}/></AdminForm>{['up','down'].map(direction=><AdminForm key={direction} action={imageOrderAction} label={direction==='up'?'moveImageUp':'moveImageDown'}><input type="hidden" name="imageId" value={selected.id}/><input type="hidden" name="direction" value={direction}/></AdminForm>)}</div>}
  </div>;
}
