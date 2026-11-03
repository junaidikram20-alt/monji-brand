import {authConfiguration} from '../src/lib/auth-configuration';
import {inspectAdminDatabase} from '../src/services/admin-readiness';
import {loadAdminEnvironment,adminDatabase,runPrivateCommand} from './lib/admin-terminal';

await runPrivateCommand(async()=>{
  loadAdminEnvironment();
  const configuration=authConfiguration();
  for(const name of ['DATABASE_URL','BETTER_AUTH_SECRET','BETTER_AUTH_URL'])console.info(`${name}: ${process.env[name]?'present':'missing'}`);
  if(configuration.missing.length)console.info(`Missing variable names: ${configuration.missing.join(', ')}`);
  if(configuration.invalid.length)console.info(`Invalid configuration names: ${configuration.invalid.join(', ')}`);
  if(!configuration.ok){console.info('NOT READY. Run npm run admin:configure or privately correct existing environment files. See docs/ADMIN_LOGIN_SETUP.md.');process.exitCode=1;return;}
  const db=adminDatabase();
  try{const result=await inspectAdminDatabase(db);if(result.code!=='READY')throw new Error(result.code);console.info('READY: PostgreSQL, required migrations, auth schema and exactly one credentialed owner verified. Refresh /admin/login after restarting the dev server if environment settings changed.');}
  finally{await db.$disconnect();}
});
