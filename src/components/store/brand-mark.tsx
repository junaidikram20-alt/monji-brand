'use client';
import Image from 'next/image';
import {createContext,useContext} from 'react';
import {useLocale} from 'next-intl';
import {defaultBrandLogos,type BrandImages} from '@/lib/branding';

const Branding=createContext<BrandImages>(defaultBrandLogos);
export function BrandingProvider({images,children}:{images:BrandImages;children:React.ReactNode}){
  return <Branding.Provider value={images}>{children}</Branding.Provider>;
}

export function BrandMark({placement='header'}:{placement?:'header'|'footer'}) {
  const images=useContext(Branding),locale=useLocale();
  return <><span className="brand-name brand-art">{(['Light','Dark'] as const).map(theme=>{const key=`logo${theme}` as const,image=images[key]||defaultBrandLogos[key];return <Image key={key} src={image.url} fill sizes={placement==='footer'?'216px':'160px'} alt={locale==='ur'?image.alt.ur:image.alt.en} className={`brand-logo brand-logo-${theme.toLowerCase()}`} unoptimized={image.url.startsWith('https:')||image.url.startsWith('/api/website-media/')}/>;})}</span><small className="brand-tagline" lang="en" dir="ltr">Have a rice day</small></>;
}
