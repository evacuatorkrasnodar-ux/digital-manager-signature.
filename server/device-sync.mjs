/* SEYVEO · private owner-only device migration. No automatic overwrite,
 * deletion or cloud transmission. Existing Home stays untouched. */
import {mkdirSync,readFileSync,writeFileSync,renameSync,readdirSync,unlinkSync} from 'node:fs';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

export const SYNC_MAX_BYTES=512*1024;
const limits={tasks:150,calendar:300};
const devices=['pc','iphone'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
function fail(message){throw Error(message)}
function records(value,max){
 if(!Array.isArray(value)||value.length>max)fail('Слишком много записей или неверный формат.');
 const ids=new Set();
 for(const x of value){
  if(!x||typeof x!=='object'||Array.isArray(x)||typeof x.id!=='string'||!x.id.trim()||x.id.length>200||ids.has(x.id)||typeof x.title!=='string'||!x.title.trim()||x.title.length>1000)fail('Неверная или повторяющаяся запись. Исходные данные не изменены.');
  ids.add(x.id);
 }
 return value;
}
export function normalizeSnapshot(value){
 if(!value||typeof value!=='object'||Array.isArray(value))fail('Нет данных устройства.');
 const tasks=records(value.tasks,limits.tasks),calendar=records(value.calendar,limits.calendar);
 if(!Array.isArray(value.trashedTasks)||value.trashedTasks.length>300||value.trashedTasks.some(x=>typeof x!=='string'||!x.trim()||x.length>200))fail('Неверный список удалённых дел.');
 const data={tasks,calendar,trashedTasks:[...new Set(value.trashedTasks)].sort()};
 if(JSON.stringify(data).length>SYNC_MAX_BYTES)fail('Копия слишком большая.');
 return data;
}
function canonical(value){
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
export function compareSnapshots(a,b){
 a=normalizeSnapshot(a);b=normalizeSnapshot(b);
 const missing={tasks:[],calendar:[]},conflicts=[];
 for(const kind of ['tasks','calendar']){
  const here=new Map(a[kind].map(row=>[row.id,row]));
  const there=new Map(b[kind].map(row=>[row.id,row]));
  for(const row of b[kind]){
   const old=here.get(row.id);
   if(old){
    if(canonical(old)!==canonical(row))conflicts.push({kind,id:row.id,title:old.title,reason:'different'});
   }else if(kind==='tasks'&&a.trashedTasks.includes(row.id)){
    conflicts.push({kind,id:row.id,title:row.title,reason:'trash'});
   }else missing[kind].push(row);
  }
  if(kind==='tasks')for(const row of a.tasks)if(!there.has(row.id)&&b.trashedTasks.includes(row.id))conflicts.push({kind,id:row.id,title:row.title,reason:'trash-other'});
 }
 return {missing,conflicts,capacity:{tasks:limits.tasks-a.tasks.length,calendar:limits.calendar-a.calendar.length}};
}
export function createDeviceSyncStore(root){
 const prefix=device=>device+'-';
 const files=device=>{
  try{return readdirSync(root).filter(n=>n.startsWith(prefix(device))&&/^(?:pc|iphone)-\d{13}-[a-f0-9-]{36}\.json$/u.test(n)).sort().reverse()}
  catch(e){if(e.code==='ENOENT')return [];throw e}
 };
 function latest(device){
  const filename=files(device)[0];if(!filename)return null;
  const entry=JSON.parse(readFileSync(join(root,filename),'utf8'));
  if(entry.device!==device||typeof entry.at!=='string')fail('Повреждена резервная копия.');
  return {...entry,data:normalizeSnapshot(entry.data)};
 }
 function handle(input){
  if(!input||!devices.includes(input.device))fail('Выбери ПК или iPhone.');
  const device=input.device,other=devices.find(d=>d!==device);
  if(input.action==='publish'){
   const data=normalizeSnapshot(input.snapshot);
   const payload={device,at:new Date().toISOString(),data};
   const serialized=JSON.stringify(payload);
   if(Buffer.byteLength(serialized)>SYNC_MAX_BYTES)fail('Копия больше 512 КБ.');
   mkdirSync(root,{recursive:true,mode:0o700});
   const name=prefix(device)+Date.now()+'-'+randomUUID()+'.json';
   const tmp=join(root,name+'.tmp');
   writeFileSync(tmp,serialized,{encoding:'utf8',mode:0o600,flag:'wx'});
   renameSync(tmp,join(root,name));
   // Keep ten immutable snapshots per device. Never overwrite an earlier copy.
   for(const old of files(device).slice(10))try{unlinkSync(join(root,old))}catch{}
  }else if(input.action!=='preview')fail('Неизвестная операция.');
  const current=latest(device),remote=latest(other);
  const summary=x=>x?{at:x.at,tasks:x.data.tasks.length,calendar:x.data.calendar.length}:null;
  return {device,local:summary(current),remote:summary(remote),preview:current&&remote?{own:current.data,...compareSnapshots(current.data,remote.data)}:null};
 }
 return {handle};
}

export const DEVICE_SYNC_PAGE=String.raw`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>SEYVEO · Связь устройств</title><style>
*{box-sizing:border-box}body{margin:0;background:#f7f8f8;color:#202728;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}main{max-width:680px;margin:auto;padding:24px 18px 48px}header{display:flex;align-items:center;justify-content:space-between;margin-bottom:32px}a{color:#216d68;text-decoration:none}small{color:#697475}h1{font-size:28px;line-height:1.2;letter-spacing:-.04em;margin:8px 0}h2{font-size:17px;margin:26px 0 8px}p{margin:8px 0 16px}.section{border-top:1px solid #dfe4e4;padding-top:16px;margin-top:20px}button,select{font:inherit;border:1px solid #d4dddd;background:white;color:#243434;border-radius:14px;padding:12px 14px;min-height:44px}button{width:100%;margin:5px 0;cursor:pointer}button.primary{background:#216d68;color:white;border:0}button:disabled{opacity:.45;cursor:default}select{width:100%;margin:6px 0 12px}.counts{display:grid;grid-template-columns:1fr 1fr;gap:12px}.counts>div{background:white;border-radius:16px;padding:12px 14px}.counts strong{font-size:26px;display:block}.row{display:flex;gap:10px;align-items:flex-start;border-bottom:1px solid #e1e6e6;padding:10px 0}.row input{margin-top:5px;flex-shrink:0;width:18px;height:18px;accent-color:#216d68}.row span{overflow-wrap:anywhere}#status{white-space:pre-wrap;overflow-wrap:anywhere}ul{padding-left:20px}#preview[hidden]{display:none}
</style></head><body><main>
<header><a href="/#home">‹ Главная</a><small>SEYVEO · PRIVATE</small></header>
<h1>Связь устройств</h1><p>Дела и календарь. Без удаления или замены существующих записей.</p>
<label for="device">Это устройство</label><select id="device"><option value="pc">Компьютер</option><option value="iphone">iPhone</option></select>
<div class="counts"><div><small>Дела здесь</small><strong id="tasks">—</strong></div><div><small>События здесь</small><strong id="calendar">—</strong></div></div>
<p><small>Открой эту страницу в том же браузере или приложении, где хранятся твои записи. Копии сохраняются на личном ПК, не в GitHub. Файлы копий не зашифрованы.</small></p>
<button id="publish" class="primary">Сохранить копию с этого устройства</button><button id="compare">Сравнить с другим устройством</button>
<p id="status" role="status" aria-live="polite"></p>
<section id="preview" class="section" hidden><h2>Недостающие записи</h2><p><small>Отметь только то, что хочешь добавить. Отсутствие записи может означать, что ты ранее её удалил. Существующие записи и расхождения не меняются.</small></p><div id="candidates"></div><button id="apply" class="primary" disabled>Добавить выбранные</button><h2>Расхождения</h2><ul id="conflicts"></ul></section>
<p><small>Это первый этап переноса. Автоматическое обновление, удаления, вложения, блокнот и музыка пока не синхронизируются.</small></p>
</main><script src="/assets/seyveo-device-sync.js?v=1"></script></body></html>`;
