import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {EventEmitter} from 'node:events';
import {randomUUID,randomBytes} from 'node:crypto';
import type {PrismaClient} from '../../src/generated/prisma/client';
const mocks=vi.hoisted(()=>({spawn:vi.fn()}));
vi.mock('node:child_process',()=>({spawn:mocks.spawn}));
import {reviewAllInventoryReset,backUpAllInventoryReset,finishAllInventoryReset} from '../../src/services/inventory-reset-workflow';
import {snapshotDigest} from '../../src/services/inventory-reset';
import {signAllResetToken} from '../../src/lib/all-inventory-reset-token';
const snapshot={identity:{database:'fixture',server:'127.0.0.1',port:5432},variants:[],activeOrders:[],orders:0,manualSales:0,movements:0,payments:0};
function database(){const tx={user:{findUnique:vi.fn().mockResolvedValue({isOwner:true})},$queryRaw:vi.fn().mockResolvedValue([snapshot.identity]),productVariant:{findMany:vi.fn().mockResolvedValue([]),update:vi.fn()},order:{findMany:vi.fn().mockResolvedValue([]),count:vi.fn().mockResolvedValue(0)},manualSale:{count:vi.fn().mockResolvedValue(0)},stockMovement:{count:vi.fn().mockResolvedValue(0)},paymentEntry:{count:vi.fn().mockResolvedValue(0)}};const transaction=vi.fn(async(fn:(value:unknown)=>Promise<unknown>)=>fn(tx));return {tx,transaction,db:{$transaction:transaction} as unknown as PrismaClient};}
beforeEach(()=>{vi.clearAllMocks();vi.stubEnv('NODE_ENV','development');vi.stubEnv('MONJI_ENABLE_TEST_RESET','true');vi.stubEnv('MONJI_RESET_TARGET','fixture');vi.stubEnv('BETTER_AUTH_SECRET',randomBytes(40).toString('hex'));});
afterEach(()=>vi.unstubAllEnvs());
describe('reset workflow fails closed before stock changes',()=>{
  it('blocks production even with configured flags before database access',async()=>{vi.stubEnv('NODE_ENV','production');const {db,transaction}=database();await expect(reviewAllInventoryReset(db,'owner')).rejects.toThrow('RESET_DISABLED');await expect(finishAllInventoryReset(db,'owner','anything','RESET ALL INVENTORY')).rejects.toThrow('RESET_DISABLED');expect(transaction).not.toHaveBeenCalled();});
  it('rejects an actual database that differs from the configured target',async()=>{vi.stubEnv('MONJI_RESET_TARGET','other');const {db}=database();await expect(reviewAllInventoryReset(db,'owner')).rejects.toThrow('RESET_DISABLED');expect(mocks.spawn).not.toHaveBeenCalled();});
  it('does not permit the first review token to execute a reset',async()=>{const {db,transaction}=database(),token=signAllResetToken({owner:'owner',operation:randomUUID(),stage:1,digest:snapshotDigest(snapshot),database:'fixture',expires:Date.now()+600000});await expect(finishAllInventoryReset(db,'owner',token,'RESET ALL INVENTORY')).rejects.toThrow('RESET_CONFIRMATION_REQUIRED');expect(transaction).not.toHaveBeenCalled();});
  it('backup failure never reaches a stock update or final confirmation',async()=>{const {db,tx}=database(),first=await reviewAllInventoryReset(db,'owner');mocks.spawn.mockImplementation(()=>{const child=new EventEmitter();queueMicrotask(()=>child.emit('exit',1));return child;});await expect(backUpAllInventoryReset(db,'owner',first.token)).rejects.toThrow('RESET_BACKUP_FAILED');expect(tx.productVariant.update).not.toHaveBeenCalled();});
});
