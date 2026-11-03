import {test,expect} from '@playwright/test';
import {writeFile,mkdir} from 'node:fs/promises';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
test('measure matched production navigation and CMS payload',async({browser})=>{
  if(process.env.MONJI_TEST_DATABASE!=='1')throw Error('Isolated database required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})}),context=await browser.newContext(),page=await context.newPage();
  try{
    const owner=await db.user.findFirstOrThrow({where:{isOwner:true}}),category=await db.category.create({data:{slug:'perf-fixture',nameEn:'PERFORMANCE FIXTURE',nameUr:'ٹیسٹ'}}),product=await db.product.create({data:{categoryId:category.id,slug:'perf-fixture',nameEn:'PERFORMANCE FIXTURE',nameUr:'ٹیسٹ',variants:{create:{weightKg:25,sku:'PERF-25',stockBags:10000}}},include:{variants:true}});
    await db.stockMovement.createMany({data:Array.from({length:10000},(_,i)=>({id:`perf-${String(i).padStart(6,'0')}`,variantId:product.variants[0].id,quantity:1,physicalDelta:1,reason:'ADJUSTMENT' as const,movementType:'RECEIPT' as const,adminId:owner.id}))});
    await db.rateLimit.deleteMany();await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    const results:Record<string,unknown>={};
    for(const path of ['/en','/en/categories','/admin/inventory','/admin/website-content']){
      const samples=[];for(let i=0;i<3;i++){const start=performance.now();await page.goto(path,{waitUntil:'networkidle'});samples.push(Math.round(performance.now()-start));}
      const sorted=[...samples].sort((a,b)=>a-b);results[path]={samples,medianMs:sorted[1],...await page.evaluate(()=>({domElements:document.querySelectorAll('*').length,imageElements:document.images.length,imageRequests:performance.getEntriesByType('resource').filter(r=>(r as PerformanceResourceTiming).initiatorType==='img').length,imageTransferBytes:performance.getEntriesByType('resource').filter(r=>(r as PerformanceResourceTiming).initiatorType==='img').reduce((s,r)=>s+(r as PerformanceResourceTiming).transferSize,0)}))};
    }
    await page.goto('/en');const start=performance.now();await page.getByRole('link',{name:'Categories',exact:true}).first().click();await expect(page).toHaveURL(/\/en\/categories$/);results.categoriesClickMs=Math.round(performance.now()-start);
    await mkdir('.local-test-db/performance',{recursive:true});await writeFile(`.local-test-db/performance/${process.env.MONJI_PERF_PHASE==='after'?'after':'before'}.json`,JSON.stringify(results,null,2));console.info(JSON.stringify(results));
  }finally{await context.close();await db.$disconnect();}
});
