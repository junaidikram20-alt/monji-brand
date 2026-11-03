import {localized,type Product} from './store-types';
import {isPriced} from './money';
import {priceLine} from './pricing';
export type ShopFilters={q?:string;category?:string;size?:string;availability?:string;sort?:string};
export function shopProducts(products:Product[],filters:ShopFilters,locale:string){
  const {q='',category='',size='',availability='',sort=''}=filters;
  const result=products.filter(product=>{
    const variants=product.variants.filter(v=>v.isActive&&(!size||v.weightKg===Number(size))&&isPriced(v.price));
    return (!q||`${product.nameEn} ${product.nameUr}`.toLocaleLowerCase().includes(q.toLocaleLowerCase()))&&(!category||product.categoryId===category)&&(!size||variants.length>0)&&(!availability||(availability==='stock'?variants.some(v=>v.stockBags>0):variants.every(v=>v.stockBags===0)));
  });
  if(sort==='name'||sort==='name-desc'){
    const collator=new Intl.Collator(locale,{sensitivity:'base',numeric:true});
    result.sort((a,b)=>collator.compare(localized(a,locale),localized(b,locale))*(sort==='name-desc'?-1:1));
  }else if(sort==='low'||sort==='high'){
    const prices=new Map(result.map(product=>[product.id,product.variants.filter(v=>v.isActive&&isPriced(v.price)&&(!size||v.weightKg===Number(size))).reduce<bigint|null>((lowest,variant)=>{const price=priceLine(variant.price,1,product.id,variant.id,product.discounts).total;return lowest===null||price<lowest?price:lowest;},null)]));
    result.sort((a,b)=>{const x=prices.get(a.id)!,y=prices.get(b.id)!;if(x===null)return y===null?0:1;if(y===null)return -1;return (x<y?-1:x>y?1:0)*(sort==='high'?-1:1);});
  }
  return result;
}
