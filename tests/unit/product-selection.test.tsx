// @vitest-environment jsdom
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createElement, type AnchorHTMLAttributes} from 'react';
import {cleanup, render, screen,fireEvent,within} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {NextIntlClientProvider} from 'next-intl';
import en from '../../messages/store.en.json';
import ur from '../../messages/store.ur.json';
import {ProductDetail} from '../../src/components/store/product-detail';
import {CartView} from '../../src/components/store/cart-view';
import type {Catalog, Product} from '../../src/lib/store-types';

// Framework routing/image optimization are outside this component interaction test.
const routing=vi.hoisted(()=>({push:vi.fn()}));
vi.mock('@/i18n/navigation', () => ({Link: ({prefetch,...props}: AnchorHTMLAttributes<HTMLAnchorElement>&{prefetch?:boolean}) => {void prefetch;return createElement('a', props);},useRouter:()=>routing}));
vi.mock('@/components/store/rice-image', () => ({RiceImage: ({src,alt}: {src:string;alt:string}) => createElement('img',{src,alt})}));
const product: Product = {id:'component-test',slug:'component-test',nameEn:'Test rice',nameUr:'ٹیسٹ چاول',descriptionEn:'Test fixture only',descriptionUr:'صرف ٹیسٹ',categoryId:'test',images:[{url:'/test-25.png',altEn:'Rice 25 kg',altUr:'۲۵ کلو چاول',variantId:'test25'},{url:'/test-50.png',altEn:'Rice 50 kg',altUr:'۵۰ کلو چاول',variantId:'test50'},{url:'/test-gallery.png',altEn:'Shared gallery',altUr:'عام تصویر'}],variants:[{id:'test25',sku:'TEST25',weightKg:25,price:'100.01',stockBags:4,isActive:true},{id:'test50',sku:'TEST50',weightKg:50,price:'200.02',stockBags:4,isActive:true}]};
const catalog: Catalog = {connected:true,categories:[],products:[product],settings:{orderingEnabled:false,codEnabled:false,deliveryCharge:null,deliveryRegions:[],contact:{}}};
function mount(p = product, locale: 'en' | 'ur' = 'en', cart = false) {return render(<NextIntlClientProvider locale={locale} messages={locale === 'ur' ? ur : en}><ProductDetail product={p} category="Test"/>{cart && <CartView catalog={{...catalog,products:[p]}}/>}</NextIntlClientProvider>);}
beforeEach(() => {localStorage.clear();routing.push.mockReset();}); afterEach(() => {cleanup();});
describe('configured product selection (test fixtures only)', () => {
  it('reuses variant, gallery and cart behavior in the compact preview without replacing page checkout',async()=>{
    const user=userEvent.setup();render(<NextIntlClientProvider locale="en" messages={en}><ProductDetail product={product} category="Fixture" compact initialWeightKg={50}/></NextIntlClientProvider>);
    expect(screen.getByRole('heading',{level:2,name:'Test rice'})).toBeTruthy();expect(screen.queryByRole('button',{name:'Order Now'})).toBeNull();expect(screen.getByRole('button',{name:/50 kg/}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('variant-price').textContent).toContain('200.02');await user.click(screen.getByRole('button',{name:'Increase bag quantity'}));await user.click(screen.getByRole('button',{name:'Add to Cart'}));expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test50',quantity:2,productId:product.id,imageUrl:'/test-50.png'}]);
  });
  it('Order Now opens the simple request form with the exact selected bag and quantity',async()=>{const user=userEvent.setup();mount();await user.click(screen.getByRole('button',{name:'50 kg Bag'}));fireEvent.change(document.getElementById('bag-quantity')!,{target:{value:'3'}});await user.click(screen.getByRole('button',{name:'Order Now'}));expect(routing.push).toHaveBeenCalledWith('/checkout?variant=test50&quantity=3');expect(localStorage.getItem('monji-cart-v1')).toBeNull();});
  it('accepts large whole-bag quantities up to real stock and keeps both sizes separate in cart',async()=>{
    const user=userEvent.setup();mount({...product,variants:product.variants.map(v=>({...v,stockBags:2200,purchaseLimit:1}))},'en',true);
    let input=document.getElementById('bag-quantity') as HTMLInputElement;
    for(const quantity of [1,2,3,5,10,25,50,100,1000,2001]){await user.clear(input);await user.type(input,String(quantity));expect(input.value).toBe(String(quantity));expect(screen.getByTestId('variant-total').textContent).toContain(`${quantity*25} kg`);}
    fireEvent.change(input,{target:{value:'2201'}});expect(input.value).toBe('2001');expect(screen.getByRole('alert').textContent).toContain('2200');
    await user.clear(input);await user.type(input,'1000');await user.click(screen.getByRole('button',{name:'Add to Cart'}));await user.click(screen.getByRole('button',{name:/50 kg/}));input=document.getElementById('bag-quantity') as HTMLInputElement;await user.clear(input);await user.type(input,'1001');await user.click(screen.getByRole('button',{name:'Add to Cart'}));
    expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test25',quantity:1000,productId:product.id,imageUrl:'/test-25.png'},{variantId:'test50',quantity:1001,productId:product.id,imageUrl:'/test-50.png'}]);
  });
  it('switches variant, configured price and matching image immediately while preserving quantity', async () => {
    const user=userEvent.setup();mount();
    expect(screen.getByRole('img',{name:'Rice 25 kg'}).getAttribute('src')).toBe('/test-25.png');
    await user.click(screen.getByRole('button',{name:'Product image 2'}));
    expect(screen.getByRole('img',{name:'Shared gallery'}).getAttribute('src')).toBe('/test-gallery.png');
    await user.click(screen.getByRole('button',{name:/50 kg/}));
    expect(screen.getByRole('button',{name:/50 kg/}).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('img',{name:'Rice 50 kg'}).getAttribute('src')).toBe('/test-50.png');
    expect(screen.getByTestId('variant-price').textContent).toContain('PKR 200.02');
    await user.click(screen.getByRole('button',{name:'Increase bag quantity'}));
    expect(screen.getByTestId('variant-total').textContent).toContain('100 kg');
    expect(screen.getByTestId('variant-total').textContent).toContain('PKR 400.04');
    await user.click(screen.getByRole('button',{name:/25 kg/}));
    expect((screen.getByRole('spinbutton',{name:'Number of Bags'}) as HTMLInputElement).value).toBe('2');
    expect(screen.getByRole('img',{name:'Rice 25 kg'}).getAttribute('src')).toBe('/test-25.png');
  });
  it('preserves selected size in cart storage, cart selector, image and size changes', async () => {
    const user=userEvent.setup();mount(product,'en',true);
    await user.click(screen.getByRole('button',{name:/50 kg/}));
    await user.click(screen.getByRole('button',{name:'Add to Cart'}));
    expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test50',quantity:1,productId:'component-test',imageUrl:'/test-50.png'}]);
    expect((screen.getByRole('combobox',{name:'Bag Size'}) as HTMLSelectElement).value).toBe('test50');
    const cartImage = document.querySelector('.cart-line-image img');expect(cartImage?.getAttribute('src')).toBe('/test-50.png');
    await user.selectOptions(screen.getByRole('combobox',{name:'Bag Size'}),'test25');
    expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test25',quantity:1,productId:'component-test',imageUrl:'/test-25.png'}]);
    expect(document.querySelector('.cart-line-image img')?.getAttribute('src')).toBe('/test-25.png');
  });
  it('supports Urdu labels and independent bag choices', async () => {
    const user=userEvent.setup();mount(product,'ur');await user.click(screen.getByRole('button',{name:/50 کلو/}));
    expect(screen.getByRole('img',{name:'۵۰ کلو چاول'}).getAttribute('src')).toBe('/test-50.png');
    expect(screen.getByTestId('variant-price').textContent).toContain('200.02');
    await user.click(screen.getByRole('button',{name:'ٹوکری میں شامل کریں'}));expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)[0].variantId).toBe('test50');
  });
  it('shows temporary artwork disclosure and blocks unconfigured purchases', async () => {
    const user=userEvent.setup();mount({...product,isPreview:true,variants:[],images:[{url:'/temp.png',altEn:'Temporary 50 kg artwork',altUr:'عارضی تصویر',weightKg:50,isIllustrative:true}]});
    expect((screen.getByRole('button',{name:'Add to Cart'}) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button',{name:/50 kg/}));expect(screen.getByText(en.Store.temporaryPackaging)).toBeTruthy();
    expect(screen.getByTestId('variant-price').textContent).toBe(en.Store.pricePending);
    expect(localStorage.getItem('monji-cart-v1')).toBeNull();
  });
  it('blocks an out-of-stock configured variant without changing its listed price', async () => {
    const user=userEvent.setup();mount({...product,variants:product.variants.map(v => v.weightKg===50?{...v,stockBags:0}:v)});await user.click(screen.getByRole('button',{name:/50 kg/}));expect((screen.getByRole('button',{name:'Add to Cart'}) as HTMLButtonElement).disabled).toBe(true);expect(screen.getByTestId('variant-price').textContent).toContain('200.02');expect(screen.getByText(en.Store.unavailable)).toBeTruthy();
  });
  it('allows clearing and directly entering 2, 3, 4, 5 and larger bag counts immediately',async()=>{
    const user=userEvent.setup();mount({...product,variants:product.variants.map(v=>({...v,stockBags:20}))});
    const input=screen.getByRole('spinbutton',{name:'Number of Bags'}) as HTMLInputElement;
    for(const count of [2,3,4,5,12]){await user.clear(input);await user.type(input,String(count));expect(input.value).toBe(String(count));expect(screen.getByTestId('variant-total').textContent).toContain(`${count*25} kg`);}
    await user.click(screen.getByRole('button',{name:/50 kg/}));expect(input.isConnected).toBe(false);
    expect((screen.getByRole('spinbutton',{name:'Number of Bags'}) as HTMLInputElement).value).toBe('12');
    await user.click(screen.getByRole('button',{name:'Add to Cart'}));expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test50',quantity:12,productId:'component-test',imageUrl:'/test-50.png'}]);
  });
  it('clamps only when switching to lower available stock and rejects invalid input',async()=>{
    const user=userEvent.setup();mount({...product,variants:product.variants.map(v=>({...v,stockBags:v.weightKg===50?3:20,purchaseLimit:1}))});
    let input=screen.getByRole('spinbutton',{name:'Number of Bags'}) as HTMLInputElement;
    await user.clear(input);await user.type(input,'6');
    for(const value of ['0','-2','1.5','9999']){fireEvent.change(input,{target:{value}});expect(input.value).toBe('6');}
    await user.click(screen.getByRole('button',{name:/50 kg/}));input=screen.getByRole('spinbutton',{name:'Number of Bags'}) as HTMLInputElement;expect(input.value).toBe('3');expect((screen.getByRole('button',{name:'Increase bag quantity'}) as HTMLButtonElement).disabled).toBe(true);
    await user.click(screen.getByRole('button',{name:'Decrease bag quantity'}));expect(input.value).toBe('2');
  });
  it('updates only the intended cart variant with direct entry and plus/minus',async()=>{
    const user=userEvent.setup();const p={...product,variants:product.variants.map(v=>({...v,stockBags:20}))};mount(p,'en',true);
    await user.click(screen.getByRole('button',{name:'Add to Cart'}));await user.click(screen.getByRole('button',{name:/50 kg/}));await user.click(screen.getByRole('button',{name:'Add to Cart'}));
    const lines=document.querySelectorAll('.cart-line');const first=within(lines[0] as HTMLElement),second=within(lines[1] as HTMLElement);
    await user.clear(first.getByRole('spinbutton'));await user.type(first.getByRole('spinbutton'),'5');await user.click(second.getByRole('button',{name:'Increase bag quantity'}));await user.click(first.getByRole('button',{name:'Decrease bag quantity'}));
    expect(JSON.parse(localStorage.getItem('monji-cart-v1')!)).toEqual([{variantId:'test25',quantity:4,productId:'component-test',imageUrl:'/test-25.png'},{variantId:'test50',quantity:2,productId:'component-test',imageUrl:'/test-50.png'}]);
  });
  it('shows original, discounted and final line prices without stacking',async()=>{
    const user=userEvent.setup();mount({...product,discounts:[{id:'test-discount',productId:product.id,variantId:'test25',type:'PERCENTAGE',value:'10',nameEn:'TEST',nameUr:'ٹیسٹ',enabled:true,startsAt:null,endsAt:null}]});
    await user.click(screen.getByRole('button',{name:'Increase bag quantity'}));expect(screen.getByTestId('variant-total').textContent).toContain('PKR 200.02');expect(screen.getByTestId('variant-total').textContent).toContain('PKR 20.00');expect(screen.getByTestId('variant-total').textContent).toContain('PKR 180.02');
    await user.click(screen.getByRole('button',{name:/50 kg/}));expect(screen.getByTestId('variant-total').textContent).toContain('PKR 400.04');expect(screen.getByTestId('variant-total').textContent).not.toContain('Discount');
  });
});
