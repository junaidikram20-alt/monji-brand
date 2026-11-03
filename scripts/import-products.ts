import {loadAdminEnvironment,adminDatabase,runPrivateCommand} from './lib/admin-terminal';
import {importApprovedProducts} from '../src/services/product-import';
await runPrivateCommand(async()=>{
  loadAdminEnvironment();const db=adminDatabase();
  try{
    const owners=await db.user.findMany({where:{isOwner:true},select:{id:true},take:2});
    if(owners.length!==1)throw new Error('OWNER_MISSING');
    const result=await importApprovedProducts(db,owners[0].id);
    console.info(`Approved product import: ${result.created.length} drafts created; ${result.preserved.length} existing products preserved; ${result.conflicts.length} ambiguous identities skipped.`);
    if(result.conflicts.length)console.info('Review these approved identities in Products before retrying: '+result.conflicts.join(', '));
    console.info('No price, stock, variant or product availability was invented. Configure real prices, stock and visibility in the owner dashboard. Existing records were not overwritten.');
  }finally{await db.$disconnect();}
});
