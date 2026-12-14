/* SEYVEO: private shared organizer. Three-way merge, explicit conflict,
 * atomic server writes, immutable recovery copies. No voice or UI changes. */
import {readFileSync,writeFileSync,mkdirSync,renameSync,readdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
export const ORGANIZER_MAX_BODY=2*1024*1024;
const MAX_DATA=700*1024;
const LIMITS={tasks:150,calendar:300,trash:600};
const kinds=Object.keys(LIMITS);
const empty=()=>({tasks:[],calendar:[],trash:[]});
const idOf=(kind,row)=>kind==='trash'?row?.task?.id:row?.id;
const titleOf=(kind,row)=>kind==='trash'?row?.task?.title:row?.title;
const canonical=x=>x===undefined?'undefined':Array.isArray(x)?'['+x.map(canonical).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}':JSON.stringify(x);
const equal=(a,b)=>canonical(a)===canonical(b);
export function validateOrganizer(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Неверные данные.');
 const out=empty();
 for(const kind of kinds){
  const list=value[kind];
  if(!Array.isArray(list)||list.length>LIMITS[kind])throw Error('Превышен лимит записей.');
  const ids=new Set();
  for(const row of list){
   const id=idOf(kind,row),title=titleOf(kind,row);
   if(typeof id!=='string'||!id.trim()||id.length>200||ids.has(id)||typeof title!=='string'||!title.trim()||title.length>1000)throw Error('Неверная или повторяющаяся запись.');
   if(kind==='trash'&&!Number.isFinite(Date.parse(row.deletedAt)))throw Error('Неверная дата удаления.');
   ids.add(id);
  }
  out[kind]=list;
 }
 const active=new Set(out.tasks.map(x=>x.id));
 if(out.trash.some(x=>active.has(x.task.id)))throw Error('Дело одновременно в списке и корзине. Повтори после завершения операции.');
 if(Buffer.byteLength(JSON.stringify(out))>MAX_DATA)throw Error('Слишком большой объём записей.');
 return out;
}
export function mergeOrganizer(base,local,remote,tombstones={tasks:[],calendar:[],trash:[]}){
 local=validateOrganizer(local);remote=validateOrganizer(remote);
 if(base!==null)base=validateOrganizer(base);
 const result=empty(),conflicts=[];
 for(const kind of kinds){
  const b=new Map((base?.[kind]||[]).map(r=>[idOf(kind,r),r]));
  const l=new Map(local[kind].map(r=>[idOf(kind,r),r]));
  const r=new Map(remote[kind].map(x=>[idOf(kind,x),x]));
  for(const id of new Set([...r.keys(),...l.keys(),...b.keys()])){
   const before=b.get(id),mine=l.get(id),theirs=r.get(id);
   let chosen;
   if(base===null){
    if(mine&&theirs&&!equal(mine,theirs)){conflicts.push({kind,id,reason:'different'});continue}
    if(mine&&!theirs&&(tombstones[kind]||[]).includes(id)){conflicts.push({kind,id,reason:'previously-deleted'});continue}
    chosen=theirs??mine;
   }else if(equal(mine,theirs))chosen=mine;
   else if(equal(mine,before))chosen=theirs;
   else if(equal(theirs,before))chosen=mine;
   else {conflicts.push({kind,id,reason:'concurrent-edit'});continue}
   if(chosen!==undefined)result[kind].push(chosen);
  }
  if(result[kind].length>LIMITS[kind])conflicts.push({kind,reason:'capacity'});
 }
 const active=new Set(result.tasks.map(x=>x.id));
 for(const row of result.trash)if(active.has(row.task.id))conflicts.push({kind:'tasks',id:row.task.id,reason:'trash-conflict'});
 return conflicts.length?{conflicts}:{data:validateOrganizer(result),conflicts:[]};
}
export function createOrganizerStore(root){
 const file=join(root,'organizer.json');
 function read(){
  let raw;
  try{raw=readFileSync(file,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}
  const x=JSON.parse(raw);
  if(!x||typeof x.epoch!=='string'||!Number.isSafeInteger(x.revision)||x.revision<1)throw Error('Общая база повреждена.');
  x.data=validateOrganizer(x.data);
  for(const kind of kinds)if(!Array.isArray(x.tombstones?.[kind])||x.tombstones[kind].length>10000||x.tombstones[kind].some(id=>typeof id!=='string'||id.length>200))throw Error('Общая база повреждена.');
  return x;
 }
 function snapshot(value,prefix){
  const name=prefix+'-'+Date.now()+'-'+randomUUID()+'.json';
  writeFileSync(join(root,name),JSON.stringify(value),{encoding:'utf8',mode:0o600,flag:'wx'});
  const files=readdirSync(root).filter(n=>n.startsWith(prefix+'-')&&n.endsWith('.json')).sort().reverse();
  for(const old of files.slice(20))try{unlinkSync(join(root,old))}catch{}
 }
 function commit(next,previous,local){
  mkdirSync(root,{recursive:true,mode:0o700});
  if(previous)snapshot(previous,'server-before');
  snapshot(local,'device-before');
  const temp=join(root,randomUUID()+'.tmp');
  try{
   writeFileSync(temp,JSON.stringify(next),{encoding:'utf8',mode:0o600,flag:'wx'});
   renameSync(temp,file);
  }finally{try{unlinkSync(temp)}catch{}}
 }
 function handle(input){
  if(!input||input.action!=='sync')throw Error('Неверная операция.');
  const local=validateOrganizer(input.local),current=read();
  const base=input.base===null?null:input.base;
  if(base!==null&&(!base||typeof base.epoch!=='string'||!Number.isSafeInteger(base.revision)||base.revision<1))throw Error('Неверная версия устройства.');
  if(base&&(!current||base.epoch!==current.epoch||base.revision>current.revision))return {conflicts:[{reason:'database-reset'}]};
  const remote=current?.data||empty();
  if(base&&base.revision===current.revision&&!equal(validateOrganizer(base.data),remote))return {conflicts:[{reason:'base-mismatch'}]};
  const tombstones=current?.tombstones||{tasks:[],calendar:[],trash:[]};
  const merged=mergeOrganizer(base?base.data:null,local,remote,tombstones);
  if(merged.conflicts.length)return merged;
  if(current&&equal(merged.data,remote))return {epoch:current.epoch,revision:current.revision,data:current.data,conflicts:[]};
  const next={epoch:current?.epoch||randomUUID(),revision:(current?.revision||0)+1,data:merged.data,tombstones:{}};
  for(const kind of kinds){
   const before=new Set(remote[kind].map(r=>idOf(kind,r)));
   const after=new Set(next.data[kind].map(r=>idOf(kind,r)));
   const deleted=new Set(tombstones[kind]);
   for(const id of before)if(!after.has(id))deleted.add(id);
   for(const id of after)deleted.delete(id);
   if(deleted.size>10000)throw Error('Лимит истории удалений. Требуется обслуживание базы.');
   next.tombstones[kind]=[...deleted];
  }
  commit(next,current,local);
  return {epoch:next.epoch,revision:next.revision,data:next.data,conflicts:[]};
 }
 return {handle};
}
