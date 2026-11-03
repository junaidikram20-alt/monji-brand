import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
export function environmentLine(key:string,value:string){
  if(!/^[A-Z_]+$/.test(key)||/[\r\n"\\]/.test(value))throw new Error('INVALID_CONFIGURATION');
  // Next expands $VARIABLE references even in quoted .env values.
  return `${key}="${value.replace(/\$/g,'\\$')}"`;
}
export async function createLocalConfiguration(root:string,values:Record<string,string>){
  const content=['# Private local Monji configuration. Never commit this file.',...Object.entries(values).map(([key,value])=>environmentLine(key,value)),''].join('\n');
  try{await writeFile(join(root,'.env.local'),content,{flag:'wx',mode:0o600});}
  catch(error){if(error&&typeof error==='object'&&'code'in error&&error.code==='EEXIST')throw new Error('LOCAL_ENV_EXISTS');throw error;}
}
