// V152: one fresh Node process per synthetic scale; generator runs in Python.
import {createFreeBrowserServer} from './free-browser.mjs';
import {createLocalBrowserLookup} from './seyveo-local-browser-lookup.mjs';
import {createAdaptiveRunner} from './seyveo-adaptive-runner.mjs';
import {mkdir,copyFile,stat,statfs,readFile,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {request,Agent} from 'node:http';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';

const [rootArg,numberArg,python,sourceScript]=process.argv.slice(2);
const documents=Number(numberArg);
assert.ok([1000,10000,100000,1000000].includes(documents));
assert.ok(rootArg&&python&&sourceScript);
const root=resolve(rootArg),dir=join(root,'search-engine');
const script=join(dir,'index.py'),db=join(dir,'seyveo-index.sqlite'),source=join(root,'pages.jsonl');
const terms=['acoustics','music','calendar','weather','browser','headphones','radio','audio'];
const queries=[...terms,'acoustics sound','uniqueauditmarker','zzqauditnotfound'];
// V154: explicitly establish legacy baseline before adaptive comparison.
process.env.SEYVEO_SEARCH_RANK_MODE='legacy';
function run(args,timeout=30000){
 const t=performance.now();
 const result=spawnSync(python,args,{encoding:'utf8',timeout,maxBuffer:2*1024*1024,windowsHide:true,env:{...process.env,PYTHONIOENCODING:'utf-8'}});
 if(result.error||result.status!==0)throw Error(result.error?.message||result.stderr||'Python failed');
 return {stdout:result.stdout,ms:performance.now()-t};
}
function sample(values){
 const a=[...values].sort((a,b)=>a-b),p=x=>Math.round(a[Math.ceil(a.length*x)-1]*100)/100;
 return {n:a.length,p50Ms:p(.5),p95Ms:p(.95),maxMs:p(1)};
}
function memory(){const m=process.memoryUsage();return {rssBytes:m.rss,heapUsedBytes:m.heapUsed,externalBytes:m.external}}
async function rss(pid){
 if(process.platform==='win32'){
  const r=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','(Get-Process -Id '+pid+').WorkingSet64'],{encoding:'utf8',timeout:4000,windowsHide:true});
  if(r.status===0&&/^\d+$/.test(r.stdout.trim()))return Number(r.stdout.trim());
 }else if(process.platform==='linux'){
  try{const m=/^VmRSS:\s+(\d+) kB/m.exec(await readFile('/proc/'+pid+'/status','utf8'));if(m)return Number(m[1])*1024}catch{}
 }
 return null;
}
let engine,server,agent;
try{
 await mkdir(dir,{recursive:true});
 const space=await statfs(root,{bigint:true});
 const free=space.bavail*space.bsize;
 // Conservative allowance for JSONL, database and SQLite temporary files.
 if(free<BigInt(Math.max(128*1024*1024,documents*3500)))throw Error('Insufficient free disk space in temporary directory');
 await copyFile(sourceScript,script);
 const generate=[
  'import json,sys',
  'path,n=sys.argv[1],int(sys.argv[2])',
  'terms=json.loads(sys.argv[3])',
  'with open(path,"w",encoding="utf-8") as f:',
  '    for i in range(n):',
  '        term=terms[i%len(terms)]',
  '        rare=" uniqueauditmarker" if i==n-1 else ""',
  '        f.write(json.dumps(dict(url="https://example.org/doc/"+str(i),title=term+" document "+str(i)+rare,text=(term+" sound reference guide ")*20))+"\\n")'
 ].join('\n');
 const generation=run(['-c',generate,source,String(documents),JSON.stringify(terms)],180000);
 const sourceBytes=(await stat(source)).size;
 const build=run([script,'--db',db,'build',source],300000);
 await rm(source);
 const count=run(['-c','import sqlite3,sys; c=sqlite3.connect(sys.argv[1]); print(c.execute("SELECT COUNT(*) FROM pages").fetchone()[0]); c.close()',db]);
 assert.equal(Number(count.stdout.trim()),documents);
 const dbBytes=(await stat(db)).size;
 const expected=queries.map(q=>JSON.parse(run([script,'--db',db,'search','--',q]).stdout));
 assert.equal(expected.at(-1).length,0);assert.equal(expected.at(-2).length,1);
 assert.ok(expected.slice(0,8).every(rows=>rows.length===20));
 const runner=createAdaptiveRunner();
 engine=createLocalBrowserLookup({enabled:true,runner});
 assert.equal(await engine.prepare(),true);
 server=createFreeBrowserServer({root,port:0,lookup:engine.lookup});
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
 agent=new Agent({keepAlive:true,maxSockets:1});
 async function query(q,expect){
  const body=Buffer.from(JSON.stringify({message:q})),t=performance.now();
  const response=await new Promise((ok,fail)=>{
   const req=request({hostname:'127.0.0.1',port:server.address().port,path:'/api/seyveo-web-index-search',method:'POST',agent,
    headers:{host:'127.0.0.1:0',origin:'http://127.0.0.1:0','content-type':'application/json','content-length':body.length}},res=>{
    const chunks=[];let size=0;
    res.on('data',c=>{size+=c.length;if(size>1024*1024){res.destroy(Error('response limit'));return}chunks.push(c)});
    res.on('error',fail);res.on('end',()=>ok({status:res.statusCode,data:JSON.parse(Buffer.concat(chunks).toString('utf8'))}));
   });
   req.on('error',fail);req.setTimeout(15000,()=>req.destroy(Error('HTTP timeout')));req.end(body);
  });
  assert.equal(response.status,200);assert.equal(response.data.status,expect.length?'ok':'empty');assert.deepEqual(response.data.results,expect);
  return performance.now()-t;
 }
 const before=memory(),cpu=process.cpuUsage(),wall=performance.now(),timings=[],repeat=[];
 for(let i=0;i<queries.length;i++)timings.push(await query(queries[i],expected[i]));
 for(let i=0;i<16;i++)repeat.push(await query(queries.at(-2),expected.at(-2)));
 const after=memory(),nodeCPU=process.cpuUsage(cpu),wallMs=performance.now()-wall;
 const worker=runner.stats();assert.equal(worker.launches,1);assert.ok(worker.pid);
 const workerRss=await rss(worker.pid);
 // Verify idle exit, not an explicit kill.
 await new Promise(ok=>setTimeout(ok,11000));
 assert.equal(runner.stats().pid,null);
 const idleNode=memory();
 const result={documents,dbBytes,sourceBytes,generationMs:Math.round(generation.ms),buildMs:Math.round(build.ms),
  firstMs:timings[0],newQueriesAfterStart:sample(timings.slice(1)),queries:queries.map((q,i)=>({q,ms:timings[i],results:expected[i].length})),
  repeatRareQuery:sample(repeat),nodeBefore:before,nodeAfter:after,nodeAfterIdle:idleNode,pythonWorkingSetBytes:workerRss,
  combinedWorkingSetBytes:workerRss===null?null:after.rssBytes+workerRss,nodeCpuMicroseconds:nodeCPU,wallMs,
  resultParity:queries.length,workerReleased:true,isolatedNodeProcess:true,
  note:'Node CPU excludes Python; working sets are snapshots, not peaks. Synthetic documents; OS file cache may be warm.'};
 // V153: same database, same queries, separate lookup and worker for each trial.
 await engine.close();agent.destroy();await new Promise(ok=>server.close(ok));
 const trials=[];
 for(const mode of ['direct','legacy','direct','auto']){
  process.env.SEYVEO_SEARCH_RANK_MODE=mode;
  const chosen=run(['-c','import sys; sys.path.insert(0,sys.argv[1]); from index import rank_mode; print(rank_mode(sys.argv[2]))',dir,db]).stdout.trim();
  assert.equal(chosen,mode==='auto'?(dbBytes>=64*1024*1024?'direct':'legacy'):mode);
  const trialRunner=createAdaptiveRunner();
  engine=createLocalBrowserLookup({enabled:true,runner:trialRunner});
  assert.equal(await engine.prepare(),true);
  server=createFreeBrowserServer({root,port:0,lookup:engine.lookup});
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok)});
  agent=new Agent({keepAlive:true,maxSockets:1});
  const times=[];
  // Prime Python with a non-benchmark query before measuring all distinct queries.
  await query('zzqprimeonlynotfound',[]);
  for(let i=0;i<queries.length;i++)times.push(await query(queries[i],expected[i]));
  assert.equal(trialRunner.stats().launches,1);
  const processMemory=await rss(trialRunner.stats().pid);
  trials.push({mode,chosen,all:sample(times),commonSingleWord:sample(times.slice(0,8)),twoWordsMs:times[8],
    queries:queries.map((q,i)=>({q,ms:times[i]})),pythonWorkingSetBytes:processMemory,resultParity:queries.length});
  await engine.close();assert.equal(trialRunner.stats().pid,null);
  agent.destroy();await new Promise(ok=>server.close(ok));
 }
 delete process.env.SEYVEO_SEARCH_RANK_MODE;
 result.rankComparison={trials,autoThresholdBytes:64*1024*1024,note:'Alternating trials on same synthetic database; exact result parity asserted against legacy CLI, OS file cache may be warm.'};
 await writeFile(join(root,'scale-result.json'),JSON.stringify(result,null,2)+'\n');
}finally{
 await engine?.close();agent?.destroy();
 if(server?.listening)await new Promise(ok=>server.close(ok));
}
