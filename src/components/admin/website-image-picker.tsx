'use client';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {uploadWebsiteMedia} from '@/app/admin/website-content-actions';
import {bi,localizedText,type PageDocument} from '@/lib/cms';
import {cmsLabels} from '@/lib/cms-labels';
import type {MediaChoice} from './website-content-editor';
import styles from './website-content-editor.module.css';
import {Pencil,Trash2,Eye} from 'lucide-react';
import {mediaThumbnail,directMedia,mediaPurpose} from '@/lib/cms-media';
import {inventoryRequest} from '@/lib/inventory-request';
import {directAdminImage} from '@/lib/admin-image-upload';
type Photo=PageDocument['slides'][number]['image'];
export function WebsiteImagePicker({photo,media,locale,onChange,onUploaded,onBusy,purpose='all'}:{photo:Photo;media:MediaChoice[];locale:'en'|'ur';onChange:(photo:Photo)=>void;onUploaded:(media:MediaChoice)=>void;onBusy:(busy:boolean)=>void;purpose?:string}){
  const t=cmsLabels[locale],input=useRef<HTMLInputElement>(null),operation=useRef(crypto.randomUUID()),uploadBusy=useRef(false),[file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [existing,setExisting]=useState(false),[search,setSearch]=useState(''),[filter,setFilter]=useState(purpose),[shown,setShown]=useState(48);
  const matching=media.filter(m=>(filter==='all'||mediaPurpose(m)===filter)&&`${m.fileName} ${m.altEn} ${m.altUr}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  async function upload(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(!file||uploadBusy.current)return;uploadBusy.current=true;const data=new FormData(event.currentTarget);data.set('file',file);data.set('operation',operation.current);setBusy(true);onBusy(true);setError('');
    try{const direct=await directAdminImage(file,{purpose:'WEBSITE',operation:operation.current,altEn:String(data.get('altEn')||''),altUr:String(data.get('altUr')||'')});const result=direct?.purpose==='WEBSITE'?{ok:true as const,media:direct.media}:await inventoryRequest(uploadWebsiteMedia(data));if(!result.ok){setError(t.errors[result.error as keyof typeof t.errors]||t.failed);return;}onChange({url:result.media.url,alt:bi(result.media.altEn,result.media.altUr)});onUploaded(result.media);setFile(null);setPreview('');if(input.current)input.current.value='';}
    catch{setError(t.uploadUncertain);}finally{uploadBusy.current=false;setBusy(false);onBusy(false);}
  }
  return <div data-testid="website-image-picker">
    <div className={styles.imageCard}>
      {photo?<Image src={mediaThumbnail(photo.url)} alt={localizedText(photo.alt,locale)} width={320} height={180} sizes="(max-width:640px) 90vw, 300px" unoptimized={directMedia(photo.url)} style={{objectFit:'contain'}}/>:<div className={styles.noPhoto}>{t.empty}</div>}
      <div className={styles.imageActions}><button type="button" disabled={busy} aria-label={photo?t.replaceImage:t.uploadNew} title={photo?t.replaceImage:t.uploadNew} onClick={()=>input.current?.click()}><Pencil size={16}/></button>{photo&&<button type="button" aria-label={t.remove} title={t.remove} onClick={()=>{if(confirm(t.confirmRemove))onChange(null);}}><Trash2 size={16}/></button>}</div>
      <span className={styles.imageLabel}>{photo?(media.find(m=>m.url===photo.url)?.fileName||localizedText(photo.alt,locale)):t.image}</span>
    </div>
    <div className={styles.imageSecondary}><button type="button" disabled={busy} aria-expanded={existing} onClick={()=>setExisting(v=>!v)}>{t.chooseExisting}</button>{photo&&<a href={photo.url} target="_blank" rel="noreferrer" aria-label={t.previewImage}><Eye size={14}/>{t.previewImage}</a>}</div>
      <input ref={input} hidden type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" aria-label={t.uploadNew} onChange={event=>{setError('');const selected=event.target.files?.[0];if(!selected)return;if(!['image/jpeg','image/png','image/webp'].includes(selected.type)){setError(t.errors.CMS_UPLOAD);event.target.value='';return;}operation.current=crypto.randomUUID();setFile(selected);setPreview(URL.createObjectURL(selected));}}/>
      {file&&<form onSubmit={event=>void upload(event)} className={styles.inlineUpload}>
        <p>{file.name}</p>{preview&&<Image src={preview} alt={t.image} width={480} height={270} unoptimized className={styles.uploadPreview} data-testid="new-image-preview"/>}
        <label className="field"><span>{t.alt} — {t.english}</span><input name="altEn" required maxLength={300} defaultValue={photo?.alt.en||''}/></label>
        <label className="field"><span>{t.alt} — {t.urdu}</span><input name="altUr" required maxLength={300} dir="rtl" defaultValue={photo?.alt.ur||''}/></label>
        <div className={styles.toolbar}><button type="submit" disabled={busy}>{busy?t.busy:t.uploadUse}</button><button type="button" disabled={busy} onClick={()=>{setFile(null);setPreview('');if(input.current)input.current.value='';}}>{t.cancelUpload}</button></div>
      </form>}
      {existing&&<div className={styles.existing}><div className={styles.mediaFilters}><label className="field"><span>{t.searchMedia}</span><input aria-label={t.searchMedia} value={search} onChange={e=>{setSearch(e.target.value);setShown(48);}}/></label><label className="field"><span>{t.imagePurpose}</span><select aria-label={t.imagePurpose} value={filter} onChange={e=>{setFilter(e.target.value);setShown(48);}}>{(['all','banners','portraits','website'] as const).map(kind=><option key={kind} value={kind}>{t[kind]}</option>)}</select></label></div><div className={styles.mediaGrid}>{matching.slice(0,shown).map(m=><button type="button" key={m.id} onClick={()=>{onChange({url:m.url,alt:bi(m.altEn,m.altUr)});setExisting(false);}}><Image src={mediaThumbnail(m.url,160)} alt={locale==='ur'?m.altUr:m.altEn} width={140} height={90} sizes="160px" unoptimized={directMedia(m.url)}/><small>{m.fileName}</small><span>{t.choose}</span></button>)}</div>{!matching.length&&<p>{t.noMedia}</p>}{matching.length>shown&&<button type="button" onClick={()=>setShown(n=>n+48)}>{t.loadMore}</button>}</div>}
    {error&&<p role="alert" className="notice">{error}</p>}
    {photo&&<details className={styles.optional}><summary>{t.alt}</summary><div className={styles.bilingual}>{(['en','ur'] as const).map(language=><label key={language} className="field"><span>{t.alt} — {language==='en'?t.english:t.urdu}</span><textarea aria-label={`${t.alt} — ${language==='en'?t.english:t.urdu}`} maxLength={6000} dir={language==='ur'?'rtl':undefined} value={photo.alt[language]} onChange={event=>onChange({...photo,alt:{...photo.alt,[language]:event.target.value}})}/></label>)}</div></details>}
  </div>;
}
