import {absoluteImageLimit} from './image-upload-policy';
import {mkdir,lstat,writeFile,readFile,realpath} from 'node:fs/promises';
import {relative,sep,join} from 'node:path';
export function localProductStorage(){
  const driver=process.env.IMAGE_STORAGE_DRIVER;
  if(driver&&!['local','s3','vercel-blob'].includes(driver))throw new Error('STORAGE_UNAVAILABLE');
  return driver==='local'||(!driver&&process.env.NODE_ENV==='development'&&!process.env.S3_ACCESS_KEY_ID);
}
async function root(create:boolean){
  const workspace=await realpath(process.cwd()),subdir=process.env.LOCAL_IMAGE_STORAGE_SUBDIR||'';
  if(subdir&&!/^[a-zA-Z0-9_-]{1,80}$/.test(subdir))throw new Error('STORAGE_UNAVAILABLE');
  const target=join(workspace,'uploads','products',subdir);
  let current=workspace;
  for(const part of relative(workspace,target).split(sep)){
    current=join(current,part);
    let stats;try{stats=await lstat(current);}catch(error){if(!create||!(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT'))throw new Error('STORAGE_UNAVAILABLE');try{await mkdir(current,{mode:0o700});}catch(error){if(!(error&&typeof error==='object'&&'code'in error&&error.code==='EEXIST'))throw new Error('STORAGE_UNAVAILABLE');}stats=await lstat(current);}
    if(stats.isSymbolicLink()||!stats.isDirectory())throw new Error('STORAGE_UNAVAILABLE');
  }
  return subdir;
}
export function productImageFilename(value:string){if(!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.webp$/.test(value))throw new Error('INVALID_UPLOAD');return value;}
export async function writeLocalProductImage(filename:string,bytes:Buffer){productImageFilename(filename);const subdir=await root(true);await writeFile(join(process.cwd(),'uploads','products',subdir,filename),bytes,{flag:'wx',mode:0o600});}
export async function readLocalProductImage(filename:string){productImageFilename(filename);const subdir=await root(false);const file=join(process.cwd(),'uploads','products',subdir,filename);const stats=await lstat(file);if(!stats.isFile()||stats.isSymbolicLink()||stats.size>absoluteImageLimit)throw new Error('INVALID_UPLOAD');return readFile(file);}
