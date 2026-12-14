// Independent FREE search server. Optional local AI pilot is loaded only on explicit opt-in.
import {createServer} from 'node:http';
import {readFile,realpath} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {homedir} from 'node:os';
import {searchWebIndex} from './seyveo-web-index.mjs';
const ROOT=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const files=new Map([['/',['browser.html','text/html']],['/browser.html',['browser.html','text/html']],['/assets/seyveo-browser-free.css',['assets/seyveo-browser-free.css','text/css']],['/assets/seyveo-browser-free.js',['assets/seyveo-browser-free.js','text/javascript']]]);
const headers={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'"};
export function createFreeBrowserServer({root=ROOT,lookup=searchWebIndex,port=8791,ai=null}={}){
 const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
 let pending=0,aiBusy=false;
 function json(res,status,data){res.writeHead(status,{...headers,'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(data))}
 const server=createServer(async(req,res)=>{
  const host=req.headers.host,origin='http://'+host;
  if(!hosts.has(host)||req.headers.origin&&req.headers.origin!==origin){json(res,403,{status:'forbidden'});return}
  let path;
  try{path=new URL(req.url,origin).pathname}catch{json(res,400,{status:'invalid'});return}
  if(req.method==='GET'&&files.has(path)){
   try{
    const [name,mime]=files.get(path),base=await realpath(root),file=join(base,name);
    if(await realpath(file)!==file)throw Error('unexpected path');
    const data=await readFile(file);
    res.writeHead(200,{...headers,'content-type':mime+'; charset=utf-8','content-length':data.length});res.end(data);
   }catch{json(res,404,{status:'not-found'})}
   return;
  }
  if(req.method==='GET'&&path==='/api/free-capabilities'){
   try{json(res,200,{ai:!!ai,budget:ai?ai.budget.status():null})}
   catch{json(res,200,{ai:false,budget:null})}
   return;
  }
  const wantsAI=path==='/api/seyveo-web-index-answer'&&!!ai;
  if(req.method!=='POST'||(path!=='/api/seyveo-web-index-search'&&!wantsAI)){json(res,404,{status:'not-found'});return}
  if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'){json(res,403,{status:'forbidden'});return}
  if(!/^application\/json(?:\s*;|$)/i.test(String(req.headers['content-type']||''))){json(res,415,{status:'invalid'});return}
  if(pending>=4){json(res,429,{status:'busy',results:[]});req.resume();return}
  pending++;
  try{
   let size=0;const chunks=[];
   for await(const chunk of req){size+=chunk.length;if(size>4096){json(res,413,{status:'invalid'});return}chunks.push(chunk)}
   let data;
   try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{json(res,400,{status:'invalid'});return}
   if(!data||typeof data.message!=='string'||!data.message.trim()||data.message.length>400){json(res,400,{status:'invalid'});return}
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
   const result=await lookup(data.message.trim(),root);
   json(res,result.status==='busy'?429:result.status==='unavailable'?503:200,{...result,external:false});
  }catch{if(!res.headersSent&&!res.destroyed)json(res,503,{status:'unavailable',results:[]})}
  finally{pending--}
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
  const {answerFromWebIndex}=await import('./seyveo-index-answer.mjs');
  process.env.SEYVEO_ENABLE_LOCAL='1';
  process.env.SEYVEO_ENABLE_CLOUD='0';
  ai={budget:dailyBudget({file:join(process.env.LOCALAPPDATA||join(homedir(),'.local','share'),'SEYVEO','free-ai','budget.json'),limit:5}),answer:answerFromWebIndex};
 }
 createFreeBrowserServer({ai}).listen(8791,'127.0.0.1',()=>console.log('SEYVEO Browser Free: http://127.0.0.1:8791/'));
}
