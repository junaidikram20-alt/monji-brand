import createMiddleware from 'next-intl/middleware';
import {routing} from './i18n/routing';
import {NextResponse, NextRequest} from 'next/server';
import {hostDecision} from './lib/admin-boundary';
const intl = createMiddleware(routing);
export default function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const decision = hostDecision(request.headers.get('host'), path, request.method);
  if (decision === 'deny') return new NextResponse('Not found', {status: 404});
  if (decision === 'admin') return NextResponse.redirect(new URL('/admin', process.env.ADMIN_SITE_ORIGIN));
  if (decision === 'public') {
    const destination = new URL(process.env.PUBLIC_SITE_ORIGIN!);
    destination.pathname = path;
    destination.search = request.nextUrl.search;
    return NextResponse.redirect(destination);
  }
  // Only this owner-guarded preview route may request drafts. Never trust a client header.
  const requestHeaders=new Headers(request.headers);requestHeaders.delete('x-monji-cms-preview');
  const preview=path.match(/^\/admin\/website-content\/preview\/(en|ur)\/(home|about|contact|other)$/);
  if(preview){requestHeaders.set('x-monji-cms-preview','1');requestHeaders.set('x-next-intl-locale',preview[1]);}
  if (/^\/(?:admin|api|_next|_vercel)(?:\/|$)/.test(path) || path.includes('.')) return NextResponse.next({request:{headers:requestHeaders}});
  return intl(new NextRequest(request,{headers:requestHeaders}));
}
export const config = {matcher: ['/((?!_next/static|_next/image).*)']};
