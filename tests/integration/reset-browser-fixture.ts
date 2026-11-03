import {randomUUID} from 'node:crypto';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../../src/generated/prisma/client';
import {provisionOwner} from '../../src/services/owner-account';
import {recordInventorySelection} from '../../src/services/inventory';
import {createManualSale} from '../../src/services/manual-sales';
import {createOrder} from '../../src/services/orders';
import {inventoryToday} from '../../src/lib/inventory';
if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.endsWith('/monji_reset_ui')||process.env.MONJI_RESET_TARGET!=='monji_reset_ui')throw new Error('Dedicated isolated reset UI database required');
const db=new PrismaClient({adapter:new PrismaPg({connectionString:process.env.DATABASE_URL})});
try{
  const owner=await provisionOwner(db,{name:'RESET UI OWNER',email:'owner@example.test',password:process.env.MONJI_TEST_OWNER_PASSWORD!});
  const category=await db.category.create({data:{slug:'reset-ui-fixture',nameEn:'RESET UI FIXTURE',nameUr:'RESET UI FIXTURE'}});
  await db.storeSettings.create({data:{id:'store',orderingEnabled:true,deliveryCharge:'10.00',deliveryRegions:['Test City']}});
  for(const name of ['Toota','Kainat Kacha','Kainat Steam','Adwar']){
    const product=await db.product.create({data:{categoryId:category.id,slug:'reset-ui-'+name.toLowerCase().replaceAll(' ','-'),nameEn:name,nameUr:name,descriptionEn:'Preserve fixture description',isActive:true,images:{create:{key:randomUUID(),url:'/images/rice-toota.png',altEn:'Fixture',altUr:'Fixture'}},variants:{create:[{weightKg:25,sku:randomUUID(),price:'10.01',isActive:true},{weightKg:50,sku:randomUUID(),price:'20.02',isActive:true}]}},include:{variants:true}});
    for(const weightKg of [25,50])await recordInventorySelection(db,owner.id,{productId:product.id,weightKg,quantity:weightKg===25?7:9,kind:'RECEIPT',date:inventoryToday(),idempotencyKey:randomUUID()});
    if(name==='Adwar')await createManualSale(db,owner.id,{productId:product.id,weightKg:25,quantity:1,unitPrice:'10.01',received:'5.00',method:'CASH',date:inventoryToday(),reference:'RESET UI HISTORICAL SALE',idempotencyKey:randomUUID()});
    if(name==='Toota')await createOrder(db,{customerName:'RESET UI BLOCKER',phone:'03001234567',city:'Test City',deliveryAddress:'Isolated reset fixture address',areaLandmark:'',note:'',addressReviewed:true,paymentMethod:'ARRANGED',items:[{variantId:product.variants.find(v=>v.weightKg===25)!.id,quantity:2}],acceptedTotal:'30.02',idempotencyKey:randomUUID()},randomUUID());
  }
  console.info('Dedicated reset UI fixture ready; source business database untouched.');
}finally{await db.$disconnect();}
