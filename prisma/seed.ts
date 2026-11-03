import {config} from 'dotenv';
import {PrismaPg} from '@prisma/adapter-pg';
import {PrismaClient} from '../src/generated/prisma/client';
config({path: '.env.local', quiet: true});
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required.');
const db = new PrismaClient({adapter: new PrismaPg({connectionString: process.env.DATABASE_URL})});
const categories = [
  {slug: 'toota', nameEn: 'Toota', nameUr: 'ٹوٹا'},
  {slug: 'kainat-kacha', nameEn: 'Kainat Kacha', nameUr: 'کائنات کچا'},
  {slug: 'kainat-steam', nameEn: 'Kainat Steam', nameUr: 'کائنات سٹیم'},
  {slug: 'adwar', nameEn: 'Adwar', nameUr: 'اڈوار'},
];
try {
  await db.$transaction(categories.map((category, sortOrder) => db.category.upsert({where: {slug: category.slug}, update: {}, create: {...category, sortOrder}})));
  await db.storeSettings.upsert({where: {id: 'store'}, update: {}, create: {id: 'store'}});
  console.info('Initialized four approved categories and disabled store settings. No products, orders or accounts created.');
} finally { await db.$disconnect(); }
