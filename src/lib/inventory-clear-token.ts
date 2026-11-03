import {createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
const snapshotSchema=z.object({variantId:z.string().min(1).max(128),nameEn:z.string(),nameUr:z.string(),weightKg:z.union([z.literal(25),z.literal(50)]),quantity:z.number().int().nonnegative(),reserved:z.number().int().nonnegative(),updatedAt:z.string(),movements:z.number().int().nonnegative()});
const tokenSchema=z.object({owner:z.string().min(1),operation:z.uuid(),stage:z.union([z.literal(1),z.literal(2)]),expires:z.number().int(),snapshot:snapshotSchema,availableOnly:z.boolean().optional()});
export type ClearSnapshot=z.infer<typeof snapshotSchema>;
export type ClearToken=z.infer<typeof tokenSchema>;
function signature(body:string){const secret=process.env.BETTER_AUTH_SECRET;if(!secret||secret.length<32)throw new Error('UNAVAILABLE');return createHmac('sha256',secret).update(`monji:inventory-clear:v1:${body}`).digest('base64url');}
export function signClearToken(payload:ClearToken){const body=Buffer.from(JSON.stringify(tokenSchema.parse(payload))).toString('base64url');return `${body}.${signature(body)}`;}
export function verifyClearToken(token:string,owner:string,stage:1|2):ClearToken{
  if(typeof token!=='string'||token.length>12000)throw new Error('CLEAR_CONFIRMATION_REQUIRED');
  const parts=token.split('.');if(parts.length!==2||!parts.every(p=>/^[A-Za-z0-9_-]+$/.test(p)))throw new Error('CLEAR_CONFIRMATION_REQUIRED');
  const expected=Buffer.from(signature(parts[0])),received=Buffer.from(parts[1]);if(expected.length!==received.length||!timingSafeEqual(expected,received))throw new Error('CLEAR_CONFIRMATION_REQUIRED');
  let result;try{result=tokenSchema.safeParse(JSON.parse(Buffer.from(parts[0],'base64url').toString('utf8')));}catch{throw new Error('CLEAR_CONFIRMATION_REQUIRED');}
  if(!result.success||result.data.owner!==owner||result.data.stage!==stage)throw new Error('CLEAR_CONFIRMATION_REQUIRED');
  if(result.data.expires<=Date.now())throw new Error('CLEAR_REVIEW_EXPIRED');
  return result.data;
}
