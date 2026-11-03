import {randomBytes} from 'node:crypto';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {authConfiguration} from '../src/lib/auth-configuration';
import {loadAdminEnvironment,privateInput,requireTerminal,adminDatabase,runPrivateCommand} from './lib/admin-terminal';
import {createLocalConfiguration} from './lib/local-configuration';

await runPrivateCommand(async()=>{
  loadAdminEnvironment();requireTerminal();
  if(existsSync(join(process.cwd(),'.env.local')))throw new Error('LOCAL_ENV_EXISTS');
  console.info('Use an existing, dedicated development PostgreSQL database. This command neither creates a database nor runs migrations. All entered values are hidden.');
  const databaseUrl=process.env.DATABASE_URL||(await privateInput('Your development PostgreSQL connection URL')).trim();
  const baseUrl=process.env.BETTER_AUTH_URL||(await privateInput('Admin origin; Enter accepts the supplied http://localhost:3000')).trim()||'http://localhost:3000';
  const secret=process.env.BETTER_AUTH_SECRET||randomBytes(48).toString('base64url');
  const values={DATABASE_URL:databaseUrl,BETTER_AUTH_SECRET:secret,BETTER_AUTH_URL:baseUrl,...(process.env.DIRECT_URL?{DIRECT_URL:process.env.DIRECT_URL}:{})};
  if(!authConfiguration({...process.env,...values}).ok)throw new Error('INVALID_CONFIGURATION');
  const db=adminDatabase(databaseUrl);
  try{await db.$queryRaw`SELECT 1`;}catch{throw new Error('DATABASE_UNREACHABLE');}finally{await db.$disconnect();}
  await createLocalConfiguration(process.cwd(),values);
  console.info('Database connectivity verified. Created the ignored .env.local without printing its values. A cryptographic auth secret was generated only if none existed.');
  console.info('Next: review/apply npm run db:deploy, run npm run owner:provision, then npm run admin:check. Restart the existing dev server after configuration.');
});
