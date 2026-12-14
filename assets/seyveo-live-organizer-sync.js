/* SEYVEO: automatic private organizer replication in the foreground. */
(()=>{
'use strict';
if(window.top!==window.self||window.SEYVEO_ORGANIZER_SYNC)return;
const keys={tasks:'seyveo-personal-tasks-v1',calendar:'seyveo-calendar-events-v1',trash:'seyveo-personal-tasks-trash-v1'};
const kinds=Object.keys(keys),baseKey='seyveo-organizer-sync-base-v1',limits={tasks:150,calendar:300,trash:600};
const stable=x=>x===undefined?'undefined':Array.isArray(x)?'['+x.map(stable).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}':JSON.stringify(x);
const same=(a,b)=>stable(a)===stable(b);
const idOf=(kind,row)=>kind==='trash'?row?.task?.id:row?.id;
function readArray(key){
 const raw=localStorage.getItem(key);
 if(raw===null)return [];
 const value=JSON.parse(raw);
 if(!Array.isArray(value))throw Error('Неверные данные устройства.');
 return value;
}
function capture(){return Object.fromEntries(kinds.map(kind=>[kind,readArray(keys[kind])]))}
function validData(data){
 if(!data||typeof data!=='object')return false;
 for(const kind of kinds){
  const list=data[kind],ids=new Set();
  if(!Array.isArray(list)||list.length>limits[kind])return false;
  for(const row of list){
   const id=idOf(kind,row),title=kind==='trash'?row?.task?.title:row?.title;
   if(typeof id!=='string'||!id.trim()||id.length>200||ids.has(id)||typeof title!=='string'||!title.trim()||title.length>1000)return false;
   if(kind==='trash'&&!Number.isFinite(Date.parse(row.deletedAt)))return false;
   ids.add(id);
  }
 }
 const active=new Set(data.tasks.map(x=>x.id));
 return !data.trash.some(x=>active.has(x.task.id));
}
function readBase(){
 const raw=localStorage.getItem(baseKey);if(raw===null)return null;
 const value=JSON.parse(raw);
 if(!value||typeof value.epoch!=='string'||!Number.isSafeInteger(value.revision)||value.revision<1||!validData(value.data))throw Error('Неверная локальная версия.');
 for(const kind of kinds)if(value.data[kind].length&&localStorage.getItem(keys[kind])===null)throw Error('Локальные данные были очищены. Автосинхронизация остановлена для защиты общей базы.');
 return value;
}
// Preserve edits made during the request. If the same record also changed
// remotely, do not overwrite either side or advance the acknowledged base.
function rebase(before,live,remote){
 const result={tasks:[],calendar:[],trash:[]};
 for(const kind of kinds){
  const b=new Map(before[kind].map(row=>[idOf(kind,row),row]));
  const l=new Map(live[kind].map(row=>[idOf(kind,row),row]));
  const r=new Map(remote[kind].map(row=>[idOf(kind,row),row]));
  for(const id of new Set([...r.keys(),...l.keys(),...b.keys()])){
   const old=b.get(id),mine=l.get(id),theirs=r.get(id);
   let chosen;
   if(same(mine,theirs)||same(theirs,old))chosen=mine;
   else if(same(mine,old))chosen=theirs;
   else return null;
   if(chosen!==undefined)result[kind].push(chosen);
  }
  if(result[kind].length>limits[kind])return null;
 }
 const active=new Set(result.tasks.map(x=>x.id));
 if(result.trash.some(x=>active.has(x.task.id)))return null;
 return result;
}
let busy=false,applying=false,timer=null,failures=0,status='starting',lastRevision=null;
function announce(next,message=''){
 status=next;
 window.dispatchEvent(new CustomEvent('seyveo:organizer-sync-status',{detail:{status:next,message,revision:lastRevision}}));
 const id='svOrganizerSyncNotice';let notice=document.getElementById(id);
 if(next==='conflict'||next==='blocked'){
  if(!notice){notice=document.createElement('div');notice.id=id;notice.setAttribute('role','status');notice.style.cssText='position:fixed;z-index:2147483000;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom, 0px) + 90px);max-width:500px;margin:auto;background:#fff;color:#354746;border:1px solid #d5dddd;border-radius:16px;padding:12px 14px;font:14px/1.4 -apple-system,BlinkMacSystemFont,Arial,sans-serif;box-shadow:0 4px 16px #0001';document.body.append(notice)}
  notice.textContent=message;
 }else if(notice)notice.remove();
}
function canRun(){
 return !document.hidden&&!document.querySelector('dialog[open]')&&!document.activeElement?.matches?.('input,textarea,select,[contenteditable="true"]');
}
function apply(current,next,newBase){
 const writes=new Map(),old=new Map(),done=[];
 for(const kind of kinds)if(!same(current[kind],next[kind]))writes.set(keys[kind],JSON.stringify(next[kind]));
 const baseText=JSON.stringify(newBase);
 if(localStorage.getItem(baseKey)!==baseText)writes.set(baseKey,baseText);
 for(const key of writes.keys())old.set(key,localStorage.getItem(key));
 applying=true;
 try{
  for(const [key,value] of writes){localStorage.setItem(key,value);done.push(key)}
 }catch(e){
  let restored=true;
  for(const key of done.reverse())try{const value=old.get(key);if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,value)}catch{restored=false}
  throw Error(restored?'Не удалось сохранить общие записи. Локальные данные восстановлены.':'Не удалось сохранить или откатить записи. Используй резервные копии на ПК.');
 }finally{applying=false}
 for(const kind of kinds)if(writes.has(keys[kind])){
  try{window.dispatchEvent(new StorageEvent('storage',{key:keys[kind],oldValue:old.get(keys[kind]),newValue:writes.get(keys[kind]),storageArea:localStorage}))}catch{const event=new Event('storage');Object.defineProperty(event,'key',{value:keys[kind]});window.dispatchEvent(event)}
 }
}
function schedule(delay=900){
 if(applying||document.hidden)return;
 clearTimeout(timer);timer=setTimeout(()=>void sync(),delay);
}
async function sync(){
 if(busy||!canRun())return;
 busy=true;let repeat=false;
 try{
  const local=capture(),base=readBase(),beforeBase=localStorage.getItem(baseKey);
  if(!validData(local))throw Error('Неверные локальные записи. Обмен остановлен.');
  const present=kinds.filter(k=>localStorage.getItem(keys[k])!==null);
  const controller=new AbortController();
  const deadline=setTimeout(()=>controller.abort(),12000);
  let response,result;
  try{
  response=await fetch('/api/seyveo-live-organizer',{method:'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({action:'sync',local,base})});
  result=await response.json();
  if(controller.signal.aborted)throw Error('Обмен не завершён.');
  }finally{clearTimeout(deadline)}
  if(!response.ok)throw Error(result.error||'Общая база временно недоступна.');
  if(result.conflicts?.length){
   announce('conflict','Дела и календарь: обнаружено расхождение. Записи не заменены.');return;
  }
  if(typeof result.epoch!=='string'||!Number.isSafeInteger(result.revision)||result.revision<1||!validData(result.data))throw Error('Неверный ответ общей базы.');
  if(present.some(k=>localStorage.getItem(keys[k])===null))throw Error('Локальные данные были очищены во время обмена. Записи не заменены.');
  if(localStorage.getItem(baseKey)!==beforeBase){repeat=true;return}
  if(base&&(result.epoch!==base.epoch||result.revision<base.revision||(result.revision===base.revision&&!same(result.data,base.data))))throw Error('Неверная локальная версия: сервер вернул несовместимую версию.');
  if(!canRun()){repeat=true;return}
  const live=capture();
  if(!validData(live))throw Error('Неверные локальные записи. Обмен остановлен.');
  const next=rebase(local,live,result.data);
  if(!next){announce('conflict','Данные изменились во время обмена. Обе копии сохранены.');return}
  const newBase={epoch:result.epoch,revision:result.revision,data:result.data};
  apply(live,next,newBase);lastRevision=result.revision;failures=0;announce('synced');
  repeat=!same(next,result.data);
 }catch(e){
  failures++;
  if(/очищены|откатить|восстановлены|Неверная локальная версия|Неверные локальные записи/.test(String(e?.message||'')))announce('blocked',String(e.message));
  else if(failures>=3&&status!=='conflict'&&status!=='blocked')announce('offline');
 }finally{busy=false;if(repeat)schedule(1500)}
}
window.SEYVEO_ORGANIZER_SYNC=Object.freeze({refresh:()=>schedule(0),state:()=>({status,revision:lastRevision})});
for(const event of ['seyveo:personal-tasks-changed','seyveo:tasks-changed','seyveo:calendar-changed'])window.addEventListener(event,()=>schedule());
window.addEventListener('storage',e=>{if(Object.values(keys).includes(e.key))schedule()});
window.addEventListener('focus',()=>schedule(300));
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule(300)});
window.setInterval(()=>{if(!document.hidden)void sync()},20000);
schedule(350);
})();