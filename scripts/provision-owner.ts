import {provisionOwner} from '../src/services/owner-account';
import {inspectAdminDatabase} from '../src/services/admin-readiness';
import {authConfiguration} from '../src/lib/auth-configuration';
import {confirmOwnerPassword} from '../src/lib/owner-input';
import {loadAdminEnvironment,privateInput,requireTerminal,adminDatabase,runPrivateCommand} from './lib/admin-terminal';

await runPrivateCommand(async()=>{
  loadAdminEnvironment();requireTerminal();
  if(!authConfiguration().ok)throw new Error('INVALID_CONFIGURATION');
  const db=adminDatabase();
  try{
    const result=await inspectAdminDatabase(db);
    if(result.code==='READY')throw new Error('OWNER_EXISTS');
    if(result.code!=='OWNER_MISSING')throw new Error(result.code);
    const name=(await privateInput('Owner display name',100)).trim();
    const email=(await privateInput('Your chosen private owner email',254)).trim();
    const password=await privateInput('Your chosen password; 16–128 characters',128);
    confirmOwnerPassword(password,await privateInput('Confirm password',128));
    await provisionOwner(db,{name,email,password});
    console.info('First owner provisioned with an established password hash. No plaintext owner password was stored or printed. Run npm run admin:check, then sign in.');
  }finally{await db.$disconnect();}
});
