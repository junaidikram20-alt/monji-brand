import type {PrismaClient} from '@/generated/prisma/client';
export const requiredMigrations=[
  '202611030002_history_seek_index',
  '202611030001_history_view_archive',
  '20261102120000_order_delivery_timestamp',
  '202611010001_website_content_manager',
  '202610310001_optional_inventory_financials',
  '20261027000100_foundation','20261027000200_variant_images','20261027000250_payment_methods',
  '20261027000300_owner_payments','202610270004_private_admin','202610270005_pricing_discounts',
  '202610280001_inventory','202610290001_manual_sales','202610300001_simple_offline_confirmation','202610300002_offline_delivery_pending',
  '202610280002_product_images','202610280003_arranged_method','202610280004_complete_bag_variants',
] as const;
export type DatabaseReadiness='READY'|'DATABASE_UNREACHABLE'|'SCHEMA_OUTDATED'|'OWNER_MISSING'|'OWNER_INVALID';
export async function inspectAdminDatabase(db:PrismaClient):Promise<{code:DatabaseReadiness}> {
  try{await db.$queryRaw`SELECT 1`;}catch{return {code:'DATABASE_UNREACHABLE'};}
  try{
    const migrations=await db.$queryRaw<{migration_name:string}[]>`SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    if(requiredMigrations.some(name=>!migrations.some(row=>row.migration_name===name)))return {code:'SCHEMA_OUTDATED'};
    // Exercise the actual auth fields, not just connectivity or environment presence.
    await db.session.findFirst({select:{id:true,mfaVerifiedAt:true,expiresAt:true}});
    const owners=await db.user.findMany({where:{isOwner:true},take:2,select:{id:true,twoFactorEnabled:true,accounts:{where:{providerId:'credential'},select:{password:true}}}});
    if(!owners.length)return {code:'OWNER_MISSING'};
    if(owners.length!==1||owners[0].accounts.length!==1||!/^[a-f0-9]{32}:[a-f0-9]{128}$/i.test(owners[0].accounts[0].password||''))return {code:'OWNER_INVALID'};
    if(owners[0].twoFactorEnabled&&!await db.twoFactor.findFirst({where:{userId:owners[0].id,verified:true,secret:{not:''},backupCodes:{not:''}},select:{id:true}}))return {code:'OWNER_INVALID'};
    return {code:'READY'};
  }catch{return {code:'SCHEMA_OUTDATED'};}
}
