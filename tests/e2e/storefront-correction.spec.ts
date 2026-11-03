import {test,expect} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';

for(const locale of ['en','ur'] as const){
  test(`corrected composition, readable type and original imagery in ${locale}`,async({page},testInfo)=>{
    test.skip(testInfo.project.name!=='chromium','The desktop project covers the complete width matrix; mobile interactions run in the existing touch suite.');
    test.setTimeout(240000);
    const directory=resolve('.local-test-db/storefront-correction');await mkdir(directory,{recursive:true});
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/hydration|hydrating|same key|uncaught|React error/i.test(m.text()))errors.push(m.text());});
    await page.goto(`/${locale}`);
    for(const theme of ['light','dark']){
      await page.evaluate(value=>localStorage.setItem('theme',value),theme);
      for(const [name,route] of [['home',''],['about','/about'],['category','/categories/toota'],['product','/products/toota']]){
        await page.goto(`/${locale}${route}`);
        await expect(page.locator('html')).toHaveClass(new RegExp(theme));await expect(page.locator('html')).toHaveAttribute('dir',locale==='ur'?'rtl':'ltr');
        for(const width of [390,1440,1920]){
          await page.setViewportSize({width,height:900});await page.evaluate(()=>document.fonts.ready);
          for(const image of await page.locator('main img').all()){await image.scrollIntoViewIfNeeded();await expect.poll(()=>image.evaluate(img=>(img as HTMLImageElement).complete&&(img as HTMLImageElement).naturalWidth>0)).toBe(true);}
          await page.evaluate(()=>scrollTo({top:0,behavior:'instant'}));
          const geometry=await page.evaluate(()=>({fits:document.documentElement.scrollWidth<=innerWidth,header:document.querySelector('.header-inner')!.getBoundingClientRect().height,h1:parseFloat(getComputedStyle(document.querySelector('h1')!).fontSize)}));
          expect(geometry.fits,`${locale} ${theme} ${name} ${width}`).toBe(true);expect(geometry.header).toBeLessThanOrEqual(84);
          expect(geometry.h1).toBeLessThanOrEqual(name==='home'?(width===390?46:68):(width===390?40:56));
          const logo=(await page.locator('.site-header .wordmark').boundingBox())!,controls=(await page.locator('.header-actions').boundingBox())!;
          expect(Math.min(logo.x+logo.width,controls.x+controls.width)-Math.max(logo.x,controls.x)).toBeLessThanOrEqual(0);
          if(name==='home'){
            expect(await page.locator('.hero h1 em').evaluate(el=>getComputedStyle(el).fontStyle)).toBe('normal');
            expect(await page.locator('.hero-description').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
            if(width>1100){
              const text=(await page.locator('.hero-copy').boundingBox())!,photo=(await page.locator('.hero-visual').boundingBox())!;
              expect(text.width/(text.width+photo.width)).toBeCloseTo(.48,1);expect((await page.locator('.hero').boundingBox())!.height).toBeLessThan(590);
              for(const button of await page.locator('.hero-buttons a').all()){const box=(await button.boundingBox())!;expect(box.y+box.height).toBeLessThan(900);}
              if(locale==='en')expect(geometry.h1).toBeGreaterThanOrEqual(56);
            }
          }
          if(name==='about'){await expect(page.locator('main article')).toHaveCount(4);await expect(page.locator('.about-photo img')).toHaveCSS('object-fit','cover');}
          if(name==='product')await expect(page.locator('.gallery-main>img')).toHaveCSS('object-fit','contain');
          if(name==='category'&&width>1100){const card=(await page.locator('.product-card').boundingBox())!,container=(await page.locator('main').boundingBox())!;expect(card.width/container.width).toBeGreaterThan(.75);expect(card.height).toBeLessThan(530);}
          await page.screenshot({path:join(directory,`${name}-${locale}-${theme}-${width}.png`),fullPage:true,animations:'disabled'});
        }
      }
    }
    expect(errors).toEqual([]);
  });
}
