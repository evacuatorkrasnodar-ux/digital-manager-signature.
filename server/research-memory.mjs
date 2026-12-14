/* SEYVEO V29: explicitly saved public research, separate from approved training.
 * Server-issued one-use receipts, bounded disk store, no automatic model ingestion. */
import {readFile,mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
const LIMIT=120,TTL=10*60*1000;
const clean=(s,n)=>typeof s==='string'?s.replace(/[\u0000-\u001f\u007f]/gu,' ').replace(/\s+/gu,' ').trim().slice(0,n):'';
const norm=s=>clean(s,6000).normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е');
const terms=s=>new Set((norm(s).match(/[\p{L}\p{N}]{3,}/gu)||[]).filter(t=>!['найди','поищи','знаниях','библиотеке','материалы','сохраненные','информацию','про','что','как','сэйви'].includes(t)).map(t=>t.length>=6?t.slice(0,-2):t));
const date=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/u.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s?s:null;
export function publicResearchRows(results){
 const rows=[],seen=new Set();
 for(const item of Array.isArray(results)?results.slice(0,6):[]){
  try{
   const u=new URL(item.url);
   if(u.protocol!=='https:'||u.username||u.password||u.href.length>2000)continue;
   u.hash='';if(seen.has(u.href))continue;
   const title=clean(item.title,180),excerpt=clean(item.snippet,600);
   if(!title||!excerpt)continue;
   const readingKind=['wikipedia-article','brave-passages'].includes(item.readingKind)?item.readingKind:'search-snippet';
   // Keep short evidence, not full articles, and never auto-import into model training.
   const passage=readingKind!=='search-snippet'?clean(item.context,1200):'';
   rows.push({title,url:u.href,excerpt,passage,readingKind,publishedAt:date(item.publishedAt),factChecked:false});
   seen.add(u.href);
  }catch{}
 }
 return rows;
}
export function createResearchMemory({file,clock=()=>Date.now(),uuid=randomUUID,io={readFile,mkdir,writeFile,rename,rm}}={}){
 if(typeof file!=='string'||!file)throw Error('missing research memory path');
 const pending=new Map();let queue=Promise.resolve();
 async function load(){
  let raw;try{raw=await io.readFile(file,'utf8')}catch(e){if(e.code==='ENOENT')return [];throw e}
  if(raw.length>2_000_000)throw Error('research memory too large');
  const data=JSON.parse(raw);
  if(data.version!==1||!Array.isArray(data.records)||data.records.length>LIMIT)throw Error('invalid research memory');
  return data.records;
 }
 async function persist(records){
  await io.mkdir(dirname(file),{recursive:true});
  const tmp=file+'.'+uuid()+'.tmp';
  try{await io.writeFile(tmp,JSON.stringify({version:1,records}),{encoding:'utf8',mode:0o600,flag:'wx'});await io.rename(tmp,file)}
  finally{await io.rm(tmp,{force:true}).catch(()=>{})}
 }
 function stage(topic,results){
  const sources=publicResearchRows(results),title=clean(topic,600);
  if(!title||!sources.length)return null;
  const now=clock();
  for(const [id,p] of pending)if(p.until<=now)pending.delete(id);
  while(pending.size>=20)pending.delete(pending.keys().next().value);
  const id=uuid();pending.set(id,{topic:title,sources,receivedAt:new Date(now).toISOString(),until:now+TTL});
  return {id,sourceCount:sources.length,expiresInSeconds:TTL/1000};
 }
 function save(id){
  const run=async()=>{
   const p=pending.get(id);if(!p||p.until<=clock()){pending.delete(id);return {status:'expired'}}
   const records=await load();
   const key=createHash('sha256').update(JSON.stringify([norm(p.topic),p.sources.map(s=>[s.url,s.excerpt,s.passage]).sort((a,b)=>a[0].localeCompare(b[0]))])).digest('hex');
   if(records.some(x=>x.key===key)){pending.delete(id);return {status:'already'}}
   if(records.length>=LIMIT)return {status:'full'};
   records.push({id:uuid(),key,topic:p.topic,receivedAt:p.receivedAt,savedAt:new Date(clock()).toISOString(),sources:p.sources,verified:false,userSaved:true});
   await persist(records);pending.delete(id);return {status:'saved',sourceCount:p.sources.length};
  };
  const task=queue.then(run);queue=task.catch(()=>{});return task;
 }
 async function search(query){
  const q=terms(query);if(!q.size)return [];
  await queue;
  const rows=await load(),found=[];
  for(const record of rows){
   const topicTerms=terms(record.topic);
   for(const source of record.sources||[]){
    const t=terms(source.title+' '+source.excerpt+' '+source.passage),direct=[...q].filter(x=>t.has(x)).length,hits=[...q].filter(x=>t.has(x)||topicTerms.has(x)).length;
    if(hits<Math.min(2,q.size)||hits/q.size<0.35)continue;
    found.push({title:source.title,source:source.url,excerpt:source.excerpt,updated:null,receivedAt:record.receivedAt,publishedAt:source.publishedAt,topic:record.topic,verified:false,kind:'saved-public-research',score:(direct*0.8+hits*0.2)/q.size});
   }
  }
  const seen=new Set();
  return found.sort((a,b)=>b.score-a.score||b.receivedAt.localeCompare(a.receivedAt)).filter(x=>{if(seen.has(x.source))return false;seen.add(x.source);return true}).slice(0,4);
 }
 return Object.freeze({stage,save,search});
}
