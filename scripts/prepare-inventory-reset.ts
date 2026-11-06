import nextEnv from '@next/env';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {createHash,randomBytes,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,chmod} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {Client} from 'pg';
import EmbeddedPostgres from 'embedded-postgres';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../src/generated/prisma/client';
import {resetSnapshot,snapshotDigest,type ResetPlan} from '../src/services/inventory-reset';
// Resolve this Windows-only optional dependency only in the guarded Windows branch.
const windowsPostgresPackage='@embedded-postgres/windows-x64';
nextEnv.loadEnvConfig(process.cwd(),true);
const connection=process.env.DATABASE_URL||'';let url:URL;try{url=new URL(connection);}catch{throw new Error('A valid local database configuration is required. No configuration values logged.');}
const isolated=process.env.MONJI_TEST_DATABASE==='1'&&decodeURIComponent(url.pathname.slice(1))==='monji_reset_ui'&&process.env.MONJI_RESET_TARGET==='monji_reset_ui';
if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.port!=='5432'&&!isolated)throw new Error('Only the configured local PostgreSQL server is allowed.');
const database=decodeURIComponent(url.pathname.slice(1)),directory=resolve('.local-test-db/inventory-backups'),stamp=new Date().toISOString().replace(/[:.]/g,'-')+'-'+randomUUID().slice(0,8),backup=join(directory,stamp+'-inventory.dump');
const pgBin=process.env.POSTGRES_BIN||'C:/Program Files/PostgreSQL/18/bin';
async function command(exe:string,args:string[],env:NodeJS.ProcessEnv){await new Promise<void>((ok,reject)=>{const child=spawn(exe,args,{env,stdio:'ignore',windowsHide:true});child.once('error',()=>reject(new Error('Backup utility could not start.')));child.once('exit',code=>code===0?ok():reject(new Error('Backup/restore utility failed. No connection details logged.')));});}
async function fingerprints(client:Client){await client.query("SET TIME ZONE 'UTC'");const tables=(await client.query<{tablename:string}>("SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename")).rows;const result=[];for(const {tablename}of tables){const quoted='"'+tablename.replaceAll('"','""')+'"';const row=(await client.query(`SELECT count(*)::text AS count, md5(coalesce(string_agg(row_to_json(t)::text,'' ORDER BY row_to_json(t)::text COLLATE "C"),'')) AS hash FROM ${quoted} t`)).rows[0];result.push({table:tablename,...row});}return result;}
const realEnv={...process.env,PGHOST:url.hostname,PGPORT:url.port,PGUSER:decodeURIComponent(url.username),PGPASSWORD:decodeURIComponent(url.password),PGDATABASE:database};
const db=new PrismaClient({adapter:new PrismaPg({connectionString:connection})}),source=new Client({connectionString:connection});
let failed=false;let clusterStarted=false,cluster:EmbeddedPostgres|undefined,clusterDir='';
async function stop(){if(!clusterStarted)return;if(process.platform==='win32'){const {pg_ctl}=await import(windowsPostgresPackage) as {pg_ctl:string};await command(pg_ctl,['-D',clusterDir,'-w','-t','30','-m','fast','stop'],process.env);}else await cluster!.stop();}
try{
  await mkdir(directory,{recursive:true,mode:0o700});if(process.platform==='win32'){const identity=process.env.USERDOMAIN+'\\'+process.env.USERNAME;await command('icacls',[directory,'/inheritance:r','/grant:r',identity+':(OI)(CI)F'],process.env);}else await chmod(directory,0o700);
  await source.connect();await source.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');const snapshotId=(await source.query<{id:string}>('SELECT pg_export_snapshot() AS id')).rows[0].id;if(!/^[0-9A-F-]+$/i.test(snapshotId))throw new Error('Unsafe snapshot identity');const before=await fingerprints(source),snapshot=await db.$transaction(async tx=>{await tx.$executeRawUnsafe("SET TRANSACTION SNAPSHOT '"+snapshotId+"'");return resetSnapshot(tx);},{isolationLevel:'RepeatableRead'});
  console.info('Creating private timestamped custom-format backup of the configured local database.');
  await command(join(pgBin,'pg_dump.exe'),['--format=custom','--snapshot',snapshotId,'--file',backup],realEnv);
  await command(join(pgBin,'pg_restore.exe'),['--list',backup],process.env);
  const port=await new Promise<number>(ok=>{const server=createServer();server.listen(0,'127.0.0.1',()=>{const a=server.address();const port=typeof a==='object'&&a?a.port:0;server.close(()=>ok(port));});});
  if(port===5432||!port)throw new Error('Unsafe restore port');
  const password=randomBytes(32).toString('hex');clusterDir=join(directory,'restore-'+stamp);
  cluster=new EmbeddedPostgres({databaseDir:clusterDir,user:'restore_owner',password,port,persistent:true,createPostgresUser:false,initdbFlags:['--encoding=UTF8','--locale=C'],onLog:()=>{},onError:()=>{}});await cluster.initialise();
  if(process.platform==='win32'){const {pg_ctl}=await import(windowsPostgresPackage) as {pg_ctl:string};await command(pg_ctl,['-D',clusterDir,'-w','-t','30','-l',join(clusterDir,'server.log'),'-o',`-h 127.0.0.1 -p ${port}`,'start'],process.env);}else await cluster.start();clusterStarted=true;
  const target=cluster.getPgClient('postgres','127.0.0.1');await target.connect();await target.query('CREATE DATABASE monji_restore_check');await target.end();
  console.info('Restoring the backup into an isolated PostgreSQL cluster; the source database is read-only.');
  await command(join(pgBin,'pg_restore.exe'),['--no-owner','--no-acl','--exit-on-error','--dbname','monji_restore_check',backup],{...process.env,PGHOST:'127.0.0.1',PGPORT:String(port),PGUSER:'restore_owner',PGPASSWORD:password});
  const restored=new Client({host:'127.0.0.1',port,user:'restore_owner',password,database:'monji_restore_check'});await restored.connect();const restoredRows=await fingerprints(restored);await restored.end();
  const after=await fingerprints(source);if(JSON.stringify(before)!==JSON.stringify(restoredRows)||JSON.stringify(before)!==JSON.stringify(after)){await writeFile(join(directory,'verification-diff.json'),JSON.stringify({before,restored:restoredRows,after},null,2),{mode:0o600});console.info('Verification differs in tables: '+before.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(restoredRows[i])||JSON.stringify(r)!==JSON.stringify(after[i])).map(r=>r.table).join(', '));throw new Error('Source changed during backup or restored rows differ. Prepare again.');}
  await source.query('COMMIT');const current=await resetSnapshot(db);if(snapshotDigest(current)!==snapshotDigest(snapshot))throw new Error('Inventory changed while preparing the reset. Prepare again.');
  const requestedId=process.argv[process.argv.indexOf('--plan-id')+1];if(process.argv.includes('--plan-id')&&!/^[0-9a-f-]{36}$/i.test(requestedId||''))throw new Error('Unsafe backup plan identity');const id=process.argv.includes('--plan-id')?requestedId:randomUUID(),plan:ResetPlan={id,createdAt:new Date().toISOString(),backupFile:backup,backupSha256:createHash('sha256').update(await readFile(backup)).digest('hex'),restoreVerified:true,restoredTables:restoredRows.length,snapshot,digest:snapshotDigest(snapshot),confirmation:`ZERO ${JSON.stringify(database)} ${snapshot.variants.length} VARIANTS ${id.slice(0,8)}`};
  await writeFile(join(directory,'reset-plan-'+id+'.json'),JSON.stringify(plan,null,2),{mode:0o600});if(!process.argv.includes('--plan-id'))await writeFile(join(directory,'reset-plan.json'),JSON.stringify(plan,null,2),{mode:0o600});await writeFile(join(directory,stamp+'-verification.json'),JSON.stringify({backupSha256:plan.backupSha256,tables:restoredRows,verifiedAt:plan.createdAt},null,2),{mode:0o600});
  console.info(JSON.stringify({database,backupFile:backup,sha256:plan.backupSha256,restoredTables:plan.restoredTables,variants:snapshot.variants.length,availableBags:snapshot.variants.reduce((s,v)=>s+v.stockBags,0),reservedBags:snapshot.variants.reduce((s,v)=>s+v.reservedBags,0),activeOrders:snapshot.activeOrders.length,historicalOrders:snapshot.orders,manualSales:snapshot.manualSales,stockMovements:snapshot.movements,confirmation:plan.confirmation,resetPerformed:false},null,2));
}catch(error){console.error(error instanceof Error&&/^(Source changed|Inventory changed|Backup|Unsafe)/.test(error.message)?error.message:'Backup preparation failed. No connection details logged.');failed=true;}finally{await stop();await source.end();await db.$disconnect();if(failed)process.exitCode=1;}
