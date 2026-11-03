import {changeOwnerPassword} from '../src/services/owner-account';
import {inspectAdminDatabase} from '../src/services/admin-readiness';
import {loadAdminEnvironment,privateInput,requireTerminal,adminDatabase,runPrivateCommand} from './lib/admin-terminal';

await runPrivateCommand(async()=>{
  loadAdminEnvironment();requireTerminal();const db=adminDatabase();
  try{
    const result=await inspectAdminDatabase(db);if(result.code!=='READY')throw new Error(result.code);
    const email=(await privateInput('Existing owner email',254)).trim();
    const currentPassword=await privateInput('Current password',128);
    const newPassword=await privateInput('New password; 16–128 characters',128);
    if(newPassword!==await privateInput('Confirm new password',128))throw new Error('PASSWORD_MISMATCH');
    await changeOwnerPassword(db,{email,currentPassword,newPassword});
    console.info('Owner password changed and all sessions/pending verification challenges revoked. MFA remains enabled if previously enrolled. Sign in again with the new password and MFA.');
  }finally{await db.$disconnect();}
});
