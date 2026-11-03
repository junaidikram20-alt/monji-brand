// Generated scalar-field enums are public runtime exports; version alone does not
// change when prisma generate adds fields during Next.js development hot reload.
export function prismaFieldSignature(namespace:Record<string,unknown>,version:string){
  const models=Object.entries(namespace)
    .filter(([name,value])=>name.endsWith('ScalarFieldEnum')&&value!==null&&typeof value==='object')
    .map(([name,value])=>[name,Object.keys(value as object).sort()] as const)
    .sort(([a],[b])=>a.localeCompare(b));
  return JSON.stringify([version,models]);
}
export function cachedPrismaClient<T>(cache:{prisma?:T;prismaFieldSignature?:string},signature:string,create:()=>T):T{
  if(cache.prisma&&cache.prismaFieldSignature===signature)return cache.prisma;
  // Do not disconnect a superseded client here: an earlier request may still be
  // using its transaction. Its adapter's idle connections expire normally.
  const client=create();
  cache.prisma=client;cache.prismaFieldSignature=signature;
  return client;
}
