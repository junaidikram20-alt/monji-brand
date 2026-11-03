import {test,expect} from '@playwright/test';
import {createHmac} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';

function totp(secret:string) {
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits='';
  for(const char of secret.toUpperCase().replace(/=+$/,''))bits+=alphabet.indexOf(char).toString(2).padStart(5,'0');
  const key=Buffer.from((bits.match(/.{8}/g)||[]).map(byte=>parseInt(byte,2))),counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const digest=createHmac('sha1',key).update(counter).digest(),offset=digest[19]&15;
  return ((digest.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');
}
test('anonymous admin access, registration, receipt guessing and invalid login are rejected',async({page,request})=>{
  await page.goto('/admin/orders');await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto('/admin/inventory');await expect(page).toHaveURL(/\/admin\/login$/);
  expect((await request.get('/admin/inventory/export')).status()).toBe(401);
  expect((await request.post('/api/auth/sign-up/email',{data:{email:'never@example.test',password:'not-a-real-password'}})).status()).toBe(404);
  expect((await request.post('/api/jobs')).status()).toBe(401);
  expect((await request.get('/api/receipts/not-a-receipt')).status()).toBe(404);
  const csrf=await request.post('/api/auth/sign-in/email',{headers:{origin:'https://attacker.example.test'},data:{email:'unknown@example.test',password:'wrong-test-password'}});expect(csrf.status()).toBe(403);
  const invalid=await request.post('/api/auth/sign-in/email',{headers:{origin:'http://127.0.0.1:3100'},data:{email:'unknown@example.test',password:'wrong-test-password'}});expect(invalid.status()).toBe(401);
  const wrongPassword=await request.post('/api/auth/sign-in/email',{headers:{origin:'http://127.0.0.1:3100'},data:{email:'owner@example.test',password:'wrong-owner-test-password'}});expect(wrongPassword.status()).toBe(401);
  const unauthorizedFactor=await request.post('/api/auth/two-factor/enable',{headers:{origin:'http://127.0.0.1:3100'},data:{password:'wrong-owner-test-password'}});expect(unauthorizedFactor.status()).toBe(401);
  const nonowner=await request.post('/api/auth/sign-in/email',{headers:{origin:'http://127.0.0.1:3100'},data:{email:'nonowner@example.test',password:process.env.MONJI_TEST_OWNER_PASSWORD!}});expect(nonowner.ok()).toBe(false);expect(await (await request.get('/api/auth/get-session')).json()).toBeNull();
});
test('owner catalog, customer claim, independent verification and explicit confirmation',async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const fixtureDb=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  try{await fixtureDb.rateLimit.deleteMany();}finally{await fixtureDb.$disconnect();}
  const ownerContext=await browser.newContext();const owner=await ownerContext.newPage();
  await owner.goto('/admin/login');await owner.getByLabel('Email',{exact:true}).fill('owner@example.test');await owner.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await owner.getByRole('button',{name:'Sign in',exact:true}).click();await expect(owner).toHaveURL(/\/admin$/);await owner.screenshot({path:testInfo.outputPath('owner-dashboard.png'),fullPage:true});
  const activeSession=await ownerContext.request.get('/api/auth/get-session');expect(activeSession.status()).toBe(200);expect((await activeSession.json()).user.email).toBe('owner@example.test');
  const sessionCookie=(await ownerContext.cookies()).find(c=>c.name.endsWith('session_token'));expect(sessionCookie?.httpOnly).toBe(true);expect(sessionCookie?.sameSite).toBe('Lax');
  await owner.reload();await expect(owner).toHaveURL(/\/admin$/);
  for(const modulePath of ['/admin/products','/admin/categories','/admin/inventory','/admin/discounts','/admin/orders','/admin/payments','/admin/notifications','/admin/settings'])expect((await ownerContext.request.get(modulePath)).status()).toBe(200);
  await owner.getByRole('link',{name:'Categories',exact:true}).click();const category=owner.locator('.admin-card').first();await category.getByLabel('English name').fill('BROWSER TEST CATEGORY');await category.getByLabel('Urdu name').fill('صرف براؤزر ٹیسٹ');await category.getByLabel('URL slug').fill('browser-test-category');await category.getByRole('button',{name:'Save changes'}).click();await expect(category.getByRole('status')).toContainText('Saved successfully.');
  await owner.getByRole('link',{name:'Products',exact:true}).click();await owner.getByRole('link',{name:'New product',exact:true}).click();await owner.getByLabel('English name').fill('BROWSER TEST PRODUCT');await owner.getByLabel('Urdu name').fill('براؤزر ٹیسٹ مصنوع');await owner.locator('details').filter({has:owner.locator('input[name="slug"]')}).locator('summary').click();await owner.getByLabel('URL slug').fill('browser-test-product');await owner.getByRole('button',{name:'Create product',exact:true}).click();await expect(owner.getByRole('link',{name:'Edit product',exact:true})).toBeVisible();
  // Use the integration fixture's configured product for the customer purchase.
  const customerContext=await browser.newContext();const customer=await customerContext.newPage();await customer.goto('/en/products/integration-rice');await customer.getByRole('button',{name:'Add to Cart',exact:true}).click();await customer.locator('main').getByRole('link',{name:'View cart',exact:true}).click();await customer.getByRole('link',{name:'Continue to checkout',exact:true}).click();
  await customer.getByLabel('Full name',{exact:true}).fill('BROWSER TEST CUSTOMER');await customer.getByLabel('Pakistani mobile number',{exact:true}).fill('03001234567');await customer.getByLabel('City',{exact:true}).selectOption('Test City');await customer.getByLabel('Complete delivery address',{exact:true}).fill('BROWSER TEST ADDRESS 123');await customer.getByRole('checkbox').check();await customer.getByRole('button',{name:'Submit order request',exact:true}).click();await expect(customer).toHaveURL(/\/en\/order\/MJ-[A-F0-9]{20}$/);
  const reference=customer.url().split('/').pop()!;await expect(customer.getByText('Order request received',{exact:true})).toBeVisible();
  const outsider=await browser.newContext();const outsiderPage=await outsider.newPage();await outsiderPage.goto(`/en/order/${reference}`);await expect(outsiderPage.getByText(/This order summary is unavailable/)).toBeVisible();const token=await customer.locator('.tracking-secret').textContent();await outsiderPage.goto('/en/track');await outsiderPage.getByLabel('Order number',{exact:true}).fill(reference);await outsiderPage.getByLabel('Private tracking token',{exact:true}).fill(token!);await outsiderPage.getByRole('button',{name:'Track an order',exact:true}).click();await expect(outsiderPage).toHaveURL(new RegExp(`/en/order/${reference}$`));await expect(outsiderPage.getByRole('heading',{name:'Order request received',exact:true})).toBeVisible();await outsider.close();
  await customer.getByLabel('Transaction reference',{exact:true}).fill('BROWSER-TRANSFER-UNIQUE');await customer.getByLabel('Claimed amount (PKR)',{exact:true}).fill('150.51');await customer.getByLabel('Payment date',{exact:true}).fill(new Date().toISOString().slice(0,10));await customer.getByRole('button',{name:'Submit payment claim',exact:true}).click();await expect(customer.getByText('Payment claim submitted for review.',{exact:false})).toBeVisible();await customer.reload();await expect(customer.getByRole('heading',{name:'Payment under review',exact:true})).toBeVisible();
  await owner.goto('/admin/orders');await owner.getByRole('link',{name:reference,exact:true}).click();const statusForm=owner.locator('form').filter({has:owner.getByRole('button',{name:'Update order status',exact:true})});await statusForm.getByLabel('Reason / notes').fill('Browser test unpaid confirmation');await statusForm.getByRole('button',{name:'Update order status',exact:true}).click();await expect(statusForm.getByRole('alert')).toContainText('Enough independently verified payment is required');
  const reviewForm=owner.locator('form').filter({has:owner.getByRole('button',{name:'Record payment review',exact:true})});await reviewForm.getByRole('combobox',{name:'Record payment review',exact:true}).selectOption('VERIFIED');await reviewForm.getByLabel('Actual amount independently received (PKR)',{exact:true}).fill('150.51');await reviewForm.getByLabel('Verification notes (at least 5 characters)',{exact:true}).fill('Independently verified TEST receiving ledger');await reviewForm.getByRole('checkbox').check();await reviewForm.getByRole('button',{name:'Record payment review',exact:true}).click();await expect(owner.getByRole('heading',{name:/Verified payment/}).first()).toBeVisible();
  await customer.reload();await expect(customer.getByRole('heading',{name:'Payment verified — awaiting owner confirmation',exact:true})).toBeVisible();
  const confirmForm=owner.locator('form').filter({has:owner.getByRole('button',{name:'Update order status',exact:true})});await confirmForm.getByLabel('Reason / notes').fill('Explicit owner confirmation in browser test');await confirmForm.getByRole('button',{name:'Update order status',exact:true}).click();await expect(owner.getByRole('heading',{name:'Confirmed',exact:true})).toBeVisible();await customer.reload();await expect(customer.getByRole('heading',{name:'Confirmed',exact:true})).toBeVisible();
  await owner.getByRole('link',{name:/Notifications \(/}).click();await expect(owner.locator('.admin-card').first()).toBeVisible();await owner.getByRole('button',{name:'Mark all as read',exact:true}).click();await expect(owner.getByRole('link',{name:'Notifications (0)',exact:true})).toBeVisible();await ownerContext.addCookies([{name:'monji_admin_locale',value:'ur',domain:'127.0.0.1',path:'/admin'}]);await owner.reload();await expect(owner.locator('html')).toHaveAttribute('dir','rtl');await owner.getByRole('button',{name:'تاریک تھیم',exact:true}).click();await expect(owner.locator('html')).toHaveClass(/dark/);await owner.setViewportSize({width:390,height:844});expect(await owner.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await owner.screenshot({path:testInfo.outputPath('owner-urdu-dark.png'),fullPage:true});await owner.getByRole('button',{name:'سائن آؤٹ کریں',exact:true}).click();await expect(owner).toHaveURL(/\/admin\/login$/);await owner.goto('/admin/orders');await expect(owner).toHaveURL(/\/admin\/login$/);
  await ownerContext.close();await customerContext.close();
});
test('repeated invalid logins are rate limited in shared storage',async({request})=>{let blocked=false;for(let i=0;i<8;i++){const response=await request.post('/api/auth/sign-in/email',{headers:{origin:'http://127.0.0.1:3100'},data:{email:'throttled@example.test',password:'wrong-test-password'}});if(response.status()===429){blocked=true;break;}expect(response.status()).toBe(401);}expect(blocked).toBe(true);});

test('admin prices and discounts reach desktop/mobile quantity, cart and checkout',async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const context=await browser.newContext(),owner=await context.newPage();
  try{
    await db.rateLimit.deleteMany();await owner.goto('/admin/login');await owner.getByLabel('Email',{exact:true}).fill('owner@example.test');await owner.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await owner.getByRole('button',{name:'Sign in',exact:true}).click();await expect(owner).toHaveURL(/\/admin$/);
    const product=await db.product.findUniqueOrThrow({where:{slug:'pricing-test-rice'},include:{variants:true}});
    await owner.goto(`/admin/products/${product.id}`);
    for(const [weight,price] of [[25,'120.12'],[50,'275.25']] as const){const card=owner.locator('section.admin-card').filter({has:owner.getByRole('heading',{name:`${weight} kg Bag`,exact:true})});await card.getByLabel('Price per bag (PKR)',{exact:true}).fill(price);await card.getByRole('button',{name:'Save changes',exact:true}).click();await expect.poll(async()=>(await db.productVariant.findFirstOrThrow({where:{productId:product.id,weightKg:weight}})).price!.toFixed(2)).toBe(price);await expect(card.getByRole('button',{name:'Save changes',exact:true})).toBeEnabled();}
    await owner.getByRole('navigation').getByRole('link',{name:'Discounts',exact:true}).click();await expect(owner).toHaveURL(/\/admin\/discounts$/);
    const form=owner.locator('section.admin-card').filter({has:owner.getByRole('heading',{name:'New discount',exact:true})});await form.getByLabel('English name',{exact:true}).fill('BROWSER DISCOUNT 50');await form.getByLabel('Urdu name',{exact:true}).fill('پچاس کلو پر ٹیسٹ رعایت');await form.getByLabel('Product',{exact:true}).selectOption(product.id);const fifty=product.variants.find(v=>v.weightKg===50)!;await form.getByLabel('Eligible packaging',{exact:true}).selectOption(fifty.id);await form.getByLabel('Percentage or PKR per bag',{exact:true}).fill('15.00');await form.getByLabel('Starts at (UTC, optional)',{exact:true}).fill('2020-01-01T00:00');await form.getByLabel('Ends at (UTC, optional)',{exact:true}).fill('2099-01-01T00:00');await form.getByRole('checkbox',{name:'Enable discount',exact:true}).check();expect(await form.locator('input:invalid,select:invalid,textarea:invalid').evaluateAll(nodes=>nodes.map(node=>({name:(node as HTMLInputElement).name,value:(node as HTMLInputElement).value,error:(node as HTMLInputElement).validationMessage})))).toEqual([]);await form.getByRole('button',{name:'Save changes',exact:true}).click();await expect.poll(async()=>db.discount.count({where:{nameEn:'BROWSER DISCOUNT 50',enabled:true}})).toBe(1);
    for(const mobile of [false,true]){
      const customerContext=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});const page=await customerContext.newPage();
      async function responsiveCheckpoint(label:string){
        if(mobile)return;
        for(const width of [360,390,768,1024,1440]){
          await page.setViewportSize({width,height:1000});
          expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${label} at ${width}px`).toBe(true);
          if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`redesign-${label}-${width}.png`),fullPage:true,animations:'disabled'});
        }
        await page.setViewportSize({width:1280,height:800});
      }
      try{
        await page.goto('/en/shop');const listing=page.locator('.product-card').filter({has:page.getByRole('heading',{name:'PRICING TEST ONLY',exact:true})});await expect(listing.locator('.price')).toContainText('120.12');
        await page.goto('/en/products/pricing-test-rice');const quantity=()=>page.getByRole('spinbutton',{name:'Number of Bags',exact:true});
        for(const count of [2,3,4,5,12]){await quantity().fill('');await quantity().pressSequentially(String(count));await expect(quantity()).toHaveValue(String(count));await expect(page.getByTestId('variant-total')).toContainText(`${25*count} kg`);}
        await quantity().fill(String(product.variants.find(v=>v.weightKg===25)!.stockBags));await expect(page.getByRole('button',{name:'Increase bag quantity',exact:true})).toBeDisabled();await quantity().fill('12');
        await page.getByRole('button',{name:/^50 kg/}).click();await expect(quantity()).toHaveValue('12');await expect(page.getByRole('img',{name:'PRICING TEST 50 KG',exact:true})).toBeVisible();await expect(page.getByTestId('variant-price')).toContainText('275.25');await expect(page.getByTestId('variant-price')).toContainText('233.96');
        await quantity().fill('5');await page.getByRole('button',{name:'Decrease bag quantity',exact:true}).click();await expect(quantity()).toHaveValue('4');await page.getByRole('button',{name:'Increase bag quantity',exact:true}).click();await expect(quantity()).toHaveValue('5');await quantity().fill('4');await responsiveCheckpoint('product');
        await page.getByRole('button',{name:'Add to Cart',exact:true}).click();await page.locator('main').getByRole('link',{name:'View cart',exact:true}).click();await expect(page.getByRole('combobox',{name:'Bag Size',exact:true})).toHaveValue(fifty.id);await expect(quantity()).toHaveValue('4');await expect(page.locator('.cart-line')).toContainText('200 kg');await expect(page.locator('.cart-line')).toContainText('165.15');await expect(page.locator('.order-summary')).toContainText('986.35');
        await page.getByRole('button',{name:'Increase bag quantity',exact:true}).click();await expect(quantity()).toHaveValue('5');await page.getByRole('button',{name:'Decrease bag quantity',exact:true}).click();await expect(quantity()).toHaveValue('4');await responsiveCheckpoint('cart');
        await page.getByRole('link',{name:'Continue to checkout',exact:true}).click();await expect(page.locator('.summary-item')).toContainText('50 kg Bag × 4');await expect(page.locator('.summary-item')).toContainText('200 kg');await expect(page.locator('.order-summary')).toContainText('986.35');await responsiveCheckpoint('checkout');
        if(mobile){await page.goto('/ur/products/pricing-test-rice');await expect(page.locator('html')).toHaveAttribute('dir','rtl');await page.getByRole('button',{name:'تاریک تھیم منتخب کریں',exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);await page.getByRole('button',{name:/^50 کلو/}).click();await expect(page.getByTestId('variant-price')).toContainText('233.96');}
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      }finally{await customerContext.close();}
    }
  }finally{await context.close();await db.$disconnect();}
});

test('owner publishes bilingual content; expired/revoked sessions and MFA bypasses fail',async({browser})=>{
  test.setTimeout(180000);
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
  const ownerContext=await browser.newContext(),customerContext=await browser.newContext();
  const page=await ownerContext.newPage(),customer=await customerContext.newPage();
  const origin='http://127.0.0.1:3100';
  const password=process.env.MONJI_TEST_OWNER_PASSWORD!;
  async function login(){await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();}
  try{
    await db.rateLimit.deleteMany();
    await login();await expect(page).toHaveURL(/\/admin$/);
    await page.goto('/admin/content');
    const hero=page.locator('details').filter({has:page.locator('input[name="key"][value="heroTitle"]')});
    await hero.locator('summary').click();await hero.getByLabel('English text',{exact:true}).fill('BROWSER PUBLISHED HERO');await hero.getByLabel('Urdu text',{exact:true}).fill('براؤزر سے شائع شدہ عنوان');await hero.getByRole('button',{name:'Save changes',exact:true}).click();await expect(hero.getByRole('status')).toContainText('Saved successfully.');
    await customer.goto('/en');await expect(customer.locator('h1')).toContainText('BROWSER PUBLISHED HERO');
    await customer.goto('/ur');await expect(customer.locator('h1')).toContainText('براؤزر سے شائع شدہ عنوان');
    const contact=page.locator('.admin-card').first();await contact.getByLabel('English business address',{exact:true}).fill('BROWSER EDITED MAIN ADDRESS');await contact.getByLabel('Urdu business address',{exact:true}).fill('براؤزر سے بدلا ہوا پتہ');await contact.getByRole('button',{name:'Save changes',exact:true}).click();await expect.poll(async()=>(await db.businessLocation.findFirstOrThrow({where:{isMain:true}})).addressEn,{timeout:15000}).toBe('BROWSER EDITED MAIN ADDRESS');
    await customer.goto('/en/contact');await expect(customer.locator('main .contact-list')).toContainText('BROWSER EDITED MAIN ADDRESS');await expect(customer.locator('footer')).toContainText('BROWSER EDITED MAIN ADDRESS');
    await customer.goto('/ur/contact');await expect(customer.locator('main .contact-list')).toContainText('براؤزر سے بدلا ہوا پتہ');
    // A fresh database role check wins over the existing signed owner cookie.
    const owner=await db.user.findUniqueOrThrow({where:{email:'owner@example.test'}});
    await db.user.update({where:{id:owner.id},data:{isOwner:false}});await page.goto('/admin/products');await expect(page).toHaveURL(/\/admin\/login$/);await db.user.update({where:{id:owner.id},data:{isOwner:true}});
    await db.session.updateMany({where:{userId:owner.id},data:{expiresAt:new Date(0)}});await page.goto('/admin/orders');await expect(page).toHaveURL(/\/admin\/login$/);
    await login();await expect(page).toHaveURL(/\/admin$/);
    const oldCookie=await ownerContext.cookies();
    await page.goto('/admin/security');await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Set up authenticator',exact:true}).click();await expect(page.locator('code').first()).toBeVisible();
    const secret=(await page.locator('code').first().textContent())!,backup=(await page.locator('li code').first().textContent())!;
    expect(secret).toMatch(/^[A-Z2-7]+$/);
    await page.getByLabel('Authenticator code',{exact:true}).fill(totp(secret));await page.getByRole('button',{name:'Verify and finish setup',exact:true}).click();await expect(page).toHaveURL(/\/admin\/login$/);
    expect(await db.session.count({where:{userId:owner.id}})).toBe(0);
    const stale=await browser.newContext();await stale.addCookies(oldCookie);const stalePage=await stale.newPage();await stalePage.goto('/admin/orders');await expect(stalePage).toHaveURL(/\/admin\/login$/);await stale.close();
    await login();await expect(page.getByLabel('Authenticator code',{exact:true})).toBeVisible();
    expect((await ownerContext.request.get('/admin/orders')).url()).toMatch(/\/admin\/login$/);
    await page.getByLabel('Authenticator code',{exact:true}).fill('not-a-code');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();
    await page.getByLabel('Authenticator code',{exact:true}).fill(totp(secret));await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    expect(await db.session.count({where:{userId:owner.id,mfaVerifiedAt:{not:null}}})).toBe(1);
    expect((await ownerContext.request.post('/api/auth/two-factor/disable',{headers:{origin},data:{password}})).status()).toBe(404);
    expect((await ownerContext.request.post('/api/auth/update-user',{headers:{origin},data:{isOwner:true}})).status()).toBe(404);
    expect((await ownerContext.request.post('/api/auth/organization/invite-member',{headers:{origin},data:{email:'outsider@example.test'}})).status()).toBe(404);
    await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/\/admin\/login$/);
    await login();await expect(page.getByLabel('Authenticator code',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Use a recovery code',exact:true}).click();await page.getByLabel('Recovery code',{exact:true}).fill(backup);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/\/admin\/login$/);
    await db.rateLimit.deleteMany();await login();await expect(page.getByLabel('Authenticator code',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Use a recovery code',exact:true}).click();await page.getByLabel('Recovery code',{exact:true}).fill(backup);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('alert')).toBeVisible();
    expect(await db.auditLog.count({where:{action:'MFA_VERIFIED'}})).toBe(2);
  }finally{await ownerContext.close();await customerContext.close();await db.$disconnect();}
});
