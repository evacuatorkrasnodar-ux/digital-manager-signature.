// V146: explicit, local-only performance audit. Never reads the production index.
import {createFreeBrowserServer} from './free-browser.mjs';
import {createWebIndexSearch} from './seyveo-web-index.mjs';
import {createAdaptiveRunner} from './seyveo-adaptive-runner.mjs';
import {createLocalBrowserLookup} from './seyveo-local-browser-lookup.mjs';
import {mkdtemp, mkdir, copyFile, writeFile, appendFile, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {request, Agent} from 'node:http';
import {performance} from 'node:perf_hooks';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const reportPath=resolve(process.argv[2]||join(repo,'SEYVEO_Browser_V151_audit.json'));
const python=process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3');
const report={version:'V151',date:new Date().toISOString(),node:process.version,platform:process.platform,
 scope:'Synthetic local index, HTTP loopback; Node memory/CPU excludes Python child, GUI and graphics.',tests:[],metrics:{},errors:[]};
function run(label,exe,args,cwd=repo){
 console.log(label+' ...');
 const t=performance.now();
 const r=spawnSync(exe,args,{cwd,encoding:'utf8',timeout:120000,maxBuffer:2*1024*1024,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}});
 const row={label,ok:r.status===0&&!r.error,exit:r.status,ms:Math.round(performance.now()-t),output:(r.stdout||'').slice(-12000),stderr:(r.stderr||'').slice(-12000),error:r.error?.message||null};
 report.tests.push(row);console.log(row.ok?'PASS':'FAIL');return row.ok;
}
function sample(values){
 const sorted=[...values].sort((a,b)=>a-b);
 const percentile=p=>Math.round(sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]*100)/100;
 return {n:sorted.length,p50Ms:percentile(.5),p95Ms:percentile(.95),maxMs:percentile(1)};
}
function memory(){const m=process.memoryUsage();return {rssBytes:m.rss,heapUsedBytes:m.heapUsed,externalBytes:m.external}}
let root,server,agent,adaptive,integrated;
try{
 run('Node regression',process.execPath,['--test','server/free-browser-memory.test.mjs','server/tests/seyveo-web-index.test.mjs']);
 run('Python index regression',python,['-m','unittest','test_index.py'],join(repo,'search-engine'));
 root=await mkdtemp(join(tmpdir(),'seyveo-v146-'));
 await mkdir(join(root,'assets'));await mkdir(join(root,'search-engine'));
 for(const name of ['browser.html','assets/seyveo-browser-free.js','assets/seyveo-browser-free.css','search-engine/index.py','search-engine/suggestions.py']){
  await copyFile(join(repo,name),join(root,name));
 }
 const source=join(root,'pages.jsonl'),db=join(root,'search-engine','seyveo-index.sqlite');
 const terms=['acoustics','music','calendar','weather','browser','headphones','radio','audio'];
 const records=Array.from({length:1000},(_,i)=>JSON.stringify({url:'https://example.org/doc/'+i,title:terms[i%8]+' document '+i,text:(terms[i%8]+' sound reference guide ').repeat(20)}));
 await writeFile(source,records.join('\n')+'\n','utf8');
 if(!run('Synthetic index build',python,[join(root,'search-engine','index.py'),'--db',db,'build',source]))throw Error('Synthetic index could not be built');
 report.metrics.index={documents:1000,bytes:(await stat(db)).size};
 const start=performance.now();
 server=createFreeBrowserServer({root,port:0});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 report.metrics.serverCreateAndListenMs=performance.now()-start;
 agent=new Agent({keepAlive:true,maxSockets:1});
 function send(path,{body,headers={}}={}){
  return new Promise((ok,fail)=>{
   const data=body===undefined?null:Buffer.from(JSON.stringify(body));
   const req=request({hostname:'127.0.0.1',port:server.address().port,path,method:data?'POST':'GET',agent,headers:{host:'127.0.0.1:0',...(data?{origin:'http://127.0.0.1:0','content-type':'application/json','content-length':data.length}:{}),...headers}},res=>{
    const chunks=[];let size=0;
    res.on('data',c=>{size+=c.length;if(size>1024*1024){res.destroy(Error('response limit'));return}chunks.push(c)});
    res.on('error',fail);res.on('end',()=>ok({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}));
   });
   req.on('error',fail);req.setTimeout(15000,()=>req.destroy(Error('HTTP timeout')));req.end(data||undefined);
  });
 }
 console.log('HTTP and search benchmark ...');
 const sizes=[];
 for(const path of ['/','/assets/seyveo-browser-free.css','/assets/seyveo-browser-free.js']){
  const plain=await send(path),zip=await send(path,{headers:{'accept-encoding':'gzip'}});
  assert.equal(plain.status,200);assert.equal(zip.status,200);
  assert.deepEqual(zip.headers['content-encoding']==='gzip'?gunzipSync(zip.body):zip.body,plain.body);
  sizes.push({path,plainBytes:plain.body.length,transferredBodyBytes:zip.body.length,encoding:zip.headers['content-encoding']||'identity'});
 }
 report.metrics.staticAssets=sizes;
 const before=memory(),cpu=process.cpuUsage(),wall=performance.now();
 async function search(q){
  const t=performance.now(),res=await send('/api/seyveo-web-index-search',{body:{message:q}});
  assert.equal(res.status,200);const json=JSON.parse(res.body.toString('utf8'));
  assert.equal(json.status,'ok');assert.ok(json.results.length>0&&json.results.length<=20);
  return performance.now()-t;
 }
 const cold=[];for(const term of terms)cold.push(await search(term));
 const warm=[];for(let i=0;i<32;i++)warm.push(await search(terms.at(-1)));
 report.metrics.distinctFirstQueries=sample(cold);report.metrics.repeatLastQuery=sample(warm);
 report.metrics.nodeProcess={before,after:memory(),cpuMicroseconds:process.cpuUsage(cpu),wallMs:performance.now()-wall};
 report.tests.push({label:'HTTP benchmark assertions',ok:true});
 // V147: profile after the unchanged HTTP benchmark to avoid warming it.
 console.log('Python startup and search profiling ...');
 function timedPython(args,cwd=root){
  const t=performance.now();
  const result=spawnSync(python,args,{cwd,encoding:'utf8',timeout:15000,maxBuffer:512*1024,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}});
  const ms=performance.now()-t;
  if(result.error||result.status!==0)throw Error(result.error?.message||('Python profile failed: '+(result.stderr||'').slice(-1000)));
  return {ms,stdout:result.stdout};
 }
 const startup=[],cli=[],importOnly=[];
 for(const term of terms){
  startup.push(timedPython(['-c','pass']).ms);
  importOnly.push(timedPython(['-c','import index'],join(root,'search-engine')).ms);
  const out=timedPython([join(root,'search-engine','index.py'),'--db',db,'search','--',term]);
  assert.ok(JSON.parse(out.stdout).length>0);
  cli.push(out.ms);
 }
 const script=[
  'import json, sys, time',
  'from index import search',
  'db, *queries = sys.argv[1:]',
  'samples = []',
  'for q in queries:',
  '    t = time.perf_counter()',
  '    rows = search(db, q)',
  '    samples.append((time.perf_counter() - t) * 1000)',
  '    assert rows and len(rows) <= 20',
  'print(json.dumps(samples))'
 ].join('\n');
 const inside=JSON.parse(timedPython(['-c',script,db,...terms],join(root,'search-engine')).stdout);
 assert.equal(inside.length,terms.length);assert.ok(inside.every(x=>Number.isFinite(x)&&x>=0));
 report.metrics.pythonProfile={startupOnly:sample(startup),startupAndImport:sample(importOnly),standaloneSearchCLI:sample(cli),searchInsideStartedPython:sample(inside),note:'Separate measurements; differences between medians are approximate. OS file cache may already be warm.'};
 report.tests.push({label:'Python profiling assertions',ok:true});
 console.log('V148 adaptive search comparison ...');
 // Use the actual interpreter, not the Windows launcher, for reliable PID/exit tracking.
 const executable=timedPython(['-c','import sys; print(sys.executable)']).stdout.trim();
 assert.ok(executable);
 adaptive=createAdaptiveRunner({idleMs:10000});
 const candidate=createWebIndexSearch({runProcess:(_exe,args,opts)=>adaptive.run(executable,args,opts)});
 const original=createWebIndexSearch();
 const baseline=[];
 for(const term of terms)baseline.push(await original(term,root));
 agent.destroy();
 await new Promise(ok=>server.close(ok));
 server=createFreeBrowserServer({root,port:0,lookup:candidate});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 agent=new Agent({keepAlive:true,maxSockets:1});
 const candidateTimes=[];
 const beforeAdaptive=memory();
 for(let i=0;i<terms.length;i++){
  const t=performance.now(),res=await send('/api/seyveo-web-index-search',{body:{message:terms[i]}});
  candidateTimes.push(performance.now()-t);
  assert.equal(res.status,200);
  const {external,...actual}=JSON.parse(res.body.toString('utf8'));
  assert.deepEqual(actual,baseline[i]);
 }
 const worker=adaptive.stats();
 assert.equal(worker.launches,1);assert.ok(worker.active&&worker.pid);
 let workerRss=null;
 if(process.platform==='win32'){
  const mem=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+worker.pid+').WorkingSet64'],{encoding:'utf8',timeout:4000,windowsHide:true});
  if(mem.status===0&&/^\d+$/.test(mem.stdout.trim()))workerRss=Number(mem.stdout.trim());
 }else if(process.platform==='linux'){
  try{const {readFile}=await import('node:fs/promises');const m=/^VmRSS:\s+(\d+) kB/m.exec(await readFile('/proc/'+worker.pid+'/status','utf8'));if(m)workerRss=Number(m[1])*1024}catch{}
 }
 report.metrics.adaptive={coldFirstMs:Math.round(candidateTimes[0]*100)/100,
  newQueriesAfterStart:sample(candidateTimes.slice(1)),allNewQueries:sample(candidateTimes),
  workerLaunches:worker.launches,pythonWorkingSetBytes:workerRss,nodeBefore:beforeAdaptive,nodeAfter:memory(),
  resultParity:terms.length,notes:'Python working set is a point-in-time measurement, not peak. First query includes process startup.'};
 await new Promise(ok=>setTimeout(ok,11000));
 assert.equal(adaptive.stats().active,false);
 assert.equal(adaptive.stats().pid,null);
 const restart=await send('/api/seyveo-web-index-search',{body:{message:terms[0]}});
 assert.equal(restart.status,200);
 assert.equal(adaptive.stats().launches,2);
 report.metrics.adaptive.idleShutdownAndRestart=true;
 await adaptive.close();
 report.tests.push({label:'Adaptive worker parity, reuse and restart assertions',ok:true});
 console.log('V149 integrated lookup and fallback ...');
 agent.destroy();
 await new Promise(ok=>server.close(ok));
 const liveRunner=createAdaptiveRunner();
 integrated=createLocalBrowserLookup({enabled:true,runner:liveRunner});
 server=createFreeBrowserServer({root,port:0,lookup:integrated.lookup});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 agent=new Agent({keepAlive:true,maxSockets:1});
 const prepareStart=performance.now();
 assert.equal(await integrated.prepare(),true);
 const prepareMs=performance.now()-prepareStart;
 assert.equal(liveRunner.stats().launches,0);
 const integratedTimes=[];
 for(let i=0;i<terms.length;i++){
  const t=performance.now(),res=await send('/api/seyveo-web-index-search',{body:{message:terms[i]}});
  integratedTimes.push(performance.now()-t);
  assert.equal(res.status,200);
  const {external,...actual}=JSON.parse(res.body.toString('utf8'));
  assert.deepEqual(actual,baseline[i]);
 }
 assert.equal(liveRunner.stats().launches,1);
 const integratedWorker=liveRunner.stats();
 const integratedNode=memory();
 let integratedRss=null;
 if(process.platform==='win32'){
  const mem=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+integratedWorker.pid+').WorkingSet64'],{encoding:'utf8',timeout:4000,windowsHide:true});
  if(mem.status===0&&/^\d+$/.test(mem.stdout.trim()))integratedRss=Number(mem.stdout.trim());
 }else if(process.platform==='linux'){
  try{const {readFile}=await import('node:fs/promises');const m=/^VmRSS:\s+(\d+) kB/m.exec(await readFile('/proc/'+integratedWorker.pid+'/status','utf8'));if(m)integratedRss=Number(m[1])*1024}catch{}
 }
 await integrated.close();
 assert.equal(liveRunner.stats().pid,null);
 let stopped=false,attempts=0;
 const failing={run:async()=>{attempts++;throw Error('simulated worker failure')},close:async()=>{stopped=true},stats:()=>({})};
 const fallback=createLocalBrowserLookup({enabled:true,runner:failing});
 try{
  assert.deepEqual(await fallback.lookup(terms[0],root),baseline[0]);
  assert.ok(stopped);
  assert.deepEqual(await fallback.lookup(terms[1],root),baseline[1]);
  assert.equal(attempts,1);
 }finally{await fallback.close()}
 report.metrics.integrated={prepareMs:Math.round(prepareMs*100)/100,firstMs:Math.round(integratedTimes[0]*100)/100,newQueriesAfterStart:sample(integratedTimes.slice(1)),resultParity:terms.length,fallbackAndCooldown:true,pythonWorkingSetBytes:integratedRss,nodeAfter:integratedNode,combinedWorkingSetBytes:integratedRss===null?null:integratedRss+integratedNode.rssBytes,workerReleased:true,note:'Preparation is measured separately; firstMs is after preparation. Working set sum may double-count shared pages.'};
 report.tests.push({label:'V149 integrated HTTP parity and simulated failure fallback',ok:true});
 // V151: separate synthetic indexes. Bounded generation and no external network.
 report.metrics.scale=[];
 for(const documents of [10000,100000]){
  console.log('V151 scale: '+documents+' documents ...');
  agent.destroy();
  await new Promise(ok=>server.close(ok));
  const scaleRoot=join(root,'scale-'+documents);
  await mkdir(join(scaleRoot,'search-engine'),{recursive:true});
  const scriptPath=join(scaleRoot,'search-engine','index.py');
  await copyFile(join(root,'search-engine','index.py'),scriptPath);
  const scaleSource=join(scaleRoot,'pages.jsonl'),scaleDb=join(scaleRoot,'search-engine','seyveo-index.sqlite');
  await writeFile(scaleSource,'','utf8');
  for(let offset=0;offset<documents;offset+=1000){
   const lines=Array.from({length:Math.min(1000,documents-offset)},(_,j)=>{
    const i=offset+j,term=terms[i%terms.length],rare=i===documents-1?' uniqueauditmarker':'';
    return JSON.stringify({url:'https://example.org/doc/'+i,title:term+' document '+i+rare,text:(term+' sound reference guide ').repeat(20)});
   });
   await appendFile(scaleSource,lines.join('\n')+'\n','utf8');
  }
  const buildStart=performance.now();
  const buildResult=spawnSync(executable,[scriptPath,'--db',scaleDb,'build',scaleSource],{encoding:'utf8',timeout:240000,maxBuffer:512*1024,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}});
  if(buildResult.error||buildResult.status!==0)throw Error('Scale build failed: '+(buildResult.error?.message||buildResult.stderr||'unknown'));
  const buildMs=performance.now()-buildStart;
  const count=timedPython(['-c','import sqlite3,sys; from contextlib import closing; c=sqlite3.connect(sys.argv[1]); print(c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]); c.close()',scaleDb]).stdout.trim();
  assert.equal(Number(count),documents);
  const dbBytes=(await stat(scaleDb)).size;
  const queries=[...terms,'acoustics sound','uniqueauditmarker','zzqauditnotfound'];
  const expected=[];
  for(const q of queries){
   const result=timedPython([scriptPath,'--db',scaleDb,'search','--',q]);
   expected.push(JSON.parse(result.stdout));
  }
  assert.equal(expected.at(-1).length,0);
  assert.equal(expected.at(-2).length,1);
  const scaleRunner=createAdaptiveRunner();
  integrated=createLocalBrowserLookup({enabled:true,runner:scaleRunner});
  assert.equal(await integrated.prepare(),true);
  server=createFreeBrowserServer({root:scaleRoot,port:0,lookup:integrated.lookup});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  agent=new Agent({keepAlive:true,maxSockets:1});
  const timings=[],repeat=[];
  const nodeBefore=memory();
  async function scaleQuery(q,expect){
   const t=performance.now(),res=await send('/api/seyveo-web-index-search',{body:{message:q}});
   const elapsed=performance.now()-t;
   assert.equal(res.status,200);
   const payload=JSON.parse(res.body.toString('utf8'));
   assert.equal(payload.status,expect.length?'ok':'empty');assert.deepEqual(payload.results,expect);
   return elapsed;
  }
  for(let i=0;i<queries.length;i++)timings.push(await scaleQuery(queries[i],expected[i]));
  for(let i=0;i<16;i++)repeat.push(await scaleQuery(queries.at(-2),expected.at(-2)));
  const nodeAfter=memory(),worker=scaleRunner.stats();
  assert.equal(worker.launches,1);assert.ok(worker.pid);
  let rss=null;
  if(process.platform==='win32'){
   const mem=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+worker.pid+').WorkingSet64'],{encoding:'utf8',timeout:4000,windowsHide:true});
   if(mem.status===0&&/^\d+$/.test(mem.stdout.trim()))rss=Number(mem.stdout.trim());
  }else if(process.platform==='linux'){
   try{const {readFile}=await import('node:fs/promises');const m=/^VmRSS:\s+(\d+) kB/m.exec(await readFile('/proc/'+worker.pid+'/status','utf8'));if(m)rss=Number(m[1])*1024}catch{}
  }
  await integrated.close();assert.equal(scaleRunner.stats().pid,null);
  report.metrics.scale.push({documents,dbBytes,buildMs:Math.round(buildMs),firstMs:timings[0],
   newQueriesAfterStart:sample(timings.slice(1)),queries:queries.map((q,i)=>({q,ms:timings[i],results:expected[i].length})),
   repeatRareQuery:sample(repeat),nodeBefore,nodeAfter,pythonWorkingSetBytes:rss,
   combinedWorkingSetBytes:rss===null?null:nodeAfter.rssBytes+rss,resultParity:queries.length,workerReleased:true});
  await rm(scaleRoot,{recursive:true,force:true});
 }
 report.tests.push({label:'V151 scale parity, size, memory and release assertions',ok:true});
}catch(e){report.errors.push(String(e?.message||e));console.error(e)}
finally{
 await integrated?.close();
 await adaptive?.close();
 agent?.destroy();
 if(server?.listening)await new Promise(ok=>server.close(ok));
 if(root)await rm(root,{recursive:true,force:true}).catch(e=>report.errors.push(String(e)));
 report.ok=report.errors.length===0&&report.tests.length===8&&report.tests.every(t=>t.ok);
 await writeFile(reportPath,JSON.stringify(report,null,2)+'\n','utf8');
 console.log('Report: '+reportPath);process.exitCode=report.ok?0:1;
}
