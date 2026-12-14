import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {request} from 'node:http';
import {dailyBudget} from '../free-ai-budget.mjs';
import {createFreeBrowserServer} from '../free-browser.mjs';

test('V126 persisted budget survives new instance and resets on next UTC day',()=>{
 const dir=mkdtempSync(join(tmpdir(),'seyveo-budget-'));
 try{
  const file=join(dir,'budget.json');
  let date=Date.parse('2026-12-14T12:00:00Z');
  const opts={file,limit:2,now:()=>date};
  const b=dailyBudget(opts);
  assert.equal(b.status().remaining,2);
  assert.equal(b.reserve().remaining,1);
  assert.equal(dailyBudget(opts).reserve().remaining,0);
  assert.equal(b.reserve().allowed,false);
  date+=86400000;
  assert.equal(b.status().remaining,2);
  assert.equal(b.reserve().remaining,1);
  date-=86400000;
  assert.throws(()=>b.reserve());
  date+=86400000;
  writeFileSync(file,'broken');
  assert.throws(()=>b.reserve());
 }finally{rmSync(dir,{recursive:true,force:true})}
});
test('V126 limit applies only to optional AI route; search keeps working',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'seyveo-free-ai-'));
 let calls=0,searches=0;
 const budget=dailyBudget({file:join(dir,'budget.json'),limit:2});
 const server=createFreeBrowserServer({lookup:async()=>{searches++;return {status:'empty',results:[]}},ai:{budget,answer:async()=>{calls++;return {status:'draft',text:'Answer [1]',sources:[]}}}});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 function send(path,method='POST',origin='http://127.0.0.1:8791'){
  return new Promise((ok,fail)=>{
   const req=request({hostname:'127.0.0.1',port:server.address().port,path,method,headers:{host:'127.0.0.1:8791',origin,'content-type':'application/json'}},res=>{
    const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>ok({status:res.statusCode,data:JSON.parse(Buffer.concat(chunks).toString('utf8'))}));
   });
   req.on('error',fail);req.end(method==='POST'?JSON.stringify({message:'SQLite'}):undefined);
  });
 }
 try{
  assert.equal((await send('/api/free-capabilities','GET')).data.budget.remaining,2);
  assert.equal((await send('/api/seyveo-web-index-answer','POST','https://outside.example')).status,403);
  assert.equal((await send('/api/seyveo-web-index-answer')).data.budget.remaining,1);
  assert.equal((await send('/api/seyveo-web-index-answer')).data.budget.remaining,0);
  const blocked=await send('/api/seyveo-web-index-answer');
  assert.equal(blocked.status,429);assert.equal(blocked.data.status,'limit');
  assert.equal((await send('/api/seyveo-web-index-search')).status,200);
  assert.equal(calls,2);assert.equal(searches,1);
 }finally{await new Promise(ok=>server.close(ok));rmSync(dir,{recursive:true,force:true})}
});
