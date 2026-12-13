/* SEYVEO · explicit first-stage migration, not background replication. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const keys={tasks:'seyveo-personal-tasks-v1',calendar:'seyveo-calendar-events-v1',trash:'seyveo-personal-tasks-trash-v1'};
const limits={tasks:150,calendar:300};
const kinds=['tasks','calendar'];
const labels={tasks:'Дело',calendar:'Событие'};
let preview=null,busy=false;
const selected=new Map();
const stable=x=>Array.isArray(x)?'['+x.map(stable).join(',')+']':x&&typeof x==='object'?'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+stable(x[k])).join(',')+'}':JSON.stringify(x);
function array(key){
 const raw=localStorage.getItem(key);
 if(raw===null)return [];
 let rows;
 try{rows=JSON.parse(raw)}catch{throw Error('Не удалось прочитать данные этого устройства. Ничего не изменено.')}
 if(!Array.isArray(rows))throw Error('Неверный формат локальных данных. Ничего не изменено.');
 return rows;
}
function capture(){
 const trash=array(keys.trash);
 return {tasks:array(keys.tasks),calendar:array(keys.calendar),trashedTasks:[...new Set(trash.map(x=>x?.task?.id).filter(x=>typeof x==='string'))].sort()};
}
function counts(){
 const data=capture();
 $('tasks').textContent=String(data.tasks.length);
 $('calendar').textContent=String(data.calendar.length);
 return data;
}
function keyFor(kind,id){return JSON.stringify([kind,id])}
function selectionState(){
 $('apply').disabled=busy||!selected.size;
}
function setBusy(value){
 busy=value;$('publish').disabled=value;$('compare').disabled=value;$('device').disabled=value;selectionState();
}
function clearPreview(){
 preview=null;selected.clear();$('preview').hidden=true;$('candidates').replaceChildren();$('conflicts').replaceChildren();selectionState();
}
function status(message){$('status').textContent=message}
function device(){return $('device').value}
async function request(action,snapshot){
 const body={action,device:device()};
 if(snapshot)body.snapshot=snapshot;
 const response=await fetch('/api/seyveo-device-sync',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},cache:'no-store',body:JSON.stringify(body)});
 let result;try{result=await response.json()}catch{throw Error('Сервер не вернул данные переноса.')}
 if(!response.ok)throw Error(result.error||'Сервис переноса недоступен.');
 return result;
}
function show(data){
 clearPreview();
 const summary=x=>x?'дела: '+x.tasks+', события: '+x.calendar:'копия ещё не сохранена';
 status('Это устройство — '+summary(data.local)+'\nДругое устройство — '+summary(data.remote));
 if(!data.preview){status($('status').textContent+'\nСохрани копии на обоих устройствах, затем нажми «Сравнить».');return}
 if(stable(capture())!==stable(data.preview.own)){status($('status').textContent+'\nЛокальные записи изменились после сохранения копии. Сохрани новую копию перед переносом.');return}
 preview=data.preview;
 $('preview').hidden=false;
 let count=0;
 for(const kind of kinds)for(const record of preview.missing[kind]){
  count++;
  const line=document.createElement('label');line.className='row';
  const check=document.createElement('input');check.type='checkbox';
  const label=document.createElement('span');
  label.textContent=labels[kind]+' · '+record.title+(record.date||record.due?' · '+(record.date||record.due):'')+(record.time?' '+record.time:'');
  check.addEventListener('change',()=>{const key=keyFor(kind,record.id);if(check.checked)selected.set(key,{kind,record});else selected.delete(key);selectionState()});
  line.append(check,label);$('candidates').append(line);
 }
 if(!count)$('candidates').textContent='Нет недостающих записей.';
 for(const conflict of preview.conflicts){
  const item=document.createElement('li');
  item.textContent=labels[conflict.kind]+' · '+conflict.title+' — '+(conflict.reason==='different'?'разные версии':conflict.reason==='trash'?'удалено здесь':'удалено на другом устройстве');
  $('conflicts').append(item);
 }
 if(!preview.conflicts.length){const item=document.createElement('li');item.textContent='Нет расхождений.';$('conflicts').append(item)}
}
function planApply(current,original,fresh,choices){
 if(stable(current)!==stable(original.own)||stable(current)!==stable(fresh.own))throw Error('Записи здесь изменились. Сохрани новую копию и сравни снова.');
 const next={tasks:current.tasks.slice(),calendar:current.calendar.slice()};
 const ids=new Map(kinds.map(kind=>[kind,new Set(current[kind].map(x=>x.id))]));
 for(const {kind,record} of choices){
  if(!kinds.includes(kind))throw Error('Неверный вид записи.');
  const candidate=fresh.missing[kind].find(x=>x.id===record.id);
  if(!candidate||stable(candidate)!==stable(record)||ids.get(kind).has(record.id))throw Error('Другая копия изменилась. Сравни снова.');
  if(kind==='tasks'&&current.trashedTasks.includes(record.id))throw Error('Это дело было удалено здесь. Перенос остановлен.');
  next[kind].push(candidate);ids.get(kind).add(record.id);
 }
 for(const kind of kinds)if(next[kind].length>limits[kind])throw Error('Недостаточно места в текущем разделе. Ничего не изменено.');
 return next;
}
function writeAppend(current,next){
 const backups=new Map(),written=[];
 for(const kind of kinds)if(next[kind].length!==current[kind].length)backups.set(kind,localStorage.getItem(keys[kind]));
 try{
  for(const [kind] of backups){localStorage.setItem(keys[kind],JSON.stringify(next[kind]));written.push(kind);}
 }catch{
  let restored=true;
  for(const kind of written.reverse())try{const old=backups.get(kind);if(old===null)localStorage.removeItem(keys[kind]);else localStorage.setItem(keys[kind],old)}catch{restored=false}
  throw Error(restored?'Не удалось сохранить перенос. Исходные данные восстановлены.':'Не удалось завершить перенос или откат. Резервная копия до переноса сохранена на ПК.');
 }
}
async function run(action){
 if(busy)return;
 setBusy(true);
 try{const snapshot=action==='publish'?counts():undefined;show(await request(action,snapshot))}
 catch(e){clearPreview();status(e.message||'Не удалось выполнить операцию.')}
 finally{setBusy(false)}
}
$('publish').addEventListener('click',()=>run('publish'));
$('compare').addEventListener('click',()=>run('preview'));
$('device').addEventListener('change',()=>{clearPreview();status('Сохрани копию для выбранного устройства.')});
$('apply').addEventListener('click',async()=>{
 if(busy||!preview||!selected.size)return;
 if(!window.confirm('Добавить выбранные записи? Существующие записи не будут заменены.'))return;
 const original=preview,choices=[...selected.values()];
 setBusy(true);
 try{
  const fresh=(await request('preview')).preview;
  if(!fresh)throw Error('Не найдены обе копии. Сохрани их снова.');
  const current=capture(),next=planApply(current,original,fresh,choices);
  writeAppend(current,next);counts();clearPreview();
  status('Добавлено записей: '+choices.length+'. Существующие записи не заменены. Сохрани новую копию с этого устройства, чтобы сравнить ещё раз.');
 }catch(e){clearPreview();status(e.message||'Не удалось завершить перенос.')}
 finally{setBusy(false)}
});
$('device').value=/iPhone|iPod|iPad/i.test(navigator.userAgent)||(/Macintosh/i.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'iphone':'pc';
try{counts()}catch(e){status(e.message);$('publish').disabled=true;$('compare').disabled=true}
})();