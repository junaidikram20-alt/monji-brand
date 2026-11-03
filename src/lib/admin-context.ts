import 'server-only';
import {cache} from 'react';
import {cookies} from 'next/headers';
import {redirect} from 'next/navigation';
import {requireOwner} from './auth';
export const adminContext=cache(async function adminContext() {let owner;try{owner=await requireOwner();}catch(error){redirect(error instanceof Error && error.message==='MFA_REQUIRED'?'/admin/security':'/admin/login');}const locale=(await cookies()).get('monji_admin_locale')?.value==='ur'?'ur':'en';const {Admin:t}=(await import(`../../messages/admin.${locale}.json`)).default;return {owner,locale,t};});
