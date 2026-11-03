import {createHash,createHmac} from 'node:crypto';
export function tokenHash(token:string) {return createHash('sha256').update(token).digest('hex');}
export function makeTrackingToken(key:string) {const secret=process.env.BETTER_AUTH_SECRET;if(!secret||secret.length<32)throw new Error('UNAVAILABLE');return createHmac('sha256',secret).update(`tracking:${key}`).digest('hex');}
