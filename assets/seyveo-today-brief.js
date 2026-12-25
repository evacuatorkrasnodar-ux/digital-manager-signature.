/* Private daily briefing shared by the standalone chat, embedded chat and Home.
   A briefing is read-only. It is not sent to chat providers or written to history. */
((root)=>{
'use strict';
const pad=n=>String(n).padStart(2,'0');
const dateKey=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const validDate=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00');return Number.isFinite(d.getTime())&&dateKey(d)===value;
};
const clock=value=>typeof value==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)?value:'';
const text=value=>typeof value==='string'?value.replace(/[\u0000-\u001f\u007f]+/g,' ').replace(/\s+/gu,' ').trim().slice(0,140):'';
const normalize=value=>String(value||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
 .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей)[,!.\s]+/u,'').replace(/[?!.,…]+$/u,'').trim().replace(/\s+/gu,' ');
function intent(value){
 const q=normalize(value);
 if(/^(?:открой|покажи) (?:мне )?(?:мой )?календарь(?: (?:на )?сегодня)?$/u.test(q))return 'calendar';
 if(/^(?:что у меня сегодня(?: по (?:плану|делам|планам))?|какие (?:у меня )?(?:дела|планы|встречи) (?:на )?сегодня|что запланировано (?:на )?сегодня|что (?:мне|у меня) сегодня (?:надо сделать|нужно сделать|предстоит)|(?:покажи|скажи|расскажи) (?:мне )?(?:дела|планы|расписание) (?:на )?сегодня)$/u.test(q))return 'today';
 return '';
}
// Part-of-day questions are local schedule requests, not creation commands.
function dayPeriod(value){
 const q=normalize(value);
 const m=q.match(/^(?:что (?:у меня|мне)(?: запланировано| предстоит)?|какие (?:у меня )?(?:дела|планы|встречи|события)|что запланировано|(?:покажи|скажи|расскажи) (?:мне )?(?:дела|планы|расписание)) (?:сегодня )?(?:на )?(утро|утром|день|днем|вечер|вечером|ночь|ночью)(?: сегодня)?$/u);
 if(!m)return '';
 return ['утро','утром'].includes(m[1])?'morning':['день','днем'].includes(m[1])?'day':['вечер','вечером'].includes(m[1])?'evening':'night';
}
const periods={
 morning:{label:'утро',hours:[6,12]},day:{label:'день',hours:[12,18]},
 evening:{label:'вечер',hours:[18,24]},night:{label:'ночь',hours:[0,6]}
};
function blocked(){
 try{return root.SEYVEO_DISCREET_MODE===true||root.localStorage.getItem('seyveo-discreet-mode-v1')==='on';}
 catch{return true;}
}
const storageRows=key=>{
 const rows=JSON.parse(root.localStorage.getItem(key)||'[]');
 if(!Array.isArray(rows))throw Error('schedule unavailable');
 return rows;
};
function taskMatches(row,date){
 if(row.due===date)return true;
 if(row.repeat!=='yearly'||row.entryType!=='event'||!validDate(row.due))return false;
 const base=new Date(row.due+'T12:00:00'),year=Number(date.slice(0,4)),month=base.getMonth();
 if(year<base.getFullYear()||year>2100)return false;
 return dateKey(new Date(year,month,Math.min(base.getDate(),new Date(year,month+1,0,12).getDate()),12))===date;
}
function collect(date){
 const rows=[];
 for(const raw of storageRows('seyveo-personal-tasks-v1')){
  if(!raw||typeof raw.id!=='string'||raw.done===true||!taskMatches(raw,date))continue;
  const title=text(raw.title);if(title)rows.push({title,time:clock(raw.time),kind:'task'});
 }
 for(const raw of storageRows('seyveo-calendar-events-v1')){
  if(!raw||typeof raw.id!=='string'||raw.kind==='business'||raw.date!==date)continue;
  const title=text(raw.title);if(title)rows.push({title,time:clock(raw.time),kind:'event'});
 }
 return rows;
}
const workerURL=root.document?.currentScript?.src
 ?new URL('./seyveo-ics-worker.js?v=20261220-ics-import-v1',root.document.currentScript.src):null;
