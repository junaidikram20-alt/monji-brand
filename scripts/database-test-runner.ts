import EmbeddedPostgres from 'embedded-postgres';
import {randomBytes} from 'node:crypto';
import {createServer} from 'node:net';
import {resolve,join,sep} from 'node:path';
import {spawn} from 'node:child_process';
import {websiteS3Fixture} from '../tests/fixtures/website-s3';
// This optional package exists only on Windows; Linux builds must not resolve it.
const windowsPostgresPackage='@embedded-postgres/windows-x64';

const port=await new Promise<number>(resolvePort=>{const server=createServer();server.listen(0,'127.0.0.1',()=>{const address=server.address();const value=typeof address==='object'&&address?address.port:0;server.close(()=>resolvePort(value));});});
const dir=resolve('.local-test-db',randomBytes(8).toString('hex'));
if(!dir.startsWith(resolve('.local-test-db')+sep))throw new Error('Invalid local test directory');
const password=randomBytes(32).toString('hex');
const pg=new EmbeddedPostgres({databaseDir:dir,user:'monji_test',password,port,persistent:true,createPostgresUser:false,initdbFlags:['--encoding=UTF8','--locale=C'],postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}});
// Use PostgreSQL's graceful lifecycle on Windows; the dependency's taskkill-based
// stop can leave inherited server sockets behind after its postmaster is killed.
async function windowsCluster(action:'start'|'stop'){
  if(!dir.startsWith(resolve('.local-test-db')+sep)||port===5432)throw new Error('Invalid isolated test cluster');
  const {pg_ctl}=await import(windowsPostgresPackage) as {pg_ctl:string};
  const args=['-D',dir,'-w','-t','30',...(action==='start'?['-l',join(dir,'postgres.log'),'-o',`-h 127.0.0.1 -p ${port}`]:['-m','fast']),action];
  await new Promise<void>((resolveControl,reject)=>{const child=spawn(pg_ctl,args,{stdio:'inherit',windowsHide:true});child.once('error',reject);child.once('exit',code=>code===0?resolveControl():reject(new Error('Isolated PostgreSQL lifecycle failed.')));});
}
async function createTestDatabase(name:'monji_tests'|'monji_migration_tests'|'monji_reset_tests'|'monji_reset_ui'){
  if(process.platform!=='win32'){await pg.createDatabase(name);return;}
  const client=pg.getPgClient('postgres','127.0.0.1');
  try{await client.connect();await client.query(name==='monji_reset_ui'?'CREATE DATABASE monji_reset_ui':name==='monji_tests'?'CREATE DATABASE monji_tests':name==='monji_reset_tests'?'CREATE DATABASE monji_reset_tests':'CREATE DATABASE monji_migration_tests');}finally{await client.end();}
}
let started=false;
const cmsStorage=process.argv.includes('--cms')?await websiteS3Fixture():null;
try{
  console.info('Starting isolated local PostgreSQL tests (no external database).');await pg.initialise();if(process.platform==='win32')await windowsCluster('start');else await pg.start();started=true;await createTestDatabase('monji_tests');
  const url=`postgresql://monji_test:${password}@127.0.0.1:${port}/monji_tests`;
  const env={...process.env,DATABASE_URL:url,DIRECT_URL:url,MONJI_TEST_DATABASE:'1',IMAGE_STORAGE_DRIVER:'local',LOCAL_IMAGE_STORAGE_SUBDIR:'fixture-'+dir.split(sep).at(-1),ADMIN_REQUIRE_MFA:'false',BETTER_AUTH_SECRET:randomBytes(40).toString('hex'),BETTER_AUTH_URL:'http://127.0.0.1:3100',MONJI_TEST_OWNER_PASSWORD:randomBytes(24).toString('hex')};
  if(cmsStorage)Object.assign(env,{MONJI_CMS_TEST_STORAGE:'1',S3_ENDPOINT:cmsStorage.endpoint,S3_REGION:'us-east-1',S3_FORCE_PATH_STYLE:'true',S3_ACCESS_KEY_ID:'isolated-fixture-access',S3_SECRET_ACCESS_KEY:randomBytes(32).toString('hex'),S3_PUBLIC_BUCKET:'website-fixture',S3_PRIVATE_BUCKET:'private-fixture'});
  async function run(script:string,args:string[],override:Partial<NodeJS.ProcessEnv>={}) {const child=spawn(process.execPath,[script,...args],{env:{...env,...override},stdio:'inherit',cwd:process.cwd(),windowsHide:true});const code=await new Promise<number>(resolveCode=>child.on('exit',code=>resolveCode(code??1)));if(code!==0)throw new Error('A local database check failed.');}
  if(process.argv.includes('--account-security')){
    await run(join('node_modules','prisma','build','index.js'),['migrate','deploy']);
    await run(join('node_modules','tsx','dist','cli.mjs'),['tests/integration/account-security.ts']);
  }else if(process.argv.includes('--reset-browser')){
    await createTestDatabase('monji_reset_ui');const resetUIUrl=url.replace('/monji_tests','/monji_reset_ui'),resetUIEnv={DATABASE_URL:resetUIUrl,DIRECT_URL:resetUIUrl,BETTER_AUTH_URL:'http://127.0.0.1:3200',MONJI_ENABLE_TEST_RESET:'true',MONJI_RESET_TARGET:'monji_reset_ui',MONJI_RESET_UI:'1',NODE_ENV:'development' as const};
    await run(join('node_modules','prisma','build','index.js'),['migrate','deploy'],resetUIEnv);
    await run(join('node_modules','tsx','dist','cli.mjs'),['tests/integration/reset-browser-fixture.ts'],resetUIEnv);
    await run(join('node_modules','playwright','cli.js'),['test','--config','playwright.reset.config.ts'],resetUIEnv);
  }else{
  await createTestDatabase('monji_migration_tests');
  await run(join('node_modules','tsx','dist','cli.mjs'),['tests/integration/inventory-migration.ts']);
  await run(join('node_modules','prisma','build','index.js'),['migrate','deploy']);
  await createTestDatabase('monji_reset_tests');
  const resetUrl=url.replace('/monji_tests','/monji_reset_tests'),resetEnv={DATABASE_URL:resetUrl,DIRECT_URL:resetUrl,NODE_ENV:'test' as const};
  await run(join('node_modules','prisma','build','index.js'),['migrate','deploy'],resetEnv);
  await run(join('node_modules','tsx','dist','cli.mjs'),['tests/integration/simple-reset.ts'],resetEnv);
  await run(join('node_modules','tsx','dist','cli.mjs'),['tests/integration/database.ts']);
  if(process.argv.includes('--browser'))await run(join('node_modules','playwright','cli.js'),['test','--config','playwright.admin.config.ts',...process.argv.slice(process.argv.indexOf('--browser')+1)]);
  }
}finally{if(started){if(process.platform==='win32')await windowsCluster('stop');else await pg.stop();}if(cmsStorage)await cmsStorage.close();}
