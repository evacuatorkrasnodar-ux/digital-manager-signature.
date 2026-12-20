/* One-time local .ics import. The phone's calendar is never opened or changed. */
(()=>{
'use strict';
const KEY='seyveo-imported-calendar-v1',MAX_BYTES=1500000,MAX_TOTAL=4000;
const workerURL=new URL('./seyveo-ics-worker.js?v=20261220-ics-import-v1',document.currentScript.src);
const $=id=>document.getElementById(id);
const modal=$('svCalendarImport'),file=$('svCalendarImportFile'),status=$('svCalendarImportStatus');
const preview=$('svCalendarImportPreview'),go=$('svCalendarImportConfirm'),details=$('svImportedEvent');
const cache=new Map(),index=new Map(),pending=new Map();
let rev=0,staged=null,operation=0,failed=false;
function read(){
 const raw=localStorage.getItem(KEY);
 const packs=raw?JSON.parse(raw):[];
 if(!Array.isArray(packs)||packs.some(p=>!p||!Array.isArray(p.groups)||!Array.isArray(p.zones)))throw Error('Не удалось прочитать ранее импортированные календари.');
 return packs;
}
let packs=[];try{packs=read();}catch{failed=true;}
function call(action,payload){
 return new Promise((resolve,reject)=>{
  const worker=new Worker(workerURL);
  let timer=0;
  const finish=(error,result)=>{
   clearTimeout(timer);worker.terminate();
   if(error)reject(new Error(error));else resolve(result);
  };
  timer=setTimeout(()=>finish('Этот календарь слишком сложен для обработки. Попробуйте выгрузить его по частям.'),7000);
  worker.onmessage=e=>e.data?.ok?finish(null,e.data.result):finish(e.data?.error||'Не удалось прочитать календарь.');
  worker.onerror=()=>finish('Не удалось запустить импорт календаря.');
  worker.postMessage({action,...payload});
 });
}
const pad=n=>String(n).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const changed=()=>window.dispatchEvent(new Event('seyveo:calendar-imported'));
function invalidate(){
 rev++;cache.clear();pending.clear();index.clear();$('svCalendarImportRangeNotice').hidden=true;changed();
}
function rows(date){
 if(!packs.length||!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return [];
 const key=date.slice(0,7);
 if(cache.has(key))return cache.get(key);
 if(!pending.has(key)){
  const [y,m]=key.split('-').map(Number),version=rev;
  const from=iso(new Date(y,m-2,1,12)),to=iso(new Date(y,m+1,1,12));
  pending.set(key,call('rows',{packs,from,to}).then(result=>{
   if(version!==rev)return;
   pending.delete(key);cache.set(key,result.rows);
   if(cache.size>7)cache.delete(cache.keys().next().value);
   index.clear();
   for(const chunk of cache.values())for(const row of chunk)index.set(row.id,row);
   if(result.truncated)$('svCalendarImportRangeNotice').hidden=false;
   changed();
  }).catch(()=>{
   if(version!==rev)return;
   pending.delete(key);cache.set(key,[]);
   $('svCalendarImportRangeNotice').hidden=false;
   changed();
  }));
 }
 return [];
}
function loadStatus(message){status.textContent=message;}
function diff(prepared,current){
 const seen=new Set(current.flatMap(x=>x.groups.map(group=>group.uid)));
 const fresh=[];let skipped=0;
 for(const pack of prepared.packs){
  const groups=[];
  for(const group of pack.groups){
   if(seen.has(group.uid)){skipped++;continue;}
   seen.add(group.uid);groups.push(group);
  }
  if(groups.length)fresh.push({...pack,groups});
 }
 return {fresh,skipped,added:fresh.reduce((n,x)=>n+x.groups.length,0)};
}
function reset(){
 ++operation;staged=null;file.value='';go.disabled=true;
 preview.replaceChildren();loadStatus('');
}
function openImport(){
 if(modal.open)return;
 reset();modal.showModal();
 if(failed)loadStatus('Ранее импортированные календари не прочитались. Существующие данные не будут перезаписаны.');
}
file.addEventListener('change',async()=>{
 const token=++operation,selected=file.files?.[0];
 staged=null;go.disabled=true;preview.replaceChildren();
 if(!selected){loadStatus('');return;}
 if(selected.size>MAX_BYTES){loadStatus('Файл больше 1,5 МБ. Выгрузите календарь по частям.');return;}
 loadStatus('Читаю файл…');
 try{
  const result=await call('prepare',{text:await selected.text()});
  if(token!==operation||!modal.open)return;
  for(const pack of result.packs)if(!pack.title)pack.title=selected.name.replace(/\.ics$/i,'').trim().slice(0,100);
  const changes=diff(result,read());staged=result;
  go.disabled=!changes.added;
  const node=document.createElement('p');
  node.textContent='Новых записей: '+changes.added+' · Уже импортировано: '+changes.skipped+'.';
  preview.append(node);
  if(result.repeat||result.allDay){
   const info=document.createElement('p');
   info.textContent='В файле: повторяющихся записей — '+result.repeat+', на весь день — '+result.allDay+'.';
   preview.append(info);
  }
  if(result.ignored){
   const note=document.createElement('p');
   note.textContent='Пропущено: '+result.ignored+'. Импортируются события; отдельные задачи и неподдержанные записи остаются в источнике.';
   preview.append(note);
  }
  loadStatus(changes.added?'Проверьте итог и нажмите «Импортировать».':changes.skipped?'Новых событий нет.':'В файле нет событий для импорта.');
 }catch(error){if(token===operation)loadStatus(error.message);}
});
go.addEventListener('click',()=>{
 if(!staged)return;
 try{
  const current=read(),change=diff(staged,current);
  if(!change.added){loadStatus('Все эти события уже импортированы.');go.disabled=true;return;}
  if(current.reduce((n,p)=>n+p.groups.length,0)+change.added>MAX_TOTAL){
   loadStatus('На этом устройстве можно хранить до 4000 импортированных записей. Данные не изменены.');return;
  }
  const next=[...current,...change.fresh];
  localStorage.setItem(KEY,JSON.stringify(next));packs=next;failed=false;
  staged=null;go.disabled=true;file.value='';preview.replaceChildren();
  loadStatus('Готово. Добавлено записей: '+change.added+'.');invalidate();
 }catch{loadStatus('Не удалось сохранить импорт. Исходный календарь и записи SEYVEO не изменены.');}
});
function openEvent(id){
 const row=index.get(id);if(!row)return false;
 $('svImportedEventName').textContent=row.title;
 const start=row.startDate.split('-').reverse().join('.');
 const end=row.endDate.split('-').reverse().join('.');
 const last=new Date(row.endDate+'T00:00:00');last.setDate(last.getDate()-1);
 const through=iso(last)>row.startDate?iso(last).split('-').reverse().join('.'):'';
 $('svImportedEventWhen').textContent=row.allDay
  ?'Весь день · '+start+(through?' – '+through:'')
  :start+' · '+row.time+(row.endTime&&row.endTime!==row.time?' – '+(end!==start?end+' ':'')+row.endTime:'');
 const body=$('svImportedEventBody');body.replaceChildren();
 for(const content of [row.calendar?'Календарь: '+row.calendar:'',row.location,row.note]){
  if(content){const p=document.createElement('p');p.textContent=content;body.append(p);}
 }
 details.showModal();return true;
}
$('svManageCalendarImport').addEventListener('click',openImport);
$('svCalendarImportClose').addEventListener('click',()=>modal.close());
$('svImportedEventClose').addEventListener('click',()=>details.close());
modal.addEventListener('close',reset);
window.addEventListener('storage',event=>{
 if(event.key!==KEY)return;
 try{packs=read();failed=false;invalidate();}catch{failed=true;}
});
window.SEYVEO_CALENDAR_IMPORT=Object.freeze({rows,openEvent,open:openImport,hasImported:()=>failed||packs.some(pack=>pack.groups.length)});
window.dispatchEvent(new Event('seyveo:calendar-import-ready'));
})();
