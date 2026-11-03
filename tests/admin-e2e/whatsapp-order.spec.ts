import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient,Prisma} from '../../src/generated/prisma/client';
import en from '../../messages/store.en.json' with {type:'json'};
import ur from '../../messages/store.ur.json' with {type:'json'};
import admin from '../../messages/admin.en.json' with {type:'json'};

for(const locale of ['en','ur'] as const)for(const mobile of [false,true])test(`WhatsApp customer order: ${locale} ${mobile?'mobile':'desktop'}, multiple products, private receipt and no duplicate reservation`,async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated database required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:1000}}),page=await context.newPage(),t=(locale==='ur'?ur:en).Store;
  const settings=await db.storeSettings.findUniqueOrThrow({where:{id:'store'}}),errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  // Test the official external handoff without contacting or messaging a real account.
  await context.route('https://wa.me/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<p>Isolated WhatsApp handoff fixture. No message sent.</p>'}));
  try{
    const category=await db.category.create({data:{slug:'wa-browser-'+randomUUID(),nameEn:'WhatsApp Fixture',nameUr:'WhatsApp Fixture'}});
    const products=[];
    for(const weight of [25,50])products.push(await db.product.create({data:{slug:'wa-browser-'+randomUUID(),categoryId:category.id,nameEn:`WA ${weight} ${randomUUID().slice(0,6)}`,nameUr:`WA UR ${weight} ${randomUUID().slice(0,6)}`,descriptionEn:'Isolated fixture',descriptionUr:'Isolated fixture',isActive:true,variants:{create:{sku:randomUUID(),weightKg:weight,price:weight===25?'100.01':'200.02',stockBags:20,isActive:true}},images:{create:{url:'/images/rice-toota.png',key:randomUUID(),altEn:'Fixture',altUr:'Fixture',packagingWeightKg:weight,isIllustrative:true}}},include:{variants:true}}));
    await db.storeSettings.update({where:{id:'store'},data:{orderingEnabled:true,deliveryCharge:'10.00',deliveryRegions:['Test City'],contactDetails:{whatsappNumber:'923024444264'}}});
    for(const [index,p] of products.entries()){
      await page.goto(`/${locale}/products/${p.slug}`);
      await page.getByRole('button',{name:t.weight.replace('{weight}',String(index?50:25)),exact:true}).click();
      await page.getByRole('spinbutton',{name:t.quantity,exact:true}).fill(String(index?3:2));
      await page.getByRole('button',{name:t.addToCart,exact:true}).click();
    }
    await page.goto(`/${locale}/cart`);await expect(page.locator('.cart-line')).toHaveCount(2);
    await page.getByRole('link',{name:t.checkout,exact:true}).click();await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));
    const form=page.getByTestId('simple-order-request'),button=form.getByRole('button',{name:t.placeOrderWhatsApp,exact:true});
    await expect(button).toBeEnabled();await button.click();await expect(form.getByText(t.nameError,{exact:true})).toBeVisible();expect(context.pages()).toHaveLength(1);
    const name='WA CUSTOMER '+randomUUID().slice(0,8);
    await form.getByLabel(t.customerName,{exact:true}).fill(name);await form.getByLabel(t.phone,{exact:true}).fill('invalid');await form.getByLabel(t.city,{exact:true}).selectOption('Test City');await form.getByLabel(t.deliveryAddress,{exact:true}).fill('House 1, Street & Lane, Test City');await button.click();await expect(form.getByText(t.phoneError,{exact:true})).toBeVisible();expect(await db.order.count({where:{customerName:name}})).toBe(0);
    await form.getByLabel(t.phone,{exact:true}).fill('03001234567');await expect(form.locator('.simple-order-line')).toHaveCount(2);await expect(form).toContainText('100.01');await expect(form).toContainText('200.02');await expect(form.getByTestId('order-request-total')).toContainText('810.08');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:testInfo.outputPath(`whatsapp-checkout-${locale}-${mobile?'mobile':'desktop'}.png`),fullPage:true});
    const popupPromise=page.waitForEvent('popup');await button.click();const chat=await popupPromise;await expect(chat).toHaveURL(/^https:\/\/wa\.me\/923024444264\?text=/);await expect(page).toHaveURL(new RegExp(`/${locale}/order/MJ-`));
    const reference=page.url().split('/').at(-1)!,order=await db.order.findUniqueOrThrow({where:{reference},include:{items:true}});expect(order.status).toBe('PENDING');expect(order.paymentMethod).toBe('ARRANGED');expect(order.total.toFixed(2)).toBe('810.08');expect(order.items).toHaveLength(2);expect(await db.paymentEntry.count({where:{orderId:order.id}})).toBe(0);
    const url=new URL(chat.url()),message=url.searchParams.get('text')!;expect(message).toContain(reference);expect(message).toContain(name);expect(message).toContain('+923001234567');expect(message).toContain('House 1, Street & Lane, Test City');for(const p of products)expect(message).toContain(locale==='ur'?p.nameUr:p.nameEn);expect(message).toContain('25 kg');expect(message).toContain('50 kg');expect(message).toContain(locale==='ur'?'ادائیگی کی حیثیت: زیرِ التوا':'Payment Status: Pending');
    const balances=await db.productVariant.findMany({where:{productId:{in:products.map(p=>p.id)}},orderBy:{weightKg:'asc'}});expect(balances.map(v=>[v.stockBags,v.reservedBags])).toEqual([[18,2],[17,3]]);
    await chat.close();await page.reload();const reopen=page.getByTestId('reopen-whatsapp');await expect(reopen).toHaveAttribute('href',url.href);await expect(page.locator('main')).toContainText(t.whatsappManualSend);
    const retryPromise=page.waitForEvent('popup');await reopen.click();const retry=await retryPromise;await expect(retry).toHaveURL(url.href);await retry.close();expect(await db.order.count({where:{customerName:name}})).toBe(1);expect(await db.stockMovement.count({where:{orderId:order.id}})).toBe(2);expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('PENDING');
    await page.screenshot({path:testInfo.outputPath(`whatsapp-receipt-${locale}-${mobile?'mobile':'desktop'}.png`),fullPage:true});
    const stranger=await browser.newContext(),strangerPage=await stranger.newPage();await strangerPage.goto(`/${locale}/order/${reference}`);await expect(strangerPage.getByTestId('reopen-whatsapp')).toHaveCount(0);await expect(strangerPage.locator('main')).not.toContainText(name);await stranger.close();
    const ownerContext=await browser.newContext(),owner=await ownerContext.newPage();try{
      await db.rateLimit.deleteMany();await owner.goto('/admin/login');await owner.getByLabel('Email',{exact:true}).fill('owner@example.test');await owner.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await owner.getByRole('button',{name:'Sign in',exact:true}).click();await expect(owner).toHaveURL(/\/admin$/);await owner.goto(`/admin/orders/${order.id}`);await expect(owner.getByRole('heading',{name:admin.Admin.PENDING,exact:true})).toBeVisible();await expect(owner.locator('main')).toContainText(reference);
      if(locale==='en'&&!mobile){await owner.goto('/admin/settings');const configForm=owner.locator('form').filter({has:owner.getByLabel(admin.Admin.whatsappNumber,{exact:true})});await configForm.getByLabel(admin.Admin.whatsappNumber,{exact:true}).fill('923001234567');await configForm.getByRole('button',{name:admin.Admin.save,exact:true}).click();await expect(configForm.getByRole('status')).toContainText(admin.Admin.saved);await page.reload();await expect(page.getByTestId('reopen-whatsapp')).toHaveAttribute('href',/^https:\/\/wa\.me\/923001234567\?text=/);}
    }finally{await ownerContext.close();}
    expect(errors).toEqual([]);
  }finally{await context.close();await db.storeSettings.update({where:{id:'store'},data:{orderingEnabled:settings.orderingEnabled,deliveryCharge:settings.deliveryCharge,deliveryRegions:settings.deliveryRegions??Prisma.JsonNull,contactDetails:settings.contactDetails??Prisma.JsonNull}});await db.$disconnect();}
});
