import Link from 'next/link';
import {adminContext} from '@/lib/admin-context';
import {AdminControls} from '@/components/admin/controls';
import {AdminNavigation} from '@/components/admin/navigation';
import {getDb} from '@/lib/db';
export default async function ProtectedLayout({children}:{children:React.ReactNode}){
  const {t}=await adminContext(),unread=await getDb().notification.count({where:{audience:'OWNER',readAt:null}});
  const links=[{href:'/admin',text:t.dashboard},{href:'/admin/categories',text:t.categories},{href:'/admin/products',text:t.products},{href:'/admin/inventory',text:t.inventory},{href:'/admin/discounts',text:t.discounts},{href:'/admin/orders',text:t.orders},{href:'/admin/payments',text:t.payments},{href:'/admin/notifications',text:`${t.notifications} (${unread})`},{href:'/admin/settings',text:t.settings},{href:'/admin/website-content',text:t.websiteContent},{href:'/admin/security',text:t.security}];
  return <div className="admin-shell"><a href="#admin-main" className="skip-link">{t.skipContent}</a><header className="admin-header"><Link href="/admin" className="admin-brand">MONJI <span>{t.owner}</span></Link><AdminControls logout/></header><div className="admin-body"><AdminNavigation moreLabel={t.moreOptions} label={t.navigation} links={links} storefront={{href:process.env.PUBLIC_SITE_ORIGIN?`${process.env.PUBLIC_SITE_ORIGIN}/en`:'/en',text:t.storefront}}/><main id="admin-main" className="admin-main">{children}</main></div></div>;
}
