import {createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey} from 'jose';

export function hostDecision(host: string | null, path: string, method = 'GET', env: Record<string, string | undefined> = process.env): 'allow' | 'deny' | 'admin' | 'public' {
  const publicOrigin = env.PUBLIC_SITE_ORIGIN, adminOrigin = env.ADMIN_SITE_ORIGIN;
  if (!publicOrigin && !adminOrigin) return 'allow';
  if (!publicOrigin || !adminOrigin || !host) return 'deny';
  try {
    const publicUrl = new URL(publicOrigin), adminUrl = new URL(adminOrigin);
    for (const url of [publicUrl, adminUrl]) if (url.pathname !== '/' || url.search || url.hash || url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost','127.0.0.1'].includes(url.hostname)))) return 'deny';
    if (publicUrl.host === adminUrl.host) return 'deny';
    const privatePath = /^\/admin(?:\/|$)/.test(path) || /^\/api\/auth(?:\/|$)/.test(path);
    if (host.toLowerCase() === publicUrl.host.toLowerCase()) return privatePath ? 'deny' : 'allow';
    if (host.toLowerCase() !== adminUrl.host.toLowerCase()) return 'deny';
    if (path === '/' && method === 'GET') return 'admin';
    if (privatePath || path.startsWith('/api/receipts/') || path.startsWith('/_next/') || path.startsWith('/images/') || path === '/favicon.ico') return 'allow';
    return method === 'GET' || method === 'HEAD' ? 'public' : 'deny';
  } catch { return 'deny'; }
}

let remote: {issuer: string; key: JWTVerifyGetKey} | undefined;
export async function verifyAccessToken(token: string, config: {issuer: string; audience: string; email: string}, key?: JWTVerifyGetKey) {
  const issuer = new URL(config.issuer);
  if (issuer.protocol !== 'https:' || issuer.pathname !== '/' || issuer.search || issuer.hash || issuer.username || issuer.password || !config.audience || !config.email) throw new Error('UNAUTHORIZED');
  const expectedIssuer = issuer.origin;
  if (!key) {
    if (remote?.issuer !== expectedIssuer) remote = {issuer: expectedIssuer, key: createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer))};
    key = remote!.key;
  }
  const {payload} = await jwtVerify(token, key, {issuer: expectedIssuer, audience: config.audience, algorithms: ['RS256'], requiredClaims: ['exp','iat','sub','email'], maxTokenAge: '24h'});
  if (typeof payload.email !== 'string' || payload.email.toLowerCase() !== config.email.toLowerCase()) throw new Error('UNAUTHORIZED');
  return payload;
}

export async function assertAdminBoundary(headers: Headers, path = '/admin') {
  if (hostDecision(headers.get('host'), path) !== 'allow') throw new Error('UNAUTHORIZED');
  const mode = process.env.ADMIN_ACCESS_ENABLED;
  if (mode && !['true','false'].includes(mode)) throw new Error('UNAUTHORIZED');
  if (mode !== 'true') return;
  const issuer = process.env.ADMIN_ACCESS_ISSUER, audience = process.env.ADMIN_ACCESS_AUDIENCE, email = process.env.ADMIN_ACCESS_OWNER_EMAIL;
  const token = headers.get('cf-access-jwt-assertion');
  if (!issuer || !audience || !email || !token) throw new Error('UNAUTHORIZED');
  await verifyAccessToken(token, {issuer, audience, email});
}
