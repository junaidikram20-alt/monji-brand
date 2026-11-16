import {redirect} from 'next/navigation';
// Verification links from the previous workflow can no longer mutate accounts.
export default function ConfirmEmailPage(){redirect('/admin/security');}
