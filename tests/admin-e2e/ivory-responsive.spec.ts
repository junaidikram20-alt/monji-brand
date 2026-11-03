import {test,expect} from '@playwright/test';
import {randomUUID} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import en from '../../messages/store.en.json' with {type:'json'};
import ur from '../../messages/store.ur.json' with {type:'json'};
import foundation from '../../messages/en.json' with {type:'json'};
import foundationUr from '../../messages/ur.json' with {type:'json'};
import admin from '../../messages/admin.en.json' with {type:'json'};
import {createOrder} from '../../src/services/orders';

for(const locale of ['en','ur'] as const)for(const theme of ['light','dark'] as const)test(`Ivory storefront responsive matrix: ${locale}, ${theme}`,async({browser},testInfo)=>{
  test.setTimeout(600000);
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw Error('Isolated database required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})}),context=await browser.newContext({viewport:{width:1440,height:1000},colorScheme:theme}),page=await context.newPage(),t=(locale==='en'?en:ur).Store;
  const errors:string[]=[],failed:string[]=[],results:unknown[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',request=>{if(request.failure()?.errorText!=='net::ERR_ABORTED')failed.push(new URL(request.url()).pathname);});
  try{
    const category=await db.category.create({data:{slug:'ivory-fixture-'+randomUUID(),nameEn:'Toota QA fixture',nameUr:'ٹوٹا ٹیسٹ',isActive:true}});
    const product=await db.product.create({data:{categoryId:category.id,slug:'ivory-fixture-'+randomUUID(),nameEn:'Kainat Kacha QA fixture',nameUr:'کائنات کچا ٹیسٹ',descriptionEn:'Isolated visual test rice, not business data.',descriptionUr:'یہ صرف الگ تھلگ بصری جانچ کے لیے ہے۔',isActive:true,variants:{create:[{weightKg:25,sku:randomUUID(),price:'101.01',stockBags:20,isActive:true},{weightKg:50,sku:randomUUID(),price:'202.02',stockBags:20,isActive:true}]},images:{create:{url:'/images/rice-toota.png',key:randomUUID(),altEn:'Existing rice image for isolated QA',altUr:'جانچ کے لیے موجودہ تصویر',isIllustrative:true}}},include:{variants:true}});
    await context.addInitScript(value=>localStorage.setItem('theme',value),theme);
    await page.goto(`/${locale}/products/${product.slug}`);
    await page.getByRole('spinbutton',{name:t.quantity,exact:true}).fill('2');await page.getByRole('button',{name:t.addToCart,exact:true}).click();
    await page.getByRole('button',{name:t.weight.replace('{weight}','50'),exact:true}).click();await expect(page.getByRole('spinbutton',{name:t.quantity,exact:true})).toHaveValue('2');await page.getByRole('button',{name:t.addToCart,exact:true}).click();
    for(const width of [320,375,430,768,1024,1440,1920]){
      await page.setViewportSize({width,height:width<768?900:1000});
      for(const [label,path]of [['home',''],['categories','/categories'],['shop','/shop'],['product',`/products/${product.slug}`],['cart','/cart'],['checkout','/checkout'],['about','/about'],['contact','/contact'],['track','/track']]){
        await page.goto(`/${locale}${path}`);await expect(page.locator('main')).toBeVisible();await page.evaluate(()=>document.fonts.ready);await expect(page.locator('html')).toHaveAttribute('dir',locale==='ur'?'rtl':'ltr');await expect.poll(()=>page.locator('.site-header .brand-logo:visible').evaluate(image=>(image as HTMLImageElement).complete&&(image as HTMLImageElement).naturalWidth>0)).toBe(true);
        if(theme==='dark')await expect(page.locator('html')).toHaveClass(/dark/);else await expect(page.locator('html')).not.toHaveClass(/dark/);
        const layout=await page.evaluate(()=>{
          const header=document.querySelector('.header-inner')!,logo=header.querySelector('.wordmark')!.getBoundingClientRect(),actions=header.querySelector('.header-actions')!.getBoundingClientRect();
          const outside=[...document.querySelectorAll<HTMLElement>('main button,main input,main select,main textarea,.header-actions a,.header-actions button')].filter(el=>{const r=el.getBoundingClientRect();return r.width&&r.height&&getComputedStyle(el).visibility!=='hidden'&&(r.left<-.5||r.right>innerWidth+.5);}).map(el=>el.outerHTML.slice(0,120));
          return {overflow:document.documentElement.scrollWidth-innerWidth,controlsWrapped:actions.height>50,headerOverlap:Math.min(logo.right,actions.right)-Math.max(logo.left,actions.left)>1&&Math.min(logo.bottom,actions.bottom)-Math.max(logo.top,actions.top)>1,outside,background:getComputedStyle(document.body).backgroundColor,stretchedImages:[...document.images].filter(img=>{const r=img.getBoundingClientRect();return img.naturalWidth>0&&r.height>0&&getComputedStyle(img).objectFit==='fill'&&Math.abs(r.width/r.height-img.naturalWidth/img.naturalHeight)>.05;}).map(img=>img.getAttribute('src')),brokenImages:[...document.images].filter(img=>img.complete&&img.naturalWidth===0).map(img=>img.getAttribute('src'))};
        });
        expect(layout.overflow,`${label}/${width} page overflow`).toBeLessThanOrEqual(1);expect(layout.controlsWrapped,`${label}/${width} wrapped header controls`).toBe(false);expect(layout.headerOverlap,`${label}/${width} header overlap`).toBe(false);expect(layout.outside,`${label}/${width} clipped controls`).toEqual([]);expect(layout.stretchedImages,`${label}/${width} distorted images`).toEqual([]);expect(layout.brokenImages,`${label}/${width} broken images`).toEqual([]);expect(layout.background).toBe(theme==='light'?'rgb(248, 245, 238)':'rgb(29, 27, 24)');
        if(label==='cart'){await expect(page.locator('.cart-line')).toHaveCount(2);await expect(page.locator('.order-summary')).toContainText('606.06');}
        if(label==='checkout'){await expect(page.getByTestId('simple-order-request').getByLabel(t.customerName,{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:t.placeOrderWhatsApp,exact:true})).toBeEnabled();}
        if(label==='categories'){
          const cols=await page.locator('.category-grid').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);expect(cols).toBe(width<480?1:width<1024?2:4);
          if(width<=1100){await page.getByRole('button',{name:t.openMenu,exact:true}).click();const dialog=page.getByRole('dialog');await expect(dialog.locator('#mobile-navigation>a')).toHaveCount(6);await expect.poll(()=>dialog.evaluate(el=>({width:el.scrollWidth,viewport:innerWidth})),{message:'Mobile drawer must fit after opening animation'}).toEqual({width,viewport:width});await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);}
        }
        await page.screenshot({path:testInfo.outputPath(`${locale}-${theme}-${width}-${label}.png`),animations:'disabled'});
        const logos=await page.locator('.site-header .brand-logo:visible,.site-footer .brand-logo:visible').evaluateAll(images=>images.map(image=>{const r=image.getBoundingClientRect(),src=image.getAttribute('src')||'';return {source:src.startsWith('/_next/image')?new URL(src,location.origin).searchParams.get('url'):src,ratio:r.width/r.height,fit:getComputedStyle(image).objectFit};}));expect(logos).toHaveLength(2);for(const logo of logos){expect(logo.source).toBe(theme==='dark'?'/images/monji-brand-logo-dark.png':'/images/monji-brand-logo.png');expect(logo.ratio).toBeCloseTo(2,1);expect(logo.fit).toBe('contain');}
        if(label==='categories'){await page.locator('footer').scrollIntoViewIfNeeded();await expect.poll(()=>page.locator('.site-footer .brand-logo:visible').evaluate(image=>(image as HTMLImageElement).complete&&(image as HTMLImageElement).naturalWidth>0)).toBe(true);await page.screenshot({path:testInfo.outputPath(`${locale}-${theme}-${width}-footer.png`),animations:'disabled'});}
        results.push({locale,theme,width,page:label,url:page.url(),...layout});
      }
    }
    // Exercise the real theme and language controls as well as preset rendering.
    await page.setViewportSize({width:375,height:900});await page.goto(`/${locale}/about`);
    const f=(locale==='en'?foundation:foundationUr).Foundation;
    await page.locator('.header-actions').getByRole('button',{name:theme==='dark'?f.lightTheme:f.darkTheme,exact:true}).click();
    if(theme==='dark')await expect(page.locator('html')).not.toHaveClass(/dark/);else await expect(page.locator('html')).toHaveClass(/dark/);
    await page.locator('.header-actions').getByRole('link',{name:locale==='en'?'اردو':'English',exact:true}).click();await expect(page).toHaveURL(new RegExp(`/${locale==='en'?'ur':'en'}/about$`));
    expect(errors).toEqual([]);expect(failed).toEqual([]);await writeFile(testInfo.outputPath('responsive-results.json'),JSON.stringify(results,null,2));
  }finally{await context.close();await db.$disconnect();}
});

