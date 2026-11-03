import {test, expect} from '@playwright/test';
test('shopping homepage has rice photography and working category navigation', async ({page}) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.goto('/'); await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole('heading', {level:1})).toHaveText('Exceptional Rice. Everyday Moments.');
  await expect(page.getByText('In development', {exact:true})).toHaveCount(0);
  await expect(page.getByText('A considered start.', {exact:false})).toHaveCount(0);
  await expect(page.locator('.hero-image img')).toBeVisible();
  await page.locator('#varieties').scrollIntoViewIfNeeded();
  await expect(page.locator('.category-card')).toHaveCount(4);
  await expect.poll(() => page.locator('.hero-image img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.locator('.category-card').first().click();
  await expect(page).toHaveURL(/\/en\/categories\/toota$/);
  await expect(page.getByRole('heading', {level:1})).toHaveText('Toota');
  expect(errors).toEqual([]);
});
test('English and Urdu navigation preserve direction and theme', async ({page}) => {
  await page.goto('/en');
  await page.getByRole('button', {name:'Switch to dark theme'}).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.getByRole('link', {name:'اردو', exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('dir','rtl');
  await expect(page.locator('html')).toHaveAttribute('lang','ur');
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.locator('.category-card').first().click();
  await expect(page).toHaveURL(/\/ur\/categories\/toota$/);
  await page.getByRole('button', {name:'روشن تھیم منتخب کریں'}).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
});
test('empty catalog, cart and checkout do not imply fake stock or saved orders', async ({page}) => {
  await page.goto('/en/shop'); await expect(page.getByRole('heading', {level:1})).toHaveText('Our rice selection');
  await page.getByLabel('Search rice', {exact:true}).fill('nothing-to-match'); await page.getByRole('button', {name:'Search rice',exact:true}).click();
  await expect(page).toHaveURL(/q=nothing-to-match/);
  await page.goto('/en/cart'); await expect(page.getByRole('heading', {name:'Your shopping bag is empty.'})).toBeVisible();
  await page.goto('/en/checkout'); await expect(page.getByRole('heading', {name:'Your shopping bag is empty.'})).toBeVisible();
  await expect(page.getByRole('button', {name:'Submit order', exact:true})).toHaveCount(0);
  await page.goto('/en/order/MJ-AAAAAAAAAAAAAAAAAAAA'); await expect(page.getByText(/This order summary is unavailable/)).toBeVisible();
});
test('cart persists across navigation and blocks unavailable items', async ({page}) => {
  await page.goto('/en');
  await page.evaluate(() => {localStorage.setItem('monji-cart-v1', JSON.stringify([{variantId:'nonexistent-test-variant',quantity:2}])); window.dispatchEvent(new Event('monji-cart-change'));});
  await expect(page.getByRole('link',{name:'Shopping cart, 2 bags',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Shopping cart, 2 bags',exact:true}).click();
  await expect(page.getByText('This item is no longer available. Remove it to continue.').first()).toBeVisible();
  await expect(page.getByRole('button',{name:'Continue to checkout',exact:true})).toBeDisabled();
  await page.reload(); await expect(page.getByRole('link',{name:'Shopping cart, 2 bags',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Remove',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Your shopping bag is empty.'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Shopping cart, 0 bags',exact:true})).toBeVisible();
});
test('responsive navigation and keyboard access', async ({page},testInfo) => {
  await page.goto('/en'); await page.keyboard.press('Tab'); await expect(page.getByRole('link',{name:'Skip to content'})).toBeFocused();
  const toggle = page.getByRole('button',{name:'Open menu',exact:true});
  if (await toggle.isVisible()) {await toggle.click(); const nav=page.getByRole('navigation',{name:'Mobile navigation',exact:true}); await expect(nav).toBeVisible(); await page.keyboard.press('Escape'); await expect(nav).toHaveCount(0); await expect(toggle).toBeFocused(); await toggle.click(); await page.getByRole('navigation',{name:'Mobile navigation',exact:true}).getByRole('link',{name:'About Us',exact:true}).click(); await expect(page).toHaveURL(/\/en\/about$/);}
  await page.goto('/en'); await page.getByRole('heading', {level:1}).click();
  const originalViewport = page.viewportSize()!;
  async function checkWidths() {
    if (testInfo.project.name !== 'chromium') return;
    for (const width of [320, 360, 390, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({width, height:900});
      const layout = await page.evaluate(() => ({fits:document.documentElement.scrollWidth <= window.innerWidth, width:window.innerWidth, lang:document.documentElement.lang, overflow:[...document.querySelectorAll('body *')].filter(el => {const r=el.getBoundingClientRect(); return r.width>0 && (r.left < -1 || r.right > window.innerWidth+1);}).map(el => ({tag:el.tagName, class:el.className, text:el.textContent?.slice(0,60)})).slice(0,12)}));
      expect(layout.fits, JSON.stringify(layout)).toBe(true);
      const brand = await page.locator('.site-header .wordmark').boundingBox();
      const controls = await page.locator('.header-actions').boundingBox();
      expect(Math.min(brand!.x + brand!.width, controls!.x + controls!.width) - Math.max(brand!.x, controls!.x)).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize(originalViewport);
  }
  await checkWidths();
  await page.evaluate(async () => {await document.fonts.ready;});
  await page.locator('#varieties').scrollIntoViewIfNeeded(); await page.waitForTimeout(750); await page.locator('.story-section').scrollIntoViewIfNeeded(); await page.waitForTimeout(750); await page.evaluate(() => window.scrollTo(0,0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('homepage-light.png'),fullPage:true});
  await page.getByRole('button',{name:'Switch to dark theme'}).click(); await page.getByRole('link',{name:'اردو',exact:true}).click();
  await expect(page).toHaveURL(/\/ur$/); await expect(page.getByRole('heading', {level:1})).toContainText('\u0628\u06c1\u062a\u0631\u06cc\u0646 \u0686\u0627\u0648\u0644');
  await checkWidths();
  await page.locator('#varieties').scrollIntoViewIfNeeded(); await page.waitForTimeout(750); await page.locator('.story-section').scrollIntoViewIfNeeded(); await page.waitForTimeout(750); await page.evaluate(() => window.scrollTo(0,0));
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.screenshot({path:testInfo.outputPath('homepage-urdu-dark.png'),fullPage:true});
});
test('owner routes require login and public signup is unavailable',async ({request}) => {for(const path of ['/admin','/admin/orders']) {const response=await request.get(path,{maxRedirects:0});expect(response.status()).toBe(307);expect(response.headers().location).toBe('/admin/login');}expect((await request.get('/admin/login')).status()).toBe(200);expect((await request.post('/api/auth/sign-up/email',{data:{}})).status()).toBe(404);});
