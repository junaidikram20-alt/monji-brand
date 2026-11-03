import {test,expect} from '@playwright/test';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';

test('redesigned owner workspace and populated shopping pages fit six widths in both languages and themes',async({browser},testInfo)=>{
  test.setTimeout(240000);
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixtures required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext(),page=await context.newPage();
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error'&&/hydration|hydrating|same key|uncaught|React error/i.test(message.text()))errors.push(message.text());});
  try{
    await db.rateLimit.deleteMany();
    const product=await db.product.findUniqueOrThrow({where:{slug:'pricing-test-rice'},include:{variants:true}});
    await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    const routes=['/admin','/admin/products',`/admin/products/${product.id}`,'/admin/inventory','/admin/orders','/admin/discounts','/admin/payments','/admin/settings','/admin/notifications','/admin/content'];
    for(const locale of ['en','ur']){
      await context.addCookies([{name:'monji_admin_locale',value:locale,domain:'127.0.0.1',path:'/admin'}]);
      for(const theme of ['light','dark']){
        await page.goto('/admin');await page.evaluate(value=>localStorage.setItem('theme',value),theme);await page.reload();
        await expect(page.locator('html')).toHaveAttribute('dir',locale==='ur'?'rtl':'ltr');await expect(page.locator('html')).toHaveClass(new RegExp(theme));
        for(const route of routes){
          await page.goto(route);
          for(const width of [360,390,768,1024,1440,1920]){
            await page.setViewportSize({width,height:1000});
            expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${locale} ${theme} ${route} ${width}`).toBe(true);
            if((route==='/admin'||route.endsWith(product.id))&&[390,1440].includes(width))await page.screenshot({path:testInfo.outputPath(`owner-${route==='/admin'?'overview':'bags'}-${locale}-${theme}-${width}.png`),fullPage:true,animations:'disabled'});
          }
        }
        await expect(page.locator('.admin-nav a[aria-current=page]')).toHaveCount(1);
      }
    }
    // Test fixtures already have genuine-to-the-fixture prices and receipts; no business DB is used.
    await page.goto('/en/shop');const card=page.locator('.product-card').filter({has:page.getByRole('heading',{name:'PRICING TEST ONLY',exact:true})});
    await card.getByRole('button',{name:/Add 1/}).click();await expect(card.getByRole('status')).toContainText('Added');
    await card.getByRole('button',{name:/Add 1/}).click();await page.goto('/en/cart');await expect(page.locator('.cart-line')).toHaveCount(1);await expect(page.getByRole('spinbutton',{name:'Number of Bags',exact:true})).toHaveValue('2');
    for(const locale of ['en','ur']){
      for(const theme of ['light','dark']){
        await page.goto(`/${locale}/cart`);await page.evaluate(value=>localStorage.setItem('theme',value),theme);await page.reload();
        for(const route of [`/${locale}/shop`,`/${locale}/products/pricing-test-rice`,`/${locale}/cart`,`/${locale}/checkout`]){
          await page.goto(route);
          for(const width of [360,390,768,1024,1440,1920]){
            await page.setViewportSize({width,height:1000});
            expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${theme} ${route} ${width}`).toBe(true);
            if([390,1440].includes(width))await page.screenshot({path:testInfo.outputPath(`shopping-${route.split('/').at(-1)}-${locale}-${theme}-${width}.png`),fullPage:true,animations:'disabled'});
          }
        }
      }
    }
    expect(errors).toEqual([]);
  }finally{await context.close();await db.$disconnect();}
});
