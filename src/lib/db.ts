import 'server-only';
import {PrismaPg} from '@prisma/adapter-pg';
import {Prisma,PrismaClient} from '@/generated/prisma/client';
import {cachedPrismaClient,prismaFieldSignature} from './prisma-cache';
const globalForPrisma = globalThis as unknown as {prisma?: PrismaClient;prismaFieldSignature?:string};
const signature=prismaFieldSignature(Prisma,Prisma.prismaVersion.client);
export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL must be configured before using database features.');
  return cachedPrismaClient(globalForPrisma,signature,()=>{
    const adapter = new PrismaPg({connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 10000,idleTimeoutMillis:30000});
    return new PrismaClient({adapter});
  });
}
