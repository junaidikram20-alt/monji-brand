import {z} from 'zod';
export const ownerInputSchema=z.object({
  name:z.string().trim().min(2).max(100),
  email:z.string().trim().pipe(z.email().max(254)).transform(value=>value.toLowerCase()),
  password:z.string().min(16).max(128),
});
export function parseOwnerInput(raw:unknown){
  const result=ownerInputSchema.safeParse(raw);
  if(!result.success){
    const field=result.error.issues[0]?.path[0];
    throw new Error(field==='name'?'INVALID_OWNER_NAME':field==='email'?'INVALID_OWNER_EMAIL':field==='password'?'INVALID_OWNER_PASSWORD':'INVALID_OWNER_INPUT');
  }
  return result.data;
}
export function confirmOwnerPassword(password:string,confirmation:string){
  if(password!==confirmation)throw new Error('PASSWORD_MISMATCH');
}
