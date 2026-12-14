import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createOrganizerStore} from '../live-organizer-sync.mjs';
const source=readFileSync(new URL('../../assets/seyveo-live-organizer-sync.js',import.meta.url),'utf8');
const data=(tasks=[])=>({tasks,calendar:[],trash:[]});
const row=(id,title=id)=>({id,title});
test('same revision with inconsistent base is rejected without changing server',()=>{
 const dir=mkdtempSync(join(tmpdir(),'seyveo-organizer-'));
 try{
  const store=createOrganizerStore(dir),first=store.handle({action:'sync',local:data([row('a')]),base:null});
  const result=store.handle({action:'sync',local:data(),base:{...first,data:data([row('a','forged')])}});
  assert.equal(result.conflicts[0].reason,'base-mismatch');
  const current=store.handle({action:'sync',local:first.data,base:first});
  assert.equal(current.revision,first.revision);assert.deepEqual(current.data,first.data);
 }finally{rmSync(dir,{recursive:true,force:true})}
});
async function browser(scenario){
 const initial=data([row('a')]),base={epoch:'one',revision:2,data:initial};
 const key='seyveo-personal-tasks-v1',baseKey='seyveo-organizer-sync-base-v1';
 const disk=new Map([[key,JSON.stringify(initial.tasks)],['seyveo-calendar-events-v1','[]'],['seyveo-personal-tasks-trash-v1','[]'],[baseKey,JSON.stringify(base)]]);
 const storage={getItem:k=>disk.get(k)??null,setItem:(k,v)=>disk.set(k,v),removeItem:k=>disk.delete(k)};
 let poll,resolveFetch,signal,requests=0;
 const window={addEventListener(){},dispatchEvent(){},setInterval:fn=>{poll=fn}};window.top=window.self=window;
 const document={hidden:false,querySelector:()=>null,getElementById:()=>null,addEventListener(){},body:{append(){}},createElement:()=>({setAttribute(){},style:{}})};
 const args={window,document,localStorage:storage,CustomEvent:class{},StorageEvent:class{},Event:class{},AbortController,setTimeout:()=>1,clearTimeout(){},fetch:(_url,opts)=>{requests++;signal=opts.signal;return new Promise(r=>resolveFetch=r)}};
 new Function(...Object.keys(args),source)(...Object.values(args));
 poll();assert.equal(requests,1);assert.equal(signal.aborted,false);
 let result={epoch:'one',revision:3,data:data([row('a'),row('b')]),conflicts:[]};
 if(scenario==='clear')disk.delete(key);
 if(scenario==='stale')result.revision=1;
 if(scenario==='epoch')result.epoch='two';
 if(scenario==='duplicate')result.data=data([row('a'),row('a')]);
 if(scenario==='same-revision')result.revision=2;
 if(scenario==='local-edit')disk.set(key,JSON.stringify([row('a','edited')]));
 resolveFetch({ok:true,json:async()=>result});
 for(let i=0;i<20;i++)await Promise.resolve();
 if(scenario==='success'||scenario==='local-edit'){
  assert.equal(window.SEYVEO_ORGANIZER_SYNC.state().status,'synced');
  assert.equal(JSON.parse(disk.get(baseKey)).revision,3);
  assert.deepEqual(JSON.parse(disk.get(key)),[scenario==='local-edit'?row('a','edited'):row('a'),row('b')]);
 }else{
  assert.equal(disk.get(baseKey),JSON.stringify(base));
  assert.equal(disk.get(key),scenario==='clear'?undefined:JSON.stringify(initial.tasks));
 }
}
for(const scenario of ['success','local-edit','clear','stale','epoch','duplicate','same-revision'])test('browser sync '+scenario,()=>browser(scenario));
