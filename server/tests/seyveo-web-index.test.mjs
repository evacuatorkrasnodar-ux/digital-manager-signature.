import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebIndexSearch} from '../seyveo-web-index.mjs';

function fixture(){
 let time=1000,version=1,calls=0,wal=false,missing=false,fail=false,changeDuringRun=false;
 const search=createWebIndexSearch({
  now:()=>time,
  statFile:async path=>{
   if(path.endsWith('-wal')&&wal)return {};
   if(path.endsWith('-wal')||path.endsWith('-journal')||missing)throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:version,ctimeNs:version};
  },
  runProcess:async (_exe,args)=>{
   calls++;
   if(fail)throw Error('process failed');
   if(changeDuringRun)version++;
   return {stdout:JSON.stringify([{label:args.at(-1),url:'https://example.org/'+version}])};
  }
 });
 return {search,calls:()=>calls,advance:n=>time+=n,change:()=>version++,
  wal:v=>wal=v,missing:v=>missing=v,fail:v=>fail=v,changeDuringRun:v=>changeDuringRun=v};
}
test('repeat query reuses small cache, results are independent objects',async()=>{
 const f=fixture();
 const a=await f.search('акустика','root');
 a.results[0].label='modified';
 const b=await f.search('акустика','root');
 assert.equal(b.results[0].label,'акустика');
 assert.equal(f.calls(),1);
 f.advance(10000);
 await f.search('акустика','root');
 assert.equal(f.calls(),2);
});
test('index change and root change invalidate cached results',async()=>{
 const f=fixture();
 await f.search('q','root');
 f.change();
 assert.equal((await f.search('q','root')).results[0].url,'https://example.org/2');
 await f.search('q','other');
 assert.equal(f.calls(),3);
});
test('WAL activity bypasses cache and missing database is not hidden',async()=>{
 const f=fixture();
 await f.search('q','root');
 f.wal(true);
 await f.search('q','root');
 await f.search('q','root');
 assert.equal(f.calls(),3);
 f.wal(false);
 f.missing(true);
 assert.equal((await f.search('q','root')).status,'unconfigured');
 assert.equal(f.calls(),3);
});
test('failed process or concurrent import never populates cache',async()=>{
 const f=fixture();
 f.fail(true);
 assert.equal((await f.search('q','root')).status,'unavailable');
 f.fail(false);f.changeDuringRun(true);
 await f.search('q','root');
 await f.search('q','root');
 assert.equal(f.calls(),3);
 f.changeDuringRun(false);
 await f.search('q','root');await f.search('q','root');
 assert.equal(f.calls(),4);
});
test('cache eviction is bounded to sixteen entries and empty query starts no process',async()=>{
 const f=fixture();
 assert.equal((await f.search('  ','root')).status,'empty');
 for(let i=0;i<17;i++)await f.search('q'+i,'root');
 await f.search('q16','root');
 assert.equal(f.calls(),17);
 await f.search('q0','root');
 assert.equal(f.calls(),18);
});

test('V97 cache evicts by byte budget and skips oversized responses',async()=>{
 let calls=0;
 const search=createWebIndexSearch({
  statFile:async path=>{
   if(path.endsWith('-wal')||path.endsWith('-journal'))throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:1,ctimeNs:1};
  },
  now:()=>1000,
  runProcess:async (_exe,args)=>{
   calls++;
   const query=args.at(-1);
   return {stdout:JSON.stringify([{label:query,url:'https://example.org/',snippet:'x'.repeat(query==='large'?20000:14500)}])};
  }
 });
 for(let i=0;i<5;i++)await search('q'+i,'root');
 await search('q4','root');
 assert.equal(calls,5);
 await search('q0','root');
 assert.equal(calls,6);
 await search('large','root');
 await search('large','root');
 assert.equal(calls,8);
});

test('V99 bounds concurrent admissions before filesystem checks and releases slots',async()=>{
 let release;
 const gate=new Promise(resolve=>{release=resolve});
 let statCalls=0,processCalls=0;
 const search=createWebIndexSearch({
  statFile:async path=>{
   statCalls++;
   await gate;
   if(path.endsWith('-wal')||path.endsWith('-journal'))throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:1,ctimeNs:1};
  },
  runProcess:async()=>{processCalls++;return {stdout:'[]'}}
 });
 const pending=Array.from({length:4},(_,i)=>search('q'+i,'root'));
 assert.equal(statCalls,4);
 assert.equal((await search('overflow','root')).status,'busy');
 assert.equal(statCalls,4);
 release();
 await Promise.all(pending);
 assert.equal(processCalls,1);
 assert.equal((await search('after','root')).status,'empty');
 assert.equal(processCalls,2);
});

