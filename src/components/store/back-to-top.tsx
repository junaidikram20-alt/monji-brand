'use client';
import {useEffect,useState} from 'react';
import {ArrowUp} from 'lucide-react';
import {useTranslations} from 'next-intl';
export function BackToTop(){
  const t=useTranslations('Store'),[visible,setVisible]=useState(false);
  useEffect(()=>{const update=()=>setVisible(window.scrollY>650);window.addEventListener('scroll',update,{passive:true});return()=>window.removeEventListener('scroll',update);},[]);
  return <button type="button" hidden={!visible} className="back-to-top" aria-label={t('backToTop')} onClick={()=>window.scrollTo({top:0,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}><ArrowUp size={19} aria-hidden/></button>;
}