test('styled tracking retains private access and owner dashboard routes remain functional',async({browser},testInfo)=>{
  if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw Error('Isolated database required');
  const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})}),context=await browser.newContext(),page=await context.newPage(),a=admin.Admin;
  try{
    const category=await db.category.create({data:{slug:'tracking-ui-'+randomUUID(),nameEn:'Tracking QA',nameUr:'آرڈر کی جانچ'}}),product=await db.product.create({data:{categoryId:category.id,slug:'tracking-ui-'+randomUUID(),nameEn:'Tracking rice QA',nameUr:'جانچ کے چاول',isActive:true,variants:{create:{sku:randomUUID(),weightKg:25,price:'101.01',stockBags:20,isActive:true}}},include:{variants:true}}),variant=product.variants[0],settings=await db.storeSettings.findUniqueOrThrow({where:{id:'store'}});
    const order=await createOrder(db,{customerName:'PRIVATE TRACKING QA',phone:'03001234567',city:'Test City',deliveryAddress:'Isolated delivery address, Test City',areaLandmark:'',note:'',addressReviewed:true,paymentMethod:'ARRANGED',items:[{variantId:variant.id,quantity:1}],acceptedTotal:variant.price!.add(settings.deliveryCharge||0).toFixed(2),idempotencyKey:randomUUID()},randomUUID());
    await page.goto('/en/track');await page.getByLabel(a.reference,{exact:true}).fill(order.reference);await page.getByLabel(a.trackingToken,{exact:true}).fill('0'.repeat(64));await page.getByRole('button',{name:a.track,exact:true}).click();await expect(page.locator('main').getByRole('alert')).toContainText(a.trackingUnavailable);
    await page.getByLabel(a.reference,{exact:true}).fill(order.reference);await page.getByLabel(a.trackingToken,{exact:true}).fill(order.trackingToken);await page.getByRole('button',{name:a.track,exact:true}).click();await expect(page).toHaveURL(new RegExp(`/en/order/${order.reference}$`));await expect(page.locator('main')).toContainText(order.reference);await page.screenshot({path:testInfo.outputPath('tracked-order.png')});
    const anonymous=await browser.newContext();try{const response=await anonymous.request.get(`/en/order/${order.reference}`),html=await response.text();expect(html).toContain(en.Store.receiptUnavailable);expect(html).not.toContain('PRIVATE TRACKING QA');expect(html).not.toContain('Isolated delivery address');expect(html).not.toContain(order.trackingToken);}finally{await anonymous.close();}
    await db.rateLimit.deleteMany();await page.goto('/admin/login');await page.getByLabel('Email',{exact:true}).fill('owner@example.test');await page.getByLabel('Password',{exact:true}).fill(process.env.MONJI_TEST_OWNER_PASSWORD!);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    for(const path of ['/admin','/admin/products','/admin/inventory','/admin/orders','/admin/website-content']){const response=await page.goto(path);expect(response?.status()).toBe(200);await expect(page.locator('h1').first()).toBeVisible();expect(await page.locator('body').evaluate(el=>el.classList.contains('storefront'))).toBe(false);}
  }finally{await context.close();await db.$disconnect();}
});

