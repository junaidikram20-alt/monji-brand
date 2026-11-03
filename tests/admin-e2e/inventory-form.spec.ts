import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import {createOrder} from '../../src/services/orders';
import {inventoryToday} from '../../src/lib/inventory';
import en from '../../messages/admin.en.json' with {type:'json'};
import ur from '../../messages/admin.ur.json' with {type:'json'};

test('independent bag-first stock forms map exact variants, protect reservations, reset separately and support Urdu/mobile',async({browser},testInfo)=>{
  test.setTimeout(180000);
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage();
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    const category=await db.category.findFirstOrThrow({where:{isActive:true,archivedAt:null}});
    const product=await db.product.create({data:{categoryId:category.id,slug:'inventory-form-toota-'+randomUUID(),nameEn:'Toota',nameUr:'ٹوٹا',isActive:true,variants:{create:[{weightKg:25,sku:randomUUID(),price:'10.00',isActive:true},{weightKg:50,sku:randomUUID(),price:null,isActive:false}]}},include:{variants:true}});
    const missing=await db.product.create({data:{categoryId:category.id,slug:'inventory-form-extra-'+randomUUID(),nameEn:'ADDITIONAL FORM FIXTURE',nameUr:'اضافی فارم ٹیسٹ',variants:{create:{weightKg:25,sku:randomUUID(),price:null}}}});
    const a=product.variants.find(v=>v.weightKg===25)!,b=product.variants.find(v=>v.weightKg===50)!;
    const row=(id:string)=>db.productVariant.findUniqueOrThrow({where:{id}});
    await db.rateLimit.deleteMany();await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    await page.goto(`/admin/inventory?productId=${product.id}`);
    const stockIn=page.getByTestId('stock-in'),stockOut=page.getByTestId('stock-out');
    await expect(page.locator('.inventory-movement-forms>section')).toHaveCount(2);
    for(const [form,names] of [[stockIn,['weightKg','productId','quantity','date','supplier','notes']],[stockOut,['weightKg','productId','quantity','date','reason','notes']]] as const){
      expect(await form.locator('select,input:not([type=hidden]),textarea').evaluateAll(els=>els.map(el=>el.getAttribute('name')))).toEqual(names);
      await expect(form.locator('select')).toHaveCount(2);await expect(form.locator('select[name=variantId]')).toHaveCount(0);
      expect(await form.locator('select[name=weightKg] option').evaluateAll(els=>els.map(el=>(el as HTMLOptionElement).value))).toEqual(['','25','50']);
      await expect(form.locator('input[name=date]')).toHaveValue(inventoryToday());
      for(const text of ['Toota','Kainat Kacha','Kainat Steam','Adwar','ADDITIONAL FORM FIXTURE'])expect(await form.locator('select[name=productId] option').filter({hasText:text}).count()).toBeGreaterThan(0);
    }
    const inBox=(await stockIn.boundingBox())!,outBox=(await stockOut.boundingBox())!;expect(inBox.x).toBeLessThan(outBox.x);expect(Math.abs(inBox.y-outBox.y)).toBeLessThan(2);
    // Keep an unfinished Stock Out draft while submitting the other form.
    await stockOut.getByLabel('Select Bag Size',{exact:true}).selectOption('50');await stockOut.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await stockOut.getByLabel('Number of Bags',{exact:true}).fill('2');await stockOut.getByLabel('Reason',{exact:true}).fill('Fixture damaged bags');await stockOut.getByLabel('Notes (optional)',{exact:true}).fill('Keep this independent draft');
    const initialKey=await stockIn.locator('input[name=idempotencyKey]').inputValue();
    for(const [weight,quantity] of [[25,10],[50,8]]){
      await stockIn.getByLabel('Select Bag Size',{exact:true}).selectOption(String(weight));await stockIn.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await stockIn.getByLabel('Number of Bags',{exact:true}).fill(String(quantity));await stockIn.getByRole('button',{name:'Add Stock',exact:true}).click();
      await expect(stockIn.getByRole('status')).toContainText(`Added ${quantity} bags to Toota · ${weight} kg Bag`);
      await expect(stockIn.locator('select[name=weightKg]')).toHaveValue('');await expect(stockIn.locator('select[name=productId]')).toHaveValue('');await expect(stockIn.locator('input[name=quantity]')).toHaveValue('');
      await expect(stockOut.locator('select[name=productId]')).toHaveValue(product.id);await expect(stockOut.locator('select[name=weightKg]')).toHaveValue('50');await expect(stockOut.locator('input[name=quantity]')).toHaveValue('2');await expect(stockOut.locator('textarea[name=notes]')).toHaveValue('Keep this independent draft');
    }
    expect(await stockIn.locator('input[name=idempotencyKey]').inputValue()).not.toBe(initialKey);
    expect((await row(a.id)).stockBags).toBe(10);expect((await row(b.id)).stockBags).toBe(8);expect((await row(b.id)).price).toBeNull();
    await expect(stockOut.getByTestId('stock-out-selection')).toContainText('Selected: Toota · 50 kg Bag. Available: 8 bags.');
    await expect(stockOut.getByTestId('stock-out-selection')).toContainText('6 bags will remain available');
    await stockIn.getByLabel('Notes (optional)',{exact:true}).fill('Keep Stock In draft');
    await stockOut.getByRole('button',{name:'Remove Stock',exact:true}).click();await expect(stockOut.getByRole('status')).toContainText('Removed 2 bags from Toota · 50 kg Bag');
    await expect(stockOut.locator('select[name=productId]')).toHaveValue('');await expect(stockOut.locator('textarea[name=reason]')).toHaveValue('');await expect(stockOut.locator('textarea[name=notes]')).toHaveValue('');await expect(stockIn.locator('textarea[name=notes]')).toHaveValue('Keep Stock In draft');
    expect((await row(b.id)).stockBags).toBe(6);expect((await row(a.id)).stockBags).toBe(10);
    const settings=await db.storeSettings.findUniqueOrThrow({where:{id:'store'}});
    await createOrder(db,{customerName:'ISOLATED INVENTORY FORM FIXTURE',phone:'03001234567',city:'Test City',deliveryAddress:'Isolated fixture reservation address',areaLandmark:'',note:'',addressReviewed:true,items:[{variantId:a.id,quantity:3}],paymentMethod:'ARRANGED',idempotencyKey:randomUUID(),acceptedTotal:settings.deliveryCharge!.add(30).toFixed(2)},'inventory-form-fixture');
    await page.reload();
    await stockOut.getByLabel('Select Bag Size',{exact:true}).selectOption('25');await stockOut.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await stockOut.getByLabel('Reason',{exact:true}).fill('Fixture reserved stock check');
    for(const invalid of ['0','-1','1.5','8']){await stockOut.getByLabel('Number of Bags',{exact:true}).fill(invalid);await expect(stockOut.getByRole('button',{name:'Remove Stock',exact:true})).toBeDisabled();}
    await expect(stockOut.getByRole('alert')).toContainText('Only 7 unreserved bags');
    expect((await row(a.id)).reservedBags).toBe(3);expect((await row(a.id)).stockBags).toBe(7);
    await stockOut.getByLabel('Number of Bags',{exact:true}).fill('2');await stockOut.getByRole('button',{name:'Remove Stock',exact:true}).click();await expect(stockOut.getByRole('status')).toContainText('Removed 2 bags from Toota · 25 kg Bag');
    expect((await row(a.id)).stockBags).toBe(5);expect((await row(a.id)).reservedBags).toBe(3);expect((await row(b.id)).stockBags).toBe(6);
    const reduction=await db.stockMovement.findFirstOrThrow({where:{variantId:a.id,movementType:'ADJUSTMENT'}});expect(reduction.quantity).toBe(-2);expect(reduction.physicalDelta).toBe(-2);expect(reduction.note).toContain('Fixture reserved stock check');expect(reduction.adminId).toBeTruthy();
    for(const [heading,value] of [[en.Admin.physicalStock,'14'],[en.Admin.availableBags,'11'],[en.Admin.reservedBags,'3']])await expect(page.locator('.admin-stats article').filter({has:page.getByRole('heading',{name:heading,exact:true})}).locator('strong')).toHaveText(value);
    await stockIn.getByLabel('Select Bag Size',{exact:true}).selectOption('25');await stockIn.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await stockIn.getByLabel('Number of Bags',{exact:true}).fill('1');await stockIn.getByLabel('Date',{exact:true}).fill('2099-01-01');await stockIn.getByLabel('Notes (optional)',{exact:true}).fill('Preserve this note on validation failure');await stockIn.getByRole('button',{name:'Add Stock',exact:true}).click();await expect(stockIn.getByRole('alert')).toHaveText(en.Admin.INVALID_INPUT);await expect(stockIn.getByLabel('Notes (optional)',{exact:true})).toHaveValue('Preserve this note on validation failure');await expect(stockIn.getByLabel('Number of Bags',{exact:true})).toHaveValue('1');expect((await row(a.id)).stockBags).toBe(5);await page.reload();
    await stockIn.getByLabel('Select Bag Size',{exact:true}).selectOption('50');await stockIn.getByLabel('Select Rice Product',{exact:true}).selectOption(missing.id);await expect(stockIn.getByRole('alert')).toHaveText(en.Admin.INVENTORY_VARIANT_MISSING);await expect(stockIn.getByRole('button',{name:'Add Stock',exact:true})).toBeDisabled();expect(await db.productVariant.count({where:{productId:missing.id}})).toBe(1);
    await page.screenshot({path:testInfo.outputPath('inventory-separate-selectors-desktop.png'),fullPage:true});
    await context.addCookies([{name:'monji_admin_locale',value:'ur',domain:'127.0.0.1',path:'/admin'}]);await page.reload();await expect(page.locator('html')).toHaveAttribute('dir','rtl');
    for(const [form,operation] of [[stockIn,'in'],[stockOut,'out']] as const){
      await form.getByLabel(ur.Admin.selectBagSize,{exact:true}).selectOption('25');await form.getByLabel(ur.Admin.selectRiceProduct,{exact:true}).selectOption(product.id);await form.getByLabel(ur.Admin.numberOfBags,{exact:true}).fill('1');
      if(operation==='out')await form.getByLabel(ur.Admin.inventoryReason,{exact:true}).fill('صرف ٹیسٹ کی کمی');
      await form.getByRole('button',{name:operation==='in'?ur.Admin.addStock:ur.Admin.removeStock,exact:true}).click();await expect(form.getByRole('status')).toContainText('ٹوٹا');
    }
    expect((await row(a.id)).stockBags).toBe(5);expect((await row(a.id)).reservedBags).toBe(3);
    await page.getByRole('button',{name:ur.Admin.dark,exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);
    await page.setViewportSize({width:390,height:844});const mobileIn=(await stockIn.boundingBox())!,mobileOut=(await stockOut.boundingBox())!;expect(mobileOut.y).toBeGreaterThan(mobileIn.y+mobileIn.height);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:testInfo.outputPath('inventory-separate-selectors-urdu-mobile.png'),fullPage:true});expect(errors).toEqual([]);
  }finally{await context.close();await db.$disconnect();}
});
