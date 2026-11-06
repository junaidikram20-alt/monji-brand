'use client';
import {useEffect,useRef,useState} from 'react';
import {useTranslations} from 'next-intl';
import {Menu,ShoppingBag,X,ArrowUpRight} from 'lucide-react';
import {Link,usePathname} from '@/i18n/navigation';
import {SiteControls} from '@/components/site-controls';
import {useCart} from '@/lib/cart';
import {useHydrated} from '@/lib/use-hydrated';
import {BrandMark} from './brand-mark';
import {CartPreview} from './cart-preview';
function AnnouncementRiceBag(){
  return <svg className="announcement-rice-bag" width="20" height="22" viewBox="0 0 24 26" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M8 8 6.5 3.5c1.7.8 3.7.8 5.5 0 1.8.8 3.8.8 5.5 0L16 8M7.5 8.5h9M8.2 9.5c-2.8 2.8-4.7 5.5-4.7 9 0 3.3 2.8 4.5 8.5 4.5s8.5-1.2 8.5-4.5c0-3.5-1.9-6.2-4.7-9"/>
    <ellipse cx="9.7" cy="16.6" rx="1" ry="2.3" transform="rotate(-28 9.7 16.6)"/>
    <ellipse cx="14.2" cy="17" rx="1" ry="2.3" transform="rotate(25 14.2 17)"/>
  </svg>;
}
export function Header(){
  const t=useTranslations('Store'),foundation=useTranslations('Foundation'),{count}=useCart(),hydrated=useHydrated(),pathname=usePathname();
  const [open,setOpen]=useState(false),[closing,setClosing]=useState(false),[scrolled,setScrolled]=useState(false);
  const menuButton=useRef<HTMLButtonElement>(null),panel=useRef<HTMLElement>(null),dialog=useRef<HTMLDialogElement>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const links=[{href:'/',label:t('home')},{href:'/shop',label:t('shop')},{href:'/categories',label:t('navCategories')},{href:'/about',label:t('about')},{href:'/contact',label:t('contact')},{href:'/track',label:t('trackOrder')}];
  const announcement=foundation('premiumRiceAnnouncement');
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
    <div className="announcement announcement-premium" tabIndex={0}>
      <span className="announcement-message" dir="auto"><span>{announcement}</span><AnnouncementRiceBag/></span>
      <div className="announcement-track" aria-hidden="true">{[0,1].map(group=><div className="announcement-group" key={group}>{[0,1,2].map(copy=><span className="announcement-copy" dir="auto" key={copy}><span>{announcement}</span><AnnouncementRiceBag/></span>)}</div>)}</div>
    </div>
  <header className="site-header" data-home={pathname==='/'} data-scrolled={scrolled}><div className="container header-inner">
      <Link href="/" className="wordmark" aria-label={t('brandHome')}><BrandMark showTagline={false}/></Link>
      <nav aria-label={t('navigation')} className="desktop-nav">{links.map(l=><Link key={l.href} href={l.href} aria-current={active(l.href)?'page':undefined}>{l.label}</Link>)}</nav>
      <div className="header-actions"><SiteControls/><CartPreview count={count}/>
        <button ref={menuButton} type="button" className="icon-button mobile-menu-button" disabled={!hydrated} aria-expanded={open} aria-controls="mobile-navigation" aria-label={open?t('closeMenu'):t('openMenu')} onClick={()=>setOpen(true)}><Menu size={23} aria-hidden/></button>
      </div></div></header>
    {open&&<dialog ref={dialog} className={closing?'mobile-drawer is-closing':'mobile-drawer'} aria-modal="true" aria-label={t('mobileNavigation')} onCancel={event=>{event.preventDefault();closeMenu();}}><div className="drawer-scrim" onClick={closeMenu} aria-hidden/><nav ref={panel} id="mobile-navigation" aria-label={t('mobileNavigation')} className="mobile-nav">
      <div className="drawer-heading"><BrandMark/><button type="button" className="icon-button" aria-label={t('closeMenu')} onClick={closeMenu}><X size={22} aria-hidden/></button></div>
      {links.map((l,i)=><Link key={l.href} href={l.href} aria-current={active(l.href)?'page':undefined} onClick={closeMenu}><small aria-hidden>{String(i+1).padStart(2,'0')}</small>{l.label}<ArrowUpRight size={18} className="directional" aria-hidden/></Link>)}
      <div className="drawer-tools"><SiteControls/><Link href="/cart" className="cart-link" onClick={closeMenu} aria-label={t('cartCount',{count})}><ShoppingBag size={18} aria-hidden/><span>{count}</span></Link></div><p className="drawer-tagline" lang="en" dir="ltr">Have a rice day</p>
    </nav></dialog>}</>;
}
