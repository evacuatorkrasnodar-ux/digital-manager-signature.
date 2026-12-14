import test from 'node:test';
import assert from 'node:assert/strict';
import {REQUIRED_MODEL,OLLAMA_LOCAL,installedModelNames,checkModelInventory,inspectPc,inspectRunningServer}
 from '../check-seyveo-pc.mjs';

test('local-only preflight endpoint is never a public or cloud address',()=>{
 assert.equal(OLLAMA_LOCAL,'http://127.0.0.1:11434/api/tags');
 assert.equal(REQUIRED_MODEL,'qwen3:4b-instruct');
});
test('inventory rejects malformed names and does not invent installed models',()=>{
 assert.deepEqual(installedModelNames(null),[]);
 assert.deepEqual(installedModelNames({models:[null,{name:' '},{name:'qwen3:4b-instruct'},{}]}),
  ['qwen3:4b-instruct']);
 assert.equal(checkModelInventory(['other-model']).ready,false);
 assert.equal(checkModelInventory([REQUIRED_MODEL]).ready,true);
});
test('successful probe is read-only GET and reports installed model',async()=>{
 const logs=[],requests=[];
 const result=await inspectPc({
  fetchFn:async (url,options)=>{
   requests.push({url,method:options.method,redirect:options.redirect});
   return {ok:true,json:async()=>({models:[{name:REQUIRED_MODEL}]})};
  },report:line=>logs.push(line)
 });
 assert.equal(result.ollamaOnline,true);
 assert.equal(result.modelReady,true);
 assert.deepEqual(requests,[{url:OLLAMA_LOCAL,method:'GET',redirect:'error'}]);
 assert.ok(logs.some(x=>x.includes('no external network')));
});
test('missing Ollama and missing model do not count as ready',async()=>{
 const silent=()=>{};
 const absent=await inspectPc({fetchFn:async()=>{throw Error('offline')},report:silent});
 assert.equal(absent.ollamaOnline,false);
 assert.equal(absent.modelReady,false);
 const missing=await inspectPc({fetchFn:async()=>({ok:true,json:async()=>({models:[]})}),report:silent});
 assert.equal(missing.ollamaOnline,true);
 assert.equal(missing.modelReady,false);
});

test('model registration after the display limit remains detectable',()=>{
 const names=installedModelNames({models:[...Array.from({length:35},(_,i)=>({name:'other:'+i})),{name:REQUIRED_MODEL}]});
 assert.equal(checkModelInventory(names).ready,true);
});
test('running server probe uses only localhost status and never starts anything',async()=>{
 const requests=[];
 const result=await inspectRunningServer({report:()=>{},fetchFn:async(url,options)=>{
  requests.push({url,method:options.method,redirect:options.redirect});
  return {ok:true,json:async()=>({model:REQUIRED_MODEL,online:true,cloud:false,core:{filesComplete:true,restartRequired:true},voice:{approvedReference:true}})};
 }});
 assert.deepEqual(result,{serverOnline:true,modelReady:true,voiceApproved:true,restartRequired:true,coreComplete:true});
 assert.deepEqual(requests,[{url:'http://127.0.0.1:8790/api/seyveo-status',method:'GET',redirect:'error'}]);
});
test('offline or unrelated server never reports readiness',async()=>{
 for(const fetchFn of [async()=>{throw Error('offline')},async()=>({ok:true,json:async()=>({online:true})})]){
  const result=await inspectRunningServer({fetchFn,report:()=>{}});
  assert.equal(result.serverOnline,false);assert.equal(result.voiceApproved,false);assert.equal(result.restartRequired,null);
 }
});
