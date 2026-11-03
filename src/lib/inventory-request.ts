// Bound UI waiting even if a network connection never settles. A timed-out
// mutation may still complete: the owner must review fresh balances before retry.
export function inventoryRequest<T>(operation:Promise<T>,milliseconds=30000):Promise<T>{
  let timer:ReturnType<typeof setTimeout>;
  return Promise.race([operation,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('INVENTORY_TIMEOUT')),milliseconds);})]).finally(()=>clearTimeout(timer));
}
