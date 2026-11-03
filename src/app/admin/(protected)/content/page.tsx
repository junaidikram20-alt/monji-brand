import {adminContext} from '@/lib/admin-context';
import {getDb} from '@/lib/db';
import {AdminForm} from '@/components/admin/form';
import {Input, Textarea, Check} from '@/components/admin/fields';
import {locationAction,contactAction} from '../../actions';
import {resolveBusinessContact} from '@/lib/business';
import Link from 'next/link';
export default async function ContentPage() {
  const {t} = await adminContext(), db = getDb();
  const [locations,settings] = await Promise.all([db.businessLocation.findMany({orderBy:{sortOrder:'asc'}}),db.storeSettings.findUnique({where:{id:'store'}})]);
  const contact = resolveBusinessContact(settings?.contactDetails as Parameters<typeof resolveBusinessContact>[0]);
  const mainLocation = locations.find(l=>l.isMain&&l.isActive);
  if(mainLocation){contact.addressEn=mainLocation.addressEn;contact.addressUr=mainLocation.addressUr;}
  return <><h1>{t.businessContact}</h1><p><Link href="/admin/website-content">{t.websiteContent}</Link></p><section className="admin-card"><h2>{t.businessContact}</h2><AdminForm key="business-contact" action={contactAction}><Input name="phone" label={t.phone} value={contact.phone}/><Input name="email" label={t.email} type="email" value={contact.email}/><Textarea name="addressEn" label={t.addressEn} value={contact.addressEn} required/><Textarea name="addressUr" label={t.addressUr} value={contact.addressUr} required/></AdminForm></section>
    <h2>{t.businessLocations}</h2><p className="notice">{t.locationsHelp}</p>{[null,...locations].map(location => <section className="admin-card" key={location?.id||'new'}><h3>{location?.nameEn||t.addLocation}</h3><AdminForm action={locationAction}><input type="hidden" name="id" value={location?.id||''}/><Input name="nameEn" label={t.nameEn} value={location?.nameEn}/><Input name="nameUr" label={t.nameUr} value={location?.nameUr}/><Textarea name="addressEn" label={t.addressEn} value={location?.addressEn} required/><Textarea name="addressUr" label={t.addressUr} value={location?.addressUr} required/><Input name="sortOrder" label={t.sortOrder} type="number" value={location?.sortOrder||0} min={0}/><Check name="isMain" label={t.mainLocation} value={location?.isMain}/><Check name="isActive" label={t.active} value={location?.isActive??true}/></AdminForm></section>)}
</>;
}
