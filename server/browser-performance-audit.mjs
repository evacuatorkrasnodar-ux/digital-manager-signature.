// V146: explicit, local-only performance audit. Never reads the production index.
import {createFreeBrowserServer} from './free-browser.mjs';
import {mkdtemp, mkdir, copyFile, writeFile, rm, stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {request, Agent} from 'node:http';
import {performance} from 'node:perf_hooks';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const repo=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const reportPath=resolve(process.argv[2]||join(repo,'SEYVEO_Browser_V147_audit.json'));
const python=process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3');
const report={version:'V147',date:new Date().toISOString(),node:process.version,platform:process.platform,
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
let root,server,agent;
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
}catch(e){report.errors.push(String(e?.message||e));console.error(e)}
finally{
 agent?.destroy();
 if(server?.listening)await new Promise(ok=>server.close(ok));
 if(root)await rm(root,{recursive:true,force:true}).catch(e=>report.errors.push(String(e)));
 report.ok=report.errors.length===0&&report.tests.length===5&&report.tests.every(t=>t.ok);
 await writeFile(reportPath,JSON.stringify(report,null,2)+'\n','utf8');
 console.log('Report: '+reportPath);process.exitCode=report.ok?0:1;
}
