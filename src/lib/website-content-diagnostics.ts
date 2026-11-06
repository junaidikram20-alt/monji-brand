import {contentKeys} from './content-fields';

export type WebsiteContentOperation='website-copy'|'business-locations'|'website-assets'|'website-pages'|'validate:home'|'validate:about'|'validate:contact'|'validate:other'|'load';
export class WebsiteContentReadError extends Error {
  constructor(readonly operation:WebsiteContentOperation,cause:unknown){super('WEBSITE_CONTENT_READ_FAILED',{cause});}
}
const networkCodes=new Set(['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','EPIPE']);
const schemaFields=new Set(['copy','images','slides','gallery','buttons','slider','en','ur','heading','description','button','href','visible','image','url','alt','id','duration','speed','autoplay','transition','arrows','dots','pauseOnHover','swipe',...contentKeys]);
export function websiteContentDiagnostic(failure:unknown,operation:WebsiteContentOperation='load'){
  const wrapped=failure instanceof WebsiteContentReadError,raw=wrapped?failure.cause:failure;
  const error=raw as {code?:unknown;message?:unknown;name?:unknown;issues?:unknown;cause?:{code?:unknown};meta?:{code?:unknown;driverAdapterError?:{cause?:{originalCode?:unknown}}}}|null;
  const rawCode=error?.code,driver=error?.meta?.driverAdapterError?.cause?.originalCode??error?.meta?.code??error?.cause?.code;
  const prisma=typeof rawCode==='string'&&/^P\d{4}$/.test(rawCode)?rawCode:undefined;
  const postgres=typeof driver==='string'&&/^[0-9A-Z]{5}$/.test(driver)?driver:!prisma&&typeof rawCode==='string'&&/^[0-9A-Z]{5}$/.test(rawCode)?rawCode:undefined;
  const network=[rawCode,driver].find(code=>typeof code==='string'&&networkCodes.has(code)) as string|undefined;
  const cms=error?.message==='CMS_INVALID'||error?.name==='ZodError';
  // Deliberately omit raw messages, stacks, metadata, input values and database URLs.
  return {operation:wrapped?failure.operation:operation,source:cms?'cms':prisma||postgres||network?'database':'unexpected',code:cms?(error?.name==='ZodError'?'CMS_SCHEMA_INVALID':'CMS_INVALID'):prisma??network??postgres??'CONTENT_READ_FAILED',...(postgres?{postgresCode:postgres}:{}),...(network?{networkCode:network}:{}),...(error?.name==='ZodError'&&Array.isArray(error.issues)?{invalidFields:error.issues.slice(0,12).map(issue=>{const value=issue as {path?:unknown};return Array.isArray(value.path)?value.path.map(part=>typeof part==='number'?part:typeof part==='string'&&schemaFields.has(part)?part:'[field]').join('.'):'[field]';})}:{})};
}
