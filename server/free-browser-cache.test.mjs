import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {createFreeBrowserServer} from './free-browser.mjs';

test('V132 static conditional requests, same-size changes, HEAD and uncached API',async t=>{
 const root=await mkdtemp(join(tmpdir(),'seyveo-v132-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const file=join(root,'browser.html');
 await writeFile(file,'first');
 const server=createFreeBrowserServer({root,port:0});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const send=(path,method='GET',headers={})=>new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host:'127.0.0.1:0',...headers}},res=>{
   let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);
   res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body}));
  });
  req.on('error',reject);req.end();
 });
 const first=await send('/');
 assert.equal(first.code,200);
 assert.equal(first.body,'first');
 assert.ok(first.headers.etag);
 assert.equal(first.headers['cache-control'],'private, no-cache');
 const cached=await send('/','GET',{'if-none-match':first.headers.etag});
 assert.equal(cached.code,304);
 assert.equal(cached.body,'');
 assert.equal((await send('/','GET',{'if-none-match':'W/'+first.headers.etag})).code,304);
 await writeFile(file,'other');
 const changed=await send('/','GET',{'if-none-match':first.headers.etag});
 assert.equal(changed.code,200);
 assert.equal(changed.body,'other');
 assert.notEqual(changed.headers.etag,first.headers.etag);
 const head=await send('/','HEAD');
 assert.equal(head.code,200);
 assert.equal(head.body,'');
 assert.equal(head.headers['content-length'],'5');
 const caps=await send('/api/free-capabilities','GET',{'if-none-match':'*'});
 assert.equal(caps.code,200);
 assert.equal(caps.headers['cache-control'],'no-store');
 assert.equal(caps.headers.etag,undefined);
});
