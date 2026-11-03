import {test, expect} from '@playwright/test';

test('business locations and actionable contact details appear in both languages', async ({page}, testInfo) => {
  for (const locale of ['en','ur']) {
    await page.goto(`/${locale}/about`);
    await expect(page.locator('main .location-card')).toHaveCount(2);
    await expect(page.locator('main .main-office')).toContainText(locale==='en' ? 'Main Business Office' : 'مرکزی کاروباری دفتر');
    await expect(page.locator('main .main-office')).toContainText(locale==='en' ? 'Gulistan Colony, Faisalabad' : 'گلستان کالونی، فیصل آباد');
    await expect(page.locator('main .location-card').first()).toContainText(locale==='en' ? 'Warburton, District Nankana Sahib, Punjab, Pakistan.' : 'واربرٹن، ضلع ننکانہ صاحب، پنجاب، پاکستان۔');
    await page.goto(`/${locale}/contact`);
    await expect(page.locator('main a[href="tel:03024444264"]')).toHaveText('03024444264');
    await expect(page.locator('main a[href="mailto:usamaqasim@gmail.com"]')).toHaveText('usamaqasim@gmail.com');
    await expect(page.locator('main .location-card')).toHaveCount(2);
    await expect(page.locator('footer a[href="tel:03024444264"]')).toHaveText('03024444264');
    await expect(page.locator('footer a[href="mailto:usamaqasim@gmail.com"]')).toHaveText('usamaqasim@gmail.com');
    await expect(page.locator('footer')).toContainText(locale==='en' ? 'District Nankana Sahib' : 'ضلع ننکانہ صاحب');
    await expect(page.locator('main form')).toHaveCount(0);
    if (locale==='ur') {await page.getByRole('button',{name:'تاریک تھیم منتخب کریں'}).click();await expect(page.locator('html')).toHaveClass(/dark/);}
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({path:testInfo.outputPath(`contact-${locale}.png`),fullPage:true});
  }
});

test('all four rice previews link to dedicated details with responsive bag selection', async ({page}) => {
  await page.goto('/en/shop');
  for (const slug of ['toota','kainat-kacha','kainat-steam','adwar']) {
    const card = page.locator(`.product-card .product-photo[href="/en/products/${slug}"]`);
    await expect(card).toBeVisible(); await card.click();
    await expect(page).toHaveURL(new RegExp(`/en/products/${slug}$`));
    await expect(page.getByRole('heading',{level:1})).toBeVisible();
    await expect(page.locator('.gallery-main img')).toBeVisible();
    let navigations = 0; const onNavigation = () => {navigations++;}; page.on('framenavigated',onNavigation);
    for (const weight of [50,25]) {
      const button = page.locator('.variant-options').getByRole('button',{name:new RegExp(`${weight} kg`)});
      await button.click(); await expect(button).toHaveAttribute('aria-pressed','true');
      await expect(page.getByText(`Selected packaging: ${weight} kg Bag`,{exact:true})).toBeVisible();
      await expect(page.getByRole('button',{name:'Add to Cart',exact:true})).toBeDisabled();
      await expect(page.locator('[data-testid="variant-price"]')).toHaveText('Price and availability to be announced');
    }
    expect(navigations).toBe(0);page.off('framenavigated',onNavigation);
    await page.goto('/en/shop');
  }
});

test('Urdu product controls keep accessible selection in dark mode', async ({page},testInfo) => {
  await page.goto('/ur/products/toota'); await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await page.getByRole('button',{name:'تاریک تھیم منتخب کریں'}).click();await expect(page.locator('html')).toHaveClass(/dark/);
  const size=page.locator('.variant-options').getByRole('button',{name:/50 کلو/});await size.click();await expect(size).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'ٹوکری میں شامل کریں',exact:true})).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.evaluate(() => {window.scrollTo({top:0,behavior:'instant'}); if(document.activeElement instanceof HTMLElement) document.activeElement.blur();});
  await page.screenshot({path:testInfo.outputPath('product-urdu-dark.png'),fullPage:true});
});
