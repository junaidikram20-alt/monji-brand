import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {request} from 'node:http';
import {spawn} from 'node:child_process';
import {join} from 'node:path';
const port=await new Promise<number>(resolve=>{const server=createServer();server.listen(0,'127.0.0.1',()=>{const address=server.address();server.close(()=>resolve(typeof address==='object'&&address?address.port:0));});});
function call(host:string,path:string,method='GET') {return new Promise<{status:number;location?:string}>(resolve=>{
  const req=request({hostname:'127.0.0.1',port,path,method,headers:{host}},response=>{response.resume();response.on('end',()=>resolve({status:response.statusCode||0,location:response.headers.location}));});
  req.setTimeout(10000,()=>req.destroy());req.on('error',()=>resolve({status:0}));req.end();
});}
// Only loopback network connections: example Host headers do not configure or resolve DNS.
const child=spawn(process.execPath,[join('node_modules','next','dist','bin','next'),'start','--hostname','127.0.0.1','--port',String(port)],{
  windowsHide:true,stdio:'ignore',env:{...process.env,DATABASE_URL:'',PUBLIC_SITE_ORIGIN:'https://www.monjibrand.com',ADMIN_SITE_ORIGIN:'https://admin.monjibrand.com',BETTER_AUTH_URL:'https://admin.monjibrand.com',ADMIN_ACCESS_ENABLED:'false'},
});
try{
  let ready=false;
  for(let attempt=0;attempt<100;attempt++){if((await call('www.monjibrand.com','/en')).status===200){ready=true;break;}await new Promise(resolve=>setTimeout(resolve,300));}
  assert.ok(ready,'Local production server did not become ready');
  let checks=0;
  for(const path of ['/admin','/admin/login','/admin/content','/admin/security','/api/auth/get-session']){assert.equal((await call('www.monjibrand.com',path)).status,404);checks++;}
  assert.equal((await call('www.monjibrand.com','/admin/orders','POST')).status,404);checks++;
  assert.equal((await call('admin.monjibrand.com','/admin/login')).status,200);checks++;
  assert.equal((await call('admin.monjibrand.com','/')).location,'https://admin.monjibrand.com/admin');checks++;
  assert.equal((await call('admin.monjibrand.com','/ur/shop')).location,'https://www.monjibrand.com/ur/shop');checks++;
  assert.equal((await call('admin.monjibrand.com','/ur/shop?search=test')).location,'https://www.monjibrand.com/ur/shop?search=test');checks++;
  assert.equal((await call('admin.monjibrand.com','/%2F%2Fattacker.example.test')).location,'https://www.monjibrand.com/%2F%2Fattacker.example.test');checks++;
  assert.equal((await call('admin.monjibrand.com','/en/checkout','POST')).status,404);checks++;
  assert.equal((await call('unknown.example.test','/admin/login')).status,404);checks++;
  console.info(`${checks} production hostname routing checks passed using loopback only.`);
}finally{child.kill();await new Promise<void>(resolve=>{if(child.exitCode!==null)resolve();else child.once('exit',()=>resolve());});}
