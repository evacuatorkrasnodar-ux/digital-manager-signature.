// V148 opt-in adaptive subprocess. No listener, no query persistence.
import {spawn} from 'node:child_process';
const MAX=256*1024;
export function createAdaptiveRunner({spawnChild=spawn,idleMs=10000}={}){
 let worker=null,launches=0;
 function stop(w,force=false){
  clearTimeout(w.idle);w.idle=null;w.ending=true;
  if(w.pending){const p=w.pending;w.pending=null;clearTimeout(p.timer);p.reject(Error('search worker stopped'))}
  if(force){if(!w.killed){w.killed=true;w.child.kill()}}
  else if(!w.stopTimer){
   w.stopTimer=setTimeout(()=>stop(w,true),500);w.stopTimer.unref?.();
   if(!w.child.stdin.destroyed)w.child.stdin.end();
  }
  return w.closed;
 }
 function arm(w){
  clearTimeout(w.idle);
  w.idle=setTimeout(()=>{if(worker===w&&!w.pending)stop(w)},idleMs);
  w.idle.unref?.();
 }
 function start(exe,script,db,options){
  const child=spawnChild(exe,[script,'--db',db,'serve'],{windowsHide:true,env:options.env,stdio:['pipe','pipe','ignore']});
  let closed;
  const w={child,exe,script,db,pending:null,idle:null,ending:false,killed:false,stopTimer:null,closed:new Promise(r=>closed=r)};
  worker=w;launches++;
  child.once('close',()=>{
   clearTimeout(w.idle);clearTimeout(w.stopTimer);
   if(w.pending){const p=w.pending;w.pending=null;clearTimeout(p.timer);p.reject(Error('search worker exited'))}
   if(worker===w)worker=null;
   closed();
  });
  child.on('error',()=>stop(w,true));
  child.stdin.on('error',()=>stop(w,true));
  child.stdout.on('error',()=>stop(w,true));
  child.stdout.on('data',chunk=>{
   if(w.ending)return;
   const p=w.pending;
   if(!p||p.bytes+chunk.length>MAX+1){stop(w,true);return}
   p.chunks.push(chunk);p.bytes+=chunk.length;
   const end=chunk.indexOf(10);
   if(end<0)return;
   if(end!==chunk.length-1){stop(w,true);return}
   const stdout=Buffer.concat(p.chunks,p.bytes).subarray(0,p.bytes-1).toString('utf8');
   try{if(!Array.isArray(JSON.parse(stdout)))throw Error('invalid response')}catch{stop(w,true);return}
   w.pending=null;clearTimeout(p.timer);arm(w);p.resolve({stdout});
  });
  return w;
 }
 async function run(exe,args,options={}){
  const [script,flag,db,command,separator,q]=args;
  if(args.length!==6||flag!=='--db'||command!=='search'||separator!=='--'||typeof q!=='string'||q.length>400||!q.trim())throw Error('invalid worker request');
  if(worker?.pending)throw Error('worker busy');
  if(worker&&(worker.ending||worker.exe!==exe||worker.script!==script||worker.db!==db))await stop(worker);
  const w=worker||start(exe,script,db,options);
  if(w.pending||w.ending)throw Error('worker busy');
  clearTimeout(w.idle);
  return new Promise((resolve,reject)=>{
   const p={resolve,reject,chunks:[],bytes:0,timer:null};
   w.pending=p;
   p.timer=setTimeout(()=>stop(w,true),options.timeout||5000);
   w.child.stdin.write(JSON.stringify(q)+'\n','utf8',error=>{if(error&&w.pending===p)stop(w,true)});
  });
 }
 return {run,close:()=>worker?stop(worker,true):Promise.resolve(),stats:()=>({launches,pid:worker?.child.pid||null,active:!!worker&&!worker.ending})};
}
