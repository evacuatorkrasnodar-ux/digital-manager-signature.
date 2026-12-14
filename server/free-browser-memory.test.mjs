import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {gunzipSync} from 'node:zlib';
import {createFreeBrowserServer,createLazyAnswer} from './free-browser.mjs';

async function fixture(t,options={}){
 const root=await mkdtemp(join(tmpdir(),'seyveo-v133-'));
 const server=createFreeBrowserServer({root,port:0,...options});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(async()=>{await new Promise(resolve=>server.close(resolve));await rm(root,{recursive:true,force:true})});
 const send=(path,method='GET',headers={})=>request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host:'127.0.0.1:0',...headers}});
 return {root,send};
}
async function get(send,path){
 return new Promise((resolve,reject)=>{
  const req=send(path);req.on('error',reject);req.on('response',res=>{
   let bytes=0;res.on('data',x=>bytes+=x.length);res.on('end',()=>resolve({code:res.statusCode,bytes}));
  });req.end();
 });
}
test('V133 caps individual static reads and recovers after oversized asset',async t=>{
 const {root,send}=await fixture(t),path=join(root,'browser.html');
 await writeFile(path,Buffer.alloc(128*1024+1));
 assert.equal((await get(send,'/')).code,503);
 await writeFile(path,Buffer.alloc(128*1024));
 assert.deepEqual(await get(send,'/'),{code:200,bytes:128*1024});
 await writeFile(path,'');
 assert.deepEqual(await get(send,'/'),{code:200,bytes:0});
});
test('V133 disconnected suggestions receive abort signal', {timeout:5000}, async t=>{
 let started,aborted;
 const ready=new Promise(r=>started=r),done=new Promise(r=>aborted=r);
 const {send}=await fixture(t,{suggest:async(q,root,{signal})=>{
  started();
  await new Promise(resolve=>{
   if(signal.aborted){resolve();return}
   signal.addEventListener('abort',resolve,{once:true});
  });
  aborted(signal.aborted);return [];
 }});
 const req=send('/api/seyveo-web-index-suggestions','POST',{origin:'http://127.0.0.1:0','content-type':'application/json'});
 req.on('error',()=>{});
 req.end(JSON.stringify({message:'акус'}));
 await ready;req.destroy();
 assert.equal(await done,true);
});

test('V143 static gzip is negotiated with encoding-specific validators; API remains uncompressed',async t=>{
 const {root,send}=await fixture(t);
 const original=Buffer.from('<html>'+ 'SEYVEO Browser '.repeat(400)+'</html>');
 await writeFile(join(root,'browser.html'),original);
 function response(path='/',method='GET',headers={}){
  return new Promise((resolve,reject)=>{
   const req=send(path,method,headers);
   req.on('error',reject);req.on('response',res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));
    res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
   });req.end();
  });
 }
 const plain=await response();
 const zip=await response('/','GET',{'accept-encoding':'gzip'});
 assert.equal(plain.code,200);assert.deepEqual(plain.body,original);
 assert.equal(zip.code,200);assert.equal(zip.headers['content-encoding'],'gzip');
 assert.equal(zip.headers.vary,'Accept-Encoding');
 assert.deepEqual(gunzipSync(zip.body),original);
 assert.ok(zip.body.length<plain.body.length);
 assert.notEqual(zip.headers.etag,plain.headers.etag);
 const cached=await response('/','GET',{'accept-encoding':'gzip','if-none-match':zip.headers.etag});
 assert.equal(cached.code,304);assert.equal(cached.body.length,0);
 assert.equal(cached.headers.vary,'Accept-Encoding');
 const mismatch=await response('/','GET',{'accept-encoding':'gzip','if-none-match':plain.headers.etag});
 assert.equal(mismatch.code,200);
 const excluded=await response('/','GET',{'accept-encoding':'gzip;q=0, *;q=1'});
 assert.equal(excluded.headers['content-encoding'],undefined);assert.deepEqual(excluded.body,original);
 const head=await response('/','HEAD',{'accept-encoding':'gzip'});
 assert.equal(head.headers['content-length'],zip.headers['content-length']);assert.equal(head.body.length,0);
 const api=await response('/api/free-capabilities','GET',{'accept-encoding':'gzip'});
 assert.equal(api.headers['content-encoding'],undefined);
 assert.equal(api.headers['cache-control'],'no-store');
});

test('V144 lazy optional AI is not loaded by startup, capabilities or search',async t=>{
 let loads=0,answers=0;
 const ai={budget:{status:()=>({remaining:5,limit:5}),reserve:()=>({allowed:true,remaining:4,limit:5})},
 answer:createLazyAnswer(async()=>{loads++;return {answerFromWebIndex:async q=>{answers++;return {status:'draft',text:q,sources:[]}}}})};
 const {send}=await fixture(t,{ai,lookup:async()=>({status:'empty',results:[]})});
 function post(path){
  return new Promise((resolve,reject)=>{
   const req=send(path,'POST',{origin:'http://127.0.0.1:0','content-type':'application/json'});
   req.on('error',reject);req.on('response',res=>{
    let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);
    res.on('end',()=>resolve(JSON.parse(body)));
   });req.end(JSON.stringify({message:'test'}));
  });
 }
 assert.equal(loads,0);
 assert.equal((await get(send,'/api/free-capabilities')).code,200);
 assert.equal((await post('/api/seyveo-web-index-search')).status,'empty');
 assert.equal(loads,0);
 assert.equal((await post('/api/seyveo-web-index-answer')).text,'test');
 assert.equal((await post('/api/seyveo-web-index-answer')).text,'test');
 assert.equal(loads,1);assert.equal(answers,2);
});
test('V144 loader failure does not permanently poison the lazy wrapper',async()=>{
 let loads=0;
 const answer=createLazyAnswer(async()=>{
  if(++loads===1)throw Error('test failure');
  return {answerFromWebIndex:async value=>value};
 });
 await assert.rejects(answer('first'));
 assert.equal(await answer('second'),'second');
 assert.equal(loads,2);
});
