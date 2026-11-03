import 'server-only';
import {cache} from 'react';
import {authConfiguration} from './auth-configuration';
import {getDb} from './db';
import {inspectAdminDatabase} from '@/services/admin-readiness';
let lastProblem='';
export const adminLoginReady=cache(async()=>{
  const configuration=authConfiguration();
  const code=configuration.ok?(await inspectAdminDatabase(getDb())).code:'ENVIRONMENT_INCOMPLETE';
  if(code!=='READY'&&code!==lastProblem)console.error(`[Monji admin] ${code}. Run npm run admin:check locally. No configuration values are logged.`);
  lastProblem=code;
  return code==='READY';
});
