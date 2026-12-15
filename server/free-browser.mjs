// Independent FREE search server. Optional local AI pilot is loaded only on explicit opt-in.
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {gzip} from 'node:zlib';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {open,realpath} from 'node:fs/promises';
import {resolve,dirname,join,isAbsolute} from 'node:path';
import {createAdaptiveRunner} from './seyveo-adaptive-runner.mjs';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {searchWebIndex} from './seyveo-web-index.mjs';
const run=promisify(execFile);
const gzipAsset=promisify(gzip);
// V144: optional AI code is loaded only when an explicit answer is requested.
export function createLazyAnswer(load=()=>import('./seyveo-index-answer.mjs')){
 let modulePromise=null;
 return async function answer(...args){
  if(!modulePromise){
   modulePromise=Promise.resolve().then(load).then(module=>{
    if(typeof module.answerFromWebIndex!=='function')throw Error('invalid-answer-module');
    return module.answerFromWebIndex;
   }).catch(error=>{modulePromise=null;throw error});
  }
  const respond=await modulePromise;
  return respond(...args);
 };
}
// V143: compress only public static assets; never private search/AI replies.
export function acceptsGzip(header){
 let explicit=null,wildcard=null;
 for(const field of String(header||'').split(',')){
  const [name,...params]=field.trim().toLowerCase().split(';');
  if(name.trim()!=='gzip'&&name.trim()!=='*')continue;
  let q=1;
  for(const param of params){
   const m=/^\s*q\s*=\s*(.*?)\s*$/.exec(param);
   if(m)q=/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(m[1])?Number(m[1]):0;
  }
  if(name.trim()==='gzip')explicit=explicit===null?q:Math.min(explicit,q);
  else wildcard=wildcard===null?q:Math.min(wildcard,q);
 }
 return (explicit??wildcard??0)>0;
}
async function lookupSuggestions(query,root,{signal}={}){
 const {stdout}=await run(process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3'),
  [join(root,'search-engine','suggestions.py'),join(root,'search-engine','seyveo-index.sqlite'),query],
  {signal,timeout:1500,maxBuffer:16384,windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
 const rows=JSON.parse(stdout);
 return Array.isArray(rows)?rows.filter(x=>typeof x==='string'&&x.length<=160).slice(0,5):[];
}
async function lookupArchive(query,root){
 const {stdout}=await run(process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3'),
  [join(root,'search-engine','archive_browser_search.py'),query],
  {timeout:5000,maxBuffer:65536,windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
 const result=JSON.parse(stdout);
 if(!['ok','empty','unconfigured','unavailable'].includes(result.status)||!Array.isArray(result.results)||result.results.length>20)throw Error('invalid archive result');
 return result;
}
// V219: private, lazy archive worker, independent from regular search and AI.
export function createArchiveLookup({enabled=process.env.SEYVEO_ARCHIVE_RESIDENT!=='0',
 runner=createAdaptiveRunner({archive:true,idleMs:30000}),runProcess=run}={}){
 let executable=null,closed=false, resolving=null, shutdown=null;
 const options={windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}};
 async function interpreter(){
  if(executable)return executable;
  if(resolving)return resolving;
  const exe=process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3');
  resolving=(async()=>{
   if(isAbsolute(exe))return exe;
   const {stdout}=await runProcess(exe,['-c','import sys; print(sys.executable)'],{...options,timeout:1500,maxBuffer:8192});
   const path=stdout.trim();
   if(!isAbsolute(path)||/[\r\n\0]/.test(path))throw Error('invalid archive interpreter');
   return path;
  })();
  try{executable=await resolving;return executable}finally{resolving=null}
 }
 async function lookup(query,root){
  if(closed)throw Error('archive closed');
  if(!enabled)return lookupArchive(query,root);
  if(shutdown)throw Error('archive worker stopping');
  const started=Date.now();
  try{
   const exe=await interpreter();
   const remaining=5000-(Date.now()-started);
   if(closed||remaining<=0)throw Error('archive unavailable');
   const {stdout}=await runner.run(exe,[join(root,'search-engine','archive_browser_search.py'),query],{...options,timeout:remaining});
   return JSON.parse(stdout);
  }catch(error){
   // No overlapping retries or long duplicate searches on timeout.
   if(!shutdown){
    shutdown=Promise.resolve().then(()=>runner.close()).then(()=>{shutdown=null},()=>{});
   }
   throw error;
  }
 }
 return {lookup,close:async()=>{closed=true;await runner.close()},stats:runner.stats};
}
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const files=new Map([['/',['browser.html','text/html']],['/browser.html',['browser.html','text/html']],['/assets/seyveo-browser-free.css',['assets/seyveo-browser-free.css','text/css']],['/assets/seyveo-browser-free.js',['assets/seyveo-browser-free.js','text/javascript']]]);
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
export function createFreeBrowserServer({root=ROOT,lookup=searchWebIndex,suggest=lookupSuggestions,port=8791,ai=null,archive=null}={}){
 const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
 let pending=0,aiBusy=false,suggestionBusy=false,archiveBusy=false,staticPending=0;
 const MAX_STATIC_BYTES=128*1024,MAX_STATIC_PENDING=4;
 function json(res,status,data){res.writeHead(status,{...headers,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
 const server=createServer(async(req,res)=>{
  const host=req.headers.host,origin='http://'+host;
  if(!hosts.has(host)||req.headers.origin&&req.headers.origin!==origin){json(res,403,{status:'forbidden'});return}
  let path;
  try{path=new URL(req.url,origin).pathname}catch{json(res,400,{status:'invalid'});return}
  if((req.method==='GET'||req.method==='HEAD')&&files.has(path)){
   if(staticPending>=MAX_STATIC_PENDING){json(res,429,{status:'busy'});return}
   staticPending++;
   let handle;
   try{
    const [name,mime]=files.get(path),base=await realpath(root),file=join(base,name);
    if(await realpath(file)!==file)throw Error('unexpected path');
    handle=await open(file,'r');
    const info=await handle.stat();
    if(!info.isFile()||info.size>MAX_STATIC_BYTES){json(res,503,{status:'unavailable'});return}
    // Fixed upper bound even if an asset grows during a concurrent update.
    const buffer=Buffer.alloc(info.size+1);
    let offset=0;
    while(offset<buffer.length){const {bytesRead}=await handle.read(buffer,offset,buffer.length-offset,offset);if(!bytesRead)break;offset+=bytesRead}
    if(offset!==info.size){json(res,503,{status:'unavailable'});return}
    const data=buffer.subarray(0,offset);
    // V132: validate actual file bytes, never reuse stale assets or cache API replies.
    const compressed=data.length>=2048&&acceptsGzip(req.headers['accept-encoding']);
    // Separate validators per encoding. A weak gzip tag stays valid across zlib versions.
    const tag='"'+createHash('sha256').update(data).digest('hex')+(compressed?'-gzip':'')+'"';
    const etag=compressed?'W/'+tag:tag;
    const assetHeaders={...headers,'cache-control':'private, no-cache',etag,vary:'Accept-Encoding','content-type':mime+'; charset=utf-8'};
    if(compressed)assetHeaders['content-encoding']='gzip';
    const tags=String(req.headers['if-none-match']||'').split(',').map(x=>x.trim().replace(/^W\//,''));
    if(tags.includes('*')||tags.includes(tag)){res.writeHead(304,assetHeaders);res.end();return}
    // Cheap asynchronous compression, within the existing static admission/size bounds.
    const body=compressed?await gzipAsset(data,{level:1}):data;
    if(res.destroyed)return;
    res.writeHead(200,{...assetHeaders,'content-length':body.length});
    res.end(req.method==='HEAD'?undefined:body);
   }catch{if(!res.headersSent&&!res.destroyed)json(res,404,{status:'not-found'})}
   finally{try{await handle?.close()}catch{}finally{staticPending--}}
   return;
  }
  if(req.method==='GET'&&path==='/api/free-capabilities'){
   try{json(res,200,{ai:!!ai,budget:ai?ai.budget.status():null,suggestions:true,archive:!!archive})}
   catch{json(res,200,{ai:false,budget:null})}
   return;
  }
  const wantsAI=path==='/api/seyveo-web-index-answer'&&!!ai;
  const wantsSuggestions=path==='/api/seyveo-web-index-suggestions';
  const wantsArchive=path==='/api/seyveo-archive-search'&&!!archive;
  if(req.method!=='POST'||(path!=='/api/seyveo-web-index-search'&&!wantsAI&&!wantsSuggestions&&!wantsArchive)){json(res,404,{status:'not-found'});return}
  if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'){json(res,403,{status:'forbidden'});return}
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||''))){json(res,415,{status:'invalid'});return}
  if(wantsSuggestions&&(suggestionBusy||pending>0)){json(res,429,{status:'busy',suggestions:[]});req.resume();return}
  if(archiveBusy||(wantsArchive&&pending>0)||pending>=4){json(res,429,{status:'busy',results:[]});req.resume();return}
  pending++;
  if(wantsSuggestions)suggestionBusy=true;
  if(wantsArchive)archiveBusy=true;
  try{
   let size=0;const chunks=[];
   for await(const chunk of req){size+=chunk.length;if(size>4096){json(res,413,{status:'invalid'});return}chunks.push(chunk)}
   let data;
   try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{json(res,400,{status:'invalid'});return}
   if(!data||typeof data.message!=='string'||!data.message.trim()||data.message.length>400){json(res,400,{status:'invalid'});return}
   if(wantsSuggestions){
    const q=data.message.trim();
    if(q.length>120||! /^[a-zа-яё]+(?: [a-zа-яё]+){0,3}$/i.test(q)){json(res,200,{status:'empty',suggestions:[],external:false});return}
    const controller=new AbortController();
    const cancel=()=>{if(!res.writableEnded)controller.abort()};
    res.once('close',cancel);
    try{
     if(res.destroyed)controller.abort();
     const rows=await suggest(q,root,{signal:controller.signal});
     if(!controller.signal.aborted&&!res.destroyed)json(res,200,{status:'ok',suggestions:rows,external:false});
    }finally{res.removeListener('close',cancel)}
    return;
   }
   if(wantsAI){
    if(aiBusy){json(res,429,{status:'busy',sources:[]});return}
    aiBusy=true;
    try{
     const budget=ai.budget.reserve();
     if(!budget.allowed){json(res,429,{status:'limit',budget,sources:[]});return}
     const result=await ai.answer(data.message.trim(),root);
     json(res,result.status==='busy'?429:result.status==='unavailable'?503:200,{...result,budget,external:false});
    }catch{json(res,503,{status:'unavailable',sources:[]})}
    finally{aiBusy=false}
    return;
   }
   const result=await (wantsArchive?archive:lookup)(data.message.trim(),root);
   json(res,result.status==='busy'?429:result.status==='unavailable'?503:200,{...result,external:false});
  }catch{if(!res.headersSent&&!res.destroyed)json(res,503,{status:'unavailable',results:[]})}
  finally{pending--;if(wantsSuggestions)suggestionBusy=false;if(wantsArchive)archiveBusy=false}
 });
 server.requestTimeout=15000;
 server.headersTimeout=10000;
 return server;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 let ai=null;
 if(process.env.SEYVEO_FREE_AI_PILOT==='1'){
  // Loopback only. Public identities, payment and global cost caps are not implemented.
  const {dailyBudget}=await import('./free-ai-budget.mjs');
  process.env.SEYVEO_ENABLE_LOCAL='1';
  process.env.SEYVEO_ENABLE_CLOUD='0';
  ai={budget:dailyBudget({file:join(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),'SEYVEO','free-ai','budget.json'),limit:5}),answer:createLazyAnswer()};
 }
 // V149: only the standalone local browser uses the adaptive search runner.
 const {createLocalBrowserLookup}=await import('./seyveo-local-browser-lookup.mjs');
 const engine=createLocalBrowserLookup();
 const archiveEngine=process.env.SEYVEO_ARCHIVE_SEARCH==='1'?createArchiveLookup():null;
 const server=createFreeBrowserServer({ai,lookup:engine.lookup,archive:archiveEngine?.lookup||null});
 server.once('close',()=>{void engine.close();void archiveEngine?.close()});
 server.listen(8791,'127.0.0.1',()=>{console.log('SEYVEO Browser Free: http://127.0.0.1:8791/');void engine.prepare()});
}
