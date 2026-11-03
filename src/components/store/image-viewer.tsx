'use client';
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Expand,X} from 'lucide-react';
import {RiceImage} from './rice-image';

export function ImageViewer({src,alt}:{src:string;alt:string}){
  const t=useTranslations('Store'),dialog=useRef<HTMLDialogElement>(null),overflow=useRef<string|null>(null),[visible,setVisible]=useState(false);
  function restore(){if(overflow.current!==null){document.body.style.overflow=overflow.current;overflow.current=null;}}
  useEffect(()=>()=>{if(overflow.current!==null)document.body.style.overflow=overflow.current;},[]);
  return <><button type="button" className="image-expand" aria-label={t('zoomImage')} onClick={()=>{setVisible(true);overflow.current=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.showModal();}}><Expand size={18} aria-hidden/></button>
    <dialog ref={dialog} className="image-viewer" aria-label={t('zoomImage')} onClose={()=>{restore();setVisible(false);}} onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close();}}>
      <div className="image-viewer-content"><button type="button" className="icon-button image-viewer-close" aria-label={t('closeImage')} onClick={()=>dialog.current?.close()}><X aria-hidden/></button><div className="image-viewer-photo">{visible&&<RiceImage src={src} alt={alt} sizes="90vw"/>}</div><p>{alt}</p></div>
    </dialog></>;
}
