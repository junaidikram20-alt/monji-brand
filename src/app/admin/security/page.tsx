import Link from 'next/link';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {AdminSecurity} from '@/components/admin/security';
import {AdminControls} from '@/components/admin/controls';
export default async function SecurityPage() {
  let owner; try {owner = await requireOwner({allowEnrollment: true});} catch {redirect('/admin/login');}
  const locale = (await cookies()).get('monji_admin_locale')?.value === 'ur' ? 'ur' : 'en';
  const {Admin: t} = (await import(`../../../../messages/admin.${locale}.json`)).default;
  const logs = owner.twoFactorEnabled ? await getDb().auditLog.findMany({orderBy: {createdAt: 'desc'}, take: 50}) : [];
  return <main className="admin-main container"><AdminControls logout/><Link className="text-link" href="/admin">{t.dashboard}</Link><h1>{t.security}</h1><AdminSecurity enabled={owner.twoFactorEnabled}/>{logs.length > 0 && <section className="admin-card"><h2>{t.auditLog}</h2><div style={{overflowX: 'auto'}}><table><thead><tr><th>{t.created}</th><th>{t.action}</th><th>{t.entity}</th></tr></thead><tbody>{logs.map(log => <tr key={log.id}><td>{log.createdAt.toISOString()}</td><td>{log.action}</td><td>{log.entity}: {log.entityId}</td></tr>)}</tbody></table></div></section>}</main>;
}