function imported(packs,date){
 if(!packs.length)return Promise.resolve({rows:[],partial:false});
 if(!workerURL||typeof root.Worker!=='function')return Promise.resolve({rows:[],partial:true});
 const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+1);
 return new Promise(resolve=>{
  let worker,timer;
  const finish=result=>{clearTimeout(timer);worker?.terminate();resolve(result);};
  try{
   worker=new root.Worker(workerURL);
   timer=setTimeout(()=>finish({rows:[],partial:true}),4500);
   worker.onmessage=event=>{
    const report=event.data?.result;
    if(!event.data?.ok||!Array.isArray(report?.rows)){finish({rows:[],partial:true});return;}
    const rows=report.rows.filter(x=>x.date===date&&x.kind==='personal'&&text(x.title))
     .map(x=>({title:text(x.title),time:clock(x.time),kind:'event'}));
    finish({rows,partial:report.truncated===true});
   };
   worker.onerror=()=>finish({rows:[],partial:true});
   worker.postMessage({action:'rows',packs,from:date,to:dateKey(d)});
  }catch{finish({rows:[],partial:true});}
 });
}
const noun=n=>n%100>=11&&n%100<=14?'дел':n%10===1?'дело':n%10>=2&&n%10<=4?'дела':'дел';
const numWords=['нет','одно','два','три','четыре','пять','шесть','семь','восемь','девять','десять'];
function summarize(rows,now){
 const sorted=[...rows].sort((a,b)=>(a.time||'24:00').localeCompare(b.time||'24:00'));
 const time=pad(now.getHours())+':'+pad(now.getMinutes());
 const next=sorted.find(r=>r.time>=time)||sorted.find(r=>!r.time)||null;
 const count=sorted.length;
 const amount=(numWords[count]||String(count))+' '+noun(count);
 return {count,rows:sorted.slice(0,8),next,
  title:count?'Сегодня '+amount+'.':'На сегодня дел нет.',
  short:count?count+' '+noun(count):'Дел нет',
  description:next?(next.time?next.time+' · ':'')+next.title:count?'Предстоящих записей нет':'На сегодня',
  speech:count?'Сегодня '+amount+'.'+(next?' '+(next.time?'Ближайшее в '+next.time+': ':'Без указанного времени: ')+next.title+'.':' Предстоящих записей больше нет.'):'На сегодня дел нет.'};
}
async function read(now=new Date(),period=''){
 const date=dateKey(now);
 if(blocked())return {status:'private',date,title:'Открой личное пространство, чтобы посмотреть дела.'};
 let rows;
 try{rows=collect(date);}catch{return {status:'unavailable',date,title:'Не удалось прочитать дела и календарь.'};}
 let supplement;
 try{supplement=await imported(storageRows('seyveo-imported-calendar-v1'),date);}
 catch{supplement={rows:[],partial:true};}
 if(blocked())return {status:'private',date,title:'Открой личное пространство, чтобы посмотреть дела.'};
 const part=periods[period];
 const all=[...rows,...supplement.rows];
 const filtered=part?all.filter(row=>row.time&&Number(row.time.slice(0,2))>=part.hours[0]&&Number(row.time.slice(0,2))<part.hours[1]):all;
 const plan=summarize(filtered,now);
 if(part){
  const count=plan.count,amount=(numWords[count]||String(count))+' '+noun(count);
  plan.title=count?'На '+part.label+' — '+amount+'.':'На '+part.label+' дел с указанным временем нет.';
  plan.speech=plan.title;
 }
 if(supplement.partial){
  plan.title=plan.count?(part?'На '+part.label+' найдено: ':'Сегодня найдено: ')+plan.count+' '+noun(plan.count)+'.':'Не удалось проверить все календари.';
  plan.speech=plan.title+(plan.next?' Ближайшее: '+(plan.next.time?plan.next.time+' — ':'')+plan.next.title+'.':'');
  if(!plan.count){plan.short='Дела';plan.description='Не все календари доступны';}
 }
 return {...plan,status:'ok',partial:supplement.partial,date};
}
function calendarURL(date){
 const url=new URL('./index.html',root.location.href);
 if(validDate(date))url.searchParams.set('seyveoCalendarDate',date);
 url.hash='#calendar';return url.href;
}
function openCalendar(date=dateKey(new Date())){
 if(!validDate(date))return false;
 if(root.location.hash!=='#calendar')root.location.hash='#calendar';
 root.requestAnimationFrame(()=>root.dispatchEvent(new CustomEvent('seyveo:calendar-focus-date',{detail:{date}})));
 return true;
}
function card(plan,onOpen){
 if(plan?.status!=='ok'||blocked())return null;
 const doc=root.document;
 const node=doc.createElement('section');node.className='sv-today-reply';node.setAttribute('aria-label','Расписание на сегодня');
 if(plan.rows.length){
  const list=doc.createElement('ul');list.className='sv-today-reply-list';
  for(const entry of plan.rows){
   const item=doc.createElement('li'),time=doc.createElement('span'),title=doc.createElement('span');
   time.className='sv-today-reply-time';time.textContent=entry.time||'Без времени';title.textContent=entry.title;
   item.append(time,title);list.append(item);
  }
  node.append(list);
 }
 if(plan.count>plan.rows.length||plan.partial){
  const more=doc.createElement('p');more.className='sv-today-reply-more';
  more.textContent=plan.partial?'Часть календарей не удалось прочитать.':'Ещё '+(plan.count-plan.rows.length)+' в календаре.';
  node.append(more);
 }
 const btn=doc.createElement('button');btn.type='button';btn.className='sv-today-reply-open';
 btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h.01m4 0h.01m4 0h.01m-8 3h.01m4 0h.01"/></svg><span>Открыть календарь</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
 btn.onclick=()=>typeof onOpen==='function'?onOpen(plan.date):openCalendar(plan.date);
 node.append(btn);return node;
}
/* Home briefing: replace only the launcher/date slot. No chat navigation,
   cloud conversation, history write, or made-up records. */
