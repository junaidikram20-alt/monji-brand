import {describe,it,expect,vi} from 'vitest';
import {readdirSync} from 'node:fs';
import type {PrismaClient} from '../../src/generated/prisma/client';
import {authConfiguration} from '../../src/lib/auth-configuration';
import {inspectAdminDatabase,requiredMigrations} from '../../src/services/admin-readiness';
import {environmentLine,createLocalConfiguration} from '../../scripts/lib/local-configuration';
const file=vi.hoisted(()=>({write:vi.fn()}));
vi.mock('node:fs/promises',()=>({writeFile:file.write}));
const environment={DATABASE_URL:'postgresql://test:test@127.0.0.1:5432/test',BETTER_AUTH_URL:'http://localhost:3000',BETTER_AUTH_SECRET:'fixture-secret-at-least-32-characters'};
function fixture(){const raw=vi.fn().mockResolvedValueOnce([{value:1}]).mockResolvedValue(requiredMigrations.map(migration_name=>({migration_name})));const owner=vi.fn().mockResolvedValue([{id:'test-owner',accounts:[{password:`${'a'.repeat(32)}:${'b'.repeat(128)}`}]}]);return {raw,owner,db:{$queryRaw:raw,user:{findMany:owner},session:{findFirst:vi.fn()}} as unknown as PrismaClient};}
describe('secret-safe admin readiness',()=>{
  it('names missing variables without returning configuration values',()=>{expect(authConfiguration({})).toEqual({ok:false,missing:['DATABASE_URL','BETTER_AUTH_SECRET','BETTER_AUTH_URL'],invalid:[]});const result=authConfiguration(environment);expect(result.ok).toBe(true);expect(JSON.stringify(result)).not.toContain(environment.BETTER_AUTH_SECRET);expect(JSON.stringify(result)).not.toContain(environment.DATABASE_URL);});
  it.each([{DATABASE_URL:'https://wrong.example/db'},{BETTER_AUTH_SECRET:'short'},{BETTER_AUTH_URL:'http://public.example'},{BETTER_AUTH_URL:'https://example.test/admin'},{ADMIN_SITE_ORIGIN:'https://admin.example.test'},{PUBLIC_SITE_ORIGIN:'https://example.test'},{ADMIN_REQUIRE_MFA:'invalid'},{ADMIN_ACCESS_ENABLED:'true'}])('fails closed for invalid configuration %o',override=>{expect(authConfiguration({...environment,...override}).ok).toBe(false);});
  it('rejects missing/partial schema and absent or plaintext owner credentials',async()=>{
    const one=fixture();one.raw.mockReset().mockRejectedValue(new Error('Connection error with a secret URL that must never be returned'));expect(await inspectAdminDatabase(one.db)).toEqual({code:'DATABASE_UNREACHABLE'});
    const two=fixture();two.raw.mockReset().mockResolvedValueOnce([]).mockResolvedValue([]);expect(await inspectAdminDatabase(two.db)).toEqual({code:'SCHEMA_OUTDATED'});
    const three=fixture();three.owner.mockResolvedValue([]);expect(await inspectAdminDatabase(three.db)).toEqual({code:'OWNER_MISSING'});
    const four=fixture();four.owner.mockResolvedValue([{id:'test-owner',accounts:[{password:'plaintext-is-never-valid'}]}]);expect(await inspectAdminDatabase(four.db)).toEqual({code:'OWNER_INVALID'});
    expect(await inspectAdminDatabase(fixture().db)).toEqual({code:'READY'});
  });
  it('keeps the readiness migration list aligned with committed migrations',()=>{expect([...requiredMigrations].sort()).toEqual(readdirSync('prisma/migrations',{withFileTypes:true}).filter(f=>f.isDirectory()).map(f=>f.name).sort());});
  it('escapes Next variable expansion and rejects line injection into private config',()=>{expect(environmentLine('DATABASE_URL','postgresql://test:cash$word@localhost/test')).toBe('DATABASE_URL="postgresql://test:cash\\$word@localhost/test"');expect(()=>environmentLine('DATABASE_URL','safe\nOTHER=value')).toThrow('INVALID_CONFIGURATION');});
  it('creates private configuration exclusively and never replaces an existing file',async()=>{file.write.mockResolvedValueOnce(undefined);await createLocalConfiguration('test-root',{BETTER_AUTH_SECRET:'test-only'});expect(file.write).toHaveBeenCalledWith(expect.stringContaining('.env.local'),expect.any(String),{flag:'wx',mode:0o600});file.write.mockRejectedValueOnce({code:'EEXIST'});await expect(createLocalConfiguration('test-root',{BETTER_AUTH_SECRET:'test-only'})).rejects.toThrow('LOCAL_ENV_EXISTS');});
});