test('hero contrast and responsive controls retain their presentation in both themes and locales',async({browser},testInfo)=>{
  test.setTimeout(180000);
  const rows=[];
  for(const locale of ['en','ur'])for(const theme of ['light','dark']){
    const context=await browser.newContext({colorScheme:theme as 'light'|'dark'}),page=await context.newPage();
    try{await context.addInitScript(value=>localStorage.setItem('theme',value),theme);
      for(const width of [320,375,430,768,1024,1440,1920]){
        await page.setViewportSize({width,height:900});await page.goto(`/${locale}`);await expect(page.getByTestId('hero-slider')).toBeVisible();await page.evaluate(()=>document.fonts.ready);
        const state=await page.getByTestId('hero-slider').evaluate(el=>({color:getComputedStyle(el.querySelector('.eyebrow')!).color,overflow:document.documentElement.scrollWidth-innerWidth,headerHeight:document.querySelector('.header-actions')!.getBoundingClientRect().height,imageFit:getComputedStyle(el.querySelector('img')!).objectFit,transition:getComputedStyle(el.querySelector('article')!).transitionProperty}));
        expect(state.color).toBe('rgb(233, 223, 206)');expect(state.overflow).toBe(0);expect(state.headerHeight).toBeLessThanOrEqual(50);expect(state.imageFit).toBe('cover');expect(state.transition).toContain('opacity');
        await page.screenshot({path:testInfo.outputPath(`hero-${locale}-${theme}-${width}.png`),animations:'disabled'});rows.push({locale,theme,width,...state});
      }
    }finally{await context.close();}
  }
  await writeFile(testInfo.outputPath('hero-results.json'),JSON.stringify(rows,null,2));
});
