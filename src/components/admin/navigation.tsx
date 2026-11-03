'use client';
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {LayoutDashboard,Layers,Package,Warehouse,Tags,ClipboardList,Wallet,Bell,Settings,PanelsTopLeft,ShieldCheck,ArrowUpRight} from 'lucide-react';
const icons:Record<string,typeof LayoutDashboard>={'/admin':LayoutDashboard,'/admin/categories':Layers,'/admin/products':Package,'/admin/inventory':Warehouse,'/admin/discounts':Tags,'/admin/orders':ClipboardList,'/admin/payments':Wallet,'/admin/notifications':Bell,'/admin/settings':Settings,'/admin/website-content':PanelsTopLeft,'/admin/security':ShieldCheck};
export function AdminNavigation({label,links,storefront,moreLabel}:{label:string;links:{href:string;text:string}[];storefront:{href:string;text:string};moreLabel?:string}){
  const pathname=usePathname();
  const item=(link:{href:string;text:string})=>{const Icon=icons[link.href];const active=link.href==='/admin'?pathname===link.href:pathname===link.href||pathname.startsWith(link.href+'/');return <Link key={link.href} href={link.href} aria-current={active?'page':undefined}>{Icon&&<Icon size={18} strokeWidth={1.6} aria-hidden/>}<span>{link.text}</span></Link>;};
  const primary=links.filter(l=>['/admin','/admin/products','/admin/inventory','/admin/orders','/admin/website-content'].includes(l.href)),secondary=links.filter(l=>!primary.includes(l));
  return <nav className="admin-nav" aria-label={label}>{primary.map(item)}<details><summary>{moreLabel}</summary>{secondary.map(item)}</details><Link className="admin-storefront" href={storefront.href}><ArrowUpRight size={18} aria-hidden/><span>{storefront.text}</span></Link></nav>;
}
