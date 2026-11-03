import nextEnv from '@next/env';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import {existsSync} from 'node:fs';
import {join} from 'node:path';

export function loadAdminEnvironment(){
  if(!existsSync(join(process.cwd(),'prisma','schema.prisma')))throw new Error('PROJECT_ROOT_REQUIRED');
  nextEnv.loadEnvConfig(process.cwd(),process.env.NODE_ENV!=='production',{info:()=>{},error:()=>{throw new Error('ENVIRONMENT_READ_FAILED');}});
}
export {requireTerminal,privateInput} from './private-input';
export function adminDatabase(url=process.env.DATABASE_URL){
  if(!url)throw new Error('DATABASE_URL_MISSING');
  return new PrismaClient({adapter:new PrismaPg({connectionString:url,max:2,connectionTimeoutMillis:5000})});
}
const messages:Record<string,string>={
  PRIVATE_TERMINAL_REQUIRED:'Run this command yourself in an interactive local terminal. Never put owner passwords in command arguments, environment files or chat.',
  PROJECT_ROOT_REQUIRED:'Run this command from the Monji Brand project directory.',
  DATABASE_URL_MISSING:'DATABASE_URL is missing. Run npm run admin:configure after obtaining your real development PostgreSQL connection URL.',
  ENVIRONMENT_READ_FAILED:'Unable to load local environment files. Inspect them privately; no values were printed.',
  DATABASE_UNREACHABLE:'PostgreSQL connection failed. Check that your chosen server/database is running and that its URL and credentials are correct.',
  SCHEMA_OUTDATED:'The required migrations/auth schema are incomplete. Review the committed migrations, then run npm run db:deploy against the intended development database.',
  OWNER_MISSING:'No provisioned owner exists. Run npm run owner:provision in your private local terminal.',
  OWNER_INVALID:'The owner/credential state is invalid. Do not create another account or replace existing data; inspect the database with its authorized administrator.',
  OWNER_EXISTS:'An owner already exists. Provisioning will not replace it. Use npm run owner:password with the current password.',
  EMAIL_IN_USE:'That email is already in use. No existing user was changed.',
  INVALID_OWNER_NAME:'Use a display name of 2-100 characters after trimming outer spaces.',
  INVALID_OWNER_EMAIL:'Enter a valid email address (maximum 254 characters).',
  INVALID_OWNER_PASSWORD:'Use a password of 16-128 characters. Passwords are not trimmed.',
  INVALID_OWNER_INPUT:'Use a valid email, a display name of 2–100 characters, and a password of 16–128 characters. Password changes must use a different password.',
  INVALID_CREDENTIALS:'The existing owner email/current password could not be verified. Nothing was changed.',
  PASSWORD_MISMATCH:'Password confirmation did not match. Nothing was changed.',
  LOCAL_ENV_EXISTS:'.env.local already exists. It was not overwritten. Edit missing settings privately, then run npm run admin:check.',
  INVALID_CONFIGURATION:'Configuration is invalid. Use your real PostgreSQL URL and exact admin origin; URL-encode reserved characters in database credentials.',
  INPUT_TOO_LONG:'Input exceeds the supported length. Nothing was saved.',
  CANCELLED:'Cancelled. No credentials were printed.',
};
export async function runPrivateCommand(operation:()=>Promise<void>){
  try{await operation();}catch(error){const code=error instanceof Error?error.message:'';console.error(messages[code]||'The operation failed safely. No credentials or raw database errors were printed. Run npm run admin:check and consult docs/ADMIN_LOGIN_SETUP.md.');process.exitCode=1;}
}
