import {cookies} from 'next/headers';
import {requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {dashboardReport} from '@/services/dashboard-reports';
import {reportTypes,type ReportType} from '@/lib/dashboard-report-types';
import {reportPdf} from '@/lib/report-pdf';
let generating=false;
export const runtime='nodejs';
export async function GET(request:Request){
  let acquired=false;
  try{const owner=await requireOwner(),url=new URL(request.url),type=url.searchParams.get('report')||'inventory';if(!reportTypes.includes(type as ReportType))throw Error('REPORT_FILTER');
    if(generating)return Response.json({error:'Another PDF is being generated. Please retry shortly.'},{status:429,headers:{'Cache-Control':'no-store','Retry-After':'5'}});generating=true;acquired=true;
    const lang=url.searchParams.get('lang'),locale=lang==='ur'||(!lang&&(await cookies()).get('monji_admin_locale')?.value==='ur')?'ur':'en';
    const data=await dashboardReport(getDb(),owner.id,type as ReportType,Object.fromEntries(url.searchParams),locale),pdf=await reportPdf(data),date=data.generatedAt.toLocaleDateString('en-CA',{timeZone:'Asia/Karachi'});
    return new Response(new Uint8Array(pdf),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="monji-${type}-report-${date}-${locale}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  }catch(e){const code=e instanceof Error?e.message:'',denied=['UNAUTHORIZED','MFA_REQUIRED'].includes(code);return Response.json({error:denied?'Owner authorization required':code==='REPORT_LIMIT'?'Choose narrower filters. PDF exports support at most 1,000 rows.':'Invalid report filters or unavailable report generation'},{status:denied?401:400,headers:{'Cache-Control':'no-store'}});}
  finally{if(acquired)generating=false;}
}
