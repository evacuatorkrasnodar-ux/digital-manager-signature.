// V108: real server-module latency, including Python startup and SQLite.
 // No HTTP listener, external network, persistent database or third-party packages.
import {mkdtemp,mkdir,copyFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {createWebIndexSearch} from '../server/seyveo-web-index.mjs';
const exec=promisify(execFile);
const python=process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3');
const pages=Number(process.argv[2]||10000),repeats=Number(process.argv[3]||20);
if(!Number.isInteger(pages)||pages<100||pages>50000||!Number.isInteger(repeats)||repeats<1||repeats>100)throw Error('pages: 100..50000, repeats: 1..100');
const root=await mkdtemp(join(tmpdir(),'seyveo-server-bench-'));
const round=n=>Number(n.toFixed(3));
function summary(samples){
 const sorted=[...samples].sort((a,b)=>a-b);
 const percentile=p=>round(sorted[Math.ceil(sorted.length*p)-1]);
 return {samples:sorted.length,p50_ms:percentile(.5),p95_ms:percentile(.95),max_ms:percentile(1)};
}
try{
 const folder=join(root,'search-engine');
 await mkdir(folder);
 const script=join(folder,'index.py'),db=join(folder,'seyveo-index.sqlite'),source=join(folder,'synthetic.jsonl');
 await copyFile(new URL('./index.py',import.meta.url),script);
 const topics=['акустика','музыка','браузер','календарь','радио','наушники','документы','поиск'];
 // Stream in bounded batches to avoid a giant in-memory fixture.
 await writeFile(source,'',{flag:'wx'});
 for(let start=0;start<pages;start+=1000){
  const batch=[];
  for(let i=start;i<Math.min(pages,start+1000);i++){
   const topic=topics[i%topics.length];
   batch.push(JSON.stringify({url:'https://example.invalid/'+i,title:topic+' doc'+String(i).padStart(6,'0'),text:('Настройка и полезные материалы '+topic+' ').repeat(20),fetched_at:1700000000}));
  }
  await writeFile(source,batch.join('\n')+'\n',{flag:'a'});
 }
 await exec(python,[script,'--db',db,'build',source],{timeout:60000,windowsHide:true});
 const queries={unique:'doc000000',common:'акустика',missing:'zznomatch987654321',partial:'акустика zznomatch987654321'};
 let launches=0;
 const runProcess=async(...args)=>{launches++;return exec(...args)};
 const results={};
 for(const [name,q] of Object.entries(queries)){
  const cold=[],warm=[];
  let expected;
  for(let i=0;i<repeats;i++){
   // New cache instance: no application cache, but OS file cache may be warm.
   const search=createWebIndexSearch({runProcess});
   const before=launches;
   const start=performance.now();
   const first=await search(q,root);
   cold.push(performance.now()-start);
   assert.equal(first.status,name==='missing'?'empty':'ok');
   assert.equal(launches,before+1);
   if(name==='unique')assert.equal(first.results[0]?.url,'https://example.invalid/0');
   if(name==='partial')assert.ok(first.results.every(r=>r.partial===true));
   if(expected)assert.deepEqual(first,expected);else expected=first;
   const again=performance.now();
   const second=await search(q,root);
   warm.push(performance.now()-again);
   assert.deepEqual(second,first);
   assert.equal(launches,before+1,'repeat must not launch Python');
  }
  results[name]={uncached:summary(cold),cached:summary(warm),result_count:expected.results.length};
 }
 console.log(JSON.stringify({schema:1,pages,repeats,node:process.version,platform:process.platform,python_launches:launches,results,notes:['Actual createWebIndexSearch module, real filesystem and Python child processes.','Uncached refers to application cache only; operating system cache may be warm.','Excludes HTTP, network, browser rendering and user input.','Synthetic documents; not live web performance.']},null,2));
}finally{await rm(root,{recursive:true,force:true})}
