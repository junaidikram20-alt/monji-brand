'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import Image from 'next/image';
import {ArrowLeft,ArrowRight,Leaf,Pause,Play,Truck} from 'lucide-react';
import {Link} from '@/i18n/navigation';
import {localizedText,type PageDocument,type Slide} from '@/lib/cms';
import styles from './hero-slider.module.css';
const imageKey=(slide:Slide)=>`${slide.id}:${slide.image!.url}`;
type HeroPresentation={shopLabel:string;shopNowLabel:string;quality:string;bags:string;delivery:string};
function RiceSack(){return <svg viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 8 6.5 3.5c1.7.8 3.7.8 5.5 0 1.8.8 3.8.8 5.5 0L16 8M7.5 8.5h9M8.2 9.5c-2.8 2.8-4.7 5.5-4.7 9 0 3.3 2.8 4.5 8.5 4.5s8.5-1.2 8.5-4.5c0-3.5-1.9-6.2-4.7-9"/></svg>;}
export function HeroSlider({slides,settings,locale,eyebrow,note,presentation}:{slides:PageDocument['slides'];settings:PageDocument['slider'];locale:string;eyebrow:string;note:string;presentation?:HeroPresentation}){
  const visible=useMemo(()=>slides.filter(s=>s.visible&&s.image),[slides]),[index,setIndex]=useState(0),[hover,setHover]=useState(false),[focus,setFocus]=useState(false),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(true),[hidden,setHidden]=useState(false),[ready,setReady]=useState<Record<string,boolean>>({}),[requested,setRequested]=useState<{key:string;automatic:boolean}|null>(null),start=useRef<{x:number;y:number}|null>(null);
  const count=visible.length,active=index%Math.max(1,count),ur=locale==='ur';
  const running=count>1&&settings.autoplay&&!paused&&!focus&&!(hover&&settings.pauseOnHover)&&!reduced&&!hidden;
  useEffect(()=>{const query=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(query.matches);update();query.addEventListener('change',update);return()=>query.removeEventListener('change',update);},[]);
  useEffect(()=>{const update=()=>setHidden(document.hidden);update();document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
  const next=count?(active+1)%count:0,nextKey=count?imageKey(visible[next]):'';
  useEffect(()=>{if(!running)return;const timer=setTimeout(()=>{if(ready[nextKey])setIndex(next);else setRequested({key:nextKey,automatic:true});},settings.duration);return()=>clearTimeout(timer);},[running,settings.duration,active,next,nextKey,ready]);
  function go(target:number){if(!count)return;const next=(target+count)%count,key=imageKey(visible[next]);if(ready[key]){setRequested(null);setIndex(next);}else setRequested({key,automatic:false});}
  function move(delta:number){go(active+delta);}
  if(!count)return <section className={styles.fallback}><p className="eyebrow">{eyebrow}</p><h1>Monji Brand</h1><p>{note}</p></section>;
  return <section className={`${styles.hero} ${settings.transition==='slide'?styles.sliding:''}`} aria-roledescription={ur?'سلائیڈر':'carousel'} aria-label={ur?'مونجی برانڈ':'Monji Brand'} tabIndex={count>1?0:undefined} data-testid="hero-slider" data-active-slide={active} data-motion={count>1&&!reduced} data-running={running} onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocusCapture={()=>setFocus(true)} onBlurCapture={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false);}} onKeyDown={e=>{if(count<2||(e.target as HTMLElement).closest('input,textarea,select'))return;if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();if(e.key==='Home')go(0);else if(e.key==='End')go(count-1);else move((e.key==='ArrowRight'?1:-1)*(ur?-1:1));}else if(e.key===' '&&e.target===e.currentTarget){e.preventDefault();setPaused(v=>!v);}}} onTouchStart={e=>{start.current=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;}} onTouchCancel={()=>{start.current=null;}} onTouchEnd={e=>{if(settings.swipe&&count>1&&start.current&&e.changedTouches[0]){const distance=e.changedTouches[0].clientX-start.current.x,vertical=e.changedTouches[0].clientY-start.current.y;if(Math.abs(distance)>45&&Math.abs(distance)>Math.abs(vertical)*1.2)move((distance<0?1:-1)*(ur?-1:1));}start.current=null;}} style={{'--hero-speed':`${reduced?0:settings.speed}ms`,'--hero-zoom':`${Math.max(8000,settings.duration*2)}ms`,'--hero-play':running?'running':'paused'} as React.CSSProperties}>
    {visible.map((slide,i)=><article key={slide.id} className={`${styles.slide} ${i===active?styles.active:''}`} aria-hidden={i!==active} inert={i!==active} role="group" aria-roledescription={ur?'سلائیڈ':'slide'} aria-label={`${i+1} / ${count}`}>
      {slide.image&&<Image className={styles.image} src={slide.image.url} alt={localizedText(slide.image.alt,locale)} fill sizes="100vw" preload={i===0} loading={i===0?undefined:i===active||i===next||requested?.key===imageKey(slide)?'eager':'lazy'} onLoad={()=>{const key=imageKey(slide);setReady(previous=>previous[key]?previous:{...previous,[key]:true});if(requested?.key===key&&(!requested.automatic||running)){setIndex(i);setRequested(null);}}} onError={()=>{if(requested?.key===imageKey(slide))setRequested(null);}} unoptimized={slide.image.url.startsWith('https:')||slide.image.url.startsWith('/api/website-media/')}/>}
      <div className={styles.shade}/><div className={`container ${styles.copy}`}><p className="eyebrow">{eyebrow}</p><h1>{localizedText(slide.heading,locale)}</h1><p className={styles.description}>{localizedText(slide.description,locale)}</p>{localizedText(slide.button,locale)&&<Link className="button button-gold" href={slide.href}>{presentation&&slide.href==='/shop'&&localizedText(slide.button,locale)===presentation.shopLabel?presentation.shopNowLabel:localizedText(slide.button,locale)}<ArrowRight size={21} className="directional" aria-hidden/></Link>}
        {presentation&&<ul className={styles.highlights}><li><Leaf aria-hidden strokeWidth={1.4}/><span>{presentation.quality}</span></li><li><RiceSack/><span>{presentation.bags}</span></li><li><Truck aria-hidden strokeWidth={1.4}/><span>{presentation.delivery}</span></li></ul>}
        <p className={styles.note}>{note}</p></div>
    </article>)}
    {count>1&&<div className={styles.controls}>
      {settings.arrows&&<button type="button" aria-label={ur?'پچھلی سلائیڈ':'Previous slide'} onClick={()=>move(-1)}><ArrowLeft size={18}/></button>}
      {settings.dots&&<div className={styles.dots}>{visible.map((s,i)=><button key={s.id} type="button" aria-label={`${ur?'سلائیڈ':'Slide'} ${i+1}`} aria-current={i===active?'true':undefined} onClick={()=>go(i)}><span/></button>)}</div>}
      {settings.arrows&&<button type="button" aria-label={ur?'اگلی سلائیڈ':'Next slide'} onClick={()=>move(1)}><ArrowRight size={18}/></button>}
      {settings.autoplay&&!reduced&&<button type="button" aria-label={paused?(ur?'سلائیڈر چلائیں':'Play slideshow'):(ur?'سلائیڈر روکیں':'Pause slideshow')} onClick={()=>setPaused(v=>!v)}>{paused?<Play size={16}/>:<Pause size={16}/>}</button>}
    </div>}
  </section>;
}
