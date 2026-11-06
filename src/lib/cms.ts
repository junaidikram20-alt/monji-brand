import {z} from 'zod';
import {contentDefaults,contentKeys} from './content-fields';
import {defaultBrandLogos} from './branding';
export const pageSlugs=['home','about','contact','other'] as const;
export type PageSlug=typeof pageSlugs[number];
export const pageLabels={home:'Homepage',about:'About Us',contact:'Contact',other:'Other Website Sections'};
export const keysForPage=(page:PageSlug)=>[...contentKeys,'collectionSupportingText'].filter(key=>{
  if(/^(hero|collection|story|closing|benefit|exploreCollection|explore$|viewAll$)/.test(key))return page==='home';
  if(/^(about|leadership|businessLocationIntro)/.test(key))return page==='about';
  if(/^contact/.test(key))return page==='contact';
  return page==='other';
});
export const internalRoute=z.string().max(240).refine(v=>/^\/(?:$|shop(?:\?[^#]*)?$|categories(?:\/[a-z0-9-]+)?$|products\/[a-z0-9-]+$|about$|contact$|#varieties$)/.test(v)&&!/[\\\s<>"'\u0000-\u001f]/.test(v),'Choose a safe website route, such as /shop or /about.');
const text=z.string().trim().max(6000).refine(v=>!/[{}<>]/.test(v),'Use plain text, without HTML or template variables.');
export const bilingual=z.object({en:text,ur:text}).strict();
export type Bilingual=z.infer<typeof bilingual>;
const image=z.object({url:z.string().min(1).max(1000),alt:bilingual}).strict();
export const slideSchema=z.object({id:z.string().min(1).max(80),image:image.nullable(),heading:bilingual,description:bilingual,button:bilingual,href:internalRoute,visible:z.boolean()}).strict();
export const sliderSchema=z.object({autoplay:z.boolean(),duration:z.number().int().min(2000).max(30000),transition:z.enum(['fade','slide']),speed:z.number().int().min(100).max(1500),arrows:z.boolean(),dots:z.boolean(),pauseOnHover:z.boolean(),swipe:z.boolean()}).strict();
export const documentSchema=z.object({copy:z.record(z.string(),bilingual),slides:z.array(slideSchema).max(12),images:z.record(z.string(),image.nullable()),gallery:z.array(image).max(12),buttons:z.record(z.string(),z.object({label:bilingual,href:internalRoute}).strict()),slider:sliderSchema}).strict();
export type PageDocument=z.infer<typeof documentSchema>;
export type Slide=z.infer<typeof slideSchema>;
export const defaultSlider={autoplay:true,duration:5000,transition:'fade' as const,speed:700,arrows:true,dots:true,pauseOnHover:true,swipe:true};
export const bi=(en:string,ur:string):Bilingual=>({en,ur});
export const localizedText=(value:Bilingual,locale:string)=>locale==='ur'?value.ur:value.en;
export const imageSlots:Record<PageSlug,string[]>={home:['story'],about:['about','usama','raheel'],contact:['contact'],other:['logoLight','logoDark']};
export const collectionImageSlot=(id:string)=>`collection:${id}`;
export function collectionArtwork(slug:string){return ({toota:'/images/rice-toota.png','kainat-kacha':'/images/rice-kacha.png','kainat-steam':'/images/rice-steam.png',adwar:'/images/rice-adwar.png'} as Record<string,string>)[slug]||'/images/rice-hero.png';}
export function withCollectionImages(doc:PageDocument,categories:{id:string;slug:string;nameEn:string;nameUr:string}[]){
  for(const category of categories){const slot=collectionImageSlot(category.id);if(!(slot in doc.images))doc.images[slot]={url:collectionArtwork(category.slug),alt:bi(`${category.nameEn} rice collection`,`${category.nameUr} — چاول کی قسم`)};}
  return doc;
}
export function validateDocument(slug:PageSlug,raw:unknown){
  const doc=documentSchema.parse(raw),allowed=keysForPage(slug);
  // Older saved documents predate these shopping controls. Supply only those
  // known additions in memory; never replace saved copy or relax other fields.
  if(slug==='other')for(const key of ['quickView','closeShopping','miniCartTitle','loadingShopping','shoppingLoadError','retryShopping','nameAscending','nameDescending']){
    if(!(key in doc.copy))doc.copy[key]=bi(contentDefaults.en[key],contentDefaults.ur[key]);
  }
  if(slug==='other')for(const [slot,logo]of Object.entries(defaultBrandLogos))if(!(slot in doc.images))doc.images[slot]=structuredClone(logo);
  if(slug==='home'&&!doc.copy.collectionSupportingText)doc.copy.collectionSupportingText=bi('','');
  if(Object.keys(doc.copy).length!==allowed.length||Object.keys(doc.copy).some(k=>!allowed.includes(k))||imageSlots[slug].some(k=>!(k in doc.images))||Object.keys(doc.images).length>150||Object.keys(doc.images).some(k=>!imageSlots[slug].includes(k)&&!(slug==='home'&&/^collection:[a-zA-Z0-9_-]{1,100}$/.test(k)))||(slug!=='home'&&doc.slides.length)||(slug!=='about'&&doc.gallery.length))throw new Error('CMS_INVALID');
  const allowedButtons=slug==='home'?['heroSecondary','collection','story','closing']:slug==='about'?['shop']:[];
  if(Object.keys(doc.buttons).length!==allowedButtons.length||Object.keys(doc.buttons).some(k=>!allowedButtons.includes(k))||new Set(doc.slides.map(s=>s.id)).size!==doc.slides.length)throw new Error('CMS_INVALID');
  return doc;
}
export function defaultDocument(slug:PageSlug,copy:{key:string;textEn:string;textUr:string}[]=[],assets:{slot:string;url:string;altEn:string;altUr:string}[]=[]):PageDocument{
  const values=Object.fromEntries(keysForPage(slug).map(key=>{const row=copy.find(c=>c.key===key);return [key,bi(row?.textEn??contentDefaults.en[key]??'',row?.textUr??contentDefaults.ur[key]??'')];}));
  const field=(key:string)=>bi(copy.find(c=>c.key===key)?.textEn??contentDefaults.en[key]??'',copy.find(c=>c.key===key)?.textUr??contentDefaults.ur[key]??'');
  const asset=(slot:string,url:string,altKey:string)=>{const row=assets.find(a=>a.slot===slot);return {url:row?.url||url,alt:row?bi(row.altEn,row.altUr):field(altKey)};};
  return {copy:values,slides:slug==='home'?[{id:'existing-hero',image:asset('hero','/images/rice-hero.png','heroAlt'),heading:bi(`${field('heroTitle').en} ${field('heroAccent').en}`,`${field('heroTitle').ur} ${field('heroAccent').ur}`),description:field('heroDescription'),button:field('shop'),href:'/shop',visible:true}]:[],images:slug==='home'?{story:asset('story','/images/rice-steam.png','storyAlt')}:slug==='about'?{about:asset('about','/images/rice-kacha.png','ricePhoto'),usama:{url:'/images/team/usama-qasam.png',alt:field('leadershipUsama')},raheel:{url:'/images/team/raheel-rajpot.png',alt:field('leadershipRaheel')}}:slug==='contact'?{contact:null}:structuredClone(defaultBrandLogos),gallery:[],buttons:slug==='home'?{heroSecondary:{label:field('explore'),href:'/#varieties'},collection:{label:field('viewAll'),href:'/shop'},story:{label:field('about'),href:'/about'},closing:{label:field('exploreCollection'),href:'/shop'}}:slug==='about'?{shop:{label:field('shop'),href:'/shop'}}:{},slider:{...defaultSlider}};
}
export function documentImages(doc:PageDocument){return [...doc.slides.map(s=>s.image),...Object.values(doc.images),...doc.gallery].filter((i):i is NonNullable<typeof i>=>!!i);}
