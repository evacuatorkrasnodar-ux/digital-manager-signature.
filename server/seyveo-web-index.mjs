import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {stat} from 'node:fs/promises';
import {join} from 'node:path';
const run=promisify(execFile);

// Small, short-lived, in-memory cache. Never persisted; one unref'ed expiry timer.
// Bypass caching during SQLite WAL/journal activity or uncertain file metadata.
export function createWebIndexSearch({runProcess=run,statFile=stat,now=Date.now,schedule=setTimeout,cancel=clearTimeout}={}){
 let active=null;
 // V99: bound concurrent admissions before any filesystem work.
 // One Python worker remains the hard limit; identical requests may share it.
 let admitted=0;
 const MAX_ADMITTED=4;
 let cache=new Map();
 let lastSignature=null;
 // V97: bound retained serialized data, not just entry count.
 const TTL=10000,MAX=16,MAX_BYTES=128*1024,MAX_ENTRY=32*1024;
 let cacheBytes=0,expiryTimer=null;
 function stopExpiry(){if(expiryTimer!==null){cancel(expiryTimer);expiryTimer=null}}
 function prune(time){
  for(const [key,value] of cache)if(time<value.at||time-value.at>=TTL)drop(key);
 }
 function armExpiry(){
  stopExpiry();
  if(!cache.size)return;
  const time=now();
  const next=Math.min(...Array.from(cache.values(),entry=>entry.at+TTL));
  expiryTimer=schedule(()=>{expiryTimer=null;prune(now());armExpiry()},Math.max(1,Math.min(TTL,next-time)));
  expiryTimer?.unref?.();
 }
 function drop(key){
  const entry=cache.get(key);
  if(entry){cacheBytes-=entry.bytes;cache.delete(key)}
 }
 function clear(){cache.clear();cacheBytes=0;stopExpiry()}
 function put(key,result){
  const json=JSON.stringify(result);
  // Conservative estimate for UTF-16 string storage plus entry overhead.
  const bytes=2*(json.length+key.length)+128;
  if(bytes>MAX_ENTRY)return;
  drop(key);
  while(cache.size>=MAX||cacheBytes+bytes>MAX_BYTES)drop(cache.keys().next().value);
  cache.set(key,{at:now(),json,bytes});
  cacheBytes+=bytes;
  armExpiry();
 }
 async function signature(db){
  const meta=await statFile(db,{bigint:true});
  if(!meta.isFile())throw Error('not-a-file');
  // V107: independent sidecar checks overlap instead of waiting serially.
  // Cache is still bypassed on activity or any uncertain filesystem result.
  const sidecars=await Promise.all(['-wal','-journal'].map(async suffix=>{
   try{await statFile(db+suffix);return false}
   catch(e){return e.code==='ENOENT'}
  }));
  if(!sidecars.every(Boolean))return null;
  return [db,meta.dev,meta.ino,meta.size,meta.mtimeNs,meta.ctimeNs].join(':');
 }
 async function execute(q,root){
  const db=join(root,'search-engine','seyveo-index.sqlite');
  let before;
  try{before=await signature(db)}catch(e){
   clear();lastSignature=null;
   return {status:e.code==='ENOENT'?'unconfigured':'unavailable',results:[]};
  }
  if(before===null||before!==lastSignature){clear();lastSignature=before}
  const time=now(),size=cache.size;
  prune(time);
  if(cache.size!==size)armExpiry();
  const hit=cache.get(q);
  if(before!==null&&hit){
   cache.delete(q);cache.set(q,hit);
   return JSON.parse(hit.json);
  }
  // V109: only identical requests against the same verified index may
  // share an in-flight result. Distinct queries remain fail-fast.
  if(active){
   if(before===null||active.signature!==before||active.query!==q)return {status:'busy',results:[]};
   // V139: mark shared ownership before yielding; every shared caller gets a copy.
   active.shared=true;
   const shared=await active.done;
   if(!shared.stable)return {status:'busy',results:[]};
   try{
    if(await signature(db)!==before)return {status:'busy',results:[]};
   }catch{return {status:'busy',results:[]}}
   return structuredClone(shared.result);
  }
  const task={query:q,signature:before,done:null,shared:false};
  active=task;
  task.done=(async()=>{
   try{
   const {stdout}=await runProcess(process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3'),[join(root,'search-engine','index.py'),'--db',db,'search','--',q],{timeout:5000,maxBuffer:256*1024,windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
    const results=JSON.parse(stdout);
    if(!Array.isArray(results))throw Error('invalid results');
    const result={status:results.length?'ok':'empty',results};
    let after=null;
    try{after=await signature(db)}catch{}
    const stable=before!==null&&before===after&&lastSignature===before;
    if(stable)put(q,result);
    return {result,stable};
   }catch{return {result:{status:'unavailable',results:[]},stable:false}}
  })();
  try{
   const {result}=await task.done;
   // A lone caller owns the object; the cache holds separate serialized bytes.
   // No await between ownership check and clearing active in finally.
   return task.shared?structuredClone(result):result;
  }
  finally{if(active===task)active=null}
 }
 return async function searchWebIndex(query,root){
  const q=String(query??'').trim().slice(0,400);
  if(!q)return {status:'empty',results:[]};
  if(admitted>=MAX_ADMITTED)return {status:'busy',results:[]};
  admitted++;
  try{return await execute(q,root)}
  finally{admitted--}
 };
}
export const searchWebIndex=createWebIndexSearch();
