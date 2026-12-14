// V149: local browser integration, independent of voice and AI modules.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {isAbsolute} from 'node:path';
import {performance} from 'node:perf_hooks';
import {createAdaptiveRunner} from './seyveo-adaptive-runner.mjs';
import {createWebIndexSearch} from './seyveo-web-index.mjs';
const exec=promisify(execFile);
export function createLocalBrowserLookup({enabled=process.env.SEYVEO_ADAPTIVE_SEARCH!=='0',
 runner=createAdaptiveRunner(),runProcess=exec,now=performance.now.bind(performance)}={}){
 let executable=null,retryAfter=0,closed=false,legacyExecutable=null;
 let resolving=null;
 async function resolvePython(exe,opts){
  if(executable)return executable;
  if(resolving)return resolving;
  const start=now(),remaining=()=>Math.floor((opts.timeout||3000)-(now()-start));
  resolving=(async()=>{
   if(!executable){
    // Resolve Windows launcher to its actual interpreter for reliable shutdown.
    if(isAbsolute(exe))executable=exe;
    else{
     const candidates=process.platform==='win32'&&!process.env.SEYVEO_SEARCH_PYTHON&&exe==='python'?['py','python']:[exe];
     for(const launcher of candidates){
      try{
       const {stdout}=await runProcess(launcher,['-c','import sys; print(sys.executable)'],{...opts,timeout:Math.max(1,Math.min(1500,remaining())),maxBuffer:8192});
       const path=stdout.trim();
       if(!isAbsolute(path)||/[\r\n\0]/.test(path))throw Error('invalid interpreter path');
       executable=path;break;
      }catch{if(remaining()<500)break}
     }
     if(!executable)throw Error('Python interpreter unavailable');
    }
   }
   legacyExecutable=executable;
   return executable;
  })();
  try{return await resolving}finally{resolving=null}
 }
 // V150: discover only the interpreter path while the HTTP server is idle.
 // No persistent worker, indexing or model is started by preparation.
 async function prepare(){
  if(!enabled||closed||retryAfter===Infinity)return false;
  try{
   await resolvePython(process.env.SEYVEO_SEARCH_PYTHON||(process.platform==='win32'?'python':'python3'),
    {timeout:3000,windowsHide:true,encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'}});
   return !closed;
  }catch{return false}
 }
 async function run(exe,args,opts){
  if(closed)throw Error('lookup closed');
  if(retryAfter===Infinity)throw Error('worker shutdown unconfirmed');
  if(!enabled||now()<retryAfter)return runProcess(legacyExecutable||exe,args,opts);
  const started=now();
  const remaining=()=>Math.floor((opts.timeout||5000)-(now()-started));
  try{
   await resolvePython(exe,{...opts,timeout:Math.max(1,remaining())});
   legacyExecutable=executable;
   if(closed||remaining()<500)throw Error('lookup unavailable');
   return await runner.run(executable,args,{...opts,timeout:Math.max(1,Math.min(2500,remaining()-250))});
  }catch{
   // Do not launch the fallback while the failed worker is still alive.
   retryAfter=now()+30000;executable=null;
   let timer;
   try{await Promise.race([runner.close(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('worker shutdown timeout')),Math.max(1,Math.min(750,remaining())))})])}
   catch{retryAfter=Infinity;throw Error('worker shutdown unconfirmed')}
   finally{clearTimeout(timer)}
   if(closed||remaining()<250)throw Error('lookup unavailable');
   return runProcess(legacyExecutable||exe,args,{...opts,timeout:remaining()});
  }
 }
 return {prepare,lookup:createWebIndexSearch({runProcess:run}),close:async()=>{closed=true;await runner.close()},stats:runner.stats};
}
