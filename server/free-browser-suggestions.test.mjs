import test from 'node:test';
import assert from 'node:assert/strict';
import {createFreeBrowserServer} from './free-browser.mjs';
import {request} from 'node:http';

async function fixture(t,suggest){
 const server=createFreeBrowserServer({port:0,suggest,lookup:async()=>({status:'ok',results:[]})});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 const send=(path,body,origin='http://127.0.0.1:0')=>new Promise((resolve,reject)=>{
  const req=request({hostname:'127.0.0.1',port:server.address().port,path,method:'POST',
    headers:{host:'127.0.0.1:0',origin,'content-type':'application/json'}},res=>{
   let text='';res.on('data',x=>text+=x);res.on('end',()=>resolve({code:res.statusCode,data:JSON.parse(text)}));
  });
  req.on('error',reject);req.end(JSON.stringify({message:body}));
 });
 return send;
}
const path='/api/seyveo-web-index-suggestions';
test('suggestions remain local and invalid input never reaches lookup',async t=>{
 let calls=0;
 const send=await fixture(t,async q=>{calls++;assert.equal(q,'акус');return ['акустика']});
 const result=await send(path,'акус');
 assert.equal(result.code,200);
 assert.deepEqual(result.data,{status:'ok',suggestions:['акустика'],external:false});
 assert.equal((await send(path,'акус','https://foreign.example')).code,403);
 assert.deepEqual((await send(path,'http://example.org')).data.suggestions,[]);
 assert.equal(calls,1);
});
test('second suggestion request is rejected while first is active',async t=>{
 let started,release;
 const ready=new Promise(r=>started=r),gate=new Promise(r=>release=r);
 const send=await fixture(t,async()=>{started();await gate;return []});
 const first=send(path,'акус');
 await ready;
 try{
  assert.equal((await send(path,'музы')).code,429);
  assert.equal((await send('/api/seyveo-web-index-search','музыка')).code,200);
 }finally{release();await first}
});
