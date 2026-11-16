import 'server-only';
import {betterAuth} from 'better-auth';
import {prismaAdapter} from 'better-auth/adapters/prisma';
import {headers} from 'next/headers';
import {getDb} from './db';
import {twoFactor} from 'better-auth/plugins';
import {assertAdminBoundary} from './admin-boundary';
import {authConfiguration} from './auth-configuration';
import {ownerEmailPlugin} from './owner-email';

let instance: ReturnType<typeof createAuth> | undefined;
function createAuth() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;
  if(!authConfiguration().ok)throw new Error('Authentication configuration is incomplete. Run npm run admin:check locally.');
  if (!secret || secret.length < 32 || !baseURL) throw new Error('Configure a strong BETTER_AUTH_SECRET and BETTER_AUTH_URL before enabling authentication.');
  if (process.env.ADMIN_SITE_ORIGIN && new URL(baseURL).origin !== new URL(process.env.ADMIN_SITE_ORIGIN).origin) throw new Error('BETTER_AUTH_URL must match the private admin origin.');
  return betterAuth({
    secret, baseURL,
    plugins: [twoFactor({issuer: 'Monji Brand', skipVerificationOnEnable: false}),ownerEmailPlugin()],
    database: prismaAdapter(getDb(), {provider: 'postgresql',transaction:true}),
    emailAndPassword: {enabled: true, disableSignUp: true, minPasswordLength: 16,maxPasswordLength:128},
    user: {changeEmail:{enabled:false},additionalFields: {isOwner: {type: 'boolean', defaultValue: false, input: false}}},
    session: {expiresIn: 60 * 60 * 8, updateAge: 60 * 60},
    databaseHooks:{session:{create:{before:async session=>{const owner=await getDb().user.findUnique({where:{id:session.userId},select:{isOwner:true}});return owner?.isOwner?{data:session}:false;}}}},
    advanced: {crossSubDomainCookies: {enabled: false}, useSecureCookies: process.env.NODE_ENV === 'production', defaultCookieAttributes: {httpOnly: true, sameSite: 'lax'}},
    // Use shared database storage so limits work across server instances.
    rateLimit: {enabled: true, storage: 'database',customRules:{'/sign-in/email':{window:60,max:5}}},
  });
}
export function getAuth() { return instance ??= createAuth(); }
export async function requireOwner(options: {allowEnrollment?: boolean} = {}) {
  if(!process.env.DATABASE_URL||!process.env.BETTER_AUTH_SECRET||!process.env.BETTER_AUTH_URL)throw new Error('UNAUTHORIZED');
  const requestHeaders = await headers();
  await assertAdminBoundary(requestHeaders);
  const session = await getAuth().api.getSession({headers: requestHeaders});
  if (!session) throw new Error('UNAUTHORIZED');
  // Read current privilege from the database rather than trusting a client flag.
  const owner = await getDb().user.findUnique({where: {id: session.user.id}, select: {id: true, isOwner: true, twoFactorEnabled: true}});
  if (!owner?.isOwner) throw new Error('UNAUTHORIZED');
  const storedSession = await getDb().session.findUnique({where: {id: session.session.id}});
  if (!storedSession || storedSession.expiresAt <= new Date()) throw new Error('UNAUTHORIZED');
  if (owner.twoFactorEnabled && !storedSession.mfaVerifiedAt) throw new Error('UNAUTHORIZED');
  const required = process.env.ADMIN_REQUIRE_MFA !== 'false' && (process.env.ADMIN_REQUIRE_MFA === 'true' || process.env.NODE_ENV === 'production');
  if (required && !owner.twoFactorEnabled && !options.allowEnrollment) throw new Error('MFA_REQUIRED');
  return owner;
}
