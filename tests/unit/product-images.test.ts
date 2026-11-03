import {describe, expect, it} from 'vitest';
import {galleryForWeight, parseProductImagePath} from '../../src/lib/product-images';
import {businessContact, resolveBusinessContact} from '../../src/lib/business';
import type {Product} from '../../src/lib/store-types';
const product: Product = {id:'test',slug:'toota',nameEn:'Test only',nameUr:'ٹیسٹ',descriptionEn:'',descriptionUr:'',categoryId:'test',images:[{url:'/25.png',altEn:'25',altUr:'۲۵',variantId:'v25'},{url:'/50.png',altEn:'50',altUr:'۵۰',weightKg:50},{url:'/shared.png',altEn:'shared',altUr:'عام'}],variants:[{id:'v25',weightKg:25,sku:'TEST-25',price:'100.01',stockBags:4,isActive:true},{id:'v50',weightKg:50,sku:'TEST-50',price:'200.02',stockBags:4,isActive:true}]};
describe('packaging galleries', () => {
  it.each(['Toota_25kg.PNG','toota/25kg.webp','toota-25-kg-2.jpg'])('maps unambiguous local asset %s', path => {expect(parseProductImagePath(path)).toEqual({slug:'toota',weightKg:25});});
  it.each(['kainat kacha 50kg.jpeg','kainat-kacha/50kg.avif'])('maps Kainat packaging %s', path => {expect(parseProductImagePath(path)).toEqual({slug:'kainat-kacha',weightKg:50});});
  it.each(['rice.png','toota.png','toota-100kg.jpg','toota-25kg.svg','other-25kg.png'])('does not guess from %s', path => {expect(parseProductImagePath(path)).toBeNull();});
  it('uses only the selected variant images followed by shared gallery images', () => {expect(galleryForWeight(product,25).map(i => i.url)).toEqual(['/25.png','/shared.png']);expect(galleryForWeight(product,50).map(i => i.url)).toEqual(['/50.png','/shared.png']);});
  it('labels the generic fallback as illustrative without claiming a weight', () => {const images=galleryForWeight({...product,images:[]},50);expect(images[0].isIllustrative).toBe(true);expect(images[0].weightKg).toBeUndefined();});
});
describe('verified contact defaults', () => {
  it('uses owner-supplied phone, email and main office', () => {expect(resolveBusinessContact()).toEqual(businessContact);expect(businessContact.phone).toBe('03024444264');expect(businessContact.email).toBe('usamaqasim@gmail.com');expect(businessContact.addressEn).toBe('Gulistan Colony, Faisalabad, Punjab, Pakistan.');});
  it('allows future configured changes without losing other business fields', () => {expect(resolveBusinessContact({phone:'',addressEn:'Updated owner address'})).toMatchObject({phone:businessContact.phone,addressEn:'Updated owner address',email:businessContact.email});});
});
