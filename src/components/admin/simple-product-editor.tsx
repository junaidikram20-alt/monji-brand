'use client';
import Image from 'next/image';
import {useActionState,useState,useRef} from 'react';
import {useLocale,useTranslations} from 'next-intl';
import {useRouter} from 'next/navigation';
import {simpleProductAction,simpleArchiveAction} from '@/app/admin/simple-actions';
import {AdminForm} from './form';
import type {ActionState} from '@/lib/action-state';
type Product={id:string;nameEn:string;nameUr:string;descriptionEn:string;descriptionUr:string;isActive:boolean;categoryId:string;archived:boolean;image:string|null;price25:string;price50:string};
export function SimpleProductEditor({product,categories,initialKey}:{product?:Product;categories:{id:string;nameEn:string;nameUr:string}[];initialKey:string}){
  const t=useTranslations('Admin'),locale=useLocale(),router=useRouter(),[key,setKey]=useState(initialKey),[file,setFile]=useState<File|null>(null),[name,setName]=useState(product?(locale==='ur'?product.nameUr:product.nameEn):''),[description,setDescription]=useState(product?(locale==='ur'?product.descriptionUr:product.descriptionEn):''),[otherName,setOtherName]=useState(product?(locale==='ur'?product.nameEn:product.nameUr):''),[otherDescription,setOtherDescription]=useState(product?(locale==='ur'?product.descriptionEn:product.descriptionUr):''),[price25,set25]=useState(product?.price25||''),[price50,set50]=useState(product?.price50||'');
  const fileInput=useRef<HTMLInputElement>(null);
  const [state,submit,pending]=useActionState(async(previous:ActionState,data:FormData)=>{if(file)data.set('file',file);const result=await simpleProductAction(previous,data);if(result.ok){setKey(crypto.randomUUID());setFile(null);if(fileInput.current)fileInput.current.value='';if(!product)router.replace('/admin/products/'+result.id);else router.refresh();}return result;},{ok:false});
  return <>{product?.archived&&<p role="status" className="notice">{t('archived')}</p>}<form action={submit} className="admin-form" data-testid="simple-product-editor" onReset={event=>event.preventDefault()}><fieldset disabled={pending||product?.archived}>
    <input name="id" type="hidden" value={product?.id||''}/><input name="locale" type="hidden" value={locale}/><input name="idempotencyKey" type="hidden" value={key}/>
    <label className="field"><span>{t('simpleProductName')}</span><input aria-label={t('simpleProductName')} name="name" required minLength={2} maxLength={120} value={name} onChange={e=>setName(e.target.value)}/></label>
    <label className="field"><span>{t('simpleDescription')}</span><textarea aria-label={t('simpleDescription')} name="description" maxLength={4000} value={description} onChange={e=>setDescription(e.target.value)}/></label>
    {product?.image&&<div className="simple-product-photo"><Image src={product.image} alt={name} width={180} height={150} unoptimized/></div>}
    <label className="field"><span>{t(product?'replaceImage':'simpleProductImage')}</span><input ref={fileInput} aria-label={t(product?'replaceImage':'simpleProductImage')} name="file" type="file" accept="image/jpeg,image/png,image/webp" required={!product&&!file} onChange={e=>setFile(e.target.files?.[0]||null)}/>{file&&<small>{file.name}</small>}</label><small>{t('oneProductPhoto')}</small>
    <label className="field"><span>{t('price25')}</span><input aria-label={t('price25')} name="price25" required type="number" min="0.01" max="9999999999.99" step="0.01" value={price25} onChange={e=>set25(e.target.value)}/></label>
    <label className="field"><span>{t('price50')}</span><input aria-label={t('price50')} name="price50" required type="number" min="0.01" max="9999999999.99" step="0.01" value={price50} onChange={e=>set50(e.target.value)}/></label>
    <details><summary>{t('translationsAndCategory')}</summary><label className="field"><span>{t('otherLanguageName')}</span><input aria-label={t('otherLanguageName')} name="otherName" maxLength={120} value={otherName} onChange={e=>setOtherName(e.target.value)}/></label><label className="field"><span>{t('otherLanguageDescription')}</span><textarea aria-label={t('otherLanguageDescription')} name="otherDescription" maxLength={4000} value={otherDescription} onChange={e=>setOtherDescription(e.target.value)}/></label><label className="field"><span>{t('category')}</span><select aria-label={t('category')} name="categoryId" defaultValue={product?.categoryId||''}><option value="">{t('automaticCategory')}</option>{categories.map(c=><option value={c.id} key={c.id}>{locale==='ur'?c.nameUr:c.nameEn}</option>)}</select></label></details>
    {product&&<label className="check-label"><input name="published" type="checkbox" defaultChecked={product.isActive}/>{t('showOnWebsite')}</label>}
    <button className="button" name="intent" value={product?'SAVE':'PUBLISH'}>{t(pending?'saving':product?'save':'savePublish')}</button>
  </fieldset><div role="status">{state.ok&&!pending&&t('saved')}</div>{state.error&&!pending&&<p role="alert" className="notice">{t(state.error)}</p>}</form>
  {product&&!product.archived&&<details className="admin-card"><summary>{t('archiveProduct')}</summary><p>{t('archiveProductNote')}</p><AdminForm action={simpleArchiveAction} label="archiveProduct"><input name="id" type="hidden" value={product.id}/></AdminForm></details>}</>;
}
