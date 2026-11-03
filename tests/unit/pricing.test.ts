import {describe,it,expect} from 'vitest';
import {priceLine,quantityLimit,type DiscountRule} from '../../src/lib/pricing';
import {summarizeCart} from '../../src/lib/cart-totals';
const rule:DiscountRule={id:'discount-a',productId:'p',variantId:null,nameEn:'TEST',nameUr:'ٹیسٹ',type:'PERCENTAGE',value:'10.00',enabled:true,startsAt:null,endsAt:null};
describe('precise, non-stacking discount calculations',()=>{
  it('rounds percentages half up on the line subtotal in paisa',()=>{
    const p=priceLine('100.01',5,'p','v',[rule]);expect(p.subtotalText).toBe('500.05');expect(p.discountText).toBe('50.01');expect(p.totalText).toBe('450.04');
    expect(priceLine('0.01',1,'p','v',[{...rule,value:'50'}]).totalText).toBe('0.00');
  });
  it('applies fixed reductions per bag and caps savings at the subtotal',()=>{
    expect(priceLine('100.01',3,'p','v',[{...rule,type:'FIXED',value:'20.01'}]).totalText).toBe('240.00');
    expect(priceLine('1.00',3,'p','v',[{...rule,type:'FIXED',value:'99'}]).totalText).toBe('0.00');
  });
  it('chooses the largest saving without stacking and breaks ties consistently',()=>{
    const fixed={...rule,id:'discount-b',type:'FIXED' as const,value:'20'};
    expect(priceLine('100',2,'p','v',[rule,fixed]).discountText).toBe('40.00');
    expect(priceLine('100',1,'p','v',[{...fixed,value:'10'},rule]).applied?.id).toBe('discount-a');
  });
  it('enforces product, packaging, enable state and inclusive-start/exclusive-end dates',()=>{
    const now=Date.parse('2026-10-27T00:00:00Z');
    for(const override of [{productId:'other'},{variantId:'other'},{enabled:false},{startsAt:'2026-10-28T00:00:00Z'},{endsAt:'2026-10-27T00:00:00Z'},{startsAt:'invalid'},{value:'101'}])expect(priceLine('100',1,'p','v',[{...rule,...override}],now).discountText).toBe('0.00');
    expect(priceLine('100',1,'p','v',[{...rule,variantId:'v',startsAt:'2026-10-27T00:00:00Z'}],now).discountText).toBe('10.00');
  });
  it('handles large prices without floating-point loss',()=>{expect(priceLine('9999999999.99',999,'p','v',[{...rule,value:'12.34'}]).discountText).toBe('1232765999998.77');});
  it.each([0,-1,1.5,Number.MAX_SAFE_INTEGER+1,NaN,Infinity])('rejects invalid quantity %s',quantity=>{expect(()=>priceLine('100',quantity,'p','v',[rule])).toThrow('INVALID_INPUT');});
  it('bounds purchases only by stock and ignores deprecated purchase caps',()=>{expect(quantityLimit(10,5)).toBe(10);expect(quantityLimit(3,5)).toBe(3);expect(quantityLimit(1000)).toBe(1000);expect(quantityLimit(0,5)).toBe(0);});
  it('uses gross subtotal minus discounts plus delivery for cart and checkout',()=>{
    const product={id:'p',slug:'test',nameEn:'TEST',nameUr:'ٹیسٹ',descriptionEn:'',descriptionUr:'',categoryId:'c',images:[],discounts:[rule],variants:[{id:'v',weightKg:25,sku:'TEST',price:'100.01',stockBags:20,purchaseLimit:5,isActive:true}]};
    const summary=summarizeCart([{variantId:'v',quantity:5}],[product],{orderingEnabled:true,codEnabled:false,contact:{},deliveryRegions:[],deliveryCharge:'50.50'});
    expect(summary.subtotal).toBe('500.05');expect(summary.discount).toBe('50.01');expect(summary.total).toBe('500.54');expect(summary.valid).toBe(true);
    expect(summarizeCart([{variantId:'v',quantity:21}],[product],{orderingEnabled:true,codEnabled:false,contact:{},deliveryRegions:[],deliveryCharge:'0'}).valid).toBe(false);
  });
});
