'use client';
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Menu,ShoppingBag,X,ArrowUpRight} from 'lucide-react';
import {Link,usePathname} from '@/i18n/navigation';
import {SiteControls} from '@/components/site-controls';
import {useCart} from '@/lib/cart';
import {useHydrated} from '@/lib/use-hydrated';
import {BrandMark} from './brand-mark';
export function Header(){
  const t=useTranslations('Store'),{count}=useCart(),hydrated=useHydrated(),pathname=usePathname();
  const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),[scrolled,setScrolled]=useState(false);
  const menuButton=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null),dialog=useRef<HTMLDialogElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const links=[{href:'/',label:t('home')},{href:'/shop',label:t('shop')},{href:'/categories',label:t('navCategories')},{href:'/about',label:t('about')},{href:'/contact',label:t('contact')},{href:'/track',label:t('trackOrder')}];
  const active=(href:string)=>pathname===href||(href==='/categories'&&pathname.startsWith('/categories/'))||(href==='/shop'&&pathname.startsWith('/products/'));
  function closeMenu(){setClosing(true);if(timer.current)clearTimeout(timer.current);timer.current=setTimeout(()=>{setOpen(false);setClosing(false);},window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:160);}
  useEffect(()=>{const onScroll=()=>setScrolled(window.scrollY>32);window.addEventListener('scroll',onScroll,{passive:true});return()=>window.removeEventListener('scroll',onScroll);},[]);
  useEffect(()=>()=>{if(timer.current)clearTimeout(timer.current);},[]);
  useEffect(()=>{
    if(!open)return;
    const previous=document.body.style.overflow,trigger=menuButton.current;document.body.style.overflow='hidden';
    // Native modal isolation does not mutate server-rendered inert attributes
    // while a streamed page is still hydrating.
    const modal=dialog.current;if(modal&&!modal.open)modal.showModal();
    function onKey(e:KeyboardEvent){if(e.key==='Escape')closeMenu();if(e.key==='Tab'){const targets=panel.current?.querySelectorAll<HTMLElement>('a,button:not(:disabled)');const first=targets?.[0],last=targets?.[targets.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}
    function onResize(){if(window.innerWidth>1100){setOpen(false);setClosing(false);}}
    document.addEventListener('keydown',onKey);window.addEventListener('resize',onResize);panel.current?.querySelector('button')?.focus();
    return()=>{document.removeEventListener('keydown',onKey);window.removeEventListener('resize',onResize);document.body.style.overflow=previous;if(modal?.open)modal.close();trigger?.focus();};
  },[open]);
  return <><a href="#main" className="skip-link">{t('skip')}</a>
    <div className="announcement"><span>{t('announcement')}</span><span className="announcement-note">{t('benefitPack')}</span></div>
    <header className="site-header" data-scrolled={scrolled}><div className="container header-inner">
      <Link href="/" className="wordmark" aria-label={t('brandHome')}><BrandMark/></Link>
      <nav aria-label={t('navigation')} className="desktop-nav">{links.map(l=><Link key={l.href} href={l.href} aria-current={active(l.href)?'page':undefined}>{l.label}</Link>)}</nav>
      <div className="header-actions"><SiteControls/><Link href="/cart" className="cart-link" aria-label={t('cartCount',{count})}><ShoppingBag size={20} strokeWidth={1.5} aria-hidden/><span className="cart-count" key={count}>{count}</span></Link>
        <button ref={menuButton} type="button" className="icon-button mobile-menu-button" disabled={!hydrated} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open?t('closeMenu'):t('openMenu')} onClick={()=>setOpen(true)}><Menu size={23} aria-hidden/></button>
      </div></div></header>
    {open&&<dialog ref={dialog} className={closing?'mobile-drawer is-closing':'mobile-drawer'} aria-modal="true" aria-label={t('mobileNavigation')} onCancel={event=>{event.preventDefault();closeMenu();}}><div className="drawer-scrim" onClick={closeMenu} aria-hidden/><nav ref={panel} id="mobile-navigation" aria-label={t('mobileNavigation')} className="mobile-nav">
      <div className="drawer-heading"><BrandMark/><button type="button" className="icon-button" aria-label={t('closeMenu')} onClick={closeMenu}><X size={22} aria-hidden/></button></div>
      {links.map((l,i)=><Link key={l.href} href={l.href} aria-current={active(l.href)?'page':undefined} onClick={closeMenu}><small aria-hidden>{String(i+1).padStart(2,'0')}</small>{l.label}<ArrowUpRight size={18} className="directional" aria-hidden/></Link>)}
      <div className="drawer-tools"><SiteControls/><Link href="/cart" className="cart-link" onClick={closeMenu} aria-label={t('cartCount',{count})}><ShoppingBag size={18} aria-hidden/><span>{count}</span></Link></div><p className="drawer-tagline" lang="en" dir="ltr">Have a rice day</p>
    </nav></dialog>}</>;
}
