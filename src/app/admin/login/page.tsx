import {cookies} from 'next/headers';
import {AdminLogin} from '@/components/admin/login';
import {AdminControls} from '@/components/admin/controls';
import Link from 'next/link';
import {adminLoginReady} from '@/lib/admin-readiness';
export default async function LoginPage({searchParams}:{searchParams:Promise<{account?:string}>}) {const locale=(await cookies()).get('monji_admin_locale')?.value==='ur'?'ur':'en';const {Admin:t}=(await import(`../../../../messages/admin.${locale}.json`)).default;const state=(await searchParams).account;const notice=state==='password-changed'?t.accountPasswordChanged:state==='email-changed'?t.accountEmailChanged:state==='reauth-required'?t.accountRecentLoginRequired:null;return <main className="admin-login"><Link href="/en" className="wordmark">MONJI<span>BRAND</span></Link><AdminControls/><h1>{t.loginTitle}</h1><p>{t.loginIntro}</p>{notice&&<p className="notice" role="status">{notice}</p>}<AdminLogin configured={await adminLoginReady()}/></main>;}
