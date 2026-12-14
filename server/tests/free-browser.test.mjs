import test from 'node:test';
import assert from 'node:assert/strict';
import {request} from 'node:http';
import {createFreeBrowserServer} from '../free-browser.mjs';

test('V125 independent free search server only exposes public shell and search',async()=>{
 let calls=0;
 const server=createFreeBrowserServer({lookup:async(q)=>{calls++;assert.equal(q,'SQLite');return {status:'empty',results:[]}}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 const port=server.address().port;
 function send(path,method='GET',data,origin='http://127.0.0.1:8791'){
  return new Promise((ok,fail)=>{
   const req=request({hostname:'127.0.0.1',port,path,method,headers:{host:'127.0.0.1:8791',origin,'content-type':'application/json'}},res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>ok({status:res.statusCode,body:Buffer.concat(chunks).toString('utf8')}));
   });
   req.on('error',fail);req.end(data===undefined?undefined:JSON.stringify(data));
  });
 }
 try{
  const home=await send('/');
  assert.equal(home.status,200);assert.match(home.body,/SEYVEO Browser/);
  const search=await send('/api/seyveo-web-index-search','POST',{message:'SQLite'});
  assert.equal(search.status,200);assert.equal(JSON.parse(search.body).status,'empty');
  for(const path of ['/api/seyveo-web-index-answer','/api/seyveo-stream','/api/seyveo-ask','/api/seyveo-status','/index.html','/server/brain.mjs']){
   assert.equal((await send(path,path.startsWith('/api/')?'POST':'GET',{message:'SQLite'})).status,404);
  }
  assert.equal((await send('/api/seyveo-web-index-search','POST',{message:'SQLite'},'https://other.example')).status,403);
  assert.equal((await send('/api/seyveo-web-index-search','POST',{message:'x'.repeat(401)})).status,400);
  assert.equal(calls,1);
 }finally{await new Promise(ok=>server.close(ok))}
});
