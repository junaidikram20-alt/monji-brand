import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {initializeWebsiteCms} from '@/services/website-cms';
import {WebsiteContentEditor} from '@/components/admin/website-content-editor';
import {validateDocument,type PageSlug} from '@/lib/cms';
export default async function WebsiteContentPage(){
  const {owner,locale}=await adminContext(),db=getDb();
  const pages=await initializeWebsiteCms(db,owner.id),[media,categories]=await Promise.all([db.websiteMedia.findMany({where:{deletedAt:null},orderBy:{createdAt:'desc'},select:{id:true,url:true,fileName:true,width:true,height:true,altEn:true,altUr:true,managed:true}}),db.category.findMany({select:{id:true,nameEn:true,nameUr:true,isActive:true,archivedAt:true}})]);
  return <WebsiteContentEditor locale={locale==='ur'?'ur':'en'} initialMedia={media} categoryNames={Object.fromEntries(categories.map(c=>[c.id,{en:c.nameEn,ur:c.nameUr,visible:c.isActive&&!c.archivedAt}]))} entries={pages.map(p=>({slug:p.slug as PageSlug,document:validateDocument(p.slug as PageSlug,p.draft),published:validateDocument(p.slug as PageSlug,p.published),version:p.version,publishedAt:p.publishedAt?.toISOString()??null}))}/>;
}
