import {test,expect} from '@playwright/test';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
test('owner inventory receipts, loss, threshold, filtered CSV and Urdu/mobile themes',async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext(),page=await context.newPage();
  try{
    await db.rateLimit.deleteMany();
    await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('link',{name:'Inventory',exact:true}).click();await expect(page.getByRole('heading',{name:'Inventory',exact:true})).toBeVisible();
    const product=await db.product.findUniqueOrThrow({where:{slug:'inventory-fixture'},include:{variants:true}});
    const variant=product.variants.find(v=>v.weightKg===25)!;
    const receipt=page.getByTestId('stock-in');
    await receipt.getByLabel('Select Bag Size',{exact:true}).selectOption('25');await receipt.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await receipt.getByLabel('Number of Bags',{exact:true}).fill('7');await receipt.getByLabel('Supplier (optional)',{exact:true}).fill('BROWSER INVENTORY SUPPLIER');await receipt.getByLabel('Notes (optional)',{exact:true}).fill('BROWSER INVENTORY RECEIPT');await receipt.getByRole('button',{name:'Add Stock',exact:true}).click();await expect(receipt.getByRole('status')).toContainText('Added 7 bags');
    await expect.poll(async()=>(await db.productVariant.findUniqueOrThrow({where:{id:variant.id}})).stockBags).toBe(variant.stockBags+7);
    const loss=page.getByTestId('stock-out');await loss.getByLabel('Select Bag Size',{exact:true}).selectOption('25');await loss.getByLabel('Select Rice Product',{exact:true}).selectOption(product.id);await loss.getByLabel('Number of Bags',{exact:true}).fill('2');await loss.getByLabel('Reason',{exact:true}).fill('Browser fixture damaged bags');await loss.getByRole('button',{name:'Remove Stock',exact:true}).click();await expect(loss.getByRole('status')).toContainText('Removed 2 bags');
    const balance=variant.stockBags+5;
    await expect.poll(async()=>(await db.productVariant.findUniqueOrThrow({where:{id:variant.id}})).stockBags).toBe(balance);
    const variantRow=page.locator('tr').filter({has:page.getByRole('link',{name:'INVENTORY FIXTURE ONLY',exact:true})}).filter({has:page.getByText('25 kg Bag',{exact:true})});
    await variantRow.getByLabel('Low-stock threshold (bags)',{exact:true}).fill(String(balance+1));await variantRow.getByRole('button',{name:'Save changes',exact:true}).click();await expect(variantRow.getByRole('status')).toContainText('Saved successfully.');await expect(variantRow.getByText('Low Stock',{exact:true})).toBeVisible();
    await page.goto(`/admin/inventory?productId=${product.id}&weight=25&type=RECEIPT`);
    const report=await context.request.get(`/admin/inventory/export?productId=${product.id}&weight=25&type=RECEIPT`);expect(report.status()).toBe(200);expect(report.headers()['content-type']).toContain('text/csv');expect(report.headers()['cache-control']).toContain('no-store');const csv=await report.text();expect(csv).toContain('BROWSER INVENTORY RECEIPT');expect(csv).not.toContain('INVENTORY-50');
    const customer=await context.newPage();await customer.goto('/en/products/inventory-fixture');await expect(customer.getByText(`${balance} bags available`,{exact:true})).toBeVisible();await expect(customer.getByRole('button',{name:'25 kg Bag',exact:true})).toBeVisible();await customer.close();
    for(const width of [390,768,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
    await context.addCookies([{name:'monji_admin_locale',value:'ur',domain:'127.0.0.1',path:'/admin'}]);await page.reload();await expect(page.locator('html')).toHaveAttribute('dir','rtl');await expect(page.getByRole('heading',{name:'اسٹاک کا انتظام',exact:true})).toBeVisible();await expect(page.getByRole('cell',{name:'25 کلو کا توڑا',exact:true}).first()).toBeVisible();await page.getByRole('button',{name:'تاریک تھیم',exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:testInfo.outputPath('inventory-urdu-dark-mobile.png'),fullPage:true});
  }finally{await context.close();await db.$disconnect();}
});
