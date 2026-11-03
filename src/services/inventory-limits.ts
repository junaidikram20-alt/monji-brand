import type {Prisma} from '@/generated/prisma/client';
// Bound the database operation itself, rather than only hiding a loading state.
export async function inventoryMutationLimits(tx:Prisma.TransactionClient){
  await tx.$executeRaw`SET LOCAL lock_timeout = '3s'`;
  await tx.$executeRaw`SET LOCAL statement_timeout = '10s'`;
}
