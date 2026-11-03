import {describe,it,expect,vi} from 'vitest';
import {cachedPrismaClient,prismaFieldSignature} from '../../src/lib/prisma-cache';
describe('Prisma schema-aware development cache',()=>{
  const oldFields={StockMovementScalarFieldEnum:{id:'id',createdAt:'createdAt'}};
  const newFields={StockMovementScalarFieldEnum:{id:'id',createdAt:'createdAt',occurredAt:'occurredAt'}};
  it('distinguishes generated fields without requiring a Prisma package version change',()=>{expect(prismaFieldSignature(oldFields,'7.10.1')).not.toBe(prismaFieldSignature(newFields,'7.10.1'));});
  it('is stable when export or field declaration order changes',()=>{expect(prismaFieldSignature(newFields,'7.10.1')).toBe(prismaFieldSignature({ignored:()=>{},StockMovementScalarFieldEnum:{occurredAt:'occurredAt',createdAt:'createdAt',id:'id'}},'7.10.1'));});
  it('replaces the legacy unversioned global client while leaving active transactions alone',()=>{const stale={$disconnect:vi.fn()},fresh={$disconnect:vi.fn()};const cache={prisma:stale};const create=vi.fn(()=>fresh);expect(cachedPrismaClient(cache,'new-fields',create)).toBe(fresh);expect(stale.$disconnect).not.toHaveBeenCalled();expect(cachedPrismaClient(cache,'new-fields',create)).toBe(fresh);expect(create).toHaveBeenCalledTimes(1);});
  it('replaces a cached client after schema regeneration and preserves it otherwise',()=>{const stale={},fresh={};const cache={prisma:stale,prismaFieldSignature:prismaFieldSignature(oldFields,'7.10.1')};expect(cachedPrismaClient(cache,prismaFieldSignature(newFields,'7.10.1'),()=>fresh)).toBe(fresh);});
  it('keeps the old cached client if constructing its replacement fails',()=>{const stale={};const cache={prisma:stale,prismaFieldSignature:'old'};expect(()=>cachedPrismaClient(cache,'new',()=>{throw new Error('fixture failure');})).toThrow('fixture failure');expect(cache).toEqual({prisma:stale,prismaFieldSignature:'old'});});
});
