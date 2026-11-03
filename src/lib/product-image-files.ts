import {readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {parseProductImagePath} from './product-images';
import type {ProductImage} from './store-types';
export async function scanLocalProductImages(){
  const images:Record<string,ProductImage[]>={};
  const root=join(process.cwd(),'public','images','products');
  async function visit(relative:string,depth:number){
    if(depth>2)return;
    for(const entry of (await readdir(join(root,relative),{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
      if(entry.isSymbolicLink())continue;
      const path=relative?`${relative}/${entry.name}`:entry.name;
      if(entry.isDirectory()){await visit(path,depth+1);continue;}
      if(!entry.isFile()||!/\.(png|jpe?g|webp|avif)$/i.test(path))continue;
      const match=parseProductImagePath(path);if(!match)continue;
      (images[match.slug]||=[]).push({url:`/images/products/${path.split('/').map(encodeURIComponent).join('/')}`,weightKg:match.weightKg,altEn:`${match.slug.replaceAll('-',' ')} ${match.weightKg} kg Bag illustrative artwork`,altUr:`${match.weightKg} کلو کے توڑے کا نمائشی خاکہ`,isIllustrative:true});
    }
  }
  try{await visit('',0);}catch(error){if(!(error&&typeof error==='object'&&'code'in error&&error.code==='ENOENT'))throw new Error('LOCAL_IMAGES_UNAVAILABLE');}
  return images;
}
