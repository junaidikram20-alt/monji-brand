import {notFound,redirect} from 'next/navigation';
import {adminContext} from '@/lib/admin-context';
export default async function ResetInventory(){await adminContext();if(process.env.NODE_ENV==='production')notFound();redirect('/admin/inventory#inventory-danger-zone');}
