import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {PaymentReviewCard} from '@/components/admin/payment-review';
export default async function Payments() {const {t,locale}=await adminContext();const claims=await getDb().paymentClaim.findMany({include:{order:true,reviews:{orderBy:{createdAt:'desc'}}},orderBy:{createdAt:'desc'},take:100});return <><h1>{t.payments}</h1>{claims.map(c=><PaymentReviewCard key={c.id} claim={c} t={t} locale={locale}/>)}{!claims.length&&<p>{t.empty}</p>}</>;}
