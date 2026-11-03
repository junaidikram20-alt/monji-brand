import {z} from 'zod';
import type {PrismaClient} from '@/generated/prisma/client';
import {serializable, assertOwner, audit} from './transaction';
import {contentKeys} from '@/lib/content-fields';
const text = z.string().trim().min(1).max(5000).refine(value => !/[{}<>]/.test(value));
export async function saveWebsiteCopy(db: PrismaClient, adminId: string, input: unknown) {
  const data = z.object({key: z.string().refine(key => contentKeys.includes(key)), textEn: text, textUr: text, reset: z.boolean()}).parse(input);
  return serializable(db, async tx => {
    await assertOwner(tx, adminId);
    if (data.reset) await tx.websiteContent.deleteMany({where: {key: data.key}});
    else await tx.websiteContent.upsert({where: {key: data.key}, create: {key: data.key, textEn: data.textEn, textUr: data.textUr}, update: {textEn: data.textEn, textUr: data.textUr}});
    await audit(tx, adminId, data.reset ? 'WEBSITE_COPY_RESET' : 'WEBSITE_COPY_SAVED', 'WebsiteContent', data.key);
  });
}
export async function saveBusinessLocation(db: PrismaClient, adminId: string, input: unknown) {
  const {id, ...data} = z.object({id: z.string(), nameEn: text, nameUr: text, addressEn: text, addressUr: text, isMain: z.boolean(), isActive: z.boolean(), sortOrder: z.coerce.number().int().min(0).max(10000)}).parse(input);
  return serializable(db, async tx => {
    await assertOwner(tx, adminId);
    if (data.isMain) await tx.businessLocation.updateMany({where: {isMain: true}, data: {isMain: false}});
    const row = id ? await tx.businessLocation.update({where: {id}, data}) : await tx.businessLocation.create({data});
    await audit(tx, adminId, 'BUSINESS_LOCATION_SAVED', 'BusinessLocation', row.id);
  });
}
export async function saveContact(db: PrismaClient, adminId: string, input: unknown) {
  const data = z.object({phone: z.string().trim().regex(/^\+?[\d ()-]{7,25}$/), email: z.email().max(254), addressEn: text, addressUr: text}).parse(input);
  return serializable(db, async tx => {
    await assertOwner(tx, adminId);
    const settings=await tx.storeSettings.findUnique({where:{id:'store'},select:{contactDetails:true}});
    const contact=settings?.contactDetails&&typeof settings.contactDetails==='object'&&!Array.isArray(settings.contactDetails)?settings.contactDetails:{};
    await tx.storeSettings.upsert({where: {id: 'store'}, create: {contactDetails: data}, update: {contactDetails: {...contact,...data}}});
    await tx.businessLocation.updateMany({where: {isMain: true}, data: {addressEn: data.addressEn, addressUr: data.addressUr}});
    await audit(tx, adminId, 'BUSINESS_CONTACT_SAVED', 'StoreSettings', 'store');
  });
}