test('V100 treats option-like queries as positional data',async()=>{
 let args;
 const search=createWebIndexSearch({
  statFile:async path=>{
   if(path.endsWith('-wal')||path.endsWith('-journal'))throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:1,ctimeNs:1};
  },
  runProcess:async (_exe,argv)=>{args=argv;return {stdout:'[]'}}
 });
 assert.equal((await search('--limit','root')).status,'empty');
 assert.deepEqual(args.slice(-3),['search','--','--limit']);
});

test('V107 journal checks run concurrently and uncertain sidecar state bypasses cache',async()=>{
 let calls=0,sidecars=[],release,entered;
 let gate=new Promise(resolve=>{release=resolve});
 let bothStarted=new Promise(resolve=>{entered=resolve});
 let uncertain=false;
 const search=createWebIndexSearch({
  statFile:async path=>{
   if(path.endsWith('-wal')||path.endsWith('-journal')){
    sidecars.push(path);
    if(sidecars.length===2)entered();
    await gate;
    throw Object.assign(Error('sidecar'),{code:uncertain&&path.endsWith('-journal')?'EACCES':'ENOENT'});
   }
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:1,ctimeNs:1};
  },
  runProcess:async()=>{calls++;return {stdout:'[]'}}
 });
 const pending=search('q','root');
 try{
  // Both independent checks must start without waiting for either to finish.
  await Promise.race([bothStarted,pending.then(()=>{throw Error('checks did not overlap')}),
    new Promise((_,reject)=>{const t=setTimeout(()=>reject(Error('checks did not overlap')),1000);t.unref()})]);
  assert.equal(sidecars.length,2);
 }finally{release()}
 await pending;
 await search('q','root');
 assert.equal(calls,1);
 uncertain=true;
 await search('q','root');
 await search('q','root');
 assert.equal(calls,3);
});

test('V109 identical concurrent queries share one child process and independent results',async()=>{
 let release,started;
 const gate=new Promise(resolve=>{release=resolve});
 const ready=new Promise(resolve=>{started=resolve});
 let calls=0;
 const search=createWebIndexSearch({
  statFile:async path=>{
   if(path.endsWith('-wal')||path.endsWith('-journal'))throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:1,ctimeNs:1};
  },
  runProcess:async()=>{calls++;started();await gate;return {stdout:'[{"label":"original"}]'}}
 });
 const first=search('q','root');
 await ready;
 const same=search('q','root');
 const other=await search('different','root');
 assert.equal(other.status,'busy');
 release();
 const [a,b]=await Promise.all([first,same]);
 assert.equal(calls,1);
 assert.equal(a.status,'ok');
 assert.deepEqual(a,b);
 a.results[0].label='changed';
 assert.equal(b.results[0].label,'original');
});
test('V109 does not share results across index changes or uncertain journals',async()=>{
 let release,started;
 const gate=new Promise(resolve=>{release=resolve});
 const ready=new Promise(resolve=>{started=resolve});
 let version=1,wal=false,calls=0;
 const search=createWebIndexSearch({
  statFile:async path=>{
   if(path.endsWith('-wal')&&wal)return {};
   if(path.endsWith('-wal')||path.endsWith('-journal'))throw Object.assign(Error('missing'),{code:'ENOENT'});
   return {isFile:()=>true,dev:1,ino:1,size:4096,mtimeNs:version,ctimeNs:version};
  },
  runProcess:async()=>{calls++;started();await gate;return {stdout:'[]'}}
 });
 const first=search('q','root');
 await ready;
 const follower=search('q','root');
 assert.equal((await search('q','other')).status,'busy');
 version++;
 wal=true;
 assert.equal((await search('q','root')).status,'busy');
 release();
 assert.equal((await first).status,'empty');
 assert.equal((await follower).status,'busy');
 assert.equal(calls,1);
 wal=false;
 assert.equal((await search('q','root')).status,'empty');
 assert.equal(calls,2);
});
