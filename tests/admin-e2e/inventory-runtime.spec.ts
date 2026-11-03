import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
test('authenticated inventory loads zero movement history with both bag variants and nested filters',async({browser})=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext(),page=await context.newPage(),errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    const category=await db.category.findFirstOrThrow();
    const product=await db.product.create({data:{slug:`runtime-empty-${randomUUID()}`,categoryId:category.id,nameEn:'RUNTIME EMPTY FIXTURE',nameUr:'صرف خالی اسٹاک ٹیسٹ',isActive:false,variants:{create:[25,50].map(weightKg=>({weightKg,sku:`RUNTIME-${weightKg}-${randomUUID()}`,price:'1.00',isActive:false}))}}});
    await db.rateLimit.deleteMany();
    await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    for(const weight of ['', '25','50']){
      const query=new URLSearchParams({productId:product.id,categoryId:category.id,q:'RUNTIME EMPTY',weight});
      const response=await page.goto(`/admin/inventory?${query}`);expect(response?.status()).toBe(200);
      await expect(page.getByRole('heading',{name:'Inventory',exact:true})).toBeVisible();
      const tables=page.locator('.table-scroll');await expect(tables.nth(0).locator('tbody tr')).toHaveCount(weight?1:2);await expect(tables.nth(1).locator('tbody tr')).toHaveCount(0);
      for(const label of ['Physical stock (bags)','Available Bags','Reserved','Dispatched bags in period'])await expect(page.locator('.admin-stats article').filter({has:page.getByRole('heading',{name:label,exact:true})}).locator('strong')).toHaveText('0');
      if(weight)await expect(tables.nth(0).getByRole('cell',{name:`${weight} kg Bag`,exact:true})).toBeVisible();
      const exportResponse=await context.request.get(`/admin/inventory/export?${query}`);expect(exportResponse.status()).toBe(200);expect((await exportResponse.text()).trim().split('\r\n')).toHaveLength(1);
    }
    expect(errors).toEqual([]);
    expect(await db.stockMovement.count({where:{variant:{is:{productId:product.id}}}})).toBe(0);
    expect((await db.productVariant.findMany({where:{productId:product.id}})).every(v=>v.stockBags===0&&v.reservedBags===0)).toBe(true);
  }finally{await context.close();await db.$disconnect();}
});
