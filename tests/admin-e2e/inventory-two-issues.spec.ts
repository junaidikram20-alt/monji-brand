import {test,expect,type Page} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import {createOrder} from '../../src/services/orders';
import {changeOrderStatus} from '../../src/services/order-management';
import {recordInventorySelection} from '../../src/services/inventory';
import {inventoryToday} from '../../src/lib/inventory';
import en from '../../messages/admin.en.json' with {type:'json'};
import ur from '../../messages/admin.ur.json' with {type:'json'};

async function aligned(page:Page){
  const result=await page.getByTestId('inventory-product-balances').locator('table').evaluate(table=>{
    const heads=Array.from(table.querySelectorAll('thead th')),rows=Array.from(table.querySelectorAll('tbody tr'));
    const center=(r:DOMRect)=>r.x+r.width/2;
    return {headers:heads.length,overflow:table.scrollWidth>table.clientWidth+1,rows:rows.every(row=>Array.from(row.querySelectorAll('td')).every((cell,i)=>{
      const box=cell.getBoundingClientRect(),head=heads[i].getBoundingClientRect(),style=getComputedStyle(cell);
      return Math.abs(center(box)-center(head))<1&&Math.abs(box.width-head.width)<1&&style.verticalAlign==='middle'&&style.textAlign===(i===0?'left':'center');
    })),headerAlign:heads.every((head,i)=>getComputedStyle(head).textAlign===(i===0?'left':'center')),buttons:rows.every(row=>{const boxes=Array.from(row.querySelectorAll('.stock-row-actions button')).map(button=>button.getBoundingClientRect());return Math.abs((Math.min(...boxes.map(box=>box.left))+Math.max(...boxes.map(box=>box.right)))/2-center(heads[3].getBoundingClientRect()))<1;})};
  });
  expect(result).toEqual({headers:4,overflow:false,rows:true,headerAlign:true,buttons:true});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
}
test('compact confirmed-reservation warning and shared header/body alignment on desktop and mobile',async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})}),context=await browser.newContext({viewport:{width:1440,height:1000}}),page=await context.newPage(),errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    const owner=await db.user.findFirstOrThrow({where:{isOwner:true}}),category=await db.category.create({data:{slug:randomUUID(),nameEn:'ALIGNMENT FIXTURE',nameUr:'ترتیب کا ٹیسٹ'}});
    const product=await db.product.create({data:{categoryId:category.id,slug:randomUUID(),nameEn:'Kainat Kacha COMPACT FIXTURE',nameUr:'کائنات کچا ٹیسٹ',isActive:true,variants:{create:[{weightKg:25,sku:randomUUID(),price:'10.00',isActive:true},{weightKg:50,sku:randomUUID(),price:'20.00',isActive:true}]}},include:{variants:true}});
    const zero=await db.product.create({data:{categoryId:category.id,slug:randomUUID(),nameEn:'ZERO ALIGNMENT FIXTURE',nameUr:'صفر اسٹاک ٹیسٹ',variants:{create:[{weightKg:25,sku:randomUUID()},{weightKg:50,sku:randomUUID()}]}}});
    for(const [weightKg,quantity]of [[25,269],[50,7]])await recordInventorySelection(db,owner.id,{kind:'RECEIPT',productId:product.id,weightKg,quantity,date:inventoryToday(),idempotencyKey:randomUUID()});
    const variant=product.variants.find(v=>v.weightKg===25)!,settings=await db.storeSettings.findUniqueOrThrow({where:{id:'store'}});
    const saved=await createOrder(db,{customerName:'COMPACT FIXTURE',phone:'03001234567',city:'Test City',deliveryAddress:'Isolated fixture address',areaLandmark:'',note:'',addressReviewed:true,paymentMethod:'ARRANGED',items:[{variantId:variant.id,quantity:1}],acceptedTotal:settings.deliveryCharge!.add(10).toFixed(2),idempotencyKey:randomUUID()},randomUUID()),order=await db.order.findUniqueOrThrow({where:{reference:saved.reference}});
    await changeOrderStatus(db,owner.id,order.id,'CONFIRMED','Owner confirms isolated fixture');
    await db.rateLimit.deleteMany();await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    for(const locale of ['en','ur'] as const){
      const t=(locale==='ur'?ur:en).Admin;await context.addCookies([{name:'monji_admin_locale',value:locale,domain:'127.0.0.1',path:'/admin'}]);await page.setViewportSize(locale==='ur'?{width:390,height:844}:{width:1440,height:1000});await page.goto('/admin/inventory');await aligned(page);
      await expect(page.locator(`tr[data-product-id="${zero.id}"] td[data-weight="25"]`)).toHaveText('0');await expect(page.locator(`tr[data-product-id="${zero.id}"] td[data-weight="50"]`)).toHaveText('0');
      const zeroRow=page.locator(`tr[data-product-id="${zero.id}"]`);await zeroRow.getByRole('button',{name:t.resetStock,exact:true}).click();await expect(page.getByRole('dialog')).toContainText(t.resetNoAvailable);await expect(page.getByRole('dialog').getByRole('button',{name:t.inventoryClearContinue,exact:true})).toBeDisabled();await page.getByRole('dialog').getByRole('button',{name:t.inventoryClearCancel,exact:true}).click();
      const row=page.locator(`tr[data-product-id="${product.id}"]`);await row.getByRole('button',{name:t.resetStock,exact:true}).click();const dialog=page.getByRole('dialog');
      await expect(dialog.getByRole('heading',{name:t.resetStock,exact:true})).toBeVisible();await expect(dialog.getByRole('alert')).toHaveCount(0);await expect(dialog).toContainText(order.reference);await expect(dialog).toContainText('268');
      if(locale==='en')await expect(dialog).toContainText('Reserved bags: 1. These bags and their orders will be preserved.');
      await expect(dialog.getByRole('button')).toHaveCount(2);await expect(dialog.getByRole('button',{name:t.inventoryClearCancel,exact:true})).toBeEnabled();await expect(dialog.getByRole('link',{name:order.reference,exact:true})).toHaveAttribute('href',`/admin/orders/${order.id}`);
      const box=await dialog.boundingBox();expect(box!.height).toBeLessThan(500);expect(await dialog.evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1)).toBe(true);await page.screenshot({path:testInfo.outputPath(`compact-blocked-reset-${locale}.png`),fullPage:false});
      await dialog.getByLabel(t.selectBagSize,{exact:true}).selectOption('50');await expect(dialog.getByRole('alert')).toHaveCount(0);await dialog.getByRole('button',{name:t.inventoryClearContinue,exact:true}).click();await expect(dialog.getByLabel(t.resetStockType,{exact:true})).toBeVisible();await dialog.getByRole('button',{name:t.inventoryClearCancel,exact:true}).click();await expect(dialog).not.toBeVisible();
      expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('CONFIRMED');const current=await db.productVariant.findMany({where:{productId:product.id},orderBy:{weightKg:'asc'}});expect(current.map(v=>[v.stockBags,v.reservedBags])).toEqual([[268,1],[7,0]]);
    }
    // Complete an available-only reset against the confirmed allocation, then deliver it.
    await context.addCookies([{name:'monji_admin_locale',value:'en',domain:'127.0.0.1',path:'/admin'}]);await page.goto('/admin/inventory');const row=page.locator('tr[data-product-id="'+product.id+'"]'),dialog=page.getByRole('dialog');await row.getByRole('button',{name:en.Admin.resetStock,exact:true}).click();await dialog.getByRole('button',{name:en.Admin.inventoryClearContinue,exact:true}).click();const submit=dialog.getByRole('button',{name:en.Admin.resetAvailableStock,exact:true});await expect(submit).toBeDisabled();await dialog.getByLabel(en.Admin.resetStockType,{exact:true}).fill('RESET');await submit.click();await expect(dialog).not.toBeVisible();await expect(row.locator('td[data-weight="25"]')).toHaveText('0');let current=await db.productVariant.findUniqueOrThrow({where:{id:variant.id}});expect([current.stockBags,current.reservedBags]).toEqual([0,1]);expect((await db.order.findUniqueOrThrow({where:{id:order.id}})).status).toBe('CONFIRMED');expect((await db.stockMovement.aggregate({where:{variantId:variant.id},_sum:{physicalDelta:true}}))._sum.physicalDelta).toBe(1);
    await row.getByRole('button',{name:en.Admin.resetStock,exact:true}).click();await expect(dialog).toContainText(en.Admin.resetNoAvailable);await expect(dialog).toContainText(order.reference);await expect(dialog.getByRole('button',{name:en.Admin.inventoryClearContinue,exact:true})).toBeDisabled();await dialog.getByRole('button',{name:en.Admin.inventoryClearCancel,exact:true}).click();
    await page.goto('/admin/orders/'+order.id);await page.getByRole('button',{name:en.Admin.markDelivered,exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:en.Admin.markDelivered,exact:true}).click();await expect(page.getByTestId('owner-order-details').getByRole('heading',{name:en.Admin.DELIVERED,exact:true})).toBeVisible();current=await db.productVariant.findUniqueOrThrow({where:{id:variant.id}});expect([current.stockBags,current.reservedBags]).toEqual([0,0]);expect((await db.stockMovement.aggregate({where:{variantId:variant.id},_sum:{physicalDelta:true}}))._sum.physicalDelta).toBe(0);expect(errors).toEqual([]);
  }finally{await context.close();await db.$disconnect();}
});
