import 'server-only';
import {cache} from 'react';
import {getDb} from './db';
import {contentKeys} from './content-fields';
import {headers} from 'next/headers';
import {requireOwner} from './auth';
import {redirect} from 'next/navigation';
import {defaultDocument,pageSlugs,validateDocument,type PageSlug} from './cms';
import {websiteContentDiagnostic,WebsiteContentReadError,type WebsiteContentOperation} from './website-content-diagnostics';
async function readContent<T>(operation:WebsiteContentOperation,read:()=>Promise<T>):Promise<T>{try{return await read();}catch(error){throw new WebsiteContentReadError(operation,error);}}
export const getWebsiteContent = cache(async () => {
  const preview=(await headers()).get('x-monji-cms-preview')==='1';
  if(preview){try{await requireOwner();}catch(error){redirect(error instanceof Error&&error.message==='MFA_REQUIRED'?'/admin/security':'/admin/login');}}
  if (!process.env.DATABASE_URL) return {copy: [], locations: [], assets: [], pages:Object.fromEntries(pageSlugs.map(slug=>[slug,defaultDocument(slug)]))};
  try {
    const managedPages=readContent('website-pages',()=>getDb().websitePage.findMany({select:{slug:true,published:true,draft:preview}})).catch(error=>{if((error.cause as {code?:string})?.code==='P2021'){console.error('Managed website pages unavailable; using legacy content.',websiteContentDiagnostic(error));return [];}throw error;});
    const [copy, locations, assets,managed] = await Promise.all([
      readContent('website-copy',()=>getDb().websiteContent.findMany({where: {key: {in: contentKeys}}})),
      readContent('business-locations',()=>getDb().businessLocation.findMany({orderBy: [{isMain: 'desc'}, {sortOrder: 'asc'}, {id: 'asc'}]})),
      readContent('website-assets',()=>getDb().websiteAsset.findMany()),
      managedPages,
    ]);
    const pages=Object.fromEntries(pageSlugs.map(slug=>{const row=managed.find(p=>p.slug===slug);try{return [slug,row?validateDocument(slug,preview?row.draft:row.published):defaultDocument(slug,copy,assets)];}catch(error){throw new WebsiteContentReadError(`validate:${slug}`,error);}})) as Record<PageSlug,ReturnType<typeof defaultDocument>>;
    const overrides=Object.values(pages).flatMap(p=>Object.entries(p.copy).map(([key,text])=>({key,textEn:text.en,textUr:text.ur})));
    return {copy:overrides, locations, assets,pages};
  } catch(error) { console.error('Website content read failed; showing published defaults.',websiteContentDiagnostic(error)); return {copy: [], locations: [], assets: [],pages:Object.fromEntries(pageSlugs.map(slug=>[slug,defaultDocument(slug)])) as Record<PageSlug,ReturnType<typeof defaultDocument>>}; }
});
