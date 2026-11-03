import {test,expect} from '@playwright/test';
import en from '../../messages/store.en.json' with {type:'json'};
import ur from '../../messages/store.ur.json' with {type:'json'};

for(const locale of ['en','ur'] as const) {
  test(`About leadership photographs, ${locale} copy and themes`,async({page,request},testInfo)=>{
    await page.emulateMedia({colorScheme:'light'});
    await page.goto(`/${locale}/about`);
    const copy=locale==='en'?en.Store:ur.Store;
    const section=page.getByRole('region',{name:copy.leadershipTitle,exact:true});
    await expect(section).toBeVisible();
    await expect(section.getByText(copy.leadershipIntroduction,{exact:true})).toBeVisible();
    const profiles=[{name:copy.leadershipUsama,role:copy.leadershipCeo,description:copy.leadershipUsamaDescription},{name:copy.leadershipRaheel,role:copy.leadershipCoFounder,description:copy.leadershipRaheelDescription}];
    await expect(section.getByRole('article')).toHaveCount(2);
    for(const [index,profile] of profiles.entries()){
      const card=section.getByRole('article',{name:profile.name,exact:true});
      await expect(card.getByRole('heading',{name:profile.name,exact:true})).toBeVisible();
      await expect(card.getByText(profile.role,{exact:true})).toBeVisible();
      await expect(card.getByText(profile.description,{exact:true})).toBeVisible();
      await expect(card.getByText(profiles[1-index].description,{exact:true})).toHaveCount(0);
      await expect(card.getByText(locale==='en'?'Monji Brand':'مونجی برانڈ',{exact:true})).toBeVisible();
      const image=card.getByRole('img');await image.scrollIntoViewIfNeeded();
      await expect(image).toHaveAttribute('alt',locale==='en'?`Portrait of ${profile.name}`:`${profile.name} کی تصویر`);
      await expect.poll(()=>image.evaluate(img=>(img as HTMLImageElement).complete&&(img as HTMLImageElement).naturalWidth>0)).toBe(true);
      const filename=index===0?'usama-qasam.png':'raheel-rajpot.png';
      expect(await image.evaluate(img=>(img as HTMLImageElement).currentSrc)).toContain('/_next/image?');
      expect(await image.evaluate(img=>decodeURIComponent((img as HTMLImageElement).currentSrc))).toContain(`/images/team/${filename}`);
      const original=await request.get(`/images/team/${filename}`);expect(original.status()).toBe(200);expect(original.headers()['content-type']).toContain('image/png');
      expect(await image.evaluate(img=>getComputedStyle(img).objectFit)).toBe('cover');
    }
    await expect(page.locator('html')).toHaveAttribute('dir',locale==='ur'?'rtl':'ltr');
    const cards=section.getByRole('article');
    async function checkLayout(){const first=(await cards.nth(0).boundingBox())!,second=(await cards.nth(1).boundingBox())!;expect(Math.abs(first.height-second.height)).toBeLessThan(2);if(page.viewportSize()!.width<640)expect(second.y).toBeGreaterThan(first.y+first.height);else{expect(Math.abs(first.y-second.y)).toBeLessThan(2);expect(Math.abs(first.height-second.height)).toBeLessThan(2);expect(Math.abs(first.width-second.width)).toBeLessThan(2);expect(locale==='ur'?first.x>second.x:first.x<second.x).toBe(true);}expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
    await checkLayout();await section.screenshot({path:testInfo.outputPath(`leadership-${locale}-light.png`)});
    await page.getByRole('button',{name:locale==='en'?'Switch to dark theme':'تاریک تھیم منتخب کریں',exact:true}).click();await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(section.getByRole('heading',{name:profiles[0].name,exact:true})).toBeVisible();await checkLayout();await section.screenshot({path:testInfo.outputPath(`leadership-${locale}-dark.png`)});
    if(testInfo.project.name==='chromium'){await page.setViewportSize({width:768,height:1024});await checkLayout();}
    await page.getByRole('link',{name:locale==='en'?'اردو':'English',exact:true}).click();
    await expect(page).toHaveURL(new RegExp(`/${locale==='en'?'ur':'en'}/about$`));
    const switched=locale==='en'?ur.Store:en.Store;
    await expect(page.getByRole('region',{name:switched.leadershipTitle,exact:true})).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.getByRole('region',{name:switched.leadershipTitle,exact:true}).getByRole('link')).toHaveCount(0);
  });
}