let homeRevision=0,homePanel=null;
function isHome(){
 const doc=root.document;
 return !!doc&&!doc.hidden&&(!root.location.hash||root.location.hash==='#home')&&
  doc.getElementById('homePage')?.hidden===false&&(!doc.documentElement.dataset.s30Scene||doc.documentElement.dataset.s30Scene==='hello');
}
function homeIntent(value){return intent(value)==='today'||!!dayPeriod(value);}
function clearHome(stop=false){
 ++homeRevision;
 homePanel?.remove();homePanel=null;
 root.document?.documentElement.classList.remove('sv-home-plan-active');
 if(stop)root.SEYVEO_PRIVATE_VOICE?.stop?.();
}
function homeFrame(title){
 const doc=root.document,stage=doc.getElementById('stage');
 if(!stage)return null;
 if(!homePanel){
  homePanel=doc.createElement('section');homePanel.id='svHomePlanReply';
  homePanel.setAttribute('aria-label','Ответ Сэйви о планах');
  homePanel.setAttribute('aria-live','polite');
  stage.append(homePanel);doc.documentElement.classList.add('sv-home-plan-active');
 }
 const top=doc.createElement('header'),heading=doc.createElement('strong'),close=doc.createElement('button');
 top.className='sv-home-plan-header';heading.textContent=title;
 close.type='button';close.className='sv-home-plan-close';close.setAttribute('aria-label','Закрыть планы');
 close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
 close.onclick=()=>clearHome(true);top.append(heading,close);homePanel.replaceChildren(top);
 return homePanel;
}
function homeSpeech(plan){
 const rows=plan.rows||[];
 if(!rows.length)return plan.title;
 return plan.title+' '+rows.slice(0,5).map(row=>(row.time?'В '+row.time+' — ':'Без времени — ')+row.title+'.').join(' ')+(plan.count>5?' Остальные записи в календаре.':'');
}
async function showHomeQuestion(value,speak){
 if(!isHome()||!homeIntent(value))return false;
 clearHome();
 const revision=++homeRevision;
 const period=dayPeriod(value);
 if(!homeFrame('Смотрю планы…'))return false;
 const plan=await read(new Date(),period);
 if(revision!==homeRevision||!isHome()){if(revision===homeRevision)clearHome();return false;}
 if(blocked()&&plan.status!=='private'){clearHome();return false;}
 const frame=homeFrame(plan.title);
 const body=card(plan,date=>{clearHome(true);openCalendar(date);});
 if(body)frame.append(body);
 if(typeof speak==='function')speak(homeSpeech(plan));
 return true;
}
const api=Object.freeze({dateKey,validDate,intent,dayPeriod,homeIntent,isHome,blocked,collect,summarize,read,calendarURL,openCalendar,card,showHomeQuestion,clearHome});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(!root.document)return;
root.SEYVEO_TODAY_BRIEF=api;
root.addEventListener('hashchange',()=>{if(!isHome()&&homePanel)clearHome(true);});
root.addEventListener('storage',()=>{if(blocked()&&homePanel)clearHome(true);});
root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden&&homePanel)clearHome(true);});
root.document.addEventListener('seyveo:assistant-presence',event=>{
 if(homePanel&&['listening','ack','text'].includes(event.detail?.phase))clearHome();
});
if(typeof root.MutationObserver==='function'){
 new root.MutationObserver(()=>{if(homePanel&&!isHome())clearHome(true);}).observe(root.document.documentElement,{attributes:true,attributeFilter:['data-s30-scene']});
}
const url=new URL(root.location.href);
const date=url.searchParams.get('seyveoCalendarDate');
if(url.pathname.endsWith('/index.html')&&url.hash==='#calendar'&&validDate(date)){
 url.searchParams.delete('seyveoCalendarDate');
 root.history.replaceState(root.history.state,'',url.href);
 const focus=()=>root.requestAnimationFrame(()=>openCalendar(date));
 if(root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',focus,{once:true});else focus();
}
})(typeof window!=='undefined'?window:globalThis);
