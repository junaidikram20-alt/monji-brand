// Security regressions. Login error selectors exclude the empty Next.js route announcer.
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
test('repeated invalid logins are rate limited in shared storage',async({request})=>{let blocked=false;for(let i=0;i<8;i++){const response=await request.post('/api/auth/sign-in/email',{headers:{origin:'http://127.0.0.1:3100'},data:{email:'throttled@example.test',password:'wrong-test-password'}});if(response.status()===429){blocked=true;break;}expect(response.status()).toBe(401);}expect(blocked).toBe(true);});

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
    await page.goto('/admin/website-content');
    await page.getByRole('button',{name:'Slider',exact:true}).click();
    const hero=page.getByTestId('cms-slide').first();
    await hero.locator('summary').getByText('Heading, description and CTA',{exact:true}).click();
    await hero.getByLabel('Heading — English',{exact:true}).fill('BROWSER PUBLISHED HERO');await hero.getByLabel('Heading — Urdu',{exact:true}).fill('براؤزر سے شائع شدہ عنوان');page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Publish Changes',exact:true}).click();await expect(page.getByRole('status')).toContainText('Changes published.');
    await customer.goto('/en');await expect(customer.locator('h1')).toContainText('BROWSER PUBLISHED HERO');
    await customer.goto('/ur');await expect(customer.locator('h1')).toContainText('براؤزر سے شائع شدہ عنوان');
    await page.goto('/admin/content');const contact=page.locator('.admin-card').first();await contact.getByLabel('English business address',{exact:true}).fill('BROWSER EDITED MAIN ADDRESS');await contact.getByLabel('Urdu business address',{exact:true}).fill('براؤزر سے بدلا ہوا پتہ');await contact.getByRole('button',{name:'Save changes',exact:true}).click();await expect.poll(async()=>(await db.businessLocation.findFirstOrThrow({where:{isMain:true}})).addressEn,{timeout:15000}).toBe('BROWSER EDITED MAIN ADDRESS');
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
    await page.getByLabel('Authenticator code',{exact:true}).fill('not-a-code');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('p[role="alert"]')).toBeVisible();
    await page.getByLabel('Authenticator code',{exact:true}).fill(totp(secret));await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    expect(await db.session.count({where:{userId:owner.id,mfaVerifiedAt:{not:null}}})).toBe(1);
    expect((await ownerContext.request.post('/api/auth/two-factor/disable',{headers:{origin},data:{password}})).status()).toBe(404);
    expect((await ownerContext.request.post('/api/auth/update-user',{headers:{origin},data:{isOwner:true}})).status()).toBe(404);
    expect((await ownerContext.request.post('/api/auth/organization/invite-member',{headers:{origin},data:{email:'outsider@example.test'}})).status()).toBe(404);
    await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/\/admin\/login$/);
    await login();await expect(page.getByLabel('Authenticator code',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Use a recovery code',exact:true}).click();await page.getByLabel('Recovery code',{exact:true}).fill(backup);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(/\/admin\/login$/);
    await db.rateLimit.deleteMany();await login();await expect(page.getByLabel('Authenticator code',{exact:true})).toBeVisible();await page.getByRole('button',{name:'Use a recovery code',exact:true}).click();await page.getByLabel('Recovery code',{exact:true}).fill(backup);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('p[role="alert"]')).toBeVisible();
    expect(await db.auditLog.count({where:{action:'MFA_VERIFIED'}})).toBe(2);
  }finally{await ownerContext.close();await customerContext.close();await db.$disconnect();}
});
