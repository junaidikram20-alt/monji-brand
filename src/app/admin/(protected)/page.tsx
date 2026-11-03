import Link from 'next/link';
import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
export default async function Dashboard(){const {t}=await adminContext(),db=getDb(),pending=await db.order.count({where:{status:'PENDING'}});return <><h1>{t.dashboard}</h1><div className="admin-grid simple-dashboard">{[[t.products,t.manageProducts,'/admin/products'],[t.inventory,t.manageBags,'/admin/inventory'],[t.orders,t.orderRequests+' ('+pending+')','/admin/orders']].map(([title,description,href])=><Link className="admin-card" href={href} key={href}><h2>{title}</h2><p>{description}</p></Link>)}</div></>;}
