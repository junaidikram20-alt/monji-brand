import {createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
const schema=z.object({owner:z.string(),scope:z.string().max(128).nullable(),count:z.number().int().min(1).max(100000),digest:z.string().regex(/^[a-f0-9]{32}$/),operation:z.uuid(),stage:z.union([z.literal(1),z.literal(2)]),expires:z.number()}).strict();
export type HistoryReview=z.infer<typeof schema>;
function signature(body:string){const secret=process.env.BETTER_AUTH_SECRET;if(!secret||secret.length<32)throw Error('UNAVAILABLE');return createHmac('sha256',secret).update(`monji:history-reset:v1:${body}`).digest('base64url');}
export function signHistoryReview(data:HistoryReview){const body=Buffer.from(JSON.stringify(schema.parse(data))).toString('base64url');return `${body}.${signature(body)}`;}
export function verifyHistoryReview(token:string,owner:string,stage:1|2){
  if(typeof token!=='string'||token.length>4000)throw Error('HISTORY_CONFIRM');const [body,sig,...extra]=token.split('.');if(!body||!sig||extra.length)throw Error('HISTORY_CONFIRM');const expected=Buffer.from(signature(body)),actual=Buffer.from(sig);if(expected.length!==actual.length||!timingSafeEqual(expected,actual))throw Error('HISTORY_CONFIRM');
  let data;try{data=schema.parse(JSON.parse(Buffer.from(body,'base64url').toString()));}catch{throw Error('HISTORY_CONFIRM');}if(data.owner!==owner||data.stage!==stage)throw Error('HISTORY_CONFIRM');if(data.expires<Date.now())throw Error('HISTORY_EXPIRED');return data;
}
