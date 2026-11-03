import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {Client} from 'pg';
if(process.env.MONJI_TEST_DATABASE!=='1'||!process.env.DATABASE_URL?.includes('/monji_tests'))throw new Error('Isolated fixture required');
const url=new URL(process.env.DATABASE_URL);url.pathname='/monji_migration_tests';
const db=new Client({connectionString:url.toString()});
try{
  await db.connect();
  const migrations=readdirSync('prisma/migrations',{withFileTypes:true}).filter(f=>f.isDirectory()).map(f=>f.name).sort();
  for(const name of migrations.filter(name=>name<'202610280001_inventory'))await db.query(readFileSync(`prisma/migrations/${name}/migration.sql`,'utf8'));
  await db.query(`INSERT INTO "Category" (id,slug,"nameEn","nameUr","updatedAt") VALUES ('fixture-category','legacy-fixture','LEGACY FIXTURE','ٹیسٹ',now());
    INSERT INTO "Product" (id,slug,"categoryId","nameEn","nameUr","descriptionEn","descriptionUr","updatedAt") VALUES ('fixture-product','legacy-fixture','fixture-category','LEGACY FIXTURE','ٹیسٹ','','',now());
    INSERT INTO "ProductVariant" (id,"productId","weightKg",sku,price,"stockBags","updatedAt") VALUES ('legacy-25','fixture-product',25,'LEGACY-25',10,5,now()),('legacy-50','fixture-product',50,'LEGACY-50',20,4,now());
    INSERT INTO "Order" (id,reference,"idempotencyKey","customerName",phone,city,"deliveryAddress","addressReviewedAt",subtotal,"shippingCharge",total,status,"stockDeductedAt","updatedAt") VALUES
      ('legacy-pending','LEGACY-PENDING','legacy-pending','FIXTURE','03001234567','Fixture','Fixture',now(),20,0,20,'PENDING',now(),now()),
      ('legacy-shipped','LEGACY-SHIPPED','legacy-shipped','FIXTURE','03001234567','Fixture','Fixture',now(),30,0,30,'SHIPPED',now(),now());
    INSERT INTO "OrderItem" (id,"orderId","variantId","nameEn","nameUr",sku,"weightKg","bagQuantity","unitPrice","lineTotal") VALUES
      ('item-pending','legacy-pending','legacy-25','FIXTURE','ٹیسٹ','LEGACY-25',25,2,10,20),('item-shipped','legacy-shipped','legacy-25','FIXTURE','ٹیسٹ','LEGACY-25',25,3,10,30);
    INSERT INTO "StockMovement" (id,"variantId",quantity,reason,"orderId") VALUES ('legacy-initial','legacy-25',10,'INITIAL',NULL),('legacy-reserve','legacy-25',-2,'ORDER','legacy-pending'),('legacy-out','legacy-25',-3,'ORDER','legacy-shipped');`);
  await db.query('INSERT INTO "WebsiteContent" (key,"textEn","textUr","updatedAt") VALUES ($1,$2,$3,now())',['packaging-fixture','25 kg polythene bag','25 کلو کی پولی تھین بوری']);
  const prior=(await db.query('SELECT id,quantity,reason,"createdAt" FROM "StockMovement" ORDER BY id')).rows;
  await db.query(readFileSync('prisma/migrations/202610280001_inventory/migration.sql','utf8'));
  const variants=(await db.query('SELECT id,"stockBags","reservedBags" FROM "ProductVariant" ORDER BY id')).rows;
  assert.deepEqual(variants,[{id:'legacy-25',stockBags:5,reservedBags:2},{id:'legacy-50',stockBags:4,reservedBags:0}]);
  assert.deepEqual((await db.query(`SELECT id,quantity,reason,"createdAt" FROM "StockMovement" WHERE id IN ('legacy-initial','legacy-reserve','legacy-out') ORDER BY id`)).rows,prior);
  assert.equal(Number((await db.query('SELECT SUM("physicalDelta") AS balance FROM "StockMovement" WHERE "variantId"=$1',['legacy-25'])).rows[0].balance),7);
  assert.equal(Number((await db.query('SELECT SUM("physicalDelta") AS balance FROM "StockMovement" WHERE "variantId"=$1',['legacy-50'])).rows[0].balance),4);
  assert.equal((await db.query('SELECT COUNT(*)::integer AS count FROM "StockMovement" WHERE "movementType"=$1',['DISPATCH'])).rows[0].count,1);
  assert.ok((await db.query('SELECT "dispatchedAt" FROM "Order" WHERE id=$1',['legacy-shipped'])).rows[0].dispatchedAt);
  assert.deepEqual((await db.query('SELECT "textEn","textUr" FROM "WebsiteContent" WHERE key=$1',['packaging-fixture'])).rows[0],{textEn:'25 kg bag',textUr:'25 کلو کا توڑا'});
  await db.query('INSERT INTO "ProductImage" (id,"productId","variantId",url,key,"altEn","altUr") VALUES ($1,$2,$3,$4,$5,$6,$7)',['legacy-image','fixture-product','legacy-25','/images/rice-toota.png','legacy-image','Legacy fixture','ٹیسٹ']);
  await db.query(readFileSync('prisma/migrations/202610280002_product_images/migration.sql','utf8'));
  assert.deepEqual((await db.query('SELECT "variantId","packagingWeightKg" FROM "ProductImage" WHERE id=$1',['legacy-image'])).rows[0],{variantId:'legacy-25',packagingWeightKg:25});
  await db.query(readFileSync('prisma/migrations/202610280003_arranged_method/migration.sql','utf8'));await db.query(readFileSync('prisma/migrations/202610280004_complete_bag_variants/migration.sql','utf8'));
  console.info('PASS: additive inventory migration preserves legacy balances, active allocations and movements; reconstructs dispatch/opening from actual fixture records');
}finally{await db.end();}
