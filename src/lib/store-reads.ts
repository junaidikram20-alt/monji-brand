import 'server-only';
import {cache} from 'react';
import {getDb} from './db';
import {businessContact,configuredBusinessContact} from './business';
import {getWebsiteContent} from './website-content';

// Request-scoped memoization only: owner edits and inventory stay fresh on the next request.
export const readStoreSettings=cache(()=>getDb().storeSettings.findUnique({where:{id:'store'}}));
export const readActiveCategories=cache(()=>getDb().category.findMany({where:{isActive:true,archivedAt:null},orderBy:[{sortOrder:'asc'},{nameEn:'asc'}],select:{id:true,slug:true,nameEn:true,nameUr:true}}));

export const getPublicContact=cache(async()=>{
  if(!process.env.DATABASE_URL)return {...businessContact};
  try{const [settings,content]=await Promise.all([readStoreSettings(),getWebsiteContent()]);return configuredBusinessContact(settings?.contactDetails,content.locations);}
  catch{console.error('Business contact read failed; showing existing contact defaults.');return {...businessContact};}
});

export const getCategoriesPageData=cache(async()=>{
  if(!process.env.DATABASE_URL)return {connected:false,categories:[]};
  try{return {connected:true,categories:await readActiveCategories()};}
  catch{console.error('Category database read failed; categories are unavailable.');return {connected:false,categories:[]};}
});
