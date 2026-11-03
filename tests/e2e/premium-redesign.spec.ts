import {test,expect} from '@playwright/test';
import en from '../../messages/store.en.json' with {type:'json'};
import ur from '../../messages/store.ur.json' with {type:'json'};

for(const locale of ['en','ur'] as const) {
  test(`premium storefront responds across six widths in ${locale}`,async({page},testInfo)=>{
    test.skip(testInfo.project.name!=='chromium','Viewport matrix runs once; touch navigation is covered by the mobile project.');
    test.setTimeout(180000);
    const t=locale==='en'?en.Store:ur.Store;
    const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&/hydration|hydrating|same key|uncaught|React error/i.test(message.text()))errors.push(message.text());});
    await page.emulateMedia({colorScheme:'light'});
    await page.goto(`/${locale}`);
    await expect(page.locator('h1')).toHaveText(`${t.heroTitle} ${t.heroAccent}`);
    await expect(page.locator('.hero-description')).toHaveText(t.heroDescription);
    await expect(page.locator('.site-header .brand-tagline')).toHaveText('Have a rice day');
    await expect(page.locator('footer .brand-tagline')).toHaveText('Have a rice day');
    await expect(page.locator('footer a[href="tel:03024444264"]')).toBeVisible();
    await expect(page.locator('footer a[href="mailto:usamaqasim@gmail.com"]')).toBeVisible();
    await expect(page.locator('footer')).toContainText(t.mainOffice);
    await expect(page.locator('footer')).toContainText(String(new Date().getFullYear()));
    await expect(page.locator('.desktop-nav').getByRole('link',{name:t.trackOrder,exact:true})).toHaveAttribute('href',`/${locale}/track`);
    await expect.poll(()=>page.locator('.hero-image img').evaluate(img=>(img as HTMLImageElement).complete&&(img as HTMLImageElement).naturalWidth>0)).toBe(true);
    for(const theme of ['light','dark']) {
      if(theme==='dark')await page.getByRole('button',{name:locale==='en'?'Switch to dark theme':'تاریک تھیم منتخب کریں',exact:true}).click();
      for(const width of [360,390,768,1024,1440,1920]){
        await page.setViewportSize({width,height:1000});
        await expect(page.locator('html')).toHaveAttribute('dir',locale==='ur'?'rtl':'ltr');
        if(theme==='dark')await expect(page.locator('html')).toHaveClass(/dark/);
        const geometry=await page.evaluate(()=>({fits:document.documentElement.scrollWidth<=innerWidth,overflow:[...document.querySelectorAll('main *,footer *')].filter(el=>{const box=el.getBoundingClientRect();return box.width>0&&(box.left< -1||box.right>innerWidth+1);}).slice(0,8).map(el=>({tag:el.tagName,className:el.className}))}));
        expect(geometry.fits,JSON.stringify({locale,theme,width,...geometry})).toBe(true);
        const brand=(await page.locator('.site-header .wordmark').boundingBox())!,controls=(await page.locator('.header-actions').boundingBox())!;
        expect(Math.min(brand.x+brand.width,controls.x+controls.width)-Math.max(brand.x,controls.x)).toBeLessThanOrEqual(0);
        if(width<=1100){
          const toggle=page.getByRole('button',{name:t.openMenu,exact:true});await toggle.click();
          const dialog=page.getByRole('dialog',{name:t.mobileNavigation,exact:true});await expect(dialog).toBeVisible();
          const nav=dialog.getByRole('navigation',{name:t.mobileNavigation,exact:true});
          await expect(nav.getByRole('link',{name:t.trackOrder,exact:true})).toBeVisible();
          await nav.getByRole('link').last().focus();await page.keyboard.press('Tab');await expect(nav.getByRole('button',{name:t.closeMenu,exact:true})).toBeFocused();
          await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(toggle).toBeFocused();
          expect(await page.evaluate(()=>document.body.style.overflow)).not.toBe('hidden');
        }
        if([390,768,1440].includes(width)){
          await page.locator('#varieties').scrollIntoViewIfNeeded();await page.locator('.story-section').scrollIntoViewIfNeeded();await page.evaluate(()=>scrollTo(0,0));
          await page.screenshot({path:testInfo.outputPath(`home-${locale}-${theme}-${width}.png`),fullPage:true,animations:'disabled'});
        }
      }
    }
    for(const route of ['/shop','/products/toota','/cart','/checkout','/about','/contact','/track']){
      await page.goto(`/${locale}${route}`);
      for(const width of [360,390,768,1024,1440,1920]){
        await page.setViewportSize({width,height:1000});
        expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${locale}${route} at ${width}px`).toBe(true);
        if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`${route.replaceAll('/','-')}-${locale}-${width}.png`),fullPage:true,animations:'disabled'});
      }
    }
    expect(errors).toEqual([]);
  });
}

test('image lightbox, drawer controls and reduced-motion scroll-to-top work with keyboard',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/en/products/toota');
  const zoom=page.getByRole('button',{name:'View larger image',exact:true});await zoom.click();
  const image=page.getByRole('dialog',{name:'View larger image',exact:true});await expect(image).toBeVisible();
  await expect.poll(()=>image.locator('img').evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByRole('button',{name:'Close image',exact:true})).toBeFocused();await page.keyboard.press('Escape');await expect(image).not.toBeVisible();await expect(zoom).toBeFocused();
  expect(await page.evaluate(()=>document.body.style.overflow)).not.toBe('hidden');
  await page.locator('footer').scrollIntoViewIfNeeded();const top=page.getByRole('button',{name:'Back to top',exact:true});await expect(top).toBeVisible();await top.click();await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);
  await page.setViewportSize({width:390,height:844});await page.goto('/en');
  await page.getByRole('button',{name:'Open menu',exact:true}).click();const drawer=page.getByRole('dialog',{name:'Mobile navigation',exact:true});
  expect(await drawer.evaluate(el=>el.matches(':modal'))).toBe(true);await expect(page.locator('#main')).not.toHaveAttribute('inert','');await expect(drawer.getByRole('link',{name:'Shopping cart, 0 bags',exact:true})).toBeVisible();
  await drawer.getByRole('button',{name:'Switch to dark theme',exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);
  await drawer.getByRole('button',{name:'Close menu',exact:true}).click();await expect(drawer).toHaveCount(0);await expect(page.locator('#main')).not.toHaveAttribute('inert','');
});

test('owner login restores a saved dark theme without a hydration mismatch',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('theme','dark'));
  await page.goto('/admin/login');await expect(page.locator('html')).toHaveClass(/dark/);
  const light=page.getByRole('button',{name:'Light mode',exact:true});await expect(light).toBeEnabled();await light.click();await expect(page.locator('html')).toHaveClass(/light/);expect(errors).toEqual([]);
});
