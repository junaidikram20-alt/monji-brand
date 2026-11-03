import {getAuth, requireOwner} from '@/lib/auth';
import {getDb} from '@/lib/db';
import {assertAdminBoundary} from '@/lib/admin-boundary';
const allowed = new Set(['/api/auth/sign-in/email','/api/auth/sign-out','/api/auth/get-session','/api/auth/two-factor/enable','/api/auth/two-factor/verify-totp','/api/auth/two-factor/verify-backup-code','/api/auth/two-factor/generate-backup-codes']);
async function handle(request: Request) {
  const path = new URL(request.url).pathname;
  if (!allowed.has(path)) return Response.json({error: 'Not found'}, {status: 404});
  if (request.method !== (path.endsWith('get-session') ? 'GET' : 'POST')) return Response.json({error: 'Method not allowed'}, {status: 405});
  try { await assertAdminBoundary(request.headers, path); } catch { return Response.json({error: 'Not found'}, {status: 404}); }
  try {
    const db = getDb();
    const factor = path.includes('/two-factor/');
    const before = factor ? await getAuth().api.getSession({headers: request.headers}) : null;
    if (path.endsWith('/enable')) {
      const owner = await requireOwner({allowEnrollment: true});
      if (owner.twoFactorEnabled) return Response.json({error: 'Already enrolled'}, {status: 409});
    } else if (path.endsWith('/generate-backup-codes') || (factor && before)) await requireOwner({allowEnrollment: true});
    if (factor) {
      const body = await request.clone().json();
      if (body.trustDevice || body.disableSession) return Response.json({error: 'Unsupported option'}, {status: 400});
    }
    const response = await getAuth().handler(request);
    if (factor && response.ok) {
      const body = await response.clone().json();
      const user = before ? await db.user.findUnique({where: {id: before.user.id}}) : null;
      if (before && !before.user.twoFactorEnabled && user?.twoFactorEnabled) {
        // Enrollment rotates cookies; revoke every password-only session, including this one.
        await db.$transaction([
          db.session.deleteMany({where: {userId: user.id}}),
          db.auditLog.create({data: {adminId: user.id, action: 'MFA_ENROLLED', entity: 'User', entityId: user.id}}),
        ]);
      } else if (typeof body.token === 'string' && /\/verify-(totp|backup-code)$/.test(path)) {
        const session = await db.session.findUnique({where: {token: body.token}, include: {user: true}});
        if (!session?.user.isOwner || !session.user.twoFactorEnabled) throw new Error('UNAUTHORIZED');
        await db.$transaction([
          db.session.update({where: {id: session.id}, data: {mfaVerifiedAt: new Date()}}),
          db.auditLog.create({data: {adminId: session.userId, action: 'MFA_VERIFIED', entity: 'Session', entityId: session.id}}),
        ]);
      } else if (before) await db.auditLog.create({data: {adminId: before.user.id, action: path.endsWith('/enable') ? 'MFA_ENROLLMENT_STARTED' : 'BACKUP_CODES_REGENERATED', entity: 'User', entityId: before.user.id}});
    }
    if (path.endsWith('/sign-in/email') && response.ok) {
      const data = await response.clone().json();
      if (data.user?.id) await db.auditLog.create({data: {adminId: data.user.id, action: 'OWNER_PASSWORD_SIGN_IN', entity: 'User', entityId: data.user.id}});
    }
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } catch (error) {
    return Response.json({error: 'Authentication unavailable'}, {status: error instanceof Error && ['UNAUTHORIZED','MFA_REQUIRED'].includes(error.message) ? 401 : 503});
  }
}
export const GET = handle;
export const POST = handle;
