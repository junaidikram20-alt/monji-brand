import {describe, expect, it} from 'vitest';
import {toMinor, fromMinor, money} from '../../src/lib/money';
import {cartSchema, customerSchema, checkoutSchema} from '../../src/lib/validation';
import {summarizeCart} from '../../src/lib/cart-totals';
import {canOrder, type Product, type StoreConfig} from '../../src/lib/store-types';
const p: Product = {id:'test-product',slug:'test-product',nameEn:'Test only',nameUr:'ٹیسٹ',descriptionEn:'',descriptionUr:'',categoryId:'test',images:[],variants:[{id:'test25',sku:'TEST-25',weightKg:25,price:'100.01',stockBags:3,isActive:true},{id:'test50',sku:'TEST-50',weightKg:50,price:'200.02',stockBags:2,isActive:true}]};
const settings: StoreConfig = {orderingEnabled:true,codEnabled:false,paymentMethods:[{method:'BANK_TRANSFER',instructionsEn:'TEST ONLY',instructionsUr:'صرف ٹیسٹ'}],deliveryCharge:'50.50',deliveryRegions:['Test City'],contact:{}};
const customer = {customerName:'Test Customer',phone:'03001234567',city:'Test City',deliveryAddress:'Test address, house 1',areaLandmark:'',note:'',addressReviewed:true};
describe('money and cart totals', () => {
  it('calculates minor units without floating-point rounding', () => {expect(fromMinor(toMinor('100.01') * 3n + toMinor('0.02'))).toBe('300.05'); expect(fromMinor(toMinor('999999999999.99'))).toBe('999999999999.99'); expect(money('100.01')).toContain('100.01');});
  it.each(['-1','1.001','NaN','1e4','Infinity'])('rejects invalid amount %s', v => {expect(() => toMinor(v)).toThrow();});
  it('totals both sizes and the configured delivery charge exactly', () => {const s = summarizeCart([{variantId:'test25',quantity:3},{variantId:'test50',quantity:2}], [p], settings); expect(s.valid).toBe(true); expect(s.subtotal).toBe('700.07'); expect(s.total).toBe('750.57'); expect(s.lines[0].variant!.weightKg * s.lines[0].quantity).toBe(75);});
  it('rejects missing, inactive and insufficient-stock variants', () => {for (const variantId of ['missing','test25']) expect(summarizeCart([{variantId,quantity:4}],[p],settings).valid).toBe(false); expect(summarizeCart([{variantId:'test25',quantity:1}],[{...p,variants:p.variants.map(v => ({...v,isActive:false}))}],settings).valid).toBe(false);});
  it('distinguishes an unset delivery charge from explicitly free delivery', () => {expect(summarizeCart([{variantId:'test25',quantity:1}],[p],{...settings,deliveryCharge:null}).total).toBeNull(); expect(canOrder({...settings,deliveryCharge:null})).toBe(false); expect(canOrder({...settings,deliveryCharge:'0.00'})).toBe(true); expect(canOrder({...settings,deliveryRegions:[]})).toBe(false);});
});
describe('checkout validation', () => {
  it.each(['03001234567','+923001234567'])('accepts Pakistani mobile number %s', phone => {expect(customerSchema.safeParse({...customer,phone}).success).toBe(true);});
  it.each(['0300123456','+9203001234567','12345678901','030012345678','0300 1234567'])('rejects invalid phone %s', phone => {expect(customerSchema.safeParse({...customer,phone}).success).toBe(false);});
  it('requires explicit review and a complete address', () => {expect(customerSchema.safeParse({...customer,addressReviewed:false}).success).toBe(false); expect(customerSchema.safeParse({...customer,deliveryAddress:'Road'}).success).toBe(false);});
  it('rejects duplicate lines, fractions, zero, negative and excessive quantities', () => {expect(cartSchema.safeParse([{variantId:'a',quantity:1},{variantId:'a',quantity:1}]).success).toBe(false); for (const quantity of [0,-1,1.5,Number.MAX_SAFE_INTEGER+1]) expect(cartSchema.safeParse([{variantId:'a',quantity}]).success).toBe(false);});
  it('requires a nonempty cart and retry key', () => {expect(checkoutSchema.safeParse({...customer,items:[],idempotencyKey:'invalid',acceptedTotal:'0.00'}).success).toBe(false);});
});
