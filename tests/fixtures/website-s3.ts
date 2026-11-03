import {createServer} from 'node:http';
// Isolated loopback S3 protocol fixture. Never connects to a real storage account.
export async function websiteS3Fixture(){
  const objects=new Map<string,Buffer>();
  const server=createServer(async(req,res)=>{const path=new URL(req.url||'/', 'http://127.0.0.1').pathname;
    if(!/^\/website-fixture\/website\/[a-f0-9-]{36}\.webp$/.test(path)){res.writeHead(404).end();return;}
    if(req.method==='PUT'){const chunks:Buffer[]=[];for await(const chunk of req)chunks.push(Buffer.from(chunk));objects.set(path,Buffer.concat(chunks));res.writeHead(200,{'ETag':'"fixture"'}).end();}
    else if(req.method==='GET'&&objects.has(path)){const data=objects.get(path)!;res.writeHead(200,{'Content-Type':'image/webp','Content-Length':String(data.length)}).end(data);}
    else if(req.method==='DELETE'){objects.delete(path);res.writeHead(204).end();}
    else res.writeHead(404).end();
  });
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();if(!address||typeof address==='string')throw new Error('Isolated storage fixture failed');
  return {endpoint:`http://127.0.0.1:${address.port}`,close:()=>new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()))};
}
