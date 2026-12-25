/* SEYVEO · In-app calendar reminders v2.
 * No background/push claims, no permission prompt, no app navigation without a tap.
 * Reminders are checked while open and on return to foreground; a short catch-up
 * window prevents silent loss after the browser throttles timers.
 * The calendar's existing localStorage event schema is read-only here. */
(()=>{
'use strict';
const KEY='seyveo-calendar-events-v1';
const TASKS='seyveo-personal-tasks-v1';
const SEEN='seyveo-calendar-reminders-seen-v1';
const TIME=/^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE=/^(\d{4})-(\d{2})-(\d{2})$/;
function validLead(lead,personal=false){
 return personal?Number.isInteger(lead)&&(lead===-1||(lead>=1&&lead<=1440)):[-1,15,30,60].includes(lead);
}
function reminderTime(item){
 if(!item||typeof item.id!=='string'||typeof item.title!=='string')return null;
 const d=DATE.exec(String(item.date||'')),t=TIME.exec(String(item.time||''));
 const lead=Number(item.remind);
 if(!d||!t||!validLead(lead,item.source==='task'))return null;
 const year=Number(d[1]),month=Number(d[2]),day=Number(d[3]);
 const hour=Number(t[1]),minute=Number(t[2]);
 const start=new Date(year,month-1,day,hour,minute);
 if(start.getFullYear()!==year||start.getMonth()!==month-1||start.getDate()!==day||
  start.getHours()!==hour||start.getMinutes()!==minute)return null;
 return start.getTime();
}
function reminderKey(item){
 // Keep delivery identity stable when only the title or notes change.
 const key=[item.id,item.date,item.time,item.remind,''].join('|');
 return item.source==='task'?'task|'+key:key;
}
function reminderItems(calendar,tasks,now=new Date()){
 const events=Array.isArray(calendar)?calendar:[];
 const personal=(Array.isArray(tasks)?tasks:[]).filter(x=>x&&x.done!==true&&validLead(Number(x.remindBefore),true)).slice(-150).flatMap(x=>{
  const item={id:x.id,title:x.title,date:x.due,time:x.time,remind:Number(x.remindBefore),source:'task'};
  // Annual personal events are already projected in the calendar. Alert on
  // those occurrences too, without writing new tasks into local storage.
  if(x.repeat!=='yearly'||x.entryType!=='event'||reminderTime(item)===null)return [item];
  const [baseYear,month,day]=x.due.split('-').map(Number),year=now.getFullYear();
  const occurrences=[year,year+1].filter(y=>y>baseYear&&y<=2100).map(y=>{
   const due=[y,month,Math.min(day,new Date(y,month,0).getDate())].map(n=>String(n).padStart(2,'0')).join('-');
   return {...item,date:due};
  });
  return [item,...occurrences];
 });
 return [...events.slice(-300),...personal];
}
function dueReminders(list,now=Date.now(),seen=new Set()){
 const timestamp=now instanceof Date?now.getTime():Number(now);
 if(!Number.isFinite(timestamp)||!Array.isArray(list))return [];
 const ready=[],queued=new Set();
 for(const item of list.slice(-750)){
  const when=reminderTime(item);
  if(when===null)continue;
  const key=reminderKey(item);
  if(seen.has(key)||queued.has(key))continue;
  const until=when-timestamp,lead=Number(item.remind);
  // -1 means at the exact event time. A short grace window covers iOS
  // timer throttling when the app becomes visible, not closed-app pushes.
  // On return from a suspended iPhone tab, deliver recently missed reminders.
  // Never flood the person with appointments from long ago.
  const grace=30*60000;
  if(lead===-1?(until>0||until<=-grace):(until<=-grace||until>lead*60000))continue;
  queued.add(key);ready.push({item,when,until,key});
 }
 return ready.sort((a,b)=>a.when-b.when||String(a.item.title).localeCompare(String(b.item.title),'ru'));
}
if(typeof module!=='undefined'&&module.exports){
 module.exports={reminderTime,reminderKey,dueReminders,reminderItems};
}
if(typeof document==='undefined'||typeof window==='undefined')return;
const seen=new Set(),receipts=new Map();
// Migrate receipts from the old key format, which included updatedAt.
function stableReceiptKey(key){return key.replace(/\|\d{4}-\d{2}-\d{2}T[^|]+$/,'|');}
function refreshSeen(){
 const fresh=Date.now()-14*86400000;
 try{
  const saved=JSON.parse(localStorage.getItem(SEEN)||'[]');
  if(Array.isArray(saved))for(const x of saved.slice(-500))if(x&&typeof x.key==='string'&&Number(x.at)>=fresh){const key=stableReceiptKey(x.key);receipts.set(key,Math.max(receipts.get(key)||0,Number(x.at)));}
 }catch{}
 for(const [key,at] of receipts)if(at<fresh)receipts.delete(key);
 seen.clear();for(const key of receipts.keys())seen.add(key);
}
refreshSeen();
let panel=null,closeTimer=0,current=null,homeKey=null;
function persist(key){
 refreshSeen();
 receipts.set(key,Date.now());seen.add(key);
 try{
  localStorage.setItem(SEEN,JSON.stringify([...receipts].sort((a,b)=>a[1]-b[1]).slice(-500).map(([key,at])=>({key,at}))));
 }catch{}
}
function events(){
 const read=key=>{try{const source=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(source)?source:[]}catch{return []}};
 return reminderItems(read(KEY),read(TASKS));
}
function discreet(){
 try{return localStorage.getItem('seyveo-discreet-mode-v1')==='on'||window.SEYVEO_DISCREET_MODE===true}
 catch{return window.SEYVEO_DISCREET_MODE===true}
}
function canShow(){
 return !document.hidden&&!document.querySelector('dialog[open]')&&!window.SEYVEO_PREMIERE?.isActive?.();
}
function removePanel(){
 clearTimeout(closeTimer);closeTimer=0;
 if(panel){panel.remove();panel=null}
 const key=homeKey;homeKey=null;current=null;
 if(key)window.SEYVEO_HOME_AGENDA_REMINDER?.clear?.(key);
}
function close(){
 removePanel();
 setTimeout(check,150);
}
function updateText(){
 if(!panel||!current)return;
 const title=panel.querySelector('.seyveo-reminder-title');
 const copy=panel.querySelector('.seyveo-reminder-copy');
 const minutes=Math.max(0,Math.ceil((current.when-Date.now())/60000));
 const privateMode=discreet();
 title.textContent=privateMode?'Запланированное напоминание':String(current.item.title).trim().slice(0,140);
 const elapsed=Math.floor((Date.now()-current.when)/60000),where=current.item.source==='task'?'Мои дела':'календарь';
 const when=minutes>0?'Через '+minutes+' мин':elapsed>0?'Начало '+elapsed+' мин назад':'Сейчас';
 title.dataset.when=when;
 copy.textContent=when+' · Откройте '+where+', чтобы '+(privateMode?'узнать подробности.':'посмотреть планы.');
}
function show(next){
 const agenda=window.SEYVEO_HOME_AGENDA_REMINDER;
 if(!location.hash||location.hash==='#home'){
  // Home uses only its existing agenda. While its renderer is booting, the
  // keyboard is open, or another Home scene is active, wait rather than
  // showing a duplicate top overlay. No new reminder is synthesized here.
  if(!agenda?.isHome?.()||!agenda.show(next))return;
  current=next;homeKey=next.key;persist(next.key);
  closeTimer=setTimeout(close,45000);return;
 }
 current=next;
 const host=document.createElement('section');panel=host;
 host.className='seyveo-reminder';
 host.setAttribute('role','status');host.setAttribute('aria-live','polite');
 const isTask=next.item.source==='task';
 const caption=document.createElement('span');caption.className='seyveo-reminder-caption';caption.textContent=isTask?'SEYVEO · МОИ ДЕЛА':'SEYVEO · КАЛЕНДАРЬ';
 const title=document.createElement('strong');title.className='seyveo-reminder-title';
 const copy=document.createElement('p');copy.className='seyveo-reminder-copy';
 const controls=document.createElement('div');controls.className='seyveo-reminder-actions';
 const open=document.createElement('button');open.type='button';open.textContent=isTask&&!next.item.date?'Мои дела':'Календарь';open.setAttribute('aria-label','Открыть '+(isTask&&!next.item.date?'мои дела':'календарь'));
 const dismiss=document.createElement('button');dismiss.type='button';dismiss.textContent='Понятно';dismiss.setAttribute('aria-label','Закрыть напоминание');
 open.addEventListener('click',()=>{
  const date=current?.item?.date;
  close();
  if(isTask){if(date)window.dispatchEvent(new CustomEvent('seyveo:tasks-focus-date',{detail:{date}}));else if(location.hash!=='#tasks')location.hash='#tasks';}
  else{if(location.hash!=='#calendar')location.hash='#calendar';else window.dispatchEvent(new Event('seyveo:calendar-open'));if(date)window.dispatchEvent(new CustomEvent('seyveo:calendar-focus-date',{detail:{date}}));}
 });
 dismiss.addEventListener('click',close);
 controls.append(open,dismiss);host.append(caption,title,copy,controls);
 document.body.append(host);updateText();persist(next.key);
 // A short-lived toast was too easy to miss, especially for older users.
 closeTimer=setTimeout(close,45000);
}
function check(){
 if(!canShow()){
  if(homeKey)removePanel();
  if(panel){panel.hidden=true;clearTimeout(closeTimer);closeTimer=0;}
  return;
 }
 refreshSeen();
 const list=events();
 if(homeKey){
  const item=list.find(x=>reminderKey(x)===homeKey);
  const agenda=window.SEYVEO_HOME_AGENDA_REMINDER;
  if(!item||!agenda?.isHome?.()||!agenda.active(homeKey)||Date.now()-current.when>=30*60000)removePanel();
  else{current.item=item;agenda.update?.(current);return;}
 }
 if(panel){
  const item=list.find(x=>reminderKey(x)===current?.key);
  if(!item||Date.now()-current.when>=30*60000){removePanel();}
  else{
   current.item=item;
   const agenda=window.SEYVEO_HOME_AGENDA_REMINDER;
   if(!location.hash||location.hash==='#home'){
    panel.hidden=true;
    if(agenda?.isHome?.()&&agenda.show(current)){
     panel.remove();panel=null;homeKey=current.key;clearTimeout(closeTimer);closeTimer=setTimeout(close,45000);
    }
    return;
   }
   if(panel.hidden){panel.hidden=false;clearTimeout(closeTimer);closeTimer=setTimeout(close,45000);}updateText();return;
  }
 }
 const next=dueReminders(list,Date.now(),seen)[0];
 if(next)show(next);
}
window.addEventListener('seyveo:home-reminder-dismissed',event=>{if(homeKey&&event.detail?.key===homeKey){removePanel();setTimeout(check,150);}});
window.addEventListener('hashchange',()=>{if(panel&&(!location.hash||location.hash==='#home'))panel.hidden=true;setTimeout(check,100);});
window.addEventListener('seyveo:calendar-changed',check);
window.addEventListener('seyveo:tasks-changed',check);
window.addEventListener('seyveo:personal-tasks-changed',check);
window.addEventListener('seyveo:future-committed',check);
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===TASKS||event.key===SEEN||event.key==='seyveo-discreet-mode-v1')check()});
window.addEventListener('focus',check);
document.addEventListener('visibilitychange',check);
window.setInterval(check,15000);
setTimeout(check,1100);
})();