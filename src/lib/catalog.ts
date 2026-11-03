import 'server-only';
import {cache} from 'react';
import {getDb} from './db';
import type {Catalog, StoreConfig} from './store-types';
import {businessContact,configuredBusinessContact} from './business';
import {readActiveCategories,readStoreSettings} from './store-reads';
import {readLocalProductImages} from './local-product-images';
import {getWebsiteContent} from './website-content';
import {approvedRiceVarieties} from './approved-products';
export const initialCategories=approvedRiceVarieties.map(v=>({id:v.slug,slug:v.slug,nameEn:v.nameEn,nameUr:v.nameUr}));
const disabled: StoreConfig = {orderingEnabled: false, codEnabled: false, deliveryCharge: null, deliveryRegions: [], contact: businessContact};
export const getCatalog = cache(async (): Promise<Catalog> => {
  const localImages = !process.env.DATABASE_URL&&process.env.CATALOG_PREVIEW_MODE==='true'?await readLocalProductImages():{};
  const editorialImages: Record<string, string> = {toota: 'toota', 'kainat-kacha': 'kacha', 'kainat-steam': 'steam', adwar: 'adwar'};
  const fallback: Catalog = {categories: initialCategories, products: initialCategories.map(c => ({id: `preview-${c.slug}`, slug: c.slug, nameEn: c.nameEn, nameUr: c.nameUr, descriptionEn: '', descriptionUr: '', categoryId: c.id, images: [...(localImages[c.slug] || []), {url: `/images/rice-${editorialImages[c.slug]}.png`, altEn: `${c.nameEn} illustrative rice image`, altUr: `${c.nameUr} — چاول کی نمائشی تصویر`, isIllustrative: true}], variants: [], isPreview: true})), settings: disabled, connected: false};
  const unavailable:Catalog={categories:[],products:[],settings:disabled,connected:false};
  if (!process.env.DATABASE_URL) return process.env.CATALOG_PREVIEW_MODE==='true'?fallback:unavailable;
  try {
    const db = getDb();
    const websiteContent=getWebsiteContent();
    const [categories, products, settings, paymentAccounts] = await Promise.all([
      readActiveCategories(),
      db.product.findMany({where: {isActive: true, archivedAt: null, category: {isActive: true, archivedAt: null}}, orderBy: {createdAt: 'desc'}, include: {discounts: {where:{enabled:true}}, images: {where:{archivedAt:null},orderBy: [{isPrimary: 'desc'}, {sortOrder: 'asc'}], include: {variant: {select: {weightKg: true}}}}, variants: {orderBy: {weightKg: 'asc'}}}}),
      readStoreSettings(),
      db.paymentAccount.findMany({where:{enabled:true,method:{in:['BANK_TRANSFER','JAZZCASH','EASYPAISA']}},select:{method:true,providerName:true,accountName:true,accountNumber:true,instructionsEn:true,instructionsUr:true}}),
    ]);
    const contact=configuredBusinessContact(settings?.contactDetails,(await websiteContent).locations);
    return {connected: true, categories, products: products.map(p => {
      const databaseImages = p.images.map(i => ({url: safeImage(i.url), altEn: i.altEn, altUr: i.altUr, variantId: i.variantId, weightKg: i.packagingWeightKg ?? i.variant?.weightKg ?? null, isIllustrative: i.isIllustrative || i.url.startsWith('/images/products/') || approvedRiceVarieties.some(v=>v.illustration===i.url) || safeImage(i.url) !== i.url}));
      return {id: p.id, slug: p.slug, nameEn: p.nameEn, nameUr: p.nameUr, descriptionEn: p.descriptionEn, descriptionUr: p.descriptionUr, categoryId: p.categoryId, images: databaseImages, discounts: p.discounts.map(d=>({...d,value:d.value.toFixed(2),startsAt:d.startsAt?.toISOString()??null,endsAt:d.endsAt?.toISOString()??null,createdAt:undefined,updatedAt:undefined})), variants: p.variants.map(v => ({id: v.id, weightKg: v.weightKg, sku: v.sku, price: v.price?.toFixed(2)??null, stockBags: v.stockBags, purchaseLimit: v.purchaseLimit, isActive: v.isActive}))};
    }), settings: settings ? {orderingEnabled: settings.orderingEnabled, codEnabled: settings.codEnabled, deliveryCharge: settings.deliveryCharge?.toFixed(2) ?? null, deliveryRegions: Array.isArray(settings.deliveryRegions) ? settings.deliveryRegions.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : [], paymentMethods:paymentAccounts.filter(a=>a.accountName&&a.accountNumber&&a.instructionsEn&&a.instructionsUr).map(a=>({method:a.method as 'BANK_TRANSFER'|'JAZZCASH'|'EASYPAISA',instructionsEn:`${a.providerName}\n${a.accountName}\n${a.accountNumber}\n${a.instructionsEn}`,instructionsUr:`${a.providerName}\n${a.accountName}\n${a.accountNumber}\n${a.instructionsUr}`})),contact} : {...disabled,orderingEnabled:true,contact}};
  } catch {
    console.error('Catalog database read failed; storefront ordering is unavailable.');
    return unavailable;
  }
});
export function safeImage(url: string) {
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try { const parsed = new URL(url); if (parsed.protocol === 'https:' && process.env.IMAGE_STORAGE_HOST && parsed.hostname === process.env.IMAGE_STORAGE_HOST) return url; } catch {}
  return '/images/rice-hero.png';
}
