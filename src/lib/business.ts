import type {StoreConfig} from './store-types';

// Owner-supplied business details. Database settings can replace these defaults.
export const businessContact = {
  phone: '03024444264',
  email: 'usamaqasim@gmail.com',
  addressEn: 'Gulistan Colony, Faisalabad, Punjab, Pakistan.',
  addressUr: 'گلستان کالونی، فیصل آباد، پنجاب، پاکستان۔',
};
export function resolveBusinessContact(contact: StoreConfig['contact'] = {}) {
  return {...businessContact, ...Object.fromEntries(Object.entries(contact||{}).filter(([, value]) => typeof value === 'string' && value.trim()))} as typeof businessContact;
}

export function configuredBusinessContact(details:unknown,locations:readonly {isMain:boolean;isActive:boolean;addressEn:string;addressUr:string}[]){
  const contact={...businessContact};
  if(details&&typeof details==='object'&&!Array.isArray(details))for(const key of ['phone','email','addressEn','addressUr'] as const){const value=(details as Record<string,unknown>)[key];if(typeof value==='string'&&value.trim())contact[key]=value;}
  const main=locations.find(location=>location.isMain&&location.isActive);
  if(main){contact.addressEn=main.addressEn;contact.addressUr=main.addressUr;}
  return contact;
}
