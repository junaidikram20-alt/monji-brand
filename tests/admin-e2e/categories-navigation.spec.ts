import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {writeFileSync} from 'node:fs';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import en from '../../messages/store.en.json' with {type:'json'};
import ur from '../../messages/store.ur.json' with {type:'json'};

test('Categories stays on its own route through refresh/history and reaches configured products/cart in both locales and mobile',async({browser},testInfo)=>{
  test.setTimeout(240000);
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const evidence:unknown[]=[];
  try{
    const category=await db.category.create({data:{slug:'navigation-fixture-'+randomUUID(),nameEn:'NAVIGATION FIXTURE RICE',nameUr:'نیویگیشن ٹیسٹ چاول',isActive:true}});
    const empty=await db.category.create({data:{slug:'navigation-empty-'+randomUUID(),nameEn:'EMPTY CATEGORY FIXTURE',nameUr:'خالی قسم ٹیسٹ',isActive:true}});
    const product=await db.product.create({data:{categoryId:category.id,slug:'navigation-product-'+randomUUID(),nameEn:'NAVIGATION PRODUCT FIXTURE',nameUr:'مصنوعہ نیویگیشن ٹیسٹ',descriptionEn:'Isolated configured navigation test.',descriptionUr:'صرف نیویگیشن کی جانچ۔',isActive:true,variants:{create:[{weightKg:25,sku:randomUUID(),price:'101.01',stockBags:9,isActive:true},{weightKg:50,sku:randomUUID(),price:'202.02',stockBags:7,isActive:true}]}},include:{variants:true}});
    await db.product.create({data:{categoryId:empty.id,slug:'hidden-navigation-'+randomUUID(),nameEn:'HIDDEN NAVIGATION FIXTURE',nameUr:'غیر شائع شدہ ٹیسٹ',isActive:false}});
    for(const locale of ['en','ur'] as const)for(const mobile of [false,true]){
      const context=await browser.newContext({viewport:{width:mobile?390:1440,height:mobile?844:1000}}),page=await context.newPage(),t=(locale==='en'?en:ur).Store;
      const errors:string[]=[],failed:string[]=[],cancelled:string[]=[],httpErrors:string[]=[];
      page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
      page.on('requestfailed',request=>{const entry=request.method()+' '+new URL(request.url()).pathname+' '+request.failure()?.errorText;(request.failure()?.errorText==='net::ERR_ABORTED'?cancelled:failed).push(entry);});
      page.on('response',response=>{if(response.status()>=400)httpErrors.push(response.status()+' '+new URL(response.url()).pathname);});
      try{
        await page.goto(`/${locale}`);const clickCategory=async()=>{if(mobile){await page.getByRole('button',{name:t.openMenu,exact:true}).click();const modal=page.getByRole('dialog');await expect(modal).toBeVisible();expect(await modal.evaluate(el=>el.matches(':modal'))).toBe(true);expect(await page.locator('.site-header .wordmark').evaluate(el=>{(el as HTMLElement).focus();return document.activeElement===el;})).toBe(false);await expect(page.locator('#main')).not.toHaveAttribute('inert','');const link=modal.getByRole('link',{name:t.navCategories,exact:true});await expect(link).toHaveAttribute('href',`/${locale}/categories`);await link.click();}else{const link=page.locator('.desktop-nav').getByRole('link',{name:t.navCategories,exact:true});await expect(link).toHaveAttribute('href',`/${locale}/categories`);await link.click();}};
        await clickCategory();await expect(page).toHaveURL(new RegExp(`/${locale}/categories$`));await expect(page.getByTestId('categories-page').getByRole('heading',{name:t.navCategories,exact:true})).toBeVisible();
        await page.waitForTimeout(2500);expect(new URL(page.url()).pathname).toBe(`/${locale}/categories`);expect(new URL(page.url()).hash).toBe('');const settled=page.url();
        await page.reload();await expect(page.getByTestId('categories-page')).toBeVisible();await expect(page).toHaveURL(new RegExp(`/${locale}/categories$`));const refreshed=page.url();
        await page.goBack();await expect(page).toHaveURL(new RegExp(`/${locale}$`));await page.goForward();await expect(page.getByTestId('categories-page')).toBeVisible();await expect(page).toHaveURL(new RegExp(`/${locale}/categories$`));
        await expect(page.locator('.footer-links').getByRole('link',{name:t.navCategories,exact:true})).toHaveAttribute('href',`/${locale}/categories`);
        await page.locator('.category-card').filter({has:page.getByRole('heading',{name:locale==='en'?empty.nameEn:empty.nameUr,exact:true})}).click();await expect(page.getByRole('heading',{name:t.noCategoryProductsTitle,exact:true})).toBeVisible();await page.waitForTimeout(1000);await expect(page).toHaveURL(new RegExp(`/categories/${empty.slug}$`));const emptyUrl=page.url();
        await page.goBack();await expect(page.getByTestId('categories-page')).toBeVisible();await page.screenshot({path:testInfo.outputPath(`categories-${locale}-${mobile?'mobile':'desktop'}.png`),fullPage:false});
        await page.locator('.category-card').filter({has:page.getByRole('heading',{name:locale==='en'?category.nameEn:category.nameUr,exact:true})}).click();await expect(page).toHaveURL(new RegExp(`/categories/${category.slug}$`));const categoryUrl=page.url();
        await page.locator('.product-card h3').getByRole('link',{name:locale==='en'?product.nameEn:product.nameUr,exact:true}).click();await expect(page).toHaveURL(new RegExp(`/products/${product.slug}$`));const productUrl=page.url();
        const quantity=page.getByRole('spinbutton',{name:t.quantity,exact:true});await page.getByRole('button',{name:t.weight.replace('{weight}','25'),exact:true}).click();await quantity.fill('2');await expect(page.getByTestId('variant-price')).toContainText('101.01');await expect(page.getByTestId('variant-total')).toContainText('202.02');await page.getByRole('button',{name:t.addToCart,exact:true}).click();
        await page.getByRole('button',{name:t.weight.replace('{weight}','50'),exact:true}).click();await expect(quantity).toHaveValue('2');await quantity.fill('3');await expect(page.getByTestId('variant-price')).toContainText('202.02');await expect(page.getByTestId('variant-total')).toContainText('606.06');await page.getByRole('button',{name:t.addToCart,exact:true}).click();
        await page.goto(`/${locale}/cart`);await expect(page.locator('.cart-line')).toHaveCount(2);expect(await page.locator('.cart-line select').evaluateAll(nodes=>nodes.map(n=>(n as HTMLSelectElement).value).sort())).toEqual(product.variants.map(v=>v.id).sort());await page.reload();await expect(page.locator('.cart-line')).toHaveCount(2);await expect(page.locator('.order-summary')).toContainText('808.08');await expect(page.getByRole('link',{name:t.checkout,exact:true})).toBeVisible();
        const cartUrl=page.url();await clickCategory();await expect(page).toHaveURL(new RegExp(`/${locale}/categories$`));await expect(page.getByTestId('categories-page')).toBeVisible();
        if(mobile){const toggle=page.getByRole('button',{name:t.openMenu,exact:true});await expect(page.getByRole('dialog')).toHaveCount(0);await toggle.click();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);await expect(toggle).toBeFocused();}
        expect(errors).toEqual([]);expect(failed).toEqual([]);expect(httpErrors).toEqual([]);evidence.push({locale,mobile,settled,refreshed,emptyUrl,categoryUrl,productUrl,cartUrl,finalUrl:page.url(),errors,failed,httpErrors,cancelled});
      }finally{await context.close();}
    }
    writeFileSync(testInfo.outputPath('categories-final-urls.json'),JSON.stringify(evidence,null,2));
  }finally{await db.$disconnect();}
});
