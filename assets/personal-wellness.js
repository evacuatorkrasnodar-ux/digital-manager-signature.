/* SEYVEO Signature · one local, opt-in personal health and care extension.
   Existing space records remain the source of truth for pressure, pulse and steps.
   No medical decisions, cloud sync, automatic sensors or background reminders. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),host=$('calendarPersonalTools');
const KEY='seyveo-private-health-care-v1';
const pad=n=>String(n).padStart(2,'0');
const dateKey=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dateOk=value=>{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T12:00:00');return Number.isFinite(d.getTime())&&dateKey(d)===value;
};
const text=(tag,value,cls)=>{
 const el=document.createElement(tag);if(cls)el.className=cls;
 el.textContent=String(value);return el;
};
const stamp=value=>dateOk(value)?new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'short'}).format(new Date(value+'T12:00:00')):'—';
const format=n=>new Intl.NumberFormat('ru-RU').format(n);
const def=()=>({water:{},waterGoal:0,sessions:{},medications:[],medLogs:{},medTakenAt:{},sleep:[],sleepSchedule:null,cycleEnabled:false,cycleLength:28,cycles:[]});
function validSleepTime(t){return typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t)}
function sleepMinutes(bed,wake){
 if(!validSleepTime(bed)||!validSleepTime(wake))return null;
 const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 return (mins(wake)-mins(bed)+1440)%1440;
}
function sleepDurationLabel(mins){return Math.floor(mins/60)+' ч '+pad(mins%60)+' мин'}
function load(){
 try{
  const value=JSON.parse(localStorage.getItem(KEY)||'null');
  if(!value||typeof value!=='object'||Array.isArray(value))return def();
  const base=def();
  for(const name of ['water','sessions','medLogs','medTakenAt'])if(value[name]&&typeof value[name]==='object'&&!Array.isArray(value[name]))base[name]=value[name];
  for(const name of ['medications','sleep','cycles'])if(Array.isArray(value[name]))base[name]=value[name].slice(-250);
  base.waterGoal=Number.isInteger(value.waterGoal)&&value.waterGoal>=0&&value.waterGoal<=6000?value.waterGoal:0;
  const plan=value.sleepSchedule;
  if(plan&&validSleepTime(plan.bed)&&validSleepTime(plan.wake)&&plan.bed!==plan.wake)base.sleepSchedule={bed:plan.bed,wake:plan.wake};
  base.cycleEnabled=value.cycleEnabled===true;
  base.cycleLength=Number.isInteger(value.cycleLength)&&value.cycleLength>=21&&value.cycleLength<=45?value.cycleLength:28;
  return base;
 }catch{return def()}
}
let state=load(),space='',careTool='',healthTool='',session=null,timer=0,lastWater=0,lastWaterDate='';
/* Shared read-only watch data is initialized before any Care DOM mounting. */
const HARMONY_KEY='seyveo-harmony-v1';
const HABITS=Object.freeze({
 water:{label:'Вода',unit:'мл',max:6000,goal:0,icon:'water'},
 steps:{label:'Шаги',unit:'',max:200000,goal:0,icon:'steps'},
 breath:{label:'Дыхание',unit:'практик',max:20,goal:1,icon:'breath'},
 eyes:{label:'Отдых для глаз',unit:'пауз',max:30,goal:1,icon:'eyes'},
 sleep:{label:'Сон',unit:'ч',max:24,goal:0,icon:'sleep',note:'По записи сна в разделе «Здоровье».'},
 stretch:{label:'Разминка',unit:'мин',max:1440,goal:0,icon:'stretch'},
 outdoors:{label:'Свежий воздух',unit:'мин',max:1440,goal:0,icon:'outdoors'},
 meditation:{label:'Медитация',unit:'мин',max:1440,goal:0,icon:'meditation'},
 digital:{label:'Цифровой отдых',unit:'мин',max:1440,goal:0,icon:'digital'},
 morning:{label:'Утренний ритуал',unit:'',max:1,goal:1,icon:'morning'},
 reading:{label:'Чтение',unit:'мин',max:1440,goal:0,icon:'reading'},
 gratitude:{label:'Благодарность',unit:'',max:1,goal:1,icon:'gratitude'}
});

let harmonyIconSerial=0;
function harmonyIcon(key){
 const id='svci-'+(++harmonyIconSerial),jade='url(#'+id+'-j)',pearl='url(#'+id+'-p)',edge='url(#'+id+'-e)',metal='url(#'+id+'-m)';
 // A restrained platinum hairline beneath the darker jade edge gives a machined finish.
 const p=(d,fill='none',stroke=edge,w=1.45)=>{
  const path='<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
  return stroke===edge?'<path d="'+d+'" fill="none" stroke="'+metal+'" stroke-width="'+(w+1.05)+'"/>'+path:path;
 };
 const c=(x,y,r,fill=jade,stroke='none',w=1)=>{
  const shape='<circle cx="'+x+'" cy="'+y+'" r="'+r+'"';
  return (stroke===edge?shape+' fill="none" stroke="'+metal+'" stroke-width="'+(w+.9)+'"/>':'')+shape+' fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>';
 };
 const light=(d)=>p(d,'none','#ffffff',.9);
 const line=d=>p(d,'none','#216d68',1.55);
 const art={
  water:()=>p('M16 3C13.1 8 7 14.4 7 20a9 9 0 0 0 18 0C25 14.4 18.9 8 16 3Z',pearl)+p('M8.2 19.2c3.2-2.6 6.1 1.8 9.1.5 2.4-1.1 4.1-1.7 6.5-.7l.1 1.3a7.9 7.9 0 0 1-15.8 0Z',jade,'none')+light('M11 21.3a5 5 0 0 0 3 4.2'),
  steps:()=>'<g transform="rotate(-18 10 20)">'+p('M9.6 13.4c-3.5 0-5.3 3.8-4.1 7.1.6 1.7 1.7 2.4 1.7 4.4 0 2.9 2.8 4 4.8 2.4 1.8-1.4 1.2-3.7 1.9-6.1 1.1-3.7-.7-7.8-4.3-7.8Z',jade)+c(5.6,10.8,1.3)+c(8.7,9.1,1.55)+c(12.1,9.8,1.35)+'</g><g transform="rotate(18 22 12)">'+p('M22.1 9.1c-3.5 0-5.1 4-4.1 7.7.7 2.4.1 4.7 1.9 6.1 2 1.6 4.8.5 4.8-2.4 0-2 1.1-2.7 1.7-4.4 1.2-3.3-.7-7-4.3-7Z',jade)+c(18.9,5.9,1.35)+c(22.1,4.7,1.55)+c(25.3,6.1,1.3)+'</g>',
  breath:()=>p('M3.5 12h16.2c6.6 0 6.6-9.2.9-9.2-2.6 0-4.3 1.8-4.3 3.9','none',edge,2.1)+p('M3.5 17h21.2c5.1 0 5.1 7.2.3 7.2-1.9 0-3.1-1.3-3.1-2.9','none',jade,2.1)+p('M5 22h8.5c4.5 0 4.5 6.4.4 6.4-1.8 0-2.8-1.2-2.8-2.5','none',edge,1.8),
  eyes:()=>p('M2.8 16C6.5 10 11.2 7.6 16 7.6S25.5 10 29.2 16C25.5 22 20.8 24.4 16 24.4S6.5 22 2.8 16Z',pearl)+c(16,16,6.6,jade,edge,1)+c(16,16,3.2,'#174c47')+c(14.1,13.4,1.5,'#fff'),
  sleep:()=>p('M21.5 3.2A13 13 0 1 0 28.1 23.7 11 11 0 0 1 21.5 3.2Z',jade)+light('M9 10.1a10 10 0 0 0 3.9 14.4')+p('M25 5.3v6.2M21.9 8.4h6.2M28 13.4v3.6M26.2 15.2h3.6','none',edge,1.2),
  stretch:()=>p('M4.1 10.1c.5-.6 1.3-.6 2-.2 3.9 2.4 6.8 3.4 9.9 3.4 4.1 0 7.3-1.6 10-4 .7-.6 1.6-.5 2 .1.5.7.2 1.4-.4 2-3.1 3.1-6.1 4.8-9 5.4l-.7 4.2 6.5 6.8c.5.6.4 1.2-.1 1.6-.6.5-1.4.3-1.9-.2l-7-6.2-5.8 6.2c-.6.6-1.3.6-1.8.1-.5-.4-.5-1.1-.1-1.7l6.1-7.5.2-3.3c-3.7-.5-6.7-2.1-9.5-4.7-.6-.6-.9-1.3-.4-2Z',jade,edge,.85)+c(16,6.1,3.25,jade,edge,.85)+light('M14.2 5a2.1 2.1 0 0 1 1.8-1.1')+p('M6.5 12.2c4 2.5 7.2 3 10 2.6','none','#b8e3d5',.8),
  outdoors:()=>p('M14 23h4v5.5h-4Z',jade,edge,.85)+p('M16 14.8 28 24.5Q28.5 25.2 27.1 25.2H4.9Q3.5 25.2 4 24.5Z',jade,edge,1)+p('M16 8.7 25.7 18.5Q26.2 19.2 25 19.2H7Q5.8 19.2 6.3 18.5Z',jade,edge,1)+p('M16 2.8 22.8 13.2Q23.2 13.9 22.1 13.9H9.9Q8.8 13.9 9.2 13.2Z',jade,edge,1)+p('M16 4.5 11 12.3M12.5 15 8.8 17.7M10.7 21.3 7 23.8','none','#d5f0e5',1.05),
  meditation:()=>p('M16 26C9 26 4.4 21.5 3 16.8c6.8-.6 11 2.8 13 9.2Z',jade)+p('M16 26c7 0 11.6-4.5 13-9.2-6.8-.6-11 2.8-13 9.2Z',jade)+p('M16 25.7C9.7 22.2 6.8 14.9 8 9.3c5.8 1.8 8.6 8.6 8 16.4ZM16 25.7c6.3-3.5 9.2-10.8 8-16.4-5.8 1.8-8.6 8.6-8 16.4Z',pearl)+p('M16 3.8c-5.7 6.4-6.8 14.5 0 21.6 6.8-7.1 5.7-15.2 0-21.6Z',pearl)+light('M16 7.3v13'),
  digital:()=>p('M10.2 3h11.6a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H10.2a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z',jade,edge,1.1)+p('M10.7 6.5h10.6a1.3 1.3 0 0 1 1.3 1.3v14.6a1.3 1.3 0 0 1-1.3 1.3H10.7a1.3 1.3 0 0 1-1.3-1.3V7.8a1.3 1.3 0 0 1 1.3-1.3Z',pearl,'none')+p('M13.5 4.8h5','none','#effbf7',.8)+c(16,26.2,1.15,pearl)+p('M4.1 4.5 27.9 28.3','none','#f8fbfa',3.65)+p('M4.1 4.5 27.9 28.3','none',edge,1.85)+p('M5 4.4 27.7 27.1','none','#81b7a7',.55),
  morning:()=>p('M6.5 23a9.5 9.5 0 0 1 19 0Z',jade)+p('M3 23h26M16 3v4M5.2 8.4l2.8 3M26.8 8.4l-2.8 3M3.1 16.1l3.6 1M28.9 16.1l-3.6 1','none',edge,1.6)+light('M10 19.4a7 7 0 0 1 6-4.2'),
  reading:()=>p('M16 8.4C11.3 4.5 7.2 4.5 3.8 6.4v18c4.2-1.6 8.2-1 12.2 2.1 4-3.1 8-3.7 12.2-2.1v-18C24.8 4.5 20.7 4.5 16 8.4Z',pearl)+line('M16 8.4v18M6.8 12.1c2.3-.5 4.2-.1 6 1M6.8 16.1c2.3-.5 4.2-.1 6 1')+p('M20.5 6.1v9l2.1-1.8 2.2 1.8V5.8Z',jade,'none'),
  gratitude:()=>p('M16 27S3.4 19.1 3.4 11.8C3.4 5.6 11.1 3 16 9c4.9-6 12.6-3.4 12.6 2.8C28.6 19.1 16 27 16 27Z',pearl)+p('M6.4 16h5l2.5-5.1 3.2 9.7 2.7-5.1h5.7','none',jade,1.65)+light('M7.5 10.3a4.2 4.2 0 0 1 4.5-2')
 };
 const defs='<defs><linearGradient id="'+id+'-j" gradientUnits="userSpaceOnUse" x1="5" y1="3" x2="27" y2="30"><stop stop-color="#b7e0d1"/><stop offset=".25" stop-color="#72b4a1"/><stop offset=".48" stop-color="#287d70"/><stop offset=".72" stop-color="#216d68"/><stop offset="1" stop-color="#124641"/></linearGradient><linearGradient id="'+id+'-p" gradientUnits="userSpaceOnUse" x1="4" y1="3" x2="28" y2="30"><stop stop-color="#fff"/><stop offset=".32" stop-color="#fbfdfc"/><stop offset=".62" stop-color="#e4ede9"/><stop offset="1" stop-color="#abc7bf"/></linearGradient><linearGradient id="'+id+'-e" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="27" y2="30"><stop stop-color="#60998a"/><stop offset=".33" stop-color="#216d68"/><stop offset=".72" stop-color="#174c47"/><stop offset="1" stop-color="#2a776b"/></linearGradient><linearGradient id="'+id+'-m" gradientUnits="userSpaceOnUse" x1="3" y1="2" x2="27" y2="30"><stop stop-color="#fff"/><stop offset=".26" stop-color="#dbe7e2"/><stop offset=".48" stop-color="#a1b7b0"/><stop offset=".67" stop-color="#f8fcfa"/><stop offset="1" stop-color="#a7bdb5"/></linearGradient></defs>';
 const optical={water:1.04,steps:1.02,breath:.97,eyes:1.02,sleep:.96,stretch:1,outdoors:1.02,meditation:1,digital:1.04,morning:1,reading:1.02,gratitude:1.04};
 const name=Object.prototype.hasOwnProperty.call(art,key)?key:'gratitude',scale=optical[name];
 return '<svg class="sv-care-signature-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false">'+defs+'<g stroke-linecap="round" stroke-linejoin="round" transform="translate(16 16) scale('+scale+') translate(-16 -16)">'+art[name]()+'</g></svg>';
}
function readHarmony(){
 let raw={};try{raw=JSON.parse(localStorage.getItem(HARMONY_KEY)||'{}')||{}}catch{}
 const saved=Array.isArray(raw.slots)?[...new Set(raw.slots.filter(k=>Object.prototype.hasOwnProperty.call(HABITS,k)))].slice(0,12):[];
 const slots=saved;
 const reminders={};for(const k of Object.keys(HABITS)){const v=raw.reminders?.[k];if(v&&typeof v.time==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time))reminders[k]={time:v.time,enabled:v.enabled===true};}
 const goals={};for(const [k,h] of Object.entries(HABITS)){const v=raw.goals?.[k];goals[k]=typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=h.max?v:h.goal}
 return {slots,goals,reminders,face:raw.face===true,facePlace:['watch','widget','wallpaper','home'].includes(raw.facePlace)?raw.facePlace:'',homeTime:typeof raw.homeTime==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.homeTime)?raw.homeTime:'',logs:raw.logs&&typeof raw.logs==='object'&&!Array.isArray(raw.logs)?raw.logs:{},sound:raw.sound===true,moments:raw.moments&&typeof raw.moments==='object'&&!Array.isArray(raw.moments)?raw.moments:{}};
}

function habitReading(key,h){
 const meta=HABITS[key],date=today();let value=null,goal=key==='water'?state.waterGoal:h.goals[key];
 if(key==='water')value=Number(state.water[date])||0;
 else if(key==='steps')value=stepCount(getStep(date));
 else if(key==='breath'||key==='eyes')value=Number(state.sessions[date]?.[key])||0;
 else if(key==='sleep'){const row=state.sleep.find(x=>x?.date===date);value=row&&Number.isFinite(Number(row.hours))?Number(row.hours):null}
 else {const v=h.logs[date]?.[key];value=typeof v==='number'&&Number.isFinite(v)?v:null}
 const ratio=goal>0?Math.max(0,Math.min(1,(value||0)/goal)):0;
 return {value,goal,ratio,meta};
}

const PWH_SVG='http://www.w3.org/2000/svg';
function harmonyPoint(radius,angle){const a=angle*Math.PI/180;return [160+radius*Math.cos(a),160+radius*Math.sin(a)].map(v=>Math.round(v*1000)/1000)}
function harmonyArc(radius,from,to){const a=harmonyPoint(radius,from),b=harmonyPoint(radius,to);return 'M'+a.join(' ')+' A'+radius+' '+radius+' 0 '+(to-from>180?1:0)+' 1 '+b.join(' ')}
function harmonySector(n,i,picking=false){
 const step=360/n,center=-90-step/2+i*step,gap=n===1?.01:0,from=center-step/2+gap,to=center+step/2-gap;
 const inner=picking?48:27,outer=145.5,innerEnd=harmonyPoint(inner,to),innerStart=harmonyPoint(inner,from);
 const path=harmonyArc(outer,from,to)+' L'+innerEnd.join(' ')+' A'+inner+' '+inner+' 0 '+(to-from>180?1:0)+' 0 '+innerStart.join(' ')+' Z';
 const arc=harmonyArc(150,from+Math.min(1.2,step*.04),to-Math.min(1.2,step*.04));
 const sweep=harmonyArc((inner+outer)/2,from,to);
 const seam='M'+harmonyPoint(inner,to).join(' ')+' L'+harmonyPoint(outer,to).join(' ');
 const labelAngle=n===1?-90:center,[cx,cy]=harmonyPoint(picking?117:n>=5?103:94,labelAngle),rad=center*Math.PI/180;
 return {path,arc,sweep,seam,sweepWidth:outer-inner,cx,cy,dx:Math.cos(rad),dy:Math.sin(rad)};
}
function dayClock(now,schedule){
 const n=now.getHours()*60+now.getMinutes()+now.getSeconds()/60;
 const time=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 if(!schedule)return {ratio:n/1440,label:'Время суток',range:'00:00 — 24:00'};
 const wake=time(schedule.wake),bed=time(schedule.bed),span=(bed-wake+1440)%1440;
 if(!span)return {ratio:n/1440,label:'Время суток',range:'00:00 — 24:00'};
 const elapsed=(n-wake+1440)%1440,rest=elapsed>=span;
 const waiting=bed>wake&&n<wake;
 return {ratio:rest?(waiting?0:1):elapsed/span,label:rest?(waiting?'До пробуждения':'Время отдыха'):'Личный день',range:schedule.wake+' — '+schedule.bed};
}

/* Settings watch gallery: same real journal and personal care goals. */
window.SEYVEO_CARE_WATCH=Object.freeze({
 snapshot(now=new Date()){
  state=load();const h=readHarmony();
  return {readings:h.slots.map(key=>{const r=habitReading(key,h);return {key,ratio:r.ratio,label:r.meta.label,unit:r.meta.unit,value:r.value,goal:r.goal,max:r.meta.max};}),day:dayClock(now,state.sleepSchedule).ratio};
 },
 circle(){
  state=load();const h=readHarmony();
  return h.slots.map((key,i)=>{const r=habitReading(key,h);return {key,label:r.meta.label,unit:r.meta.unit,value:r.value,goal:r.goal,ratio:r.ratio,max:r.meta.max,geometry:harmonySector(h.slots.length,i,true),icon:harmonyIcon(r.meta.icon)};});
 },
 actions(key){
  state=load();const h=readHarmony();if(!h.slots.includes(key))return [];
  const m=HABITS[key],r=habitReading(key,h);
  if(key==='water')return [150,250,500].map(value=>({label:'Выпил '+value+' мл',value,kind:'add'}));
  if(key==='steps')return [{label:'Шагов сегодня',kind:'number',min:0,max:200000,step:1,value:r.value}];
  if(key==='sleep')return [{label:'Часов сна сегодня',kind:'number',min:.5,max:24,step:.5,value:r.value}];
  if(key==='breath'||key==='eyes')return [{label:key==='breath'?'Выполнил практику':'Сделал перерыв',kind:'add',value:1}];
  if(m.max===1)return [{label:r.value?'Отменить отметку':'Отметить выполненным',kind:'set',value:r.value?0:1}];
  return (HABIT_PRESETS[key]||[5,10,15]).map(value=>({label:'Выполнил '+value+' мин',kind:'add',value}));
 },
 record(key,kind,value){
  if(harmonyDemo.active||!Number.isFinite(value))return {ok:false,message:'Запись недоступна.'};
  state=load();const h=readHarmony(),m=HABITS[key],date=today();
  if(!m||!h.slots.includes(key))return {ok:false,message:'Направление больше не выбрано.'};
  let ok=false;
  if(key==='water'&&kind==='add'&&[150,250,500].includes(value))ok=!!updateWater(value);
  else if(key==='steps'&&kind==='number'&&Number.isInteger(value)&&value>=0&&value<=200000){ok=!!window.SEYVEO_SPACES?.saveSteps?.(date,value);if(ok)renderSteps();}
  else if(key==='sleep'&&kind==='number'&&value>=.5&&value<=24&&value*2%1===0){const old=state.sleep.find(x=>x.date===date);ok=saveSleepEntry(date,value,['good','normal','poor'].includes(old?.quality)?old.quality:'normal');if(ok)renderSleep();}
  else if((key==='breath'||key==='eyes')&&kind==='add'&&value===1)ok=save(d=>{const prev=d.sessions[date]||{};d.sessions[date]={...prev,[key]:(Number(prev[key])||0)+1};});
  else if(!NATIVE_HABITS.has(key)&&key!=='sleep'&&Number.isInteger(value)&&((m.max===1&&kind==='set'&&[0,1].includes(value))||(m.max>1&&kind==='add'&&(HABIT_PRESETS[key]||[5,10,15]).includes(value)))){
   ok=writeHarmony(next=>{const prev=Number(next.logs[date]?.[key])||0;next.logs[date]={...(next.logs[date]||{}),[key]:kind==='set'?value:Math.min(m.max,prev+value)};for(const old of Object.keys(next.logs).sort().slice(0,-366))delete next.logs[old];});
   if(ok)window.dispatchEvent(new Event('seyveo:wellness-changed'));
  }
  return {ok,message:ok?'Запись сохранена.':'Не удалось сохранить. Проверьте значение.'};
 }
});
window.dispatchEvent(new Event('seyveo:care-watch-ready'));


if(!host||!window.SEYVEO_SPACES)return;
const icon=(name)=>({
 breath:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M4 12c5-6 10-5 11 0s-3 7-6 4M3 22c8-6 13-4 15 0s-3 6-6 4M17 7c5-4 10-3 11 2s-3 6-6 5"/></svg>',
 water:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C12 9 8 15 8 20a8 8 0 0 0 16 0c0-5-4-11-8-17Z"/><path d="M12 21c0 2 2 4 4 4"/></svg>',
 eyes:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16Z"/><circle cx="16" cy="16" r="4"/></svg>',
 steps:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M12 28c-3-2-4-6-2-9l4-5c2-2 5-1 5 2v5c0 4-3 8-7 7Z"/><path d="M20 11c-2-2-2-5 0-7s5-1 6 2-2 5-6 5Z"/></svg>',
 meds:'<svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="11" width="22" height="11" rx="5.5" transform="rotate(-45 16 16)"/><path d="m12 12 8 8"/></svg>',
 sleep:'<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M23 5a12 12 0 1 0 4 20A12 12 0 0 1 23 5Z"/></svg>'
})[name];
const cardActions=Object.freeze({
 meds:'Добавить лекарство',sleep:'Записать сон',
 breath:'Начать дыхание',water:'Записать воду',eyes:'Отдых для глаз',steps:'Записать шаги'
});
const arrow='<svg class="pw-card-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const btn=(key,label,sub)=>'<button type="button" class="pw-card" data-pw-tool="'+key+'" aria-pressed="false" aria-label="'+(cardActions[key]||label)+'" aria-describedby="pwCard'+key+'">'+
 icon(key)+'<strong>'+label+'</strong><small id="pwCard'+key+'">'+sub+'</small>'+
 '<span class="pw-card-action" aria-hidden="true">'+(['breath','water','eyes','steps'].includes(key)?'':(cardActions[key]||'Открыть'))+arrow+'</span></button>';
/* Safari can misplace transformed SVG foreignObject surfaces. Keep the same
   shared Signature canvas in a native HTML wrapper on iOS. */
const nativeCareCore=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const careSignatureMarkup='<div class="pw-harmony-live-surface"><canvas data-seyveo-signature="care" width="64" height="64" aria-hidden="true"></canvas></div>';
host.innerHTML=`
 <section id="pwCare">
  <button type="button" class="pw-tool-back" id="pwCareBack" hidden aria-label="Вернуться к инструментам заботы">
   <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg>
   <span>Все инструменты</span>
  </button>
  <div class="pw-care-dashboard">
   <div class="pw-harmony-heading"><div><h3>Гармония дня</h3><small id="pwHarmonyDate"></small></div><button id="pwHarmonySettings" type="button" aria-label="Настроить лепестки"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg></button></div>
   <div class="pw-harmony-flower" id="pwHarmonyFlower">
    <svg class="pw-harmony-art" viewBox="0 0 320 320" aria-hidden="true">
     <defs>
      <linearGradient id="pwhPearl" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset=".46" stop-color="#f4f6f6"/><stop offset="1" stop-color="#dce5e3"/></linearGradient>
      <linearGradient id="pwhDialPearl" gradientUnits="userSpaceOnUse" x1="48" y1="14" x2="250" y2="306"><stop stop-color="#fdfefe"/><stop offset=".52" stop-color="#f5f8f7"/><stop offset="1" stop-color="#eaf0ee"/></linearGradient>
      <linearGradient id="pwhDialTint" gradientUnits="userSpaceOnUse" x1="54" y1="22" x2="258" y2="300"><stop stop-color="#d8e9e4"/><stop offset=".52" stop-color="#d0e3de"/><stop offset="1" stop-color="#c0d8d1"/></linearGradient>
      <linearGradient id="pwhFilled" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#fff"/><stop offset=".60" stop-color="#e1eeea"/><stop offset="1" stop-color="#b3d3ca"/></linearGradient>
      <radialGradient id="pwhSphere" cx="33%" cy="18%" r="88%"><stop stop-color="#fff"/><stop offset=".48" stop-color="#e4f2ee"/><stop offset=".85" stop-color="#a1c7bb"/><stop offset="1" stop-color="#639a8d"/></radialGradient>
      <linearGradient id="pwhYin" x1="0%" x2="100%" y1="0%" y2="100%"><stop stop-color="#a1d1c2"/><stop offset=".58" stop-color="#216d68"/><stop offset="1" stop-color="#123e3c"/></linearGradient><radialGradient id="pwhGlass" cx="30%" cy="16%" r="85%"><stop stop-color="#fff" stop-opacity=".85"/><stop offset=".36" stop-color="#fff" stop-opacity=".1"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#183f3b" stop-opacity=".16"/></radialGradient><clipPath id="pwhCoreClip"><circle cx="160" cy="160" r="27"/></clipPath>
      <filter id="pwhShadow" x="-35%" y="-35%" width="170%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="3" flood-color="#416d64" flood-opacity=".16"/></filter>

      <linearGradient id="pwhRimMetal" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fefefe"/><stop offset=".34" stop-color="#e3eae8"/><stop offset=".57" stop-color="#f8faf9"/><stop offset=".83" stop-color="#d5e0dc"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
      <linearGradient id="pwhRimInset" x1="0%" y1="0%" x2="40%" y2="100%"><stop stop-color="#d4dfdc"/><stop offset=".46" stop-color="#e4ebe9"/><stop offset="1" stop-color="#fdfefe"/></linearGradient>
      <linearGradient id="pwhRimGreen" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#69a397"/><stop offset=".5" stop-color="#216d68"/><stop offset="1" stop-color="#18554f"/></linearGradient>
      <radialGradient id="pwhSignatureJade" cx="30%" cy="20%" r="90%"><stop stop-color="#75ada0"/><stop offset=".44" stop-color="#347d73"/><stop offset=".83" stop-color="#205d56"/><stop offset="1" stop-color="#17483f"/></radialGradient>
      <radialGradient id="pwhSignaturePlatinum" cx="29%" cy="18%" r="93%"><stop stop-color="#ffffff"/><stop offset=".48" stop-color="#edf0ee"/><stop offset=".83" stop-color="#c1cdca"/><stop offset="1" stop-color="#9caeaa"/></radialGradient>
      <linearGradient id="pwhSignatureS" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset=".42" stop-color="#e1e9e6"/><stop offset=".8" stop-color="#b3c5bf"/><stop offset="1" stop-color="#f8fcfa"/></linearGradient>
      <radialGradient id="pwhSignatureChannels" cx="38%" cy="24%" r="85%"><stop stop-color="#e6f4ee"/><stop offset=".6" stop-color="#a8c6bc"/><stop offset="1" stop-color="#688c82"/></radialGradient>
      <radialGradient id="pwhInnerPearl" cx="30%" cy="20%" r="85%"><stop stop-color="#fff"/><stop offset=".58" stop-color="#dceae5"/><stop offset="1" stop-color="#91b8ab"/></radialGradient>
      <radialGradient id="pwhFinalAura" cx="47%" cy="42%" r="67%"><stop stop-color="#f8fcfa"/><stop offset=".36" stop-color="#e0efea"/><stop offset=".7" stop-color="#c5dfd6"/><stop offset="1" stop-color="#f1f5f2"/></radialGradient>
      <clipPath id="pwhFinalClip"><circle cx="160" cy="160" r="145.5"/></clipPath>
     </defs>
     <g id="pwHarmonyFace" aria-hidden="true"></g>
     <g class="pw-harmony-rim" fill="none">
      <circle cx="160" cy="160" r="150" stroke="url(#pwhRimMetal)" stroke-width="8.4"/>
      <circle cx="160" cy="160" r="154" stroke="#fdfefe" stroke-width=".8"/>
      <circle cx="160" cy="160" r="146" stroke="url(#pwhRimInset)" stroke-width="1.2"/>
      <circle cx="160" cy="160" r="150" class="pw-harmony-rim-channel"/>
     </g>
     <circle cx="160" cy="160" r="145.5" class="pw-harmony-unified" fill="url(#pwhPearl)"/>
     <g id="pwHarmonySectors"></g>
     <g id="pwHarmonySeams"></g>
     <g id="pwHarmonyOuterArcs"></g>
     <circle cx="160" cy="160" r="150" class="pw-harmony-ring" id="pwHarmonyRing" pathLength="100" transform="rotate(-90 160 160)"/>
     <g class="pw-harmony-final-field" clip-path="url(#pwhFinalClip)">
      <circle cx="160" cy="160" r="145.5" fill="url(#pwhFinalAura)"/>
     </g>
     <g id="pwDayRim" class="pw-day-rim" aria-hidden="true">
      <circle cx="160" cy="160" r="155" class="pw-day-track"/>
      <circle cx="160" cy="160" r="155" class="pw-day-progress" id="pwDayProgress" pathLength="100" transform="rotate(-90 160 160)"/>
     </g>
     <path id="pwQuickUnfold" fill="url(#pwhPearl)" d="" aria-hidden="true"/>
     ${nativeCareCore?'':`<g class="pw-harmony-core"><foreignObject x="130" y="130" width="60" height="60" class="pw-harmony-live"><div xmlns="http://www.w3.org/1999/xhtml" class="pw-harmony-live-surface"><canvas data-seyveo-signature="care" width="64" height="64" aria-hidden="true"></canvas></div></foreignObject></g>`}
     <g class="pw-harmony-glow"><circle cx="160" cy="160" r="82" fill="none" stroke="#9ccdc0" stroke-width="1.5"/></g>
    </svg>
    ${nativeCareCore?'<div class="pw-harmony-core pw-native-care-core" aria-hidden="true">'+careSignatureMarkup+'</div>':''}
     <div id="pwHarmonyLeaves"></div>
    <button id="pwFaceRingBack" type="button" hidden aria-label="Вернуться к заботе"></button>
    <button id="pwFaceToggle" type="button" hidden aria-label="Показать циферблат гармонии"></button>
    <output id="pwLiveTime" role="status" aria-live="polite"></output>
    <button id="pwHarmonyWelcome" type="button" hidden aria-label="Собрать свою гармонию"></button>
   </div>
   <div id="pwHarmonyGreeting" class="pw-harmony-greeting" hidden><strong id="pwHarmonyHello"></strong><small id="pwHarmonyInvitation">Нажми на меня — позаботимся о тебе.</small></div>
   <div id="pwRadialActions" hidden><button type="button" id="pwRadialCancel" aria-label="Отменить выбор"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7"/></svg></button><div class="pw-radial-selection"><span id="pwRadialCount" aria-live="polite"></span><button type="button" id="pwRadialClear" hidden>Снять все цели</button></div><button type="button" id="pwRadialDone" aria-label="Готово"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg></button></div>

   <button id="pwDayClock" type="button" class="pw-day-clock" aria-label="Время личного дня. Настроить режим" hidden><span id="pwDayClockText"></span></button>
   <section id="pwHarmonyDemo" class="pw-harmony-demo" hidden aria-label="Демонстрация анимации">
    <div class="pw-demo-heading"><strong>Демонстрация</strong><output id="pwDemoValue" for="pwDemoRange">0 %</output><button type="button" id="pwDemoExit">Выйти</button></div>
    <input id="pwDemoRange" type="range" min="0" max="100" step="1" value="0" aria-label="Демонстрационный прогресс">
    <div class="pw-demo-actions"><button type="button" id="pwDemoPrev">− 1 цель</button><button type="button" id="pwDemoPlay">Воспроизвести</button><button type="button" id="pwDemoNext">+ 1 цель</button><button type="button" id="pwDemoReset">0%</button></div>
    <button type="button" id="pwDemoFirst" class="pw-demo-first">Первая встреча</button><small>Только визуальный тест. Ваши записи не изменяются.</small>
   </section>
   <button id="pwHarmonyChoose" class="pw-harmony-choose" type="button">
    <svg class="pw-harmony-choose-icon" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="8"/><circle cx="16" cy="16" r="3"/></svg>
    <strong>Мои цели</strong><small id="pwHarmonyActiveCount"></small>
    <svg class="pw-harmony-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
   </button>
   <div class="pw-harmony-result" aria-live="polite">
    <div class="pw-harmony-summary-part"><svg class="pw-harmony-mini-ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" class="pw-harmony-mini-track"/><circle cx="20" cy="20" r="16" pathLength="100" class="pw-harmony-mini-progress" id="pwHarmonyMiniProgress" transform="rotate(-90 20 20)"/></svg><div class="pw-harmony-summary-copy"><strong id="pwHarmonyPercent">—</strong><small id="pwHarmonyProgressLabel">Общий прогресс</small></div></div>
    <div class="pw-harmony-summary-part"><svg class="pw-harmony-status-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 3C17.8 11 21 14.2 29 16C21 17.8 17.8 21 16 29C14.2 21 11 17.8 3 16C11 14.2 14.2 11 16 3Z"/></svg><div class="pw-harmony-summary-copy"><strong id="pwHarmonyStatus">В своём ритме</strong><small id="pwHarmonyStatusDetail">Настройте личные цели</small></div></div>
   </div>
   <details id="pwHarmonyOverview" class="pw-harmony-overview"><summary id="pwHarmonyOverviewTitle">Все направления</summary><div id="pwHarmonyOverviewList"></div></details>
   <div class="pw-tiles pw-care-list pw-cycle-list" hidden aria-hidden="true">
   <button id="pwCycleOpen" class="pw-card pw-cycle-card" type="button" aria-expanded="false"><svg viewBox="0 0 32 32" aria-hidden="true"><rect x="5" y="7" width="22" height="21" rx="4"/><path d="M5 13h22M11 4v6M21 4v6M16 24s-5-3-5-6a2.8 2.8 0 0 1 5-1.6 2.8 2.8 0 0 1 5 1.6c0 3-5 6-5 6Z"/></svg><strong>Женский цикл</strong><small>Личный календарь</small><span class="pw-card-action" aria-hidden="true">${arrow}</span></button>
   </div>
  </div>
  <div id="pwCareSheetShade" hidden aria-hidden="true"></div>
   <section id="pwCareDetail" class="pw-detail" hidden aria-labelledby="pwCareSheetTitle">
    <header class="pw-care-sheet-head"><button id="pwCareSheetClose" type="button" aria-label="Закрыть настройки"><span class="pw-care-sheet-grip" aria-hidden="true"></span></button><strong id="pwCareSheetTitle">Настройки</strong></header>
   <div data-pw-panel="harmony-settings" hidden><header class="pw-panel-head"><h3>Мои цели</h3><p>Выбери то, что важно для тебя.</p><button type="submit" form="pwHarmonyForm" id="pwHarmonyDone" aria-label="Готово"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg></button></header><form id="pwHarmonyForm" class="pw-form"><div id="pwHarmonyOptions"></div><details class="pw-harmony-advanced"><summary>Дополнительные настройки</summary><div id="pwHarmonyTargets"></div><label class="pw-harmony-sound"><input type="checkbox" id="pwHarmonySound"> Мягкий звук завершения</label><p class="pw-caption">Цели необязательны. Не нужно выполнять их через силу.</p></details></form></div>
   <div data-pw-panel="care-reminders" hidden><header class="pw-panel-head"><h3>Напоминания</h3><p>По желанию, отдельно для каждого направления.</p></header><div id="pwCareReminderList" class="pw-care-reminder-list"></div><p class="pw-caption">Напоминания появляются на главной, пока SEYVEO открыто. Системные уведомления пока не подключены.</p></div>
    <div data-pw-panel="habit" hidden>
    <header class="pw-panel-head pw-habit-head"><h3 id="pwHabitTitle"></h3><p id="pwHabitDescription"></p></header>
    <div class="pw-habit-orbit" id="pwHabitOrbit"><svg viewBox="0 0 160 160" aria-hidden="true"><circle cx="80" cy="80" r="72" class="pw-habit-track"/><circle cx="80" cy="80" r="72" pathLength="100" class="pw-habit-arc" id="pwHabitArc" transform="rotate(-90 80 80)"/></svg><span id="pwHabitIcon"></span><strong id="pwHabitToday"></strong><small id="pwHabitGoal"></small></div>
    <section id="pwHabitTimer" hidden class="pw-habit-timer"><output id="pwHabitClock">00:00</output><div class="pw-habit-actions"><button type="button" id="pwHabitStart">Начать</button><button type="button" id="pwHabitFinish" hidden>Учесть минуты</button><button type="button" id="pwHabitReset" hidden aria-label="Сбросить таймер">Сбросить</button></div><p class="pw-caption">Таймер — ориентир. Учитывайте только фактическое время.</p></section>
    <form id="pwHabitForm" class="pw-form pw-habit-form">
     <div id="pwHabitManual"><label id="pwHabitLabel">Всего сегодня<input id="pwHabitValue" type="number" min="0" max="1440" step="1" inputmode="numeric" required></label><div id="pwHabitQuick" class="pw-habit-quick"></div></div>
     <div id="pwHabitCheck" hidden><label class="pw-habit-check"><input id="pwHabitDone" type="checkbox"><span>Выполнено сегодня</span></label></div>
     <label id="pwHabitNoteField" hidden>Хороший момент дня<textarea id="pwHabitMoment" maxlength="1000" rows="4" placeholder="Что сегодня было хорошего?"></textarea><small>Запись хранится в этом браузере без шифрования.</small></label>
     <button type="submit" class="pw-primary">Сохранить</button>
    </form>
    <section id="pwSleepRoutine" class="pw-sleep-routine" hidden>
      <h3>Сон и пробуждение</h3>
      <form id="pwSleepRoutineForm" class="pw-sleep-routine-form">
       <div class="pw-sleep-times">
        <div class="pw-sleep-time-control"><span>Отбой</span><input id="pwSleepBed" type="hidden"><button id="pwSleepBedPick" type="button" aria-label="Выбрать время отбоя" aria-expanded="false" aria-controls="pwSleepTimePicker">—:—</button></div>
        <div class="pw-sleep-time-control"><span>Пробуждение</span><input id="pwSleepWake" type="hidden"><button id="pwSleepWakePick" type="button" aria-label="Выбрать время пробуждения" aria-expanded="false" aria-controls="pwSleepTimePicker">—:—</button></div>
       </div>
       <section id="pwSleepTimePicker" class="pw-sleep-time-picker" hidden aria-label="Выбор времени сна"><header><strong id="pwSleepPickerTitle">Время</strong><button type="button" id="pwSleepPickerDone" aria-label="Подтвердить время"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg></button></header><div class="pw-sleep-wheel-pair"><div><span>Часы</span><div id="pwSleepHoursWheel" aria-label="Часы"></div></div><b aria-hidden="true">:</b><div><span>Минуты</span><div id="pwSleepMinutesWheel" aria-label="Минуты"></div></div></div></section>
       <div class="pw-sleep-planned"><strong id="pwSleepPlanned">—</strong><small>Продолжительность отдыха</small></div>
       <button type="submit" class="pw-primary">Сохранить режим</button>
       <button type="button" id="pwSleepRoutineClear">Удалить расписание</button>
      </form>
      <p class="pw-caption">Будильник настраивается отдельно.</p>
      <div id="pwSleepMorning" class="pw-sleep-morning"></div>
    </section>
    <button id="pwHabitHealth" type="button" class="pw-primary" hidden>Дневник сна</button><p class="pw-caption" id="pwHabitNote">Только то, что вы действительно сделали.</p>
    <section id="pwHabitHistory" class="pw-habit-history" hidden><h3>Мои моменты</h3><div id="pwHabitHistoryList"></div></section>
   </div>
   <div data-pw-panel="breath" hidden>
    <header class="pw-panel-head"><h3>Минута спокойствия</h3><p>Дышите в комфортном ритме. Без задержек.</p></header>
    <div class="pw-segment-field"><span class="pw-control-label">Длительность</span><div id="pwBreathSegments" class="pw-segments" data-duration="1" role="group" aria-label="Длительность практики">
     <button type="button" data-pw-duration="1" aria-pressed="true">1 мин</button><button type="button" data-pw-duration="3" aria-pressed="false">3 мин</button><button type="button" data-pw-duration="5" aria-pressed="false">5 мин</button>
    </div><input id="pwBreathDuration" type="hidden" value="1"></div>
    <div class="pw-center"><div id="pwBreathRing" class="pw-breath-ring is-preview" aria-hidden="true"><span class="pw-breath-aura"></span><span class="pw-breath-orbit"></span><div class="pw-breath-disc"><span class="pw-breath-core"></span></div></div><strong id="pwBreathStage">Вдох — 4 сек. · выдох — 6 сек.</strong><output id="pwBreathClock" class="pw-clock">01:00</output><div class="pw-actions"><button type="button" id="pwBreathStart" class="pw-primary">Начать</button><button type="button" id="pwBreathStop" hidden>Завершить</button></div></div>
    <p class="pw-caption">При головокружении или дискомфорте остановитесь и дышите как обычно.</p>
   </div>
   <div data-pw-panel="water" hidden>
    <header class="pw-panel-head"><h3>Водный баланс</h3><p>Отмечайте только то, что действительно выпили.</p></header>
    <div class="pw-water-scene" aria-hidden="true"><svg class="pw-water-figure" viewBox="0 0 120 150" focusable="false"><defs><clipPath id="pwWaterClip"><path d="M60 8C51 24 23 62 23 88a37 37 0 0 0 74 0C97 62 69 24 60 8Z"/></clipPath></defs><g clip-path="url(#pwWaterClip)"><rect id="pwWaterFill" x="0" y="150" width="120" height="150" class="pw-water-liquid"/><path class="pw-water-shine" d="M40 95c-1 15 7 24 16 29"/></g><path class="pw-water-outline" d="M60 8C51 24 23 62 23 88a37 37 0 0 0 74 0C97 62 69 24 60 8Z"/></svg><small id="pwWaterFigureCaption">Задайте цель для индикатора</small></div>
    <div class="pw-number"><strong id="pwWaterValue">0 мл</strong><small id="pwWaterGoalText">Цель не задана</small></div>
    <div class="pw-progress" role="progressbar" aria-label="Выполнено от личной цели" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span id="pwWaterProgress"></span></div>
    <div class="pw-actions"><button type="button" class="pw-primary" data-pw-water="250">+ 250 мл</button><button type="button" data-pw-water="150">+ 150 мл</button><button type="button" data-pw-water="500">+ 500 мл</button><button type="button" id="pwWaterUndo" disabled>Отменить</button></div>
    <div class="pw-inline"><label>Моя цель, мл / день<input id="pwWaterGoalInput" type="number" inputmode="numeric" min="250" max="6000" step="50" placeholder="Необязательно"></label><button type="button" id="pwWaterSaveGoal">Сохранить</button></div>
    <section class="pw-water-insight" aria-labelledby="pwWaterInsightHeading">
     <div class="pw-insight-head"><span class="pw-insight-mark sv-sayvi-symbol" aria-hidden="true"></span><h4 id="pwWaterInsightHeading">SEYVEO · Умная забота</h4><small>По вашим записям</small></div>
     <p id="pwWaterAdvice" class="pw-insight-advice" aria-live="polite"></p>
     <p id="pwWaterWeek" class="pw-insight-week"></p>
     <details class="pw-insight-explain"><summary>Почему такая подсказка?</summary>
      <p>Я вижу только вручную внесённые миллилитры. Неотмеченные напитки не учитываются, пропуски не означают, что вы ничего не пили. Личная цель — ориентир, не медицинская норма. Если врач назначил ограничение жидкости, следуйте его плану.</p>
      <p>Общие рекомендации: NHS — 6–8 стаканов <em>жидкости</em> как ориентир, с поправкой на обстоятельства; Национальные академии США — данные о <em>всей</em> воде, включая пищу. Эти величины не являются автоматической целью для вашего счётчика.</p>
      <div class="pw-insight-sources"><a href="https://www.nhs.uk/live-well/eat-well/food-guidelines-and-food-labels/water-drinks-nutrition/" target="_blank" rel="noopener noreferrer">NHS · питьевой режим ↗</a><a href="https://www.nationalacademies.org/read/10925/chapter/2" target="_blank" rel="noopener noreferrer">Национальные академии ↗</a></div>
     </details>
    </section>
    <p class="pw-caption">Это общая справочная информация, не медицинская оценка. Не пейте через силу; если врач ограничил жидкость, следуйте назначению.</p>
   </div>
   <div data-pw-panel="eyes" hidden>
    <header class="pw-panel-head"><h3>Отдых для глаз</h3><p>Минута отдыха от экрана. Не нужно следить за анимацией.</p></header>
    <div class="pw-center"><div id="pwEye" class="pw-eye" data-eye-phase="distance" aria-hidden="true"><svg viewBox="0 0 64 64" class="pw-eye-guide" focusable="false"><g class="pw-eye-distance"><circle cx="45" cy="19" r="5"/><path d="M7 43 23 25 36 39 44 31 57 43M8 49h48" /></g><g class="pw-eye-blink"><g class="pw-eye-lids"><path d="M7 32Q32 8 57 32Q32 56 7 32Z"/><circle cx="32" cy="32" r="8"/></g><path class="pw-eye-closed" d="M7 32Q32 39 57 32"/></g><g class="pw-eye-focus"><g class="pw-eye-near"><circle cx="15" cy="32" r="9"/><circle cx="15" cy="32" r="3"/></g><g class="pw-eye-far"><circle cx="49" cy="32" r="5"/><circle cx="49" cy="32" r="1"/></g><path d="M29 27h10m-3-3 3 3-3 3M35 37H25m3-3-3 3 3 3" stroke-width="1.5"/></g><g class="pw-eye-done"><path d="m18 32 9 9 19-20"/></g></svg></div><strong id="pwEyeStage">Посмотрите вдаль</strong><p id="pwEyeTip">На предмет примерно в шести метрах или дальше.</p><output id="pwEyeClock" class="pw-clock">01:00</output><div class="pw-actions"><button type="button" id="pwEyeStart" class="pw-primary">Начать</button><button type="button" id="pwEyeStop" hidden>Завершить</button></div></div>
    <p class="pw-caption">Перерывы помогают снизить зрительное напряжение, но не исправляют зрение.</p>
   </div>
   <div data-pw-panel="steps" hidden>
    <header class="pw-panel-head"><h3>Мои шаги</h3><p>Без автоматического считывания с телефона.</p></header>
    <div class="pw-number"><strong id="pwStepsValue">—</strong><small id="pwStepsSource">Сегодня нет записи</small></div>
    <form id="pwStepsForm" class="pw-inline pw-date-fields"><label>Дата<input id="pwStepsDate" type="date" required></label><label>Шагов<input id="pwStepsInput" type="number" min="0" max="200000" step="1" inputmode="numeric" required placeholder="Например, 6500"></label><button type="submit" class="pw-primary">Сохранить</button></form>
    <div id="pwStepsWeek" class="pw-week"></div>
    <p class="pw-caption">Прежние записи шагов сохранены. Одна текущая запись на выбранный день.</p>
   </div>
  </section>

  <section id="pwCycleDetail" class="pw-detail" hidden>
   <div id="pwCycleConsent"><h3>Личный календарь</h3><p>Даты цикла — чувствительные данные. Они хранятся без шифрования только в этом браузере. На общем устройстве их могут увидеть другие люди.</p><label class="pw-consent"><input id="pwCycleCheck" type="checkbox"> Я понимаю и хочу включить календарь</label><button id="pwCycleEnable" type="button" class="pw-primary" disabled>Включить</button></div>
   <div id="pwCycleBody" hidden>
    <div class="pw-number"><strong id="pwCycleNext">—</strong><small>Ориентировочное следующее начало</small></div>
    <form id="pwCycleForm"><div class="pw-inline pw-date-fields"><label>Начало<input id="pwCycleDate" type="date" required></label><label>Обычно дней<input id="pwCycleLength" type="number" min="21" max="45" step="1" inputmode="numeric" required value="28"></label><button type="submit" class="pw-primary">Записать</button></div></form>
    <div id="pwCycleList" class="pw-list"></div><p class="pw-caption">Прогноз приблизительный: не использовать для контрацепции или диагноза.</p><details class="pw-cycle-privacy"><summary>Данные календаря</summary><p>Можно отключить календарь без удаления истории или удалить все его даты с этого устройства.</p><div class="pw-actions"><button type="button" id="pwCycleDisable">Отключить</button><button type="button" id="pwCycleErase">Удалить историю</button></div></details>
   </div>
  </section>
 </section>
 <section id="pwHealth" hidden>
  <button id="pwHealthBack" type="button" class="pw-tool-back" hidden aria-label="Вернуться к показателям здоровья"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14.5 5-7 7 7 7"/></svg><span>Все показатели</span></button>
  <h3 class="pw-list-title">Лекарства и сон</h3><div class="pw-tiles pw-health-tiles">${btn('meds','Лекарства','По назначению')}${btn('sleep','Сон','Личный дневник')}</div>
  <section id="pwHealthDetail" class="pw-detail" hidden>
   <div data-pw-panel="meds" hidden>
    <header class="pw-panel-head"><h3>Приём лекарств</h3><p>Только по вашему расписанию, без рекомендаций по дозировкам.</p></header>
    <form id="pwMedForm" class="pw-form"><label>Название<input id="pwMedName" type="text" maxlength="90" required placeholder="Из назначения"></label><div class="pw-inline"><label>Доза по назначению<input id="pwMedDose" maxlength="80" required placeholder="Как назначено"></label><label class="pw-time-field"><span class="pw-control-label">Время</span><input id="pwMedTime" type="time" value="09:00" required step="60" aria-label="Время приёма лекарства"></label></div>
    <button type="submit" class="pw-primary">Добавить</button></form>
    <div id="pwMedList" class="pw-list"></div>
    <p class="pw-caption">Отметки сохраняются вручную. Push-напоминаний при закрытом приложении нет. Пропуск не означает, что дозу нужно удваивать.</p>
   </div>
   <div data-pw-panel="sleep" hidden>
    <header class="pw-panel-head"><h3>Дневник сна</h3><p>Личные записи, не медицинский анализ.</p></header>
    <form id="pwSleepForm" class="pw-form"><div class="pw-inline pw-date-fields"><label>Дата пробуждения<input id="pwSleepDate" type="date" required></label><label>Часов<input id="pwSleepHours" type="number" min=".5" max="24" step=".5" inputmode="decimal" required placeholder="7.5"></label></div><div class="pw-segment-field"><span class="pw-control-label">Как спалось</span><div class="pw-segments" role="group" aria-label="Качество сна">
     <button type="button" data-pw-sleep-quality="good" aria-pressed="false">Хорошо</button><button type="button" data-pw-sleep-quality="normal" aria-pressed="true">Обычно</button><button type="button" data-pw-sleep-quality="poor" aria-pressed="false">Беспокойно</button>
    </div><input type="hidden" id="pwSleepQuality" value="normal"></div><button type="submit" class="pw-primary">Сохранить</button></form>
    <div id="pwSleepList" class="pw-list"></div>
   </div>
  </section>
 </section>
 <p id="pwStatus" class="pw-status" role="status" aria-live="polite"></p>
`;
const careDialog=$('calendarSpaceDialog');
const careInfo=document.createElement('button');
careInfo.type='button';careInfo.id='pwCareInfo';careInfo.hidden=true;
careInfo.setAttribute('aria-label','SEYVEO на часах и конфиденциальность');careInfo.setAttribute('aria-expanded','false');careInfo.setAttribute('aria-controls','pwCarePrivacyPanel');
careInfo.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg>';
careDialog.insertBefore(careInfo,$('calendarSpaceTitleHeading').nextSibling);
const carePrivacy=document.createElement('div');carePrivacy.id='pwCarePrivacyPanel';carePrivacy.hidden=true;
carePrivacy.setAttribute('role','region');
carePrivacy.setAttribute('aria-label','SEYVEO на часах и конфиденциальность');
$('svCareScroll').prepend(carePrivacy);
let stopWatchShow;
function closeCareInfo(){
 stopWatchShow?.();stopWatchShow=null;
 carePrivacy.hidden=true;carePrivacy.replaceChildren();
 careDialog.classList.remove('pw-info-only','pw-show-extra-records','pw-show-extra-overview');
 careInfo.setAttribute('aria-expanded','false');
}
function watchShow(container){
 const scenes=[
  ['hifi','classic','Фирменные циферблаты','Digital Hi-Fi и Classic. Цифровое время или привычные стрелки.'],
  ['live','harmony','Живая Сэйви и Забота','Говорите с Сэйви и следите за тем, как заполняются кольца целей.'],
  ['remote','pixel','Музыка на запястье','Меняйте треки и громкость. Эквалайзер движется в ритме музыки.']
 ];
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const stage=text('div','','pw-watch-stage'),cases=new Image(1536,1024);
 cases.alt='Прямоугольные и круглые часы SEYVEO';
 cases.src='assets/seyveo-watch/cases.webp';
 stage.append(cases);
 const caption=text('div','','pw-watch-caption'),title=text('h3',''),description=text('p','');
 caption.append(title,description);
 const nav=text('div','','pw-watch-nav'),toggle=text('button','','pw-watch-toggle');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','Показ возможностей часов');
 toggle.type='button';
 let current=0,paused=motion.matches,timer,closed=false;
 const loading=[cases.decode()];
 const slides=scenes.map(([left,right,label],i)=>{
  const slide=text('div','','pw-watch-slide');
  slide.setAttribute('aria-hidden','true');slide.setAttribute('inert','');
  stage.append(slide);
  const clocks=[];
  for(const [id,shape,palette] of [[left,'square','emerald'],[right,'round',i===2?'graphite':'white']]){
   const screen=text('div','','pw-watch-'+shape);
   slide.append(screen);
   loading.push(window.SEYVEO_WATCH.showcaseScreen(screen,id,shape,palette).then(refresh=>clocks.push(refresh)));
  }
  const dot=text('button','','pw-watch-dot');
  dot.type='button';dot.setAttribute('aria-label',label);
  dot.onclick=()=>{current=i;update()};
  nav.append(dot);
  return {slide,dot,clocks};
 });
 function update(){
  clearTimeout(timer);
  const running=!paused&&!document.hidden;
  slides.forEach(({slide,dot},i)=>{
   slide.classList.toggle('is-current',i===current);
   dot.setAttribute('aria-current',String(i===current));
   for(const screen of slide.children)screen.toggleAttribute('data-running',running&&i===current);
  });
  for(const refresh of slides[current].clocks)refresh();
  title.textContent=scenes[current][2];description.textContent=scenes[current][3];
  toggle.setAttribute('aria-label',paused?'Продолжить показ':'Приостановить показ');
  toggle.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(paused?'M5 3 17 10 5 17Z':'M5 4H8V16H5ZM12 4H15V16H12Z')+'"/></svg>';
  if(running)timer=setTimeout(()=>{current=(current+1)%scenes.length;update()},5400);
 }
 function reduce(){paused=motion.matches;update()}
 toggle.onclick=()=>{paused=!paused;update()};
 nav.append(toggle);
 const observer=new ResizeObserver(([entry])=>{
  stage.style.setProperty('--pw-scale',String(entry.contentRect.width*414/1536/296));
 });
 title.textContent=scenes[0][2];description.textContent=scenes[0][3];
 container.style.visibility="hidden";
 container.replaceChildren(stage,caption,nav);
 Promise.all(loading).then(()=>{
  if(closed)return;
  container.style.visibility="";
  observer.observe(stage);
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',reduce);
  update();
 }).catch(()=>{if(!closed)container.hidden=true});
 return ()=>{
  closed=true;clearTimeout(timer);observer.disconnect();
  document.removeEventListener('visibilitychange',update);
  motion.removeEventListener('change',reduce);
 };
}
careInfo.addEventListener('click',()=>{
 if(!carePrivacy.hidden){closeCareInfo();return}
 const heading=text('h2','SEYVEO на ваших часах');
 const availability=text('p','Поддержка умных часов в разработке','pw-watch-note');
 const show=text('div','','pw-watch-show');
 const privacy=text('div','','pw-watch-privacy');
 privacy.append(text('h3','Конфиденциальность'),text('p',$('calendarSpacePrivacy').textContent));
 carePrivacy.replaceChildren(heading,availability,show,privacy);
 carePrivacy.hidden=false;careDialog.classList.add('pw-info-only');careInfo.setAttribute('aria-expanded','true');$('svCareScroll').scrollTop=0;
 if(window.SEYVEO_WATCH?.showcaseScreen)stopWatchShow=watchShow(show);
});
let noticeTimer=0;
function notice(message){const el=$('pwStatus');clearTimeout(noticeTimer);el.textContent=message||'';if(message&&space==='care'&&!$('pwCare').classList.contains('is-focused'))noticeTimer=setTimeout(()=>{el.textContent=''},2600);}
function save(mutator){
 // The new Health dashboard shares this store. Reload before every write.
 try{
  const raw=JSON.parse(localStorage.getItem(KEY)||"{}");
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Error("Invalid journal");
  const before=load(),next=JSON.parse(JSON.stringify(before));
  mutator(next);
  const merged={...raw};
  for(const key of Object.keys(next))if(JSON.stringify(before[key])!==JSON.stringify(next[key]))merged[key]=next[key];
  localStorage.setItem(KEY,JSON.stringify(merged));
  state=next;
  window.dispatchEvent(new Event('seyveo:wellness-changed'));
  return true;
 }catch(error){console.error('SEYVEO private journal:',error);notice('Не удалось сохранить запись. Проверьте настройки браузера.');return false;}
}
/* Local Black Velvet date picker for the three wellness dates.
   Keep original native input values, constraints and all saved records. */
const pwDateInputs=['pwStepsDate','pwCycleDate','pwSleepDate'];
const pwDateButtons={};
let pwSelectedDateInput=null,pwVisibleYear=0,pwVisibleMonth=0;
const pwDatePopup=document.createElement('div');
pwDatePopup.id='pwDatePopup';
pwDatePopup.className='pw-date-popup';
pwDatePopup.hidden=true;
pwDatePopup.setAttribute('role','dialog');
pwDatePopup.setAttribute('aria-label','Выбрать дату');
pwDatePopup.innerHTML='<div class="pw-date-popup-header"><button type="button" data-pw-month="-1" aria-label="Предыдущий месяц">‹</button><strong id="pwDateMonthName"></strong><button type="button" data-pw-month="1" aria-label="Следующий месяц">›</button></div><div class="pw-date-weekdays" aria-hidden="true"><span>Пн</span><span>Вт</span><span>Ср</span><span>Чт</span><span>Пт</span><span>Сб</span><span>Вс</span></div><div class="pw-date-days" id="pwDateDays" role="group" aria-label="Дни месяца"></div><div class="pw-date-popup-footer"><button type="button" data-pw-pick-today>Сегодня</button><button type="button" data-pw-picker-close>Готово</button></div>';
const pwDialog=$('calendarSpaceDialog');
pwDialog.append(pwDatePopup);
function pwSyncDateButtons(){
 for(const id of pwDateInputs){
  const input=$(id),button=pwDateButtons[id];if(!input||!button)continue;
  button.textContent=dateOk(input.value)?new Intl.DateTimeFormat('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(input.value+'T12:00:00')):'Выбрать дату';
 }
}
function pwCloseDatePopup(restoreFocus=true){
 const target=pwSelectedDateInput;
 pwDatePopup.hidden=true;
 pwSelectedDateInput=null;
 for(const button of Object.values(pwDateButtons))button.setAttribute('aria-expanded','false');
 if(restoreFocus&&target)pwDateButtons[target.id]?.focus({preventScroll:true});
}
function pwDrawDatePopup(){
 if(!pwSelectedDateInput)return;
 const displayed=new Date(pwVisibleYear,pwVisibleMonth,1,12);
 $('pwDateMonthName').textContent=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'}).format(displayed);
 const todayParts=today().split('-').map(Number),lastMonth=new Date(todayParts[0],todayParts[1]-1,1,12);
 pwDatePopup.querySelector('[data-pw-month="1"]').disabled=displayed>=lastMonth;
 pwDatePopup.querySelector('[data-pw-month="-1"]').disabled=pwVisibleYear<=1900&&pwVisibleMonth===0;
 const days=$('pwDateDays');days.replaceChildren();
 const offset=(displayed.getDay()+6)%7;
 for(let i=0;i<offset;i++){const blank=document.createElement('span');blank.setAttribute('aria-hidden','true');days.append(blank);}
 const total=new Date(pwVisibleYear,pwVisibleMonth+1,0).getDate();
 for(let i=1;i<=total;i++){
  const value=[pwVisibleYear,pad(pwVisibleMonth+1),pad(i)].join('-');
  const b=document.createElement('button');b.type='button';b.dataset.pwPickDate=value;b.textContent=String(i);
  b.disabled=value>today();b.setAttribute('aria-label',new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric'}).format(new Date(value+'T12:00:00')));
  if(value===pwSelectedDateInput.value)b.setAttribute('aria-selected','true');
  if(value===today())b.classList.add('is-today');
  days.append(b);
 }
}
for(const id of pwDateInputs){
 const input=$(id);if(!input)continue;
 input.classList.add('pw-date-native');
 input.tabIndex=-1;
 const button=document.createElement('button');button.type='button';button.className='pw-date-open';
 button.id=id+'VelvetButton';input.parentElement.htmlFor=button.id;
 button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-expanded','false');
 button.setAttribute('aria-label','Выбрать дату: '+input.parentElement.firstChild.textContent.trim());
 input.insertAdjacentElement('afterend',button);
 pwDateButtons[id]=button;
 button.addEventListener('click',()=>{
  if(pwSelectedDateInput===input&&!pwDatePopup.hidden){pwCloseDatePopup();return;}
  pwSelectedDateInput=input;
  const value=dateOk(input.value)?input.value:today();
  const parts=value.split('-').map(Number);pwVisibleYear=parts[0];pwVisibleMonth=parts[1]-1;
  pwDatePopup.hidden=false;
  for(const b of Object.values(pwDateButtons))b.setAttribute('aria-expanded',String(b===button));
  pwDrawDatePopup();
  pwDatePopup.querySelector('[data-pw-picker-close]').focus({preventScroll:true});
 });
 input.addEventListener('change',pwSyncDateButtons);
}
pwDatePopup.addEventListener('click',event=>{
 const target=event.target.closest('button');if(!target||!pwSelectedDateInput)return;
 if(target.hasAttribute('data-pw-picker-close')){pwCloseDatePopup();return;}
 if(target.dataset.pwMonth){
  const delta=Number(target.dataset.pwMonth);const d=new Date(pwVisibleYear,pwVisibleMonth+delta,1,12);
  pwVisibleYear=d.getFullYear();pwVisibleMonth=d.getMonth();pwDrawDatePopup();return;
 }
 const value=target.hasAttribute('data-pw-pick-today')?today():target.dataset.pwPickDate;
 if(!dateOk(value)||value>today())return;
 pwSelectedDateInput.value=value;
 pwSelectedDateInput.dispatchEvent(new Event('input',{bubbles:true}));
 pwSelectedDateInput.dispatchEvent(new Event('change',{bubbles:true}));
 pwSyncDateButtons();pwCloseDatePopup();
});
pwDialog.addEventListener('click',event=>{
 if(pwDatePopup.hidden||event.target.closest('#pwDatePopup,.pw-date-open'))return;
 pwCloseDatePopup(false);
});
pwDialog.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!pwDatePopup.hidden){event.stopPropagation();event.preventDefault();pwCloseDatePopup();}
});
function today(){return dateKey()}
function setInputDefaults(){
 for(const id of ['pwStepsDate','pwCycleDate','pwSleepDate']){
  const el=$(id);el.max=today();if(!el.value||el.value>today())el.value=today();
 }
 pwSyncDateButtons();
 if(!$('pwMedTime').value)$('pwMedTime').value='09:00';
 pwSyncTime();
}
/* Medication times: same Black Velvet controls, preserve native HH:MM storage. */
const pwTimeInput=$('pwMedTime'),pwTimeButton=document.createElement('button');
pwTimeInput.classList.add('pw-time-native');pwTimeInput.tabIndex=-1;
pwTimeButton.type='button';pwTimeButton.className='pw-time-open';
pwTimeButton.id='pwMedTimeVelvetButton';pwTimeInput.parentElement.htmlFor=pwTimeButton.id;
pwTimeButton.setAttribute('aria-haspopup','dialog');pwTimeButton.setAttribute('aria-expanded','false');
pwTimeButton.setAttribute('aria-label','Выбрать время приёма');
pwTimeInput.insertAdjacentElement('afterend',pwTimeButton);
const pwTimePopup=document.createElement('div');pwTimePopup.className='pw-time-popup';pwTimePopup.hidden=true;
pwTimePopup.id='pwTimePopup';pwTimePopup.setAttribute('role','dialog');pwTimePopup.setAttribute('aria-label','Время приёма лекарства');
pwTimePopup.innerHTML='<strong>Время приёма</strong><p>Укажите часы и минуты</p><div class="pw-time-fields"><label>Часы<input id="pwTimeHours" type="number" min="0" max="23" inputmode="numeric" maxlength="2"></label><label>Минуты<input id="pwTimeMinutes" type="number" min="0" max="59" inputmode="numeric" maxlength="2"></label></div><div class="pw-time-actions"><button type="button" data-pw-time-cancel>Отмена</button><button type="button" data-pw-time-confirm>Готово</button></div>';
$('calendarSpaceDialog').append(pwTimePopup);
const pwSyncTime=()=>{pwTimeButton.textContent=pwTimeInput.value||'Выбрать время'};
const pwCloseTime=(focus=true)=>{
 pwTimePopup.hidden=true;pwTimeButton.setAttribute('aria-expanded','false');
 if(focus)pwTimeButton.focus({preventScroll:true});
};
pwTimeButton.addEventListener('click',()=>{
 if(!pwTimePopup.hidden){pwCloseTime();return;}
 if(!pwDatePopup.hidden)pwCloseDatePopup(false);
 const [h,m]=(pwTimeInput.value||'09:00').split(':');
 $('pwTimeHours').value=String(Number(h));$('pwTimeMinutes').value=String(Number(m));
 pwTimePopup.hidden=false;pwTimeButton.setAttribute('aria-expanded','true');
 $('pwTimeHours').focus({preventScroll:true});
});
pwTimePopup.addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.hasAttribute('data-pw-time-cancel')){pwCloseTime();return;}
 if(button.hasAttribute('data-pw-time-confirm')){
  const h=Number($('pwTimeHours').value),m=Number($('pwTimeMinutes').value);
  if(!$('pwTimeHours').value||!$('pwTimeMinutes').value||!Number.isInteger(h)||!Number.isInteger(m)||h<0||h>23||m<0||m>59){
   $('pwTimeHours').focus({preventScroll:true});return;
  }
  pwTimeInput.value=pad(h)+':'+pad(m);
  pwTimeInput.dispatchEvent(new Event('change',{bubbles:true}));
  pwSyncTime();pwCloseTime();
 }
});
$('calendarSpaceDialog').addEventListener('click',event=>{
 if(!pwTimePopup.hidden&&!event.target.closest('#pwTimePopup,.pw-time-open'))pwCloseTime(false);
});
$('calendarSpaceDialog').addEventListener('keydown',event=>{
 if(event.key==='Escape'&&!pwTimePopup.hidden){event.preventDefault();event.stopPropagation();pwCloseTime();}
});
pwTimeInput.addEventListener('change',pwSyncTime);
pwSyncTime();

/* iOS / browser native time wheel; pwMedTime remains saved as HH:MM. */
const CARE_TOOLS=new Set(['water','breath','eyes','steps','habit','harmony-settings','care-reminders']);
function setToolFocus(section,focused){
 const care=section==='care',active=Boolean(focused&&space===section);
 const element=document.activeElement;
 // A field must release the keyboard before the sheet changes height.
 if(element&&host.contains(element)&&element.matches('input,textarea,select'))element.blur();
 $(care?'pwCare':'pwHealth').classList.toggle('is-focused',active);
 $(care?'pwCareBack':'pwHealthBack').hidden=!active;
 const dialog=$('calendarSpaceDialog');
 dialog.dataset[care?'careFocus':'healthFocus']=String(active);
 if(care){
  const sheet=active&&CARE_TOOLS.has(careTool);
  const dashboard=$('pwCare').querySelector('.pw-care-dashboard');
  const detail=$('pwCareDetail');
  delete dialog.dataset.careSheetClosing;detail.style.removeProperty('--pw-care-drag');
  dialog.dataset.careSheet=String(sheet);
  if(sheet)dialog.dataset.careSheetTool=careTool;else delete dialog.dataset.careSheetTool;
  $('pwCareSheetShade').hidden=!sheet;
  dashboard.toggleAttribute('inert',sheet);
  if(sheet){
   dashboard.setAttribute('aria-hidden','true');
   detail.setAttribute('role','dialog');detail.setAttribute('aria-modal','true');
   const panel=detail.querySelector('[data-pw-panel="'+careTool+'"]');
   const title=careTool==='habit'?HABITS[harmonyHabit]?.label:panel?.querySelector('h3')?.textContent;
   $('pwCareSheetTitle').textContent=title||'Настройки';
   detail.append($('pwStatus'));
   detail.scrollTop=0;
  }else{
   dashboard.removeAttribute('aria-hidden');
   detail.removeAttribute('role');detail.removeAttribute('aria-modal');
   host.append($('pwStatus'));
  }
  if(!active||careTool!=='habit'||harmonyHabit!=='sleep'){delete dialog.dataset.sleepDetail;closeSleepPicker();}
  if(active)closeCareInfo();
 }
 if(active)$('svCareScroll').scrollTop=0;
}
function resetTools(){
 closeSleepPicker();sleepDraftKey=null;
 cancelRadial(false);closeQuick(false);endHarmonyDemo(false);stopHabitTimer();stopSession(false);careTool='';healthTool='';notice('');
 $('pwCareDetail').hidden=true;$('pwHealthDetail').hidden=true;
 host.querySelectorAll('[data-pw-panel]').forEach(el=>el.hidden=true);
 host.querySelectorAll('[data-pw-tool]').forEach(el=>el.setAttribute('aria-pressed','false'));
 $('pwCycleDetail').hidden=true;$('pwCycleOpen').setAttribute('aria-expanded','false');
 setToolFocus('care',false);setToolFocus('health',false);
}
function openSpace(view){
 leaveLiveFace();closeFaceOffer();cancelRadial(false);endHarmonyDemo(false);closeCareInfo();careInfo.hidden=view!=='care';
 if(view==='care')$('calendarSpaceTitleHeading').textContent='Забота';
 if(view!=='care'&&view!=='health'){host.hidden=true;resetTools();space='';return;}
 if(space!==view){resetTools();lastWater=0;lastWaterDate='';}
 space=view;host.hidden=false;
 $('pwCare').hidden=view!=='care';$('pwHealth').hidden=view!=='health';
 setInputDefaults();state=load();render();
}
function resetSectionTools(section){
 if(section==='care')stopEyeVoice();
 const care=section==='care';if(care)stopHabitTimer();
 if(care){careTool='';closeSleepPicker();sleepDraftKey=null;}else healthTool='';
 $(care?'pwCareDetail':'pwHealthDetail').hidden=true;
 setToolFocus(section,false);
 host.querySelectorAll('[data-pw-panel]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwPanel)===care)p.hidden=true;
 });
 host.querySelectorAll('[data-pw-tool]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwTool)===care)p.setAttribute('aria-pressed','false');
 });
}
function openTool(key){
 stopEyeVoice();
 closeFaceOffer();cancelRadial(false);closeQuick(false);if(!(key==='harmony-settings'&&harmonyDemo.firstMeeting))endHarmonyDemo(false);stopHabitTimer();if(session)stopSession(false);
 const care=CARE_TOOLS.has(key),section=care?'care':'health';
 if(care){
  $('pwCycleDetail').hidden=true;
  $('pwCycleOpen').setAttribute('aria-expanded','false');
 }
 const holder=$(care?'pwCareDetail':'pwHealthDetail');
 const active=(care?careTool:healthTool)===key;
 if(care)careTool=active?'':key;else healthTool=active?'':key;
 holder.hidden=active;
 host.querySelectorAll('[data-pw-panel]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwPanel)===care)p.hidden=active||p.dataset.pwPanel!==key;
 });
 host.querySelectorAll('[data-pw-tool]').forEach(p=>{
  if(CARE_TOOLS.has(p.dataset.pwTool)===care)
   p.setAttribute('aria-pressed',String(!active&&p.dataset.pwTool===key));
 });
 setToolFocus(section,!active);
 if(!active)$(care&&careDialog.dataset.careSheet==='true'?'pwCareSheetClose':care?'pwCareBack':'pwHealthBack').focus({preventScroll:true});
 if(!active&&care&&key==='steps')fillSteps();
 if(!active&&key==='harmony-settings')mountHarmonySettings();
 if(!active&&key==='care-reminders')mountCareReminders();
 if(!active&&key==='habit'){closeSleepPicker();sleepDraftKey=null;renderHabit();}
 if(!active)notice('');
}
const EYE_VOICE_OWNER='care-eye-guide';
let eyeVoiceDeadline=0;
function stopEyeVoice(){clearTimeout(eyeVoiceDeadline);eyeVoiceDeadline=0;window.SEYVEO_PRIVATE_VOICE?.stopOwned?.(EYE_VOICE_OWNER)}
function sayEyeGuide(phrase){stopEyeVoice();if(document.hidden||!phrase)return;const voice=window.SEYVEO_PRIVATE_VOICE;if(voice?.readOwned?.(phrase,EYE_VOICE_OWNER)){eyeVoiceDeadline=setTimeout(stopEyeVoice,12000)}}
document.addEventListener('seyveo:voice-status',event=>{if(event.detail?.owner===EYE_VOICE_OWNER&&['idle','error'].includes(event.detail.stage)){clearTimeout(eyeVoiceDeadline);eyeVoiceDeadline=0}});
const eyeStages=[
 {seconds:20,name:'Посмотрите вдаль',tip:'На предмет примерно в шести метрах или дальше.',voice:'Посмотрите вдаль, на предмет примерно в шести метрах.'},
 {seconds:15,name:'Поморгайте спокойно',tip:'Несколько мягких морганий, без усилий.',voice:'Мягко поморгайте несколько раз, без усилий.'},
 {seconds:25,name:'Близко и далеко',tip:'Переводите взгляд между реальными близкими и дальними предметами, без усилий.',voice:'Медленно переводите взгляд с близкого предмета вдаль и обратно.'}
];
const clock=n=>{const sec=Math.max(0,Math.ceil(n));return pad(Math.floor(sec/60))+':'+pad(sec%60)};
function stopSession(done=false){
 clearInterval(timer);timer=0;
 const old=session;session=null;
 if(!old||old.kind==='eyes')stopEyeVoice();
 if(!old)return;
 if(old.kind==='breath'){
  $('pwBreathRing').className='pw-breath-ring is-preview';
  $('pwBreathDuration').disabled=false;
  host.querySelectorAll('[data-pw-duration]').forEach(button=>button.disabled=false);
  $('pwBreathStart').textContent='Начать';$('pwBreathStop').hidden=true;
  $('pwBreathStage').textContent=done?'Пауза завершена':'Вдох — 4 сек. · выдох — 6 сек.';
  $('pwBreathClock').textContent=done?'00:00':clock(Number($('pwBreathDuration').value)*60);
 }else{
  $('pwEye').classList.remove('is-running');$('pwEye').dataset.eyePhase=done?'done':'distance';
  $('pwEyeStart').textContent='Начать';$('pwEyeStop').hidden=true;
  $('pwEyeClock').textContent=done?'00:00':'01:00';
  $('pwEyeStage').textContent=done?'Пауза завершена':eyeStages[0].name;
  $('pwEyeTip').textContent=done?'Можно возвращаться к делам.':eyeStages[0].tip;
  if(done)sayEyeGuide('Отдых завершён. Можно возвращаться к делам.');
 }
 if(done){
  if(save(d=>{
   const day=today(),prev=d.sessions[day]||{breath:0,eyes:0};
   d.sessions[day]={...prev,[old.kind]:(Number(prev[old.kind])||0)+1};
  })){renderHarmony();notice('Готово. Пауза отмечена на сегодня.');}
 }
}
function startSession(kind){
 if(session&&session.kind!==kind)stopSession();
 const isBreath=kind==='breath',button=$(isBreath?'pwBreathStart':'pwEyeStart');
 if(session){
  session.paused=!session.paused;session.last=performance.now();
  button.textContent=session.paused?'Продолжить':'Пауза';
  clearInterval(timer);timer=0;
  if(session.paused){
   // Keep the current breathing animation frame instead of shrinking the pearl.
   if(isBreath)$('pwBreathRing').classList.add('is-paused');
   else{$('pwEye').classList.remove('is-running');stopEyeVoice();}
  }else{
   if(isBreath)$('pwBreathRing').classList.remove('is-paused');
   else{$('pwEye').classList.add('is-running');window.SEYVEO_PRIVATE_VOICE?.prepare?.();}
   tick();timer=setInterval(tick,250);
  }
  return;
 }
 session={kind,elapsed:0,total:isBreath?Number($('pwBreathDuration').value)*60:60,paused:false,last:performance.now()};
 button.textContent='Пауза';$(isBreath?'pwBreathStop':'pwEyeStop').hidden=false;
 if(isBreath){
  $('pwBreathDuration').disabled=true;
  host.querySelectorAll('[data-pw-duration]').forEach(button=>button.disabled=true);
 }
 else{$('pwEye').dataset.eyePhase='distance';$('pwEye').classList.add('is-running');window.SEYVEO_PRIVATE_VOICE?.prepare?.();session.eyeSpoken=-1;}
 tick();
 timer=setInterval(tick,250);
}
function tick(){
 if(!session||session.paused)return;
 const now=performance.now();
 session.elapsed+=Math.max(0,Math.min(1,(now-session.last)/1000));session.last=now;
 if(session.elapsed>=session.total){stopSession(true);return;}
 const remain=clock(session.total-session.elapsed);
 if(session.kind==='breath'){
  const inhale=session.elapsed%10<4,ring=$('pwBreathRing');
  // CSS owns the whole 4s/6s cycle; the timer only labels the current phase.
  if(!ring.classList.contains('is-active'))ring.className='pw-breath-ring is-active';
  const stage=inhale?'Плавный вдох':'Спокойный выдох';
  if($('pwBreathStage').textContent!==stage)$('pwBreathStage').textContent=stage;
  if($('pwBreathClock').textContent!==remain)$('pwBreathClock').textContent=remain;
 }else{
  let elapsed=session.elapsed,index=0;
  while(index<eyeStages.length-1&&elapsed>=eyeStages[index].seconds){elapsed-=eyeStages[index].seconds;index++;}
  const phase=['distance','blink','focus'][index];if($('pwEye').dataset.eyePhase!==phase)$('pwEye').dataset.eyePhase=phase;
  if(session.eyeSpoken!==index){session.eyeSpoken=index;sayEyeGuide(eyeStages[index].voice);}
  if($('pwEyeStage').textContent!==eyeStages[index].name)
   $('pwEyeStage').textContent=eyeStages[index].name;
  if($('pwEyeTip').textContent!==eyeStages[index].tip)
   $('pwEyeTip').textContent=eyeStages[index].tip;
  if($('pwEyeClock').textContent!==remain)$('pwEyeClock').textContent=remain;
 }
}
function renderWater(){
 const ml=Math.max(0,Number(state.water[today()])||0);
 $('pwWaterValue').textContent=format(ml)+' мл';
 $('pwWaterGoalText').textContent=state.waterGoal?'Цель: '+format(state.waterGoal)+' мл':'Цель не задана';
 const pct=state.waterGoal?Math.min(100,Math.round(ml/state.waterGoal*100)):0;
 // Animate the fill only on a real water/goal change; no continuous repaint.
 $('pwWaterFill').setAttribute('y',String(Math.round(150-150*pct/100)));
 $('pwWaterFigureCaption').textContent=state.waterGoal?pct+'% от личной цели':'Задайте цель для индикатора';
 $('pwWaterProgress').style.width=pct+'%';
 $('pwWaterProgress').parentElement.setAttribute('aria-valuenow',String(pct));
 if(document.activeElement!==$('pwWaterGoalInput'))$('pwWaterGoalInput').value=state.waterGoal||'';
 $('pwWaterUndo').disabled=lastWater<=0||lastWaterDate!==today();
 renderWaterInsights(ml);renderHarmony();
}
/* Explain only the user's own entries. No assumed drinking amount, diagnosis
   or invented 2L target; absent days are missing observations, not zero intake. */
function renderWaterInsights(ml){
 const goal=state.waterGoal;
 let advice;
 if(!goal){
  advice=ml>0
   ?'Вы отметили '+format(ml)+' мл. Это только внесённые напитки, а не вся выпитая за день жидкость. Личную цель можно задать по желанию.'
   :'Начните с записи напитков, когда вам удобно. Личная цель необязательна — универсальной нормы «2 литра для всех» нет.';
 }else if(!ml){
  advice='У вас задан личный ориентир '+format(goal)+' мл. Сегодня записей пока нет — это не означает, что вы ничего не пили.';
 }else if(ml>=goal){
  advice='По вашим записям личная цель достигнута. Не нужно пить сверх желания ради цифры в приложении.';
 }else{
  advice='По записям пока не достигнут ваш личный ориентир. Проверьте, все ли напитки внесены: неполный дневник не показывает обезвоживание.';
 }
 $('pwWaterAdvice').textContent=advice;
 const recorded=[];
 for(let offset=0;offset<7;offset++){
  const day=new Date();day.setHours(12,0,0,0);day.setDate(day.getDate()-offset);
  const amount=Number(state.water[dateKey(day)]);
  if(Number.isFinite(amount)&&amount>0)recorded.push(Math.min(20000,amount));
 }
 $('pwWaterWeek').textContent=recorded.length>=3
  ?'За последние 7 дней есть записи за '+recorded.length+' дн. Среднее по дням с записями — '+format(Math.round(recorded.reduce((sum,n)=>sum+n,0)/recorded.length))+' мл. Пропуски в среднее не включены.'
  :recorded.length
   ?'За последние 7 дней записи есть за '+recorded.length+' дн. Для обзора привычек пока мало данных; пропуски не считаю нулём.'
   :'За последнюю неделю записей нет. Это не означает отсутствие питья.';
}
function updateWater(amount){
 if(!Number.isInteger(amount))return false;
 state=load();
 const day=today(),previous=Math.max(0,Math.min(20000,Number(state.water[day])||0));
 // Undo only the amount actually recorded, even near the daily storage limit.
 const next=Math.max(0,Math.min(20000,previous+amount));
 if(next===previous){notice('Значение воды не изменилось.');return false;}
 if(save(d=>{d.water[day]=next;})){
  lastWater=amount>0?next-previous:0;
  lastWaterDate=amount>0?day:'';
  renderWater();notice(amount>0?'Вода добавлена.':'Последнее добавление отменено.');return {amount:next-previous,total:next};
 }
 return false;
}
function saveGoal(){
 const raw=$('pwWaterGoalInput').value.trim(),goal=raw?Number(raw):0;
 if(!Number.isInteger(goal)||goal<0||(goal>0&&goal<250)||goal>6000){notice('Цель: от 250 до 6000 мл или пустое поле.');return;}
 if(save(d=>d.waterGoal=goal)){renderWater();notice('Личная цель сохранена.');}
}
function getStep(date){return window.SEYVEO_SPACES?.stepsFor?.(date)||null;}
function stepCount(item){if(!item)return null;const digits=String(item.title||'').replace(/\s+/g,'');return /^\d{1,6}$/.test(digits)?Number(digits):null;}
function renderSteps(){
 const entry=getStep(today()),count=stepCount(entry);
 $('pwStepsValue').textContent=count===null?(entry?.title||'—'):format(count);
 $('pwStepsSource').textContent=entry?'Ручная запись':'Сегодня нет записи';
 const days=$('pwStepsWeek');days.replaceChildren();
 for(let age=6;age>=0;age--){
  const date=new Date();date.setHours(12,0,0,0);date.setDate(date.getDate()-age);
  const ymd=dateKey(date),value=stepCount(getStep(ymd));
  const cell=text('span',value===null?'—':value>=1000?(value/1000).toFixed(1).replace('.',',')+'к':String(value),'pw-week-item');
  cell.title=stamp(ymd)+': '+(value===null?'нет числовой записи':format(value)+' шагов');
  cell.append(text('small',new Intl.DateTimeFormat('ru-RU',{weekday:'short'}).format(date)));
  days.append(cell);
 }
 renderHarmony();
}
function fillSteps(){const entry=getStep($('pwStepsDate').value),n=stepCount(entry);$('pwStepsInput').value=n===null?'':String(n);}
function renderMeds(){
 const rows=$('pwMedList');rows.replaceChildren();
 const meds=state.medications.filter(row=>row&&typeof row.name==='string').slice().sort((a,b)=>String(a.time||'').localeCompare(String(b.time||'')));
 const completed=meds.filter(row=>state.medLogs[row.id+'|'+today()]==='taken').length;
 $('pwCardmeds').textContent=meds.length?completed+' из '+meds.length+' отмечено':'Пока нет записей';
 if(!meds.length)rows.append(text('p','Пока нет записанных назначений.','pw-empty'));
 for(const row of meds){
  const wrap=document.createElement('article');wrap.className='pw-list-row';
  const info=document.createElement('div');
  info.append(text('strong',(row.time||'—')+' · '+row.name),text('small',row.dose||''));
  const done=state.medLogs[row.id+'|'+today()]==='taken';
  const buttons=document.createElement('div');buttons.className='pw-row-actions';
  const take=text('button',done?'✓ Принято':'Отметить приём');
  take.type='button';take.dataset.pwTaken=row.id;
  take.classList.add('pw-taken');
  take.setAttribute('aria-pressed',String(done));
  take.setAttribute('aria-label',done?'Снять отметку о приёме: '+row.name:'Отметить приём: '+row.name);
  take.title=done?'Нажмите, чтобы исправить ошибочную отметку':'';
  const del=text('button','Удалить');del.type='button';del.dataset.pwDelMed=row.id;
  buttons.append(take,del);wrap.append(info,buttons);rows.append(wrap);
 }
}
function renderSleep(){
 const rows=$('pwSleepList');rows.replaceChildren();
 const data=state.sleep.filter(r=>r&&dateOk(r.date)).slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,50);
 // A quick glance at the last entered night, never a guessed measurement.
 $('pwCardsleep').textContent=data.length?String(data[0].hours).replace('.',',')+' ч · '+stamp(data[0].date):'Пока нет записей';
 if(!data.length){rows.append(text('p','Добавьте первую запись сна.','pw-empty'));renderHarmony();return;}
 const names={good:'Хорошо',normal:'Обычно',poor:'Беспокойно'};
 for(const row of data){
  const wrap=document.createElement('article');wrap.className='pw-list-row';
  const info=document.createElement('div');
  info.append(text('strong',stamp(row.date)+' · '+row.hours+' ч'),text('small',names[row.quality]||'Обычно'));
  const remove=text('button','Удалить');remove.type='button';remove.dataset.pwDelSleep=row.id;
  wrap.append(info,remove);rows.append(wrap);
 }
 renderHarmony();
}
function renderCycle(){
 $('pwCycleConsent').hidden=state.cycleEnabled;
 $('pwCycleBody').hidden=!state.cycleEnabled;
 if(!state.cycleEnabled)return;
 $('pwCycleLength').value=state.cycleLength;
 const dates=state.cycles.filter(r=>r&&dateOk(r.date)).slice().sort((a,b)=>b.date.localeCompare(a.date));
 let next='—';
 if(dates.length){
  const d=new Date(dates[0].date+'T12:00:00');d.setDate(d.getDate()+state.cycleLength);
  next=stamp(dateKey(d));
 }
 $('pwCycleNext').textContent=next;
 const list=$('pwCycleList');list.replaceChildren();
 if(!dates.length)list.append(text('p','Начните с даты последнего цикла.','pw-empty'));
 for(const row of dates.slice(0,40)){
  const item=document.createElement('article');item.className='pw-list-row';
  item.append(text('strong',stamp(row.date)));
  const del=text('button','Удалить');del.type='button';del.dataset.pwDelCycle=row.id;
  item.append(del);list.append(item);
 }
}

/* SEYVEO Harmony: selected daily habits, independent of health assessments. */
const NATIVE_HABITS=new Set(['water','steps','breath','eyes']);
const HABIT_COPY=Object.freeze({water:'Личная цель по воде',steps:'Ежедневная активность',breath:'Минуты спокойствия',eyes:'Перерывы от экрана',sleep:'Режим отдыха',stretch:'Лёгкие упражнения в комфортном темпе',outdoors:'Прогулка на улице',meditation:'Время наедине с собой',digital:'Время без телефона',morning:'Спокойное начало дня',reading:'Время для любимой книги',gratitude:'Запишите хороший момент дня'});
const TIMED_HABITS=new Set(['stretch','outdoors','meditation','digital','reading']);
const HABIT_PRESETS={stretch:[2,5,10],outdoors:[5,15,30],meditation:[1,5,10],digital:[5,15,30],reading:[5,15,30]};
let harmonyHabit='',harmonyReturnSlot=0,harmonyShownDay='',harmonyWasComplete=false,assemblyPending=false,assemblyTimer=0;
const harmonyDemo={active:false,firstMeeting:false,previewSlots:null,previewGoals:null,previewValues:null,percent:0,timer:0,complete:false};
let radialDraft=null,radialTimer=0,radialRevealTimer=0,radialFinishing=false,faceOfferPending=false,facePreviewMode=false,facePreviewPlace='';
/* SEYVEO Signature Icons — twelve original 32-unit vector glyphs.
 * Shared satin jade/platinum materials, no bitmap, filter or external asset.
 * Gradient IDs are scoped per instance, including simultaneous journal views. */
function demoSlots(){if(harmonyDemo.previewSlots!==null)return harmonyDemo.previewSlots;const s=readHarmony().slots;return s.length?s:['water','steps','breath','eyes'];}
function writeHarmony(change){try{const h=readHarmony();change(h);localStorage.setItem(HARMONY_KEY,JSON.stringify(h));return true}catch{notice('Не удалось сохранить личные цели.');return false}}
function harmonyTone(){
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const ctx=new Audio();ctx.resume().then(()=>{[523.25,659.25,783.99].forEach((hz,i)=>{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+i*.12;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.035,t+.04);g.gain.exponentialRampToValueAtTime(.0001,t+.48);o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.5)});setTimeout(()=>ctx.close().catch(()=>{}),1000)}).catch(()=>ctx.close().catch(()=>{}))}catch{}
}

/* Equal-angle annular sectors, no fixed four-slot geometry. */
function mountHarmonyLayout(slots,picking=false){
 const flower=$('pwHarmonyFlower'),svg=$('pwHarmonySectors'),seams=$('pwHarmonySeams'),arcs=$('pwHarmonyOuterArcs'),leaves=$('pwHarmonyLeaves'),list=$('pwHarmonyOverviewList'),key=(picking?'pick:':'')+slots.join('|'),n=slots.length;
 if(flower.dataset.layout===key)return;
 flower.dataset.layout=key;flower.dataset.count=String(n);flower.classList.toggle('is-dense',n>=5);
 svg.replaceChildren();seams.replaceChildren();arcs.replaceChildren();leaves.replaceChildren();list.replaceChildren();flower.style.setProperty('--pwh-turn','0deg');flower.style.setProperty('--pwh-release','0');$('pwHarmonyOverview').hidden=false;
 slots.forEach((habit,i)=>{
  const geometry=harmonySector(n,i,picking),g=document.createElementNS(PWH_SVG,'g');g.setAttribute('class','pw-harmony-petal');g.dataset.pwhArt=String(i);
  g.style.setProperty('--pwh-i',String(i));g.style.setProperty('--pwh-fan-angle',String(-i*30)+'deg');
  g.style.setProperty('--pwh-dx',String(geometry.dx));g.style.setProperty('--pwh-dy',String(geometry.dy));
  function path(d,cls,attrs){const p=document.createElementNS(PWH_SVG,'path');p.setAttribute('d',d);if(cls)p.setAttribute('class',cls);for(const [k,v] of Object.entries(attrs||{}))p.setAttribute(k,v);g.append(p);return p}
  path(geometry.path,'pw-harmony-shape',{fill:'url(#pwhPearl)','stroke-linejoin':'round'});
  path(geometry.path,'pw-harmony-dial-tint',{fill:'url(#pwhDialTint)','pointer-events':'none'});
  if(n>1){const edge=document.createElementNS(PWH_SVG,'path');edge.setAttribute('d',geometry.seam);edge.setAttribute('class','pw-harmony-seam');edge.dataset.pwhSeam=String(i);edge.style.setProperty('--pwh-i',String(i));seams.append(edge)}
  path(geometry.sweep,'pw-harmony-sweep',{fill:'none',stroke:'#216d68','stroke-width':String(geometry.sweepWidth),pathLength:'100','stroke-linecap':'butt'});
  const rim=document.createElementNS(PWH_SVG,'path');rim.setAttribute('d',geometry.arc);rim.setAttribute('class','pw-harmony-rim-progress');rim.setAttribute('pathLength','100');rim.dataset.pwhRim=String(i);arcs.append(rim);
  svg.append(g);
  const b=document.createElement('button');b.type='button';b.className='pw-harmony-leaf';b.dataset.pwhSlot=String(i);
  b.style.setProperty('--pwh-i',String(i));
  b.style.setProperty('--pwh-x',(geometry.cx/3.2)+'%');b.style.setProperty('--pwh-y',(geometry.cy/3.2)+'%');b.style.setProperty('--pwh-dx',String(geometry.dx));b.style.setProperty('--pwh-dy',String(geometry.dy));
  b.innerHTML='<span class="pw-harmony-leaf-icon"></span><strong></strong><span class="pw-harmony-value"></span><small></small>';leaves.append(b);
  {const row=document.createElement('button');row.type='button';row.className='pw-harmony-overview-row';row.dataset.pwhSlot=String(i);row.dataset.pwhOverview=String(i);row.innerHTML='<span class="pw-overview-icon"></span><span class="pw-overview-copy"><strong></strong><small></small></span><span class="pw-overview-percent"></span>';list.append(row)}
 });
}

/* Preview is a read-only view over the same renderer. No storage writes. */
function interactivePreview(){return harmonyDemo.active&&!harmonyDemo.firstMeeting&&Array.isArray(harmonyDemo.previewSlots)&&harmonyDemo.previewSlots.length>0&&harmonyDemo.previewGoals!==null;}
function demoRatio(percent,n,i){return Math.max(0,Math.min(1,percent*n/100-i))}
function pauseHarmonyDemo(){clearInterval(harmonyDemo.timer);harmonyDemo.timer=0;$('pwDemoPlay').textContent='Воспроизвести'}
function setHarmonyDemo(percent){if(!harmonyDemo.active)return;harmonyDemo.previewValues=null;harmonyDemo.percent=Math.max(0,Math.min(100,Number(percent)||0));$('pwDemoRange').value=String(Math.round(harmonyDemo.percent));$('pwDemoValue').textContent=Math.round(harmonyDemo.percent)+' %';renderHarmony();}
function startFirstMeeting(){
 closeFaceOffer();facePreviewMode=false;facePreviewPlace='';
 if(space!=='care'||$('pwCare').classList.contains('is-focused'))return;
 cancelRadial(false);closeQuick(false);pauseHarmonyDemo();clearTimeout(assemblyTimer);assemblyPending=false;
 harmonyDemo.active=true;harmonyDemo.firstMeeting=true;harmonyDemo.previewSlots=[];harmonyDemo.previewGoals=null;harmonyDemo.previewValues=null;harmonyDemo.complete=false;harmonyDemo.percent=0;
 $('pwHarmonyFlower').classList.remove('is-assembling','is-complete','is-celebrating');
 $('pwHarmonyDemo').hidden=false;$('pwCare').classList.add('is-demo','is-first-demo');setHarmonyDemo(0);
 window.SEYVEO_SIGNATURE?.wake?.();
}
function startHarmonyDemo(){
 closeFaceOffer();facePreviewMode=false;facePreviewPlace='';
 cancelRadial(false);closeQuick(false);
 if(space!=='care'||$('pwCare').classList.contains('is-focused'))return;
 pauseHarmonyDemo();harmonyDemo.active=true;harmonyDemo.firstMeeting=false;harmonyDemo.previewSlots=null;harmonyDemo.previewGoals=null;harmonyDemo.previewValues=null;harmonyDemo.complete=false;$('pwCare').classList.remove('is-first-demo');
 $('pwHarmonyDemo').hidden=false;$('pwCare').classList.add('is-demo');
 setHarmonyDemo(0);
}
function endHarmonyDemo(restore=true){
 if(!harmonyDemo.active)return;
 closeFaceOffer();facePreviewMode=false;facePreviewPlace='';
 cancelRadial(false);
 pauseHarmonyDemo();harmonyDemo.active=false;harmonyDemo.firstMeeting=false;harmonyDemo.previewSlots=null;harmonyDemo.previewGoals=null;harmonyDemo.previewValues=null;harmonyDemo.complete=false;harmonyDemo.percent=0;clearTimeout(assemblyTimer);assemblyPending=false;$('pwHarmonyFlower').classList.remove('is-assembling');
 $('pwHarmonyDemo').hidden=true;$('pwCare').classList.remove('is-demo','is-first-demo','is-meeting-preview');$('pwHarmonyChoose').disabled=false;$('pwHarmonyOverviewList').querySelectorAll('button').forEach(b=>b.disabled=false);
 $('pwHarmonyFlower').classList.remove('is-celebrating');
 if(restore)renderHarmony();
}
$('pwDemoFirst').addEventListener('click',startFirstMeeting);
$('pwDemoRange').addEventListener('input',e=>{pauseHarmonyDemo();setHarmonyDemo(e.target.value)});
$('pwDemoReset').addEventListener('click',()=>{pauseHarmonyDemo();setHarmonyDemo(0)});
$('pwDemoExit').addEventListener('click',()=>{endHarmonyDemo();careInfo.focus({preventScroll:true})});
$('pwDemoPrev').addEventListener('click',()=>{pauseHarmonyDemo();const n=demoSlots().length,k=Math.ceil(harmonyDemo.percent*n/100-1e-8)-1;setHarmonyDemo(Math.max(0,k)*100/n)});
$('pwDemoNext').addEventListener('click',()=>{pauseHarmonyDemo();const n=demoSlots().length,k=Math.floor(harmonyDemo.percent*n/100+1e-8)+1;setHarmonyDemo(Math.min(n,k)*100/n)});
$('pwDemoPlay').addEventListener('click',()=>{
 if(!harmonyDemo.active)return;
 if(harmonyDemo.timer){pauseHarmonyDemo();return}
 if(harmonyDemo.percent>=100)setHarmonyDemo(0);
 $('pwDemoPlay').textContent='Пауза';
 harmonyDemo.timer=setInterval(()=>{if(!harmonyDemo.active||space!=='care'||document.hidden){pauseHarmonyDemo();return}setHarmonyDemo(harmonyDemo.percent+2);if(harmonyDemo.percent>=100)pauseHarmonyDemo()},300);
});
/* Time follows the device wall clock, never a countdown started by visiting Care. */
function paintDayClock(){
 if(space!=='care'||$('pwCare').classList.contains('is-focused')||$('pwCare').classList.contains('is-intro')||radialDraft)return;
 const c=dayClock(new Date(),state.sleepSchedule);
 const p=$('pwDayProgress');p.style.strokeDasharray=(c.ratio*100).toFixed(4)+' 100';p.style.opacity=c.ratio>0?'1':'0';
 $('pwDayClockText').textContent=c.label+' · '+c.range;
 $('pwDayClock').setAttribute('aria-label',c.label+', '+c.range+'. Настроить режим сна');
}
function introGreeting(){
 const hour=new Date().getHours();
 return hour<6?'Привет!':hour<12?'Доброе утро!':hour<18?'Добрый день!':'Добрый вечер!';
}
/* V58: one dial, one data model. The same goal readings feed petals and rings. */
function paintFaceRings(readings){window.SEYVEO_WATCH.paintRings($('pwHarmonyFlower'),readings);}
/* V59 — Care / ring clock / living Signature, with explicit press gestures. */
let liveFace=false,faceHold=0,facePointer=null,faceHeld=false,faceSuppress=0,faceVoice=false,faceTimeClear=0,faceSpeech=false;
function faceMessage(message,ms=0){
 clearTimeout(faceTimeClear);$('pwLiveTime').textContent=message;
 if(ms)faceTimeClear=setTimeout(()=>$('pwLiveTime').textContent='',ms);
}
function stopFaceSpeech(){
 if(!faceSpeech)return;
 faceSpeech=false;
 window.SEYVEO_PRIVATE_VOICE?.stop?.();
 document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'end'}}));
}
function announceFaceTime(){
 const now=new Date(),label=pad(now.getHours())+':'+pad(now.getMinutes());
 faceMessage(label,4500);
 // Only the existing approved SEYVEO voice. No OS or browser TTS fallback.
 const voice=window.SEYVEO_PRIVATE_VOICE;
 if(!voice||typeof voice.read!=='function')return;
 if(faceSpeech){stopFaceSpeech();return;}
 const unit=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
 const h=now.getHours(),m=now.getMinutes();
 const phrase='Сейчас '+h+' '+unit(h,['час','часа','часов'])+' '+m+' '+unit(m,['минута','минуты','минут'])+'.';
 voice.stop();
 faceSpeech=true;
 void voice.read(phrase);
}
document.addEventListener('seyveo:voice-status',event=>{
 if(!faceSpeech)return;
 const stage=event.detail?.stage;
 if(stage==='playing')document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'speaking'}}));
 else if(stage==='idle'||stage==='error'){
  faceSpeech=false;
  document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'end'}}));
  if(stage==='error'&&liveFace)faceMessage('Голос Сэйви недоступен',3500);
 }
});
function startFaceVoice(){
 if(!liveFace||!$('pwHarmonyFlower').classList.contains('is-live-face'))return;
 stopFaceSpeech();
 if(!(window.SpeechRecognition||window.webkitSpeechRecognition)||typeof window.SEYVEO_CONVERSATION_TOGGLE_VOICE!=='function'){
  faceMessage('Голосовой ввод недоступен',3500);return;
 }
 window.SEYVEO_CONVERSATION_STOP_VOICE?.();
 faceVoice=true;faceMessage('Включаю микрофон…',4000);
 window.SEYVEO_CONVERSATION_TOGGLE_VOICE();
}
function finishFacePress(){
 clearTimeout(faceHold);faceHold=0;facePointer=null;
 if(faceHeld){faceHeld=false;faceSuppress=Date.now()+650;}
 if(faceVoice){faceVoice=false;window.SEYVEO_CONVERSATION_STOP_VOICE?.();faceMessage('',0)}
}
function leaveLiveFace(){
 finishFacePress();liveFace=false;faceMessage('');
 stopFaceSpeech();
}
function returnFaceToCare(){
 leaveLiveFace();closeFaceOffer();
 if(harmonyDemo.active)facePreviewMode=false;else if(!writeHarmony(h=>h.face=false))return;
 renderHarmony();window.SEYVEO_SIGNATURE?.wake?.();
}
function applyFaceMode(enabled){
 const care=$('pwCare'),flower=$('pwHarmonyFlower'),button=$('pwFaceToggle');
 // Clock-face presentation now belongs exclusively to Settings → Devices → Watches.
 // Care remains the Harmony dashboard; do not restore a saved clock-face state here.
 if(liveFace)leaveLiveFace();
 care.classList.remove('is-face');flower.classList.remove('is-face','is-live-face');
 $('pwFaceRingBack').hidden=true;
 button.hidden=true;button.setAttribute('aria-pressed','false');
 button.setAttribute('aria-label','Циферблат доступен в разделе «Часы и браслеты»');
 $('pwLiveTime').textContent='';
 const leaves=$('pwHarmonyLeaves');if(quickOverlay.hidden)leaves.removeAttribute('inert');
}
function toggleFaceMode(){
 if(radialDraft||!quickOverlay.hidden||$('pwFaceToggle').hidden)return;
 if(Date.now()<faceSuppress)return;
 if(liveFace){announceFaceTime();return;}
 closeFaceOffer();
 if($('pwCare').classList.contains('is-face'))liveFace=true;
 else if(harmonyDemo.active){if(!interactivePreview())return;facePreviewMode=true;}
 else if(!writeHarmony(h=>h.face=true))return;
 renderHarmony();window.SEYVEO_SIGNATURE?.wake?.();
}
function closeFaceOffer(){faceOfferPending=false;}
function mountCareReminders(){
 const h=readHarmony(),list=$('pwCareReminderList');list.replaceChildren();
 if(!h.slots.length){list.append(text('p','Сначала выбери направления в «Мои цели».','pw-caption'));return;}
 for(const key of h.slots){
  const item=h.reminders[key],row=text('div','','pw-care-reminder-row');
  const label=text('label','','pw-care-reminder-label'),icon=text('span','','pw-care-reminder-icon');icon.innerHTML=harmonyIcon(HABITS[key].icon);
  const title=text('span',HABITS[key].label),toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=item?.enabled===true;toggle.setAttribute('aria-label','Напоминание: '+HABITS[key].label);
  const time=document.createElement('input');time.type='time';time.value=item?.time||'09:00';time.disabled=!toggle.checked;time.setAttribute('aria-label','Время: '+HABITS[key].label);
  const persist=()=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time.value)||!writeHarmony(x=>{x.reminders[key]={enabled:toggle.checked,time:time.value};})){mountCareReminders();return;}time.disabled=!toggle.checked;notice(toggle.checked?'Напоминание сохранено.':'Напоминание отключено.');};
  toggle.addEventListener('change',persist);time.addEventListener('change',persist);label.append(icon,title,toggle);row.append(label,time);list.append(row);
 }
}
function renderHarmony(celebrate=false){
 if(space!=='care')return;
 const h=readHarmony(),date=today(),flower=$('pwHarmonyFlower'),care=$('pwCare');if(!flower||care.classList.contains('is-focused'))return;
 if(radialDraft){paintRadialPicker();return;}
 if(harmonyDemo.active)h.slots=demoSlots();
 care.classList.toggle('is-meeting-preview',harmonyDemo.active&&harmonyDemo.previewSlots!==null&&h.slots.length>0);
 const intro=!h.slots.length;
 const changed=care.classList.contains('is-intro')!==intro;
 care.classList.toggle('is-intro',intro);flower.classList.toggle('is-intro',intro);
 $('pwHarmonyWelcome').hidden=!intro;$('pwHarmonyGreeting').hidden=!intro;$('pwDayClock').hidden=intro||harmonyDemo.active&&!care.classList.contains('is-meeting-preview');$('pwDayClock').disabled=harmonyDemo.active;$('pwRadialActions').hidden=true;
 if(intro){
  applyFaceMode(false);closeFaceOffer();clearTimeout(assemblyTimer);flower.classList.remove('is-assembling','is-complete','is-celebrating');mountHarmonyLayout([]);
  $('pwHarmonyInvitation').textContent='Нажми на меня — позаботимся о тебе.';$('pwHarmonyHello').textContent=introGreeting();harmonyShownDay=date;harmonyWasComplete=false;
  if(changed)window.SEYVEO_SIGNATURE?.wake?.();return;
 }
 if(assemblyPending){
  assemblyPending=false;clearTimeout(assemblyTimer);flower.classList.add('is-assembling');
  assemblyTimer=setTimeout(()=>{flower.classList.remove('is-assembling');renderHarmony();faceOfferPending=false;window.SEYVEO_SIGNATURE?.wake?.();},2400);
 }
 mountHarmonyLayout(h.slots);paintDayClock();
 if(changed||flower.classList.contains('is-assembling'))window.SEYVEO_SIGNATURE?.wake?.();
 if(celebrate)void flower.offsetWidth;
 $('pwHarmonyDate').textContent=new Date().toLocaleDateString('ru-RU',{day:'numeric',month:'long'});
 let sum=0,configured=0,finished=0;const faceReadings=[];
 h.slots.forEach((key,i)=>{
  const reading=interactivePreview()?previewReading(key):habitReading(key,h),{value,meta}=reading,goal=harmonyDemo.active&&!interactivePreview()?1:reading.goal,ratio=harmonyDemo.active&&!interactivePreview()?demoRatio(harmonyDemo.percent,h.slots.length,i):reading.ratio;faceReadings.push({key,ratio});sum+=ratio;if(goal>0)configured++;if(goal>0&&ratio>=1)finished++;
  const b=flower.querySelector('[data-pwh-slot="'+i+'"]'),art=flower.querySelector('[data-pwh-art="'+i+'"]');
  b.querySelector('.pw-harmony-leaf-icon').innerHTML=harmonyIcon(meta.icon);
  b.querySelector('strong').textContent=meta.label;
  b.querySelector('.pw-harmony-value').textContent=value===null?'—':meta.max===1?(value>=1?'Готово':'—'):format(value)+(meta.unit?' '+meta.unit:'');
  const goalUnit=key==='breath'?(goal===1?'практики':goal<5?'практик':'практик'):key==='eyes'?(goal===1?'паузы':'пауз'):meta.unit;
  const valueUnit=key==='breath'?(value===1?'практика':value>=2&&value<=4?'практики':'практик'):key==='eyes'?(value===1?'пауза':value>=2&&value<=4?'паузы':'пауз'):meta.unit;
  if(value!==null&&meta.max!==1)b.querySelector('.pw-harmony-value').textContent=format(value)+(valueUnit?' '+valueUnit:'');
  b.querySelector('small').textContent=goal<=0?'Задать цель':ratio>=1?'Выполнено':'из '+format(goal)+(goalUnit?' '+goalUnit:'');
  if(harmonyDemo.active&&!interactivePreview()){b.querySelector('.pw-harmony-value').textContent=Math.round(ratio*100)+' %';b.querySelector('small').textContent=ratio>=1?'Демо · готово':'Демо'}
  else{const quantity=b.querySelector('.pw-harmony-value').textContent;b.querySelector('.pw-harmony-value').textContent=goal>0?Math.round(ratio*100)+' %':'—';b.querySelector('small').textContent=goal<=0?'Задать цель':ratio>=1?'Выполнено':quantity+' / '+format(goal);}
  b.setAttribute('aria-label',meta.label+': '+b.querySelector('.pw-harmony-value').textContent+', '+b.querySelector('small').textContent);
  const done=goal>0&&ratio>=1;
  b.classList.toggle('is-done',done);b.tabIndex=0;b.removeAttribute('aria-hidden');b.disabled=false;
  art.style.setProperty('--pwh-open',String(1-ratio));art.style.setProperty('--pwh-fill',String(ratio));art.querySelector('.pw-harmony-sweep').style.strokeDasharray=(ratio*100)+' 100';const rim=flower.querySelector('[data-pwh-rim="'+i+'"]');rim.style.strokeDasharray=(ratio*100)+' 100';rim.style.opacity=ratio>0?'1':'0';b.style.setProperty('--pwh-open',String(1-ratio));
  art.classList.toggle('is-merged',done);
  const seam=flower.querySelector('[data-pwh-seam="'+i+'"]');if(seam){seam.style.setProperty('--pwh-gap',String(1-ratio));seam.style.opacity=String(1-ratio);}
  const row=$('pwHarmonyOverviewList').querySelector('[data-pwh-overview="'+i+'"]');if(row){row.querySelector('.pw-overview-icon').innerHTML=harmonyIcon(meta.icon);row.querySelector('strong').textContent=meta.label;row.querySelector('small').textContent=b.querySelector('.pw-harmony-value').textContent+' · '+b.querySelector('small').textContent;row.querySelector('.pw-overview-percent').textContent=goal<=0?'—':ratio>=1?'✓':Math.round(ratio*100)+'%';row.classList.toggle('is-done',goal>0&&ratio>=1)}
 });
 const n=h.slots.length,complete=n>0&&finished===n,percent=Math.round(sum/n*100);
 if(interactivePreview()){$('pwDemoRange').value=String(percent);$('pwDemoValue').textContent=percent+' %';}
 // Completed sectors retain their material; seams close instead of removing petals.
 flower.style.setProperty('--pwh-turn','0deg');
 flower.style.setProperty('--pwh-release',String(finished/n));
 flower.style.setProperty('--pwh-unify',String(sum/n));
 $('pwHarmonyOverviewTitle').textContent='Все направления · '+finished+' / '+n;
 $('pwHarmonyActiveCount').textContent=n+(n===1?' направление':n<=4?' направления':' направлений');
 $('pwHarmonyPercent').textContent=configured===n?percent+' %':finished+' из '+n;
 $('pwHarmonyProgressLabel').textContent=complete?'Гармония дня':configured<n?'Настройте цели':'В своём ритме';
 const miniRatio=configured===n?sum/n:finished/n;
 $('pwHarmonyMiniProgress').style.strokeDasharray=(miniRatio*100)+' 100';
 $('pwHarmonyMiniProgress').style.opacity=miniRatio>0?'1':'0';
 $('pwHarmonyStatus').textContent=complete?'Гармония дня':configured<n?'Личные цели':percent>0?'В своём ритме':'Новый день';
 $('pwHarmonyStatusDetail').textContent=complete?'Все цели выполнены':configured<n?'Настройте цели':percent>0?'Забота о себе':'Начните с малого';
 $('pwHarmonyRing').style.strokeDasharray='100 100';
 const visible=!$('pwCare').classList.contains('is-focused');
 const wasComplete=flower.classList.contains('is-complete');
 flower.classList.toggle('is-complete',complete&&visible);
 if(wasComplete!==flower.classList.contains('is-complete'))window.SEYVEO_SIGNATURE?.wake?.();

 flower.querySelectorAll('.pw-harmony-leaf').forEach(b=>{b.disabled=complete||harmonyDemo.active&&!interactivePreview();b.tabIndex=b.disabled?-1:0;if(complete)b.setAttribute('aria-hidden','true');else b.removeAttribute('aria-hidden')});
 $('pwHarmonyOverviewList').querySelectorAll('button').forEach(b=>b.disabled=harmonyDemo.active&&!interactivePreview());
 $('pwHarmonyChoose').disabled=harmonyDemo.active;
 paintFaceRings(faceReadings);applyFaceMode(harmonyDemo.active?facePreviewMode:h.face);
 if(harmonyDemo.active){
  $('pwHarmonyProgressLabel').textContent='Демо · общий прогресс';$('pwHarmonyStatus').textContent=complete?'Пробуждение':'Демонстрация';$('pwHarmonyStatusDetail').textContent=complete?'Все лепестки слиты':'Только визуальный тест';
  if(complete&&!harmonyDemo.complete){flower.classList.remove('is-celebrating');void flower.offsetWidth;flower.classList.add('is-celebrating')}
  if(!complete)flower.classList.remove('is-celebrating');harmonyDemo.complete=complete;return;
 }
 if(visible){if(harmonyShownDay!==date){harmonyShownDay=date;harmonyWasComplete=false}
  if(complete&&!harmonyWasComplete){flower.classList.remove('is-celebrating');void flower.offsetWidth;flower.classList.add('is-celebrating');if(celebrate&&h.sound)harmonyTone()}
  if(!complete)flower.classList.remove('is-celebrating');harmonyWasComplete=complete;
 }
}

/* Harmony V51 — fast entries over the circle, using the existing daily journals. */
const quickOverlay=document.createElement('div');
quickOverlay.id='pwHarmonyQuick';quickOverlay.hidden=true;
quickOverlay.innerHTML='<section class="pw-quick-card" role="dialog" aria-modal="true" aria-labelledby="pwQuickTitle"><header><span id="pwQuickIcon"></span><strong id="pwQuickTitle"></strong><button type="button" id="pwQuickClose" aria-label="Закрыть меню и вернуться к кругу"><span class="pw-quick-grabber" aria-hidden="true"></span></button></header><div class="pw-quick-body"><div class="pw-quick-summary" id="pwQuickSummary"></div><div class="pw-quick-meter" aria-hidden="true"><span id="pwQuickMeter"></span></div><div id="pwQuickActions"></div><p id="pwQuickMessage" role="status"></p><button type="button" id="pwQuickDetail" class="pw-quick-detail">Подробнее и настройки</button></div></section>';
$('pwHarmonyFlower').append(quickOverlay);
let quickButton=null,quickKey='',quickDay='',quickPress=null,quickSuppressed=null,quickFrame=0,quickMorph=null,quickAmount=0;
/* V57 — unfold the exact selected SVG sector into the existing pearl circle. */
function quickSectorPath(index,count,picking,amount){
 const step=360/Math.max(1,count),center=-90-step/2+index*step;
 const span=Math.min(359.98,step+(359.98-step)*amount),from=center-span/2,to=center+span/2;
 const outer=145.5,inner=Math.max(.08,(picking?48:27)*(1-amount));
 const end=harmonyPoint(inner,to),start=harmonyPoint(inner,from);
 return harmonyArc(outer,from,to)+' L'+end.join(' ')+' A'+inner+' '+inner+' 0 '+(span>180?1:0)+' 0 '+start.join(' ')+' Z';
}
function animateQuick(open){
 const flower=$('pwHarmonyFlower'),path=$('pwQuickUnfold');
 cancelAnimationFrame(quickFrame);quickFrame=0;
 if(open){
  quickMorph={index:Number(quickButton.dataset.pwhSlot)||0,count:Number(flower.dataset.count)||1,picking:!!radialDraft};
  quickAmount=0;flower.classList.add('is-quick-open');flower.classList.remove('is-quick-return');
  flower.querySelectorAll('[data-pwh-art]').forEach(x=>x.classList.toggle('is-quick-selected',Number(x.dataset.pwhArt)===quickMorph.index));
  $('pwHarmonyLeaves').setAttribute('inert','');path.setAttribute('d',quickSectorPath(quickMorph.index,quickMorph.count,quickMorph.picking,0));
 }else{
  flower.classList.remove('is-quick-open');flower.classList.add('is-quick-return');
  $('pwHarmonyLeaves').removeAttribute('inert');
 }
 const shape=quickMorph,start=quickAmount,target=open?1:0;
 const finish=()=>{quickFrame=0;if(!open){path.setAttribute('d','');flower.classList.remove('is-quick-return');flower.querySelectorAll('.is-quick-selected').forEach(x=>x.classList.remove('is-quick-selected'));quickMorph=null;quickAmount=0;}window.SEYVEO_SIGNATURE?.wake?.();};
 if(!shape){finish();return;}
 function draw(v){quickAmount=v;path.setAttribute('d',quickSectorPath(shape.index,shape.count,shape.picking,v));}
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw(target);finish();return;}
 let first=null;const duration=open?420:300;
 const tick=t=>{if(first===null)first=t;const u=Math.min(1,(t-first)/duration),ease=u*u*(3-2*u);draw(start+(target-start)*ease);if(u<1)quickFrame=requestAnimationFrame(tick);else finish();};
 quickFrame=requestAnimationFrame(tick);window.SEYVEO_SIGNATURE?.wake?.();
}
let quickCloseTimer=0;
function clearQuickClose(){
 clearTimeout(quickCloseTimer);quickCloseTimer=0;quickOverlay.classList.remove('is-quick-dismissing');quickOverlay.removeAttribute('inert');
}
function requestQuickClose(){
 if(quickOverlay.hidden||quickCloseTimer)return;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){closeQuick();return}
 quickOverlay.classList.add('is-quick-dismissing');quickOverlay.setAttribute('inert','');
 quickCloseTimer=setTimeout(()=>{clearQuickClose();closeQuick()},150);
}
function showQuick(){
 clearQuickClose();quickOverlay.hidden=false;if(homeQuick){animateHomeQuick(true);}else animateQuick(true);
 const body=quickOverlay.querySelector('.pw-quick-body');if(body)body.scrollTop=0;
 $('pwQuickClose').focus({preventScroll:true});
}
function closeQuick(focus=true){
 clearQuickClose();if(homeQuick){closeHomeQuick(focus);return;}
 if(quickOverlay.hidden)return;
 const target=quickButton;quickOverlay.hidden=true;animateQuick(false);quickOverlay.classList.remove('is-goal-picker');$('pwQuickDetail').hidden=false;quickButton=null;quickKey='';quickDay='';
 if(focus){const fallback=$('pwHarmonyChoose');if(target?.isConnected&&!target.disabled)target.focus({preventScroll:true});else fallback?.focus({preventScroll:true});}
}
/* V55: the wheel itself is the first-meeting chooser. Draft only until the final check. */
const RADIAL_LABELS={water:'Вода',steps:'Шаги',breath:'Дыхание',eyes:'Глаза',sleep:'Сон',stretch:'Разминка',outdoors:'Воздух',meditation:'Медитация',digital:'Без экрана',morning:'Утро',reading:'Чтение',gratitude:'Благодарность'};
function clearRadialClasses(){
 const care=$('pwCare'),flower=$('pwHarmonyFlower');
 clearTimeout(radialRevealTimer);radialRevealTimer=0;
 care.classList.remove('is-picking');flower.classList.remove('is-picking','is-fanning','is-pruning','is-first-reveal');
 $('pwRadialActions').hidden=true;$('pwRadialCancel').disabled=false;
}
function cancelRadial(restore=true){
 if(!radialDraft)return;
 clearTimeout(radialTimer);closeQuick(false);radialDraft=null;radialFinishing=false;clearRadialClasses();
 if(restore){renderHarmony();window.SEYVEO_SIGNATURE?.wake?.();}
}
function startRadialPicker(){
 if(space!=='care'||radialDraft||$('pwCare').classList.contains('is-focused'))return;
 closeCareInfo();closeQuick(false);cancelQuickPress();clearTimeout(assemblyTimer);assemblyPending=false;
 state=load();const h=readHarmony(),demo=harmonyDemo.active&&harmonyDemo.firstMeeting;
 if(harmonyDemo.active&&!demo)return;
 radialDraft={slots:demo?[]:h.slots.slice(),goals:{...h.goals,water:state.waterGoal},demo,first:demo||!h.slots.length};
 radialFinishing=false;paintRadialPicker();
 const flower=$('pwHarmonyFlower');flower.classList.remove('is-fanning','is-first-reveal');void flower.offsetWidth;flower.classList.add('is-fanning');
 if(radialDraft.first){
  clearTimeout(radialRevealTimer);flower.classList.add('is-first-reveal');
  radialRevealTimer=setTimeout(()=>{flower.classList.remove('is-first-reveal','is-fanning');radialRevealTimer=0;},1200);
 }
 window.SEYVEO_SIGNATURE?.wake?.();
}
function paintRadialPicker(){
 if(!radialDraft)return;
 closeFaceOffer();
 const care=$('pwCare'),flower=$('pwHarmonyFlower'),all=Object.keys(HABITS);
 care.classList.remove('is-intro');care.classList.add('is-picking');
 flower.classList.remove('is-intro','is-complete','is-assembling','is-celebrating');flower.classList.add('is-picking');applyFaceMode(false);
 $('pwHarmonyWelcome').hidden=true;$('pwHarmonyGreeting').hidden=false;$('pwDayClock').hidden=true;$('pwRadialActions').hidden=false;
 $('pwHarmonyHello').textContent='Выбери свою заботу';$('pwHarmonyInvitation').textContent='Коснись лепестка, чтобы настроить цель.';
 $('pwRadialCount').textContent=radialDraft.slots.length?'Выбрано: '+radialDraft.slots.length:'Цели не выбраны';
 $('pwRadialClear').hidden=radialDraft.demo||!radialDraft.slots.length;$('pwRadialClear').disabled=radialFinishing;
 $('pwRadialDone').disabled=radialFinishing||(radialDraft.demo&&!radialDraft.slots.length);
 mountHarmonyLayout(all,true);
 all.forEach((key,i)=>{
  const m=HABITS[key],selected=radialDraft.slots.includes(key),b=flower.querySelector('[data-pwh-slot="'+i+'"]'),art=flower.querySelector('[data-pwh-art="'+i+'"]'),seam=flower.querySelector('[data-pwh-seam="'+i+'"]');
  b.querySelector('.pw-harmony-leaf-icon').innerHTML=harmonyIcon(m.icon);
  b.querySelector('strong').textContent=RADIAL_LABELS[key];
  b.querySelector('.pw-harmony-value').textContent='';b.querySelector('small').textContent='';
  b.setAttribute('aria-label',m.label+(selected?', выбрано':', выбрать'));b.setAttribute('aria-pressed',String(selected));b.disabled=radialFinishing;b.tabIndex=radialFinishing?-1:0;b.removeAttribute('aria-hidden');
  for(const el of [b,art,seam])if(el)el.classList.toggle('is-chosen',selected);
  art.querySelector('.pw-harmony-sweep').style.strokeDasharray='0 100';
 });
}
function openRadialGoal(button){
 if(!radialDraft||radialFinishing||!button.classList.contains('pw-harmony-leaf'))return;
 const key=Object.keys(HABITS)[Number(button.dataset.pwhSlot)],m=HABITS[key];if(!m)return;
 closeQuick(false);quickButton=button;quickKey=key;quickDay=today();
 quickOverlay.classList.add('is-goal-picker');$('pwQuickDetail').hidden=true;
 $('pwQuickIcon').innerHTML=harmonyIcon(m.icon);$('pwQuickTitle').textContent=m.label;
 $('pwQuickSummary').textContent=m.max===1?'Отметка за день':'';
 $('pwQuickMessage').textContent='';
 const actions=$('pwQuickActions');actions.replaceChildren();
 const selected=radialDraft.slots.includes(key);
 const choose=n=>{if(!radialDraft||radialFinishing)return;radialDraft.goals[key]=n;if(!radialDraft.slots.includes(key))radialDraft.slots.push(key);closeQuick();paintRadialPicker();};
 const action=(label,fn,primary=false)=>{const b=text('button',label,primary?'pw-quick-primary':'');b.type='button';b.addEventListener('click',fn);return b;};
 if(m.max===1){actions.append(action('Выбрать',()=>choose(1),true));}
 else{
  const form=document.createElement('form');form.className='pw-quick-form';form.noValidate=true;
  const unit=m.unit||'шагов',label=text('label','Цель в день, '+unit),input=document.createElement('input');input.type='number';input.inputMode=key==='sleep'?'decimal':'numeric';input.min='0';input.max=String(m.max);input.step=key==='sleep'?'.5':'1';input.placeholder='Не задана';input.value=radialDraft.goals[key]||'';label.append(input);
  const done=text('button','✓','pw-quick-primary');done.type='submit';done.setAttribute('aria-label','Подтвердить цель');form.append(label,done);
  form.addEventListener('submit',e=>{e.preventDefault();const n=Number(input.value||0);if(!Number.isFinite(n)||n<0||n>m.max||(key==='sleep'?n*2%1:n%1)||(key==='water'&&n>0&&n<250)){$('pwQuickMessage').textContent='Проверь значение цели.';return;}choose(n)});
  actions.append(form,action('Выбрать без цели',()=>choose(0)));
 }
 if(selected)actions.append(action('Убрать направление',()=>{if(!radialDraft)return;radialDraft.slots=radialDraft.slots.filter(k=>k!==key);closeQuick();paintRadialPicker();}));
 showQuick();
}
function finishRadialPicker(){
 const d=radialDraft;if(!d||radialFinishing||(d.demo&&!d.slots.length))return;
 const all=Object.keys(HABITS),slots=all.filter(k=>d.slots.includes(k));
 if(!d.demo&&!slots.length){
  if(!writeHarmony(h=>{h.slots=[];h.face=false;}))return;
  cancelRadial(false);assemblyPending=false;faceOfferPending=false;renderHarmony();window.SEYVEO_SIGNATURE?.wake?.();return;
 }
 if(!d.demo){
  if(slots.includes('water')&&d.goals.water!==state.waterGoal&&!save(x=>x.waterGoal=d.goals.water))return;
  if(!writeHarmony(h=>{h.slots=slots;for(const k of slots)h.goals[k]=d.goals[k];if(d.first)h.face=false;}))return;
 }else{
  facePreviewMode=false;harmonyDemo.previewSlots=slots.slice();harmonyDemo.previewGoals={...d.goals};harmonyDemo.previewValues=Object.fromEntries(slots.map(k=>[k,0]));harmonyDemo.firstMeeting=false;$('pwCare').classList.remove('is-first-demo');
 }
 radialFinishing=true;closeQuick(false);paintRadialPicker();$('pwRadialCancel').disabled=true;
 const flower=$('pwHarmonyFlower');flower.classList.remove('is-fanning');flower.classList.add('is-pruning');
 const finish=()=>{if(radialDraft!==d)return;radialDraft=null;radialFinishing=false;clearRadialClasses();$('pwRadialCancel').disabled=false;assemblyPending=true;faceOfferPending=false;renderHarmony(true);window.SEYVEO_SIGNATURE?.wake?.();};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else radialTimer=setTimeout(finish,420);
}
function openHarmonyDetail(button){
 const i=Number(button?.dataset.pwhSlot),key=readHarmony().slots[i];
 if(!HABITS[key]||harmonyDemo.active)return;
 harmonyReturnSlot=i;harmonyHabit=key;openTool(NATIVE_HABITS.has(key)?key:'habit');
}
function quickStillValid(){
 if((space!=='care'&&(!homeQuick||!homeCareLayer))||harmonyDemo.active||quickOverlay.hidden||quickDay!==today()){
  closeQuick();return false;
 }
 return true;
}
function quickDone(ok,message){
 if(ok){if(homeQuick){closeHomeQuick(false,true);return;}closeQuick();renderHarmony(true);notice(message||'Запись сохранена.');}
 else $('pwQuickMessage').textContent='Не удалось сохранить. Проверьте значение и повторите.';
}
function quickAddHabit(key,value){
 if(!quickStillValid()||!HABITS[key]||NATIVE_HABITS.has(key)||key==='sleep')return;
 const m=HABITS[key],date=today();
 if(!Number.isInteger(value)||value<0||value>m.max){$('pwQuickMessage').textContent='Проверьте значение.';return;}
 const ok=writeHarmony(h=>{
  h.logs[date]={...(h.logs[date]||{}),[key]:value};
  for(const old of Object.keys(h.logs).sort().slice(0,-366))delete h.logs[old];
 });
 quickDone(ok,value?'Запись сохранена.':'Отметка отменена.');
}
function previewReading(key){
 const meta=HABITS[key],goal=harmonyDemo.previewGoals?.[key]||0,i=demoSlots().indexOf(key);
 const value=harmonyDemo.previewValues!==null?(harmonyDemo.previewValues[key]||0):goal*demoRatio(harmonyDemo.percent,demoSlots().length,i);
 return {meta,goal,value,ratio:goal>0?Math.max(0,Math.min(1,value/goal)):0};
}
function openPreviewQuick(button){
 if(!interactivePreview()||button.disabled)return;
 const key=demoSlots()[Number(button.dataset.pwhSlot)],r=previewReading(key),m=r.meta;if(!m)return;
 pauseHarmonyDemo();closeQuick(false);quickButton=button;quickKey=key;quickDay=today();
 $('pwQuickIcon').innerHTML=harmonyIcon(m.icon);$('pwQuickTitle').textContent=m.label;$('pwQuickDetail').hidden=true;
 $('pwQuickSummary').textContent=r.goal?format(r.value)+' / '+format(r.goal)+' '+(m.unit||'')+' · '+Math.round(r.ratio*100)+' %':'Цель не задана';$('pwQuickMeter').style.width=r.ratio*100+'%';$('pwQuickMessage').textContent='Демонстрация · реальные записи не изменяются.';
 const actions=$('pwQuickActions');actions.replaceChildren();
 function snapshot(){if(harmonyDemo.previewValues===null)harmonyDemo.previewValues=Object.fromEntries(demoSlots().map(k=>[k,previewReading(k).value]));}
 function apply(value){if(!interactivePreview())return;snapshot();harmonyDemo.previewValues[key]=Math.max(0,value);closeQuick();renderHarmony(true);}
 function action(label,fn){const b=text('button',label,'pw-quick-primary');b.type='button';b.addEventListener('click',fn);return b;}
 function field(label,initial,min,max,step,onDone){const form=document.createElement('form');form.className='pw-quick-form';const l=text('label',label),input=document.createElement('input');input.type='number';input.inputMode=step===.5?'decimal':'numeric';input.min=String(min);input.max=String(max);input.step=String(step);input.required=true;input.value=String(initial);l.append(input);const b=text('button','✓','pw-quick-primary');b.type='submit';b.setAttribute('aria-label','Подтвердить');form.append(l,b);form.addEventListener('submit',e=>{e.preventDefault();const n=Number(input.value);if(!input.value.trim()||!Number.isFinite(n)||n<min||n>max||Math.abs(n/step-Math.round(n/step))>1e-8)return;onDone(n)});actions.append(form);}
 if(!r.goal){field('Личная цель',m.max===1?1:'',key==='water'?250:key==='sleep'?.5:1,m.max,key==='sleep'?.5:1,n=>{if(!interactivePreview())return;snapshot();harmonyDemo.previewGoals[key]=n;closeQuick(false);renderHarmony();openPreviewQuick(button)});}
 else if(key==='water'){const row=text('div','','pw-quick-buttons');for(const n of [150,250,500])row.append(action('+ '+n+' мл',()=>apply(r.value+n)));actions.append(row);field('Другой объём, мл','',1,6000,1,n=>apply(r.value+n));}
 else if(key==='steps'||key==='sleep'){field(key==='steps'?'Шагов сегодня':'Часов сна',r.value,key==='sleep'?.5:0,m.max,key==='sleep'?.5:1,apply);}
 else if(key==='breath'||key==='eyes'){actions.append(action('Отметить практику · +1',()=>apply(r.value+1)));}
 else if(m.max===1){actions.append(action(r.value?'Отменить отметку':'Отметить выполнение',()=>apply(r.value?0:1)));}
 else{const row=text('div','','pw-quick-buttons');for(const n of HABIT_PRESETS[key]||[5,10,15])row.append(action('+ '+n+' мин',()=>apply(r.value+n)));actions.append(row);field('Всего минут сегодня',r.value,0,m.max,1,apply);}
 showQuick();
}
function openQuick(button,fromHome=false){
 const i=Number(button.dataset.pwhSlot),key=readHarmony().slots[i];
 if(!HABITS[key]||(!fromHome&&space!=='care')||harmonyDemo.active||(!fromHome&&button.disabled))return;
 if(!fromHome){closeQuick(false);closeCareInfo();}else $('pwQuickDetail').hidden=true;
 state=load();quickKey=key;quickButton=button;quickDay=today();
 const h=readHarmony(),r=habitReading(key,h),m=r.meta,actions=$('pwQuickActions');
 $('pwQuickIcon').innerHTML=harmonyIcon(m.icon);$('pwQuickTitle').textContent=m.label;
 $('pwQuickSummary').textContent=m.max===1?(r.value?'Выполнено сегодня':'Ещё не отмечено'):(r.value===null?'Нет записи':format(r.value)+(m.unit?' '+m.unit:''))+(r.goal?' / '+format(r.goal)+(m.unit?' '+m.unit:''):' · цель не задана');
 $('pwQuickMeter').style.width=(100*r.ratio)+'%';$('pwQuickMessage').textContent='';
 actions.replaceChildren();
 function action(label,fn,primary=false){
  const b=text('button',label,primary?'pw-quick-primary':'');b.type='button';
  b.addEventListener('click',()=>{if(quickStillValid())fn()});return b;
 }
 function buttons(items){const row=text('div','','pw-quick-buttons');row.append(...items);actions.append(row);}
 function numberField(label,value,min,max,step,onSave,submit='Записать'){
  const form=document.createElement('form');form.className='pw-quick-form';form.noValidate=true;
  const field=text('label',label);const input=document.createElement('input');input.type='number';input.inputMode=step===.5?'decimal':'numeric';input.min=String(min);input.max=String(max);input.step=String(step);input.value=value===null?'':String(value);input.required=true;
  field.append(input);const button=text('button','','pw-quick-primary');button.type='submit';button.setAttribute('aria-label',submit);button.title=submit;button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';form.append(field,button);
  form.addEventListener('submit',e=>{e.preventDefault();if(!quickStillValid())return;const n=Number(input.value);if(!input.value.trim()||!Number.isFinite(n)||n<min||n>max||Math.abs(n/step-Math.round(n/step))>1e-8){$('pwQuickMessage').textContent='Проверьте значение.';return;}onSave(n);});
  actions.append(form);
 }
 function detail(start=false){
  const target=quickButton;if(fromHome){const source=document.querySelector('[data-calendar-space="care"]');if(!source)return;homeCareFinish();source.click();const leaf=$('pwHarmonyLeaves').querySelector('[data-pwh-slot="'+i+'"]');if(leaf)openHarmonyDetail(leaf);}else openHarmonyDetail(target);
  if(start){if(key==='breath'||key==='eyes')$(key==='breath'?'pwBreathStart':'pwEyeStart').click();else if(TIMED_HABITS.has(key))$('pwHabitStart').click();}
 }
 if(!r.goal&&!fromHome){buttons([action('Задать личную цель',()=>{closeQuick(false);startRadialPicker();const target=$('pwHarmonyLeaves').querySelector('[data-pwh-slot="'+Object.keys(HABITS).indexOf(key)+'"]');if(target)openRadialGoal(target);},true)]);}
 if(key==='water'){
  const add=n=>quickDone(updateWater(n),'Вода записана.');
  buttons([action('+ 150 мл',()=>add(150)),action('+ 250 мл',()=>add(250),true),action('+ 500 мл',()=>add(500))]);
  numberField('Другой объём, мл',null,1,6000,1,add,'Добавить');
  if(lastWater&&lastWaterDate===today())buttons([action('Отменить последнее добавление',()=>quickDone(updateWater(-lastWater),'Последняя запись отменена.'))]);
 }else if(key==='steps'){
  numberField('Всего шагов сегодня',r.value,0,200000,1,n=>{const ok=window.SEYVEO_SPACES.saveSteps(today(),n);if(ok)renderSteps();quickDone(ok,'Шаги записаны.');});
 }else if(key==='breath'||key==='eyes'){
  buttons([action('Начать практику',()=>detail(true),true)]);
  buttons([action('Уже выполнено · +1',()=>{
   const date=today();const ok=save(d=>{const prev=d.sessions[date]||{};d.sessions[date]={...prev,[key]:(Number(prev[key])||0)+1};});
   quickDone(ok,'Практика отмечена.');
  })]);
 }else if(key==='sleep'){
  if(state.sleepSchedule){const p=state.sleepSchedule;actions.append(text('p','Режим: '+p.bed+' — '+p.wake+' · '+sleepDurationLabel(sleepMinutes(p.bed,p.wake)),'pw-quick-sleep-plan'));}
  const quality=document.createElement('select');quality.setAttribute('aria-label','Как спалось');
  for(const [value,label] of [['normal','Обычно'],['good','Хорошо'],['poor','Беспокойно']]){const opt=text('option',label);opt.value=value;quality.append(opt);}
  const old=state.sleep.find(x=>x.date===today());quality.value=old?.quality||'normal';
  const label=text('label','Как спалось','pw-quick-sleep-quality');label.append(quality);actions.append(label);
  numberField('Часов сна',r.value,.5,24,.5,n=>{
   const ok=saveSleepEntry(today(),n,quality.value);
   if(ok)renderSleep();quickDone(ok,'Сон записан.');
  });
 }else if(m.max===1){
  if(key==='morning'&&h.slots.includes('sleep')){
   const sleep=habitReading('sleep',h);
   actions.append(text('p',sleep.value===null?'Доброе утро! Время сна ещё не отмечено.':'Доброе утро! Сон: '+format(sleep.value)+' ч.','pw-quick-sleep-plan'));
   if(sleep.value===null)buttons([action('Отметить сон',()=>{const leaf=host.querySelector('#pwHarmonyLeaves [data-pwh-slot="'+h.slots.indexOf('sleep')+'"]');if(fromHome){const homeLeaf=homeCareLayer?.querySelector('[data-pwh-slot="'+h.slots.indexOf('sleep')+'"]');if(homeLeaf){resetHomeQuick();homeCareAction({key:'sleep'});}}else if(leaf)openQuick(leaf);})]);
  }
  buttons([action(r.value?'Отменить отметку':'Отметить выполненным',()=>quickAddHabit(key,r.value?0:1),true)]);
  if(key==='gratitude')buttons([action('Написать хороший момент',()=>detail())]);
 }else{
  const add=n=>{const current=habitReading(key,readHarmony()).value||0;quickAddHabit(key,Math.min(m.max,current+n));};
  buttons((HABIT_PRESETS[key]||[5,10,15]).map((n,i)=>action('+ '+n+' мин',()=>add(n),i===1)));
  numberField('Всего минут сегодня',r.value,0,m.max,1,n=>quickAddHabit(key,n));
  if(TIMED_HABITS.has(key))buttons([action('Начать таймер',()=>detail(true))]);
 }
 showQuick();
}
$('pwQuickClose').addEventListener('click',requestQuickClose);
$('pwQuickDetail').addEventListener('click',()=>{if(quickStillValid())openHarmonyDetail(quickButton)});
quickOverlay.addEventListener('click',e=>{if(e.target===quickOverlay)requestQuickClose()});
careDialog.addEventListener('keydown',e=>{
 if(quickOverlay.hidden)return;
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();requestQuickClose();return;}
 if(e.key==='Tab'){
  const focusable=[...quickOverlay.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled])')].filter(el=>!el.hidden&&el.getClientRects().length);
  const first=focusable[0],last=focusable[focusable.length-1];
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
 }
},true);
function cancelQuickPress(){if(quickPress)clearTimeout(quickPress.timer);quickPress=null;}
host.addEventListener('pointerdown',e=>{
 const button=e.target.closest('.pw-harmony-leaf');if(!button||button.disabled||e.button!==0||harmonyDemo.active||radialDraft)return;
 cancelQuickPress();const p={button,x:e.clientX,y:e.clientY,id:e.pointerId};
 p.timer=setTimeout(()=>{if(quickPress!==p)return;quickPress=null;quickSuppressed={button,until:Date.now()+1000};openHarmonyDetail(button)},550);
 quickPress=p;
});
document.addEventListener('pointermove',e=>{if(quickPress&&e.pointerId===quickPress.id&&Math.hypot(e.clientX-quickPress.x,e.clientY-quickPress.y)>9)cancelQuickPress()},{passive:true});
for(const event of ['pointerup','pointercancel','scroll'])document.addEventListener(event,cancelQuickPress,true);
host.addEventListener('contextmenu',e=>{const button=e.target.closest('.pw-harmony-leaf');if(button&&!button.disabled&&!harmonyDemo.active&&!radialDraft){e.preventDefault();cancelQuickPress();quickSuppressed={button,until:Date.now()+1000};openHarmonyDetail(button)}});
/* A narrow, explicit local command entry point for the same water writer. */
window.SEYVEO_CARE_QUICK=Object.freeze({
 recordSleep(hours){
  if(harmonyDemo.active)return {kind:'care-sleep',status:'error',message:'Выйдите из демонстрации, чтобы записать сон.'};
  if(!Number.isFinite(hours)||hours<.5||hours>24||hours*2%1!==0)return {kind:'care-sleep',status:'clarify',message:'Уточните продолжительность сна с точностью до получаса.'};
  state=load();const date=today(),old=state.sleep.find(x=>x.date===date);
  const ok=saveSleepEntry(date,hours,['good','normal','poor'].includes(old?.quality)?old.quality:'normal');
  if(ok){renderSleep();return {kind:'care-sleep',status:'saved',message:'Записала '+format(hours)+' ч сна за сегодня.'};}
  return {kind:'care-sleep',status:'error',message:'Не удалось сохранить запись сна.'};
 },
 addWater(ml){
  if(harmonyDemo.active)return {kind:'care-water',status:'error',message:'Выйдите из демонстрации, чтобы записать воду.'};
  if(!Number.isInteger(ml)||ml<1||ml>6000)return {kind:'care-water',status:'clarify',message:'Укажите выпитый объём в миллилитрах.'};
  const r=updateWater(ml);
  return r?{kind:'care-water',status:'saved',message:'Записала '+format(r.amount)+' мл воды. Сегодня отмечено '+format(r.total)+' мл.'}:{kind:'care-water',status:'error',message:'Не удалось записать воду. Проверьте журнал в Заботе.'};
 }
});

let harmonyDraft=null,habitStarted=0,habitElapsed=0,habitTimerId=0,habitTimerDay='';
function mountHarmonySettings(){
 const h=readHarmony(),list=$('pwHarmonyOptions');list.replaceChildren();$('pwHarmonySound').checked=h.sound;
 harmonyDraft={slots:harmonyDemo.firstMeeting?[]:h.slots.slice(),goals:{...h.goals,water:state.waterGoal}};
 $('pwHarmonyDone').setAttribute('aria-label','Готово');
 const grid=text('div','','pw-habit-library');grid.setAttribute('role','group');grid.setAttribute('aria-label','Выбор направлений');list.append(grid);
 const count=text('p','','pw-library-count');count.setAttribute('aria-live','polite');list.append(count);
 const fields=$('pwHarmonyTargets');fields.replaceChildren();$('pwHarmonyForm').querySelector('details').open=false;
 const tiles=new Map();
 for(const [key,meta] of Object.entries(HABITS)){
  const card=text('button','','pw-library-tile');card.type='button';
  card.innerHTML='<span class="pw-library-check" aria-hidden="true"></span><span class="pw-library-icon">'+harmonyIcon(meta.icon)+'</span>';
  card.append(text('strong',meta.label));
  card.addEventListener('click',()=>{
   const slots=harmonyDraft.slots;
   if(slots.includes(key))harmonyDraft.slots=slots.filter(k=>k!==key);
   else if(slots.length<12)slots.push(key);
   notice('');paint();
  });
  tiles.set(key,card);grid.append(card);
 }
 function paint(){
  const {slots,goals}=harmonyDraft;
  for(const [key,button] of tiles){const active=slots.includes(key);button.setAttribute('aria-pressed',String(active));button.querySelector('.pw-library-check').textContent=active?'✓':''}
  count.textContent=slots.length?'Выбрано '+slots.length+' из 12':'Цели не выбраны';fields.replaceChildren();
  $('pwHarmonyDone').disabled=(harmonyDemo.firstMeeting&&!slots.length)||slots.length>12;
  for(const key of slots){
   const meta=HABITS[key],row=text('div','','pw-library-goal'),copy=text('div','','pw-library-goal-copy');
   const pict=text('span','','pw-library-goal-icon');pict.innerHTML=harmonyIcon(meta.icon);copy.append(pict,text('strong',meta.label));row.append(copy);
   const label=text('label',meta.max===1?'Отметка за день':meta.unit||'шагов','pw-library-target');
   const input=document.createElement('input');input.type='number';input.inputMode=key==='sleep'?'decimal':'numeric';input.min='0';input.max=String(meta.max);input.step=key==='sleep'?'.5':'1';input.value=goals[key]||'';input.placeholder='Не задана';
   input.setAttribute('aria-label','Личная цель: '+meta.label);input.addEventListener('input',()=>{goals[key]=input.value});
   label.append(input);row.append(label);fields.append(row);
  }
 }
 paint();
}
function stopHabitTimer(){
 clearInterval(habitTimerId);habitTimerId=0;habitStarted=0;habitElapsed=0;habitTimerDay='';
 if($('pwHabitClock')){$('pwHabitClock').textContent='00:00';$('pwHabitStart').textContent='Начать';$('pwHabitFinish').hidden=true;$('pwHabitReset').hidden=true}
}
function habitSeconds(){return Math.floor((habitElapsed+(habitStarted?Math.max(0,Date.now()-habitStarted):0))/1000)}
function paintHabitTimer(){if(habitTimerDay&&habitTimerDay!==today()){stopHabitTimer();return}$('pwHabitClock').textContent=clock(habitSeconds());$('pwHabitStart').textContent=habitStarted?'Пауза':habitElapsed?'Продолжить':'Начать';$('pwHabitFinish').hidden=habitSeconds()<60;$('pwHabitReset').hidden=!habitStarted&&!habitElapsed}
let sleepDraftKey=null,sleepPickTarget='',sleepHourWheel=null,sleepMinuteWheel=null;
function closeSleepPicker(){
 sleepPickTarget='';$('pwSleepTimePicker').hidden=true;$('pwCare').classList.remove('is-sleep-picking');
 for(const id of ['pwSleepBedPick','pwSleepWakePick'])$(id).setAttribute('aria-expanded','false');
}
function openSleepPicker(id){
 if(sleepPickTarget===id){closeSleepPicker();return;}
 if(!window.SEYVEO_WHEEL?.mount){notice('Барабан времени недоступен. Обновите приложение.');return;}
 sleepPickTarget=id;const input=$(id),value=input.value||(id==='pwSleepBed'?'23:00':'07:00'),[h,m]=value.split(':').map(Number);
 $('pwSleepTimePicker').hidden=false;$('pwCare').classList.add('is-sleep-picking');$('pwSleepPickerTitle').textContent=id==='pwSleepBed'?'Отбой':'Пробуждение';
 for(const key of ['pwSleepBed','pwSleepWake'])$(key+'Pick').setAttribute('aria-expanded',String(key===id));
 const choices=n=>Array.from({length:n},(_,value)=>({value,label:pad(value)}));
 if(!sleepHourWheel){sleepHourWheel=window.SEYVEO_WHEEL.mount($('pwSleepHoursWheel'),choices(24),h,v=>setSleepDraftPart(0,v));sleepMinuteWheel=window.SEYVEO_WHEEL.mount($('pwSleepMinutesWheel'),choices(60),m,v=>setSleepDraftPart(1,v));}
 sleepHourWheel.set(h);sleepMinuteWheel.set(m);
 input.value=pad(h)+':'+pad(m);updateSleepPlanPreview();
 requestAnimationFrame(()=>{if(sleepPickTarget!==id)return;
  for(const wheel of [sleepHourWheel,sleepMinuteWheel]){
   wheel.center();const node=wheel.node,selected=node.querySelector('.is-selected');
   if(selected){const n=Array.prototype.indexOf.call(node.children,selected);node.scrollTop=n*selected.offsetHeight;}
  }
 });
}
function setSleepDraftPart(part,value){
 if(!sleepPickTarget)return;
 const input=$(sleepPickTarget),parts=(input.value||'00:00').split(':');parts[part]=pad(value);input.value=parts.join(':');updateSleepPlanPreview();
}
function syncSleepTimeButtons(){
 for(const id of ['pwSleepBed','pwSleepWake'])$(id+'Pick').textContent=$(id).value||'—:—';
}
function dismissCareSheet(){
 if(careDialog.dataset.careSheet!=='true'||careDialog.dataset.careSheetClosing==='true')return;
 if(sleepPickTarget)closeSleepPicker();
 const detail=$('pwCareDetail');
 const finish=()=>{if(careDialog.dataset.careSheetClosing!=='true')return;delete careDialog.dataset.careSheetClosing;detail.style.removeProperty('--pw-care-drag');$('pwCareBack').click();};
 careDialog.dataset.careSheetClosing='true';
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)finish();else setTimeout(finish,260);
}
$('pwCareSheetShade').addEventListener('click',dismissCareSheet);
let careSheetSuppress=0;
$('pwCareSheetClose').addEventListener('click',()=>{if(Date.now()>careSheetSuppress)dismissCareSheet();});
const careSheetHeader=$('pwCareDetail').querySelector('.pw-care-sheet-head');
let careSheetDrag=null;
careSheetHeader.addEventListener('pointerdown',e=>{
 if(e.button!==0||careDialog.dataset.careSheetClosing==='true')return;
 const target=e.target.closest('button')||careSheetHeader;
 careSheetDrag={id:e.pointerId,x:e.clientX,y:e.clientY,t:Date.now()};
 try{target.setPointerCapture(e.pointerId)}catch{}
});
careSheetHeader.addEventListener('pointermove',e=>{
 const drag=careSheetDrag;if(drag?.id!==e.pointerId)return;
 const dy=Math.max(0,e.clientY-drag.y);if(dy>5)$('pwCareDetail').style.setProperty('--pw-care-drag',dy+'px');
});
careSheetHeader.addEventListener('pointerup',e=>{
 const drag=careSheetDrag;careSheetDrag=null;if(drag?.id!==e.pointerId)return;
 const dy=e.clientY-drag.y,dx=Math.abs(e.clientX-drag.x),speed=dy/Math.max(1,Date.now()-drag.t);
 if(dy>8||dx>8)careSheetSuppress=Date.now()+350;
 if(dx<70&&(dy>72||dy>26&&speed>.45))dismissCareSheet();
 else $('pwCareDetail').style.removeProperty('--pw-care-drag');
});
careSheetHeader.addEventListener('pointercancel',()=>{careSheetDrag=null;$('pwCareDetail').style.removeProperty('--pw-care-drag');});

careDialog.addEventListener('click',e=>{
 const arrow=e.target.closest('.sv-nav-arrow');
 if(careDialog.dataset.careSheet==='true'&&arrow&&arrow===careDialog.querySelector(':scope > .sv-nav-arrow')){
  e.preventDefault();e.stopImmediatePropagation();dismissCareSheet();
 }
},true);
careDialog.addEventListener('keydown',e=>{
 if(careDialog.dataset.careSheet!=='true')return;
 if(e.key==='Escape'){
  if(sleepPickTarget||!pwDatePopup.hidden||!pwTimePopup.hidden)return;
  e.preventDefault();e.stopImmediatePropagation();dismissCareSheet();return;
 }
 if(e.key!=='Tab')return;
 const items=[...$('pwCareDetail').querySelectorAll('button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]')].filter(el=>el.tabIndex>=0&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
 if(!items.length)return;
 if(e.shiftKey&&(document.activeElement===items[0]||!items.includes(document.activeElement))){e.preventDefault();items.at(-1).focus();}
 else if(!e.shiftKey&&(document.activeElement===items.at(-1)||!items.includes(document.activeElement))){e.preventDefault();items[0].focus();}
},true);
$('pwSleepBedPick').addEventListener('click',()=>openSleepPicker('pwSleepBed'));
$('pwSleepWakePick').addEventListener('click',()=>openSleepPicker('pwSleepWake'));
$('pwSleepPickerDone').addEventListener('click',()=>{
 if(!sleepPickTarget||!sleepHourWheel||!sleepMinuteWheel)return;
 const id=sleepPickTarget;$(id).value=pad(sleepHourWheel.value)+':'+pad(sleepMinuteWheel.value);
 closeSleepPicker();updateSleepPlanPreview();$(id+'Pick').focus({preventScroll:true});
});
$('calendarSpaceDialog').addEventListener('keydown',e=>{if(e.key==='Escape'&&sleepPickTarget){const id=sleepPickTarget;e.preventDefault();e.stopPropagation();closeSleepPicker();$(id+'Pick').focus({preventScroll:true});}});
function paintSleepRoutine(){
 const p=state.sleepSchedule,bed=$('pwSleepBed'),wake=$('pwSleepWake'),key=JSON.stringify(p||null);
 if(sleepDraftKey!==key){bed.value=p?.bed||'';wake.value=p?.wake||'';sleepDraftKey=key;closeSleepPicker();}
 updateSleepPlanPreview();
 $('pwSleepRoutineClear').hidden=!p;
 const row=state.sleep.find(x=>x.date===today()),box=$('pwSleepMorning');box.replaceChildren();
 box.append(text('strong',row?'Сегодня записано: '+format(row.hours)+' ч':'Доброе утро'));
 box.append(text('small',row?'По вашей записи, не измерение телефона.':'Укажите фактическое время сна в секторе «Сон».'));
 const b=text('button',row?'Изменить запись':'Отметить сон');b.type='button';
 b.addEventListener('click',()=>{
  const idx=readHarmony().slots.indexOf('sleep');$('pwCareBack').click();
  const leaf=host.querySelector('#pwHarmonyLeaves [data-pwh-slot="'+idx+'"]');
  if(leaf&&!leaf.disabled)openQuick(leaf);else { $('calendarSpaceDialog').close();window.SEYVEO_HEALTH?.open(); }
 });box.append(b);
}
function updateSleepPlanPreview(){
 syncSleepTimeButtons();
 const n=sleepMinutes($('pwSleepBed').value,$('pwSleepWake').value);
 $('pwSleepPlanned').textContent=n?sleepDurationLabel(n):'—';
}
$('pwSleepBed').addEventListener('input',updateSleepPlanPreview);
$('pwSleepWake').addEventListener('input',updateSleepPlanPreview);
$('pwSleepRoutineForm').addEventListener('submit',e=>{
 e.preventDefault();
 if(sleepPickTarget&&sleepHourWheel&&sleepMinuteWheel){const id=sleepPickTarget;$(id).value=pad(sleepHourWheel.value)+':'+pad(sleepMinuteWheel.value);}
 const bed=$('pwSleepBed').value,wake=$('pwSleepWake').value;
 if(!bed||!wake){openSleepPicker(!bed?'pwSleepBed':'pwSleepWake');notice('Укажите оба времени.');return;}
 if(!sleepMinutes(bed,wake)){notice('Время отбоя и пробуждения должно различаться.');return;}
 if(save(d=>d.sleepSchedule={bed,wake})){closeSleepPicker();sleepDraftKey=null;paintSleepRoutine();notice('Режим сохранён.');}
});
$('pwSleepRoutineClear').addEventListener('click',()=>{if(save(d=>d.sleepSchedule=null)){sleepDraftKey=null;paintSleepRoutine();notice('Расписание удалено.')}});
function renderHabit(){
 const h=readHarmony(),r=habitReading(harmonyHabit,h),sleep=harmonyHabit==='sleep',timed=TIMED_HABITS.has(harmonyHabit),binary=r.meta.max===1,gratitude=harmonyHabit==='gratitude';
 $('pwHabitTitle').textContent=r.meta.label;$('pwHabitDescription').textContent=sleep?'':(r.meta.note||HABIT_COPY[harmonyHabit]);$('pwHabitDescription').hidden=sleep;
 if(sleep){careDialog.dataset.sleepDetail='true';}else{delete careDialog.dataset.sleepDetail;}
 if(careDialog.dataset.careSheet==='true')$('pwCareSheetTitle').textContent=r.meta.label;
 $('pwHabitIcon').innerHTML=harmonyIcon(r.meta.icon);$('pwHabitArc').style.strokeDasharray=(r.ratio*100)+' 100';
 $('pwHabitOrbit').dataset.kind=harmonyHabit;
 $('pwHabitOrbit').classList.toggle('is-done',r.goal>0&&r.ratio>=1);
 $('pwHabitToday').textContent=r.value===null?'—':binary?(r.value>=1?'Готово':'Сегодня'):format(r.value)+(r.meta.unit?' '+r.meta.unit:'');
 $('pwHabitGoal').textContent=r.goal?'Цель: '+format(r.goal)+(r.meta.unit?' '+r.meta.unit:''):'Цель не задана';
 $('pwSleepRoutine').hidden=!sleep;if(sleep)paintSleepRoutine();
 $('pwHabitTimer').hidden=!timed;$('pwHabitForm').hidden=sleep;$('pwHabitHealth').hidden=!sleep;$('pwHabitNote').hidden=sleep;
 $('pwHabitManual').hidden=binary||sleep;$('pwHabitValue').disabled=binary||sleep;
 $('pwHabitCheck').hidden=!binary;$('pwHabitDone').checked=!!r.value;
 $('pwHabitNoteField').hidden=!gratitude;$('pwHabitMoment').value=gratitude&&typeof h.moments[today()]==='string'?h.moments[today()]:'';
 $('pwHabitLabel').firstChild.textContent='Всего сегодня'+(r.meta.unit?', '+r.meta.unit:'');
 $('pwHabitValue').max=String(r.meta.max);$('pwHabitValue').value=r.value===null?'':String(r.value);
 const quick=$('pwHabitQuick');quick.replaceChildren();
 for(const amount of HABIT_PRESETS[harmonyHabit]||[]){const b=text('button','+ '+amount+' мин');b.type='button';b.addEventListener('click',()=>{$('pwHabitValue').value=String(Math.min(r.meta.max,(Number($('pwHabitValue').value)||0)+amount));$('pwHabitValue').focus({preventScroll:true})});quick.append(b)}
 const history=$('pwHabitHistoryList');history.replaceChildren();$('pwHabitHistory').hidden=!gratitude;
 if(gratitude){const keys=Object.keys(h.moments).filter(k=>dateOk(k)&&typeof h.moments[k]==='string'&&h.moments[k].trim()).sort().reverse().slice(0,30);
  if(!keys.length)history.append(text('p','Здесь появятся ваши записи.','pw-caption'));
  for(const date of keys){const row=text('article','','pw-moment-row');row.append(text('small',stamp(date)),text('p',h.moments[date]));const del=text('button','Удалить');del.type='button';del.addEventListener('click',()=>{if(confirm('Удалить этот момент?')&&writeHarmony(d=>{delete d.moments[date]}))renderHabit()});row.append(del);history.append(row)}
 }
}
$('pwHabitStart').addEventListener('click',()=>{
 if(!TIMED_HABITS.has(harmonyHabit)||careTool!=='habit')return;
 if(habitStarted){habitElapsed+=Math.max(0,Date.now()-habitStarted);habitStarted=0;clearInterval(habitTimerId);habitTimerId=0}
 else{habitStarted=Date.now();habitTimerDay=today();habitTimerId=setInterval(()=>{if(!document.hidden)paintHabitTimer()},1000)}
 paintHabitTimer();
});
$('pwHabitReset').addEventListener('click',stopHabitTimer);
$('pwHabitFinish').addEventListener('click',()=>{
 if(!TIMED_HABITS.has(harmonyHabit)||habitTimerDay!==today())return;
 const minutes=Math.floor(habitSeconds()/60);if(minutes<1)return;
 $('pwHabitValue').value=String(Math.min(HABITS[harmonyHabit].max,(Number($('pwHabitValue').value)||0)+minutes));stopHabitTimer();notice('Проверьте минуты и нажмите «Сохранить».');
});
$('pwHarmonyForm').addEventListener('submit',e=>{
 e.preventDefault();if(!harmonyDraft)return;const slots=harmonyDraft.slots.slice();
 if((harmonyDemo.firstMeeting&&!slots.length)||slots.length>12||new Set(slots).size!==slots.length||slots.some(k=>!Object.prototype.hasOwnProperty.call(HABITS,k))){notice('Проверьте выбранные направления.');return}
 if(harmonyDemo.firstMeeting){
  harmonyDemo.previewSlots=slots.slice();harmonyDemo.firstMeeting=false;$('pwCare').classList.remove('is-first-demo');assemblyPending=true;$('pwCareBack').click();return;
 }
 const goals={};for(const k of slots){const v=Number(harmonyDraft.goals[k]||0);if(!Number.isFinite(v)||v<0||v>HABITS[k].max||(k==='sleep'?v*2%1:v%1)||(k==='water'&&v>0&&v<250)){notice('Проверьте личную цель для '+HABITS[k].label+'.');return}goals[k]=v}
 if(Object.prototype.hasOwnProperty.call(goals,'water')&&goals.water!==state.waterGoal&&!save(d=>d.waterGoal=goals.water))return;
 const first=!readHarmony().slots.length;
 if(writeHarmony(h=>{h.slots=slots;Object.assign(h.goals,goals);h.sound=$('pwHarmonySound').checked;if(!slots.length)h.face=false;})){
  if(first&&slots.length)assemblyPending=true;
  renderWater();$('pwCareBack').click();
 }
});
$('pwHabitForm').addEventListener('submit',e=>{
 e.preventDefault();const m=HABITS[harmonyHabit],v=m?.max===1?Number($('pwHabitDone').checked):Number($('pwHabitValue').value);
 if(!m||harmonyHabit==='sleep'||NATIVE_HABITS.has(harmonyHabit)||!Number.isInteger(v)||v<0||v>m.max){notice('Проверьте значение.');return}
 if(writeHarmony(h=>{const d=today();h.logs[d]={...(h.logs[d]||{}),[harmonyHabit]:v};if(harmonyHabit==='gratitude'){const note=$('pwHabitMoment').value.trim().slice(0,1000);if(note){h.moments[d]=note;h.logs[d].gratitude=1}else delete h.moments[d]}for(const k of Object.keys(h.logs).sort().slice(0,-366))delete h.logs[k];for(const k of Object.keys(h.moments).sort().slice(0,-366))delete h.moments[k]})){stopHabitTimer();renderHabit();renderHarmony();notice('Запись сохранена.')}
});
function render(){
 if(!host.hidden){renderWater();renderSteps();renderMeds();renderSleep();renderCycle();renderHarmony();}
}
function recordMed(e){
 e.preventDefault();
 const name=$('pwMedName').value.trim().slice(0,90),dose=$('pwMedDose').value.trim().slice(0,80),time=$('pwMedTime').value;
 if(!name||!dose||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)){notice('Проверьте название, дозировку и время.');return;}
 if(state.medications.length>=60){notice('Лимит назначений — 60 записей.');return;}
 if(save(d=>d.medications.push({id:'med-'+Date.now()+'-'+Math.random().toString(36).slice(2),name,dose,time}))){
  $('pwMedForm').reset();setInputDefaults();renderMeds();notice('Запись сохранена на устройстве.');
 }
}
function saveSleepEntry(date,hours,quality){
 if(!dateOk(date)||date>today()||!Number.isFinite(hours)||hours<.5||hours>24||hours*2%1!==0||!['good','normal','poor'].includes(quality)){notice('Проверьте дату и часы сна.');return false;}
 return save(d=>{
   const existing=d.sleep.find(x=>x.date===date);
   if(existing){existing.hours=hours;existing.quality=quality;}
   else d.sleep.push({id:'sleep-'+Date.now(),date,hours,quality});
   d.sleep=d.sleep.slice(-250);
 });
}
function recordSleep(e){
 e.preventDefault();
 const date=$('pwSleepDate').value,hours=Number($('pwSleepHours').value),quality=$('pwSleepQuality').value;
 if(saveSleepEntry(date,hours,quality)){renderSleep();$('pwSleepHours').value='';notice('Сон записан.');}
}
function recordCycle(e){
 e.preventDefault();
 const date=$('pwCycleDate').value,length=Number($('pwCycleLength').value);
 if(!dateOk(date)||date>today()||!Number.isInteger(length)||length<21||length>45){notice('Проверьте дату и обычную длительность цикла (21–45 дней).');return;}
 if(save(d=>{
  d.cycleLength=length;
  if(!d.cycles.some(r=>r.date===date))d.cycles.push({id:'cycle-'+Date.now(),date});
  d.cycles=d.cycles.slice(-180);
 })){renderCycle();notice('Дата сохранена. Прогноз приблизительный.');}
}
host.addEventListener('click',event=>{
 let btn=event.target.closest('button');if(!btn){const sector=event.target.closest('[data-pwh-art]');if(sector&&sector.closest('#pwHarmonyFlower'))btn=$('pwHarmonyLeaves').querySelector('[data-pwh-slot="'+sector.dataset.pwhArt+'"]');}if(!btn||btn.disabled)return;
 if(btn.id==='pwFaceToggle'){toggleFaceMode();return;}
 if(btn.id==='pwFaceRingBack'){returnFaceToCare();return;}
 if(btn.id==='pwCareBack'){
  if(session)stopSession(false);
  const previous=careTool;
  const wasCycle=!$('pwCycleDetail').hidden;
  resetSectionTools('care');
  $('pwCycleDetail').hidden=true;
  $('pwCycleOpen').setAttribute('aria-expanded','false');
  $('svCareScroll').scrollTop=0;
  renderHarmony(true);
  const leaf=host.querySelector('#pwHarmonyLeaves [data-pwh-slot="'+harmonyReturnSlot+'"]');
  const target=$('pwCare').classList.contains('is-intro')?$('pwHarmonyWelcome'):harmonyDemo.active?$('pwDemoPlay'):previous==='harmony-settings'?$('pwHarmonyChoose'):leaf&&!leaf.disabled?leaf:$('pwHarmonyChoose');
  if(target)target.focus({preventScroll:true});
  notice('');
  return;
 }
 if(btn.id==='pwHealthBack'){
  const previous=healthTool;
  resetSectionTools('health');
  $('svCareScroll').scrollTop=0;
  const target=host.querySelector('[data-pw-tool="'+previous+'"]');
  if(target)target.focus({preventScroll:true});
  notice('');
  return;
 }
 if(btn.id==='pwHarmonyWelcome'||btn.id==='pwHarmonySettings'||btn.id==='pwHarmonyChoose'){startRadialPicker();return;}
 if(btn.id==='pwRadialCancel'){cancelRadial();return;}
 if(btn.id==='pwRadialClear'){if(radialDraft&&!radialDraft.demo&&!radialFinishing){radialDraft.slots=[];closeQuick(false);paintRadialPicker();}return;}
 if(btn.id==='pwRadialDone'){finishRadialPicker();return;}
 if(btn.id==='pwDayClock'){if(!harmonyDemo.active){harmonyHabit='sleep';openTool('habit')}return;}
 if(btn.dataset.pwhSlot!==undefined){if(radialDraft){openRadialGoal(btn);return;}if(interactivePreview()){openPreviewQuick(btn);return;}if(harmonyDemo.active)return;if(quickSuppressed?.button===btn&&Date.now()<quickSuppressed.until){quickSuppressed=null;return;}if(btn.classList.contains('pw-harmony-leaf'))openQuick(btn);else openHarmonyDetail(btn);return;}
 if(btn.id==='pwHabitHealth'){$('calendarSpaceDialog').close();window.SEYVEO_HEALTH?.open();return;}
 if(btn.dataset.pwDuration){
  if(session)return;
  const duration=Number(btn.dataset.pwDuration);
  if(![1,3,5].includes(duration))return;
  $('pwBreathDuration').value=String(duration);
  host.querySelectorAll('[data-pw-duration]').forEach(button=>
   button.setAttribute('aria-pressed',String(button===btn)));
  $('pwBreathDuration').dispatchEvent(new Event('change',{bubbles:true}));
  return;
 }
 if(btn.dataset.pwSleepQuality){
  const quality=btn.dataset.pwSleepQuality;
  if(!['good','normal','poor'].includes(quality))return;
  $('pwSleepQuality').value=quality;
  host.querySelectorAll('[data-pw-sleep-quality]').forEach(button=>
   button.setAttribute('aria-pressed',String(button===btn)));
  return;
 }
 if(btn.dataset.pwTool){openTool(btn.dataset.pwTool);return;}
 if(btn.dataset.pwWater){updateWater(Number(btn.dataset.pwWater));return;}
 if(btn.id==='pwWaterUndo'){if(lastWater&&lastWaterDate===today())updateWater(-lastWater);return;}
 if(btn.id==='pwWaterSaveGoal'){saveGoal();return;}
 if(btn.id==='pwBreathStart'||btn.id==='pwEyeStart'){startSession(btn.id==='pwBreathStart'?'breath':'eyes');return;}
 if(btn.id==='pwBreathStop'||btn.id==='pwEyeStop'){stopSession(false);return;}
 if(btn.id==='pwCycleOpen'){
  const panel=$('pwCycleDetail'),opening=panel.hidden;
  panel.hidden=!opening;btn.setAttribute('aria-expanded',String(opening));
  if(opening){
   resetSectionTools('care');stopSession(false);setToolFocus('care',true);
   $('pwCareBack').focus({preventScroll:true});
  }else setToolFocus('care',false);
  return;
 }
 if(btn.id==='pwCycleEnable'){
  if(!$('pwCycleCheck').checked)return;
  if(save(d=>d.cycleEnabled=true)){renderCycle();notice('Календарь включён только на этом устройстве.');}return;
 }
 if(btn.id==='pwCycleDisable'){
  if(save(d=>d.cycleEnabled=false)){renderCycle();$('pwCycleCheck').checked=false;$('pwCycleEnable').disabled=true;notice('Календарь отключён. История сохранена на устройстве.');}return;
 }
 if(btn.id==='pwCycleErase'){
  if(!confirm('Удалить все даты женского цикла на этом устройстве? Без резервной копии восстановить не получится.'))return;
  if(save(d=>{d.cycles=[];d.cycleEnabled=false;})){
   renderCycle();$('pwCycleCheck').checked=false;$('pwCycleEnable').disabled=true;notice('Даты цикла удалены.');
  }return;
 }
 if(btn.dataset.pwTaken){
  const key=btn.dataset.pwTaken+'|'+today();
  const wasTaken=state.medLogs[key]==='taken';
  if(save(d=>{
   if(wasTaken){delete d.medLogs[key];delete d.medTakenAt[key];}
   else {d.medLogs[key]='taken';d.medTakenAt[key]=Date.now();}
  })){
   renderMeds();
   // Keep focus in the same row after replacing the button, without scrolling.
   const row=host.querySelector('[data-pw-taken="'+CSS.escape(btn.dataset.pwTaken)+'"]');
   if(row)row.focus({preventScroll:true});
   notice(wasTaken?'Отметка о приёме отменена.':'Приём отмечен.');
  }
  return;
 }
 if(btn.dataset.pwDelMed){
  if(!confirm('Удалить назначение из личного журнала?'))return;
  if(save(d=>{d.medications=d.medications.filter(r=>r.id!==btn.dataset.pwDelMed);
    for(const k of Object.keys(d.medLogs))if(k.startsWith(btn.dataset.pwDelMed+'|')){delete d.medLogs[k];delete d.medTakenAt[k];}
  })){renderMeds();notice('Назначение удалено.');}return;
 }
 if(btn.dataset.pwDelSleep){
  if(!confirm('Удалить запись сна?'))return;
  if(save(d=>d.sleep=d.sleep.filter(r=>r.id!==btn.dataset.pwDelSleep))){renderSleep();notice('Запись удалена.');}return;
 }
 if(btn.dataset.pwDelCycle){
  if(!confirm('Удалить дату цикла?'))return;
  if(save(d=>d.cycles=d.cycles.filter(r=>r.id!==btn.dataset.pwDelCycle))){renderCycle();notice('Дата удалена.');}
 }
});
$('pwStepsForm').addEventListener('submit',event=>{
 event.preventDefault();
 const value=Number($('pwStepsInput').value),date=$('pwStepsDate').value;
 if(!dateOk(date)||date>today()||!Number.isInteger(value)||value<0||value>200000){notice('Укажите правильную дату и число шагов (0–200 000).');return;}
 const result=window.SEYVEO_SPACES.saveSteps(date,value);
 if(result){renderSteps();notice('Шаги сохранены в прежнем журнале.');}
 else notice('Не удалось сохранить шаги. Проверьте память браузера.');
});
$('pwStepsDate').addEventListener('change',fillSteps);
$('pwBreathDuration').addEventListener('change',()=>{const value=$('pwBreathDuration').value;if(!session&&['1','3','5'].includes(value)){$('pwBreathSegments').dataset.duration=value;$('pwBreathClock').textContent=clock(Number(value)*60);}});
// The form already performs explicit checks and shows a SEYVEO notice; avoid OS validation bubbles.
$('pwMedForm').noValidate=true;
$('pwMedForm').addEventListener('submit',recordMed);
$('pwSleepForm').addEventListener('submit',recordSleep);
$('pwCycleForm').addEventListener('submit',recordCycle);
$('pwCycleCheck').addEventListener('change',()=>$('pwCycleEnable').disabled=!$('pwCycleCheck').checked);
window.addEventListener('seyveo:space-opened',event=>openSpace(event.detail?.space));
window.addEventListener('seyveo:care-steps-open',event=>{
 if(space!=='care')openSpace('care');
 const date=event.detail?.date;
 if(dateOk(date))$('pwStepsDate').value=date;
 pwSyncDateButtons();
 openTool('steps');
});
window.addEventListener('seyveo:spaces-changed',()=>{if(space==='care')renderSteps()});
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===HARMONY_KEY){state=load();if(!host.hidden)render()}});
window.addEventListener('seyveo:wellness-changed',()=>{if(space==='care'){state=load();renderHarmony()}});
$('calendarSpaceDialog').addEventListener('close',()=>{leaveLiveFace();pwCloseDatePopup(false);pwCloseTime(false);stopSession(false);resetTools();closeCareInfo();careInfo.hidden=true;space='';host.hidden=true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&harmonyDemo.active)pauseHarmonyDemo();
 if(document.hidden&&session&&!session.paused){
  session.paused=true;session.last=performance.now();
  clearInterval(timer);timer=0;
  $(session.kind==='breath'?'pwBreathStart':'pwEyeStart').textContent='Продолжить';
  if(session.kind==='breath')$('pwBreathRing').classList.add('is-paused');
  else{$('pwEye').classList.remove('is-running');stopEyeVoice();}
 }
 if(document.hidden)stopEyeVoice();
 if(!document.hidden&&space){state=load();setInputDefaults();render();if(careTool==='habit')paintHabitTimer();}
});
/* Home Care: one existing orb, original Care geometry/icons and record API. */
const homeCareStyle=document.createElement('style');
homeCareStyle.textContent='#pwHomeCareTimeRow{display:flex;align-items:center;justify-content:center;gap:8px;font-size:13px;margin:12px 0}#pwHomeCareTimeRow[hidden],#svHomeCare[hidden],#svHomeCareActions[hidden]{display:none!important}#svHomeCare{position:absolute;z-index:0;pointer-events:none;isolation:isolate}#orbCluster[data-home-care] #orb{z-index:2!important}#orbCluster[data-home-care]{overflow:visible!important}#svHomeCare svg.sv-home-care-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}#svHomeCare .sv-home-care-sector{transform-origin:160px 160px;opacity:0;transform:rotate(var(--fan)) scale(.25);transition:transform .65s cubic-bezier(.2,.8,.2,1),opacity .4s;transition-delay:var(--delay)}#svHomeCare.is-open .sv-home-care-sector{transform:rotate(0) scale(1);opacity:1}#svHomeCare .sv-home-care-heading{position:absolute;bottom:100%;left:0;right:0;text-align:center;font-size:16px;font-weight:500;line-height:1.3;color:#216d68;opacity:0;transition:opacity .35s .35s;white-space:nowrap}#svHomeCare.is-open .sv-home-care-heading{opacity:1}#svHomeCare .sv-home-care-leaf{position:absolute;transform:translate(-50%,-50%);width:44px;min-height:44px;display:grid;justify-items:center;align-content:center;gap:1px;color:#216d68;background:none;border:0;padding:0;opacity:0;pointer-events:none;font-size:9px;line-height:1.1;text-align:center;transition:opacity .3s var(--leaf-delay,450ms)}#svHomeCare.is-open .sv-home-care-leaf{opacity:1;pointer-events:auto}#svHomeCare.is-open .sv-home-care-leaf.is-done{opacity:.55}#svHomeCareActions{position:absolute;top:100%;left:50%;transform:translateX(-50%);width:min(280px,90vw);display:flex;flex-wrap:wrap;justify-content:center;gap:6px;pointer-events:auto;z-index:4;color:#216d68;background:var(--surface,#fff);border-radius:16px;padding:8px}#svHomeCareActions button,#svHomeCareLater{font:inherit;font-size:12px;color:#216d68;border:1px solid #216d6833;border-radius:20px;background:#fff;padding:6px 10px}#svHomeCareLater{position:absolute;top:100%;left:50%;transform:translateX(-50%);pointer-events:auto}#svHomeCare.is-open #svHomeCareLater{opacity:1}#svHomeCare:not(.is-open) #svHomeCareLater{visibility:hidden}@media(prefers-reduced-motion:reduce){#svHomeCare *{transition:none!important}}';
homeCareStyle.textContent+="\n#homePage:has(#orbCluster[data-home-care]) :is(.message,#svHomeLivingLine){visibility:hidden!important;pointer-events:none!important}\n#svHomeCare .sv-home-care-heading{bottom:calc(100% + 10px);font-size:clamp(15px,3.8vw,20px);font-weight:500;letter-spacing:-.025em}\n#svHomeCare .sv-home-care-leaf{font-size:clamp(10px,2.4vw,12px);line-height:1.15}\n#svHomeCareLater{top:calc(100% + 6px);background:transparent!important;border:0!important;box-shadow:none!important;font-size:13px;color:#216d68;min-height:44px;padding:0 18px}\n#svHomeCareActions{top:calc(100% + 5px);box-shadow:0 5px 24px #216d6812;background:#fff;max-width:90vw}\n@keyframes svHomeCarePulse{0%,100%{fill-opacity:.78}50%{fill-opacity:1}}\n@media(prefers-reduced-motion:reduce){#svHomeCare .sv-home-care-sector.is-active .sv-home-care-fill{animation:none}}\n";
homeCareStyle.textContent+='\nhtml.sv-home-care-active body #homePage .message,html.sv-home-care-active body #homePage #svHomeLivingLine,html.sv-home-care-active body #homePage #headline,html.sv-home-care-active body #homePage #subline{opacity:0!important;visibility:hidden!important;pointer-events:none!important}#svHomeCare .sv-home-care-leaf{width:44px;height:44px;min-height:44px;gap:0}#svHomeCare .sv-home-care-leaf svg{width:clamp(25px,6.6vw,34px);height:clamp(25px,6.6vw,34px)}#svHomeCare .sv-home-care-sector.is-active .sv-home-care-fill{animation:none;fill-opacity:.88}';
homeCareStyle.textContent+='\n#svHomeCare .sv-home-care-seam{pointer-events:none;vector-effect:non-scaling-stroke}#svHomeCare.is-open .sv-home-care-sector.is-active .sv-home-care-fill{fill:#b8d7ce;animation:svHomeCarePulse 3s ease-in-out infinite}#svHomeCare .sv-home-care-leaf > svg.sv-care-signature-icon{filter:drop-shadow(0 -.35px .25px rgba(255,255,255,.72)) drop-shadow(0 .75px .45px rgba(19,71,67,.27));transition:filter .15s ease}#svHomeCare .sv-home-care-leaf.is-active > svg.sv-care-signature-icon{filter:drop-shadow(0 -.5px .25px rgba(255,255,255,.78)) drop-shadow(0 1px .6px rgba(19,71,67,.34))}#svHomeCare .sv-home-care-leaf:not(:disabled):active > svg.sv-care-signature-icon{filter:drop-shadow(0 .35px .25px rgba(255,255,255,.55)) brightness(.90)}@media(prefers-reduced-motion:reduce){#svHomeCare.is-open .sv-home-care-sector.is-active .sv-home-care-fill{animation:none}}';
homeCareStyle.textContent+='\n#svHomeCare.is-folding .sv-home-care-sector{transition-delay:var(--reverse-delay,0ms)}#svHomeCare.is-folding .sv-home-care-leaf,#svHomeCare.is-folding .sv-home-care-heading{transition-delay:0ms;opacity:0;pointer-events:none}#svHomeCare.is-folding #svHomeCareLater{visibility:hidden}';
homeCareStyle.textContent+="\n#svHomeCare #pwHarmonyQuick{\n position:absolute;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;\n padding:14px;box-sizing:border-box;background:rgba(30,53,49,.09);overflow:auto;\n}\n#svHomeCare #pwHarmonyQuick .pw-quick-card{\n box-sizing:border-box;width:min(100%,330px);max-height:100%;overflow:auto;\n padding:16px;display:grid;gap:12px;border-radius:26px;\n background:rgba(249,251,250,.96);color:#243d39;\n border:1px solid rgba(255,255,255,.92);\n box-shadow:0 12px 36px rgba(30,58,51,.16),inset 0 1px 0 #fff;\n -webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);\n}\n#svHomeCare #pwHarmonyQuick header{display:grid;grid-template-columns:28px 1fr 32px;align-items:center;gap:9px}\n#svHomeCare #pwHarmonyQuick header strong{font-size:16px;line-height:1.2}\n#svHomeCare #pwQuickIcon{display:grid;place-items:center;color:#216d68}\n#svHomeCare #pwQuickIcon svg{width:26px;height:26px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}\n#svHomeCare #pwHarmonyQuick button{min-width:0;min-height:44px;padding:8px 10px;border:0;border-radius:22px;background:#edf2f0;color:#305650;font:inherit;font-size:13px;font-weight:600;box-shadow:none;cursor:pointer;touch-action:manipulation}\n#svHomeCare #pwHarmonyQuick button.pw-quick-primary{background:#216d68;color:#fff}\n#svHomeCare #pwHarmonyQuick #pwQuickClose{display:grid;place-items:center;min-height:32px;height:32px;width:32px;padding:6px;background:transparent}\n#svHomeCare #pwQuickClose svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round}\n#svHomeCare #pwHarmonyQuick .pw-quick-summary{font-size:15px;text-align:center;font-weight:600;font-variant-numeric:tabular-nums}\n#svHomeCare #pwHarmonyQuick .pw-quick-meter{height:4px;border-radius:5px;background:#dce7e3;overflow:hidden}\n#svHomeCare #pwQuickMeter{display:block;height:100%;background:#216d68;border-radius:5px;transition:width .2s ease}\n#svHomeCare #pwQuickActions{display:grid;gap:8px}\n#svHomeCare #pwHarmonyQuick .pw-quick-buttons{display:flex;gap:6px}\n#svHomeCare #pwHarmonyQuick .pw-quick-buttons>button{flex:1}\n#svHomeCare #pwHarmonyQuick .pw-quick-form{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:7px;margin:0}\n#svHomeCare #pwHarmonyQuick .pw-quick-form label{display:grid;gap:4px;font-size:11px;color:#59716b;min-width:0}\n#svHomeCare #pwHarmonyQuick input{box-sizing:border-box;width:100%;height:44px;min-width:0;padding:8px 12px;border:1px solid #dce5e2;border-radius:22px;background:#fff;color:#243d39;font-size:16px;outline-offset:2px}\n#svHomeCare #pwQuickMessage{margin:0;color:#8b493b;font-size:12px}\n#svHomeCare #pwQuickMessage:empty{display:none}\n#svHomeCare #pwHarmonyQuick #pwQuickDetail{background:transparent;color:#216d68;min-height:40px}\n#svHomeCare #pwQuickMeter{transition:none}\n#svHomeCare #pwHarmonyQuick .pw-quick-sleep-quality{display:grid;grid-template-columns:1fr minmax(0,1fr);align-items:center;gap:8px;font-size:12px;color:#59716b}\n#svHomeCare #pwHarmonyQuick select{height:44px;min-width:0;padding:6px 10px;border:1px solid #dce5e2;border-radius:22px;background:#fff;color:#243d39;font-size:14px}\n#svHomeCare #pwHarmonyQuick .pw-quick-sleep-plan{font-size:12px;text-align:center;color:#59716b;margin:0;line-height:1.4}\n#svHomeCare #pwHarmonyQuick.is-goal-picker .pw-quick-meter{display:none}\n#svHomeCare #pwHarmonyQuick #pwQuickDetail[hidden]{display:none!important}\n#svHomeCare #pwHarmonyQuick.is-goal-picker .pw-quick-primary[type=\"submit\"]{min-width:44px;font-size:19px}\n#svHomeCare > #pwHarmonyQuick{\n position:absolute;inset:0;z-index:6;display:block;padding:0;overflow:hidden;\n border:0;border-radius:50%;background:none;box-shadow:none;\n}\n#svHomeCare #pwHarmonyQuick .pw-quick-card{\n position:absolute;top:23%;bottom:12%;left:13%;right:13%;width:auto;max-height:none;\n display:flex;flex-direction:column;gap:4px;padding:0;overflow:hidden;\n border:0;border-radius:0;background:none;box-shadow:none;backdrop-filter:none;-webkit-backdrop-filter:none;\n color:#243d39;\n}\n#svHomeCare #pwHarmonyQuick header{\n display:grid;grid-template-columns:38px minmax(0,1fr) 38px;gap:3px;align-items:center;\n min-height:38px;flex-shrink:0;text-align:center;\n}\n#svHomeCare #pwQuickClose{grid-column:1;grid-row:1;width:38px;height:38px;min-height:38px;color:#216d68}\n#svHomeCare #pwQuickTitle{grid-column:2;grid-row:1;font-size:clamp(13px,3.8vw,17px)}\n#svHomeCare #pwQuickIcon{grid-column:3;grid-row:1}\n#svHomeCare #pwQuickIcon svg{width:21px;height:21px}\n#svHomeCare .pw-quick-body{\n flex:1;min-height:0;display:grid;align-content:start;gap:7px;overflow:auto;overscroll-behavior:contain;\n padding:2px 3px 8px;scrollbar-width:none;\n}\n#svHomeCare .pw-quick-body::-webkit-scrollbar{display:none}\n#svHomeCare .pw-quick-summary{font-size:clamp(12px,3.6vw,15px);line-height:1.2}\n#svHomeCare .pw-quick-meter{height:3px;margin:0 12% 2px}\n#svHomeCare #pwQuickActions{gap:6px}\n#svHomeCare #pwHarmonyQuick button:not(#pwQuickClose){\n min-height:40px;padding:6px 8px;font-size:12px;border-radius:999px;\n}\n#svHomeCare #pwHarmonyQuick input,\n#svHomeCare #pwHarmonyQuick select{height:40px;min-height:40px}\n#svHomeCare #pwQuickMessage{font-size:10px;text-align:center}\n#svHomeCare #pwQuickDetail{font-size:11px!important;min-height:36px!important}\n#svHomeCare #pwHarmonyQuick .pw-quick-card{animation:none}\n\n#svHomeCare.is-quick-home{z-index:5!important}\n#orbCluster.is-home-quick #orb{opacity:0!important;pointer-events:none!important;transition:opacity .28s ease!important}\n#svHomeCare.is-quick-home .sv-home-care-sector,#svHomeCare.is-quick-home .sv-home-care-leaf{opacity:0!important;pointer-events:none!important;transition:opacity .22s ease!important}\n#svHomeCare.is-quick-home .sv-home-quick-unfold{pointer-events:none;fill-opacity:1}\n#svHomeCare > #pwHarmonyQuick{pointer-events:auto}\n#svHomeCare #pwHarmonyQuick .pw-quick-card{top:12%;bottom:12%;left:13%;right:13%}\n#svHomeCare #pwHarmonyQuick header{position:static!important;background:none!important;box-shadow:none!important;padding:0!important}\n#svHomeCare #pwHarmonyQuick #pwQuickDetail[hidden],#svHomeCare #pwHarmonyQuick[hidden],#svHomeCare #svHomeCareLater[hidden]{display:none!important}\n@media(prefers-reduced-motion:reduce){#svHomeCare #pwHarmonyQuick .pw-quick-card{animation:none}#orbCluster.is-home-quick #orb{transition:none!important}}\n";
homeCareStyle.textContent+='\n#svHomeCare:not(.is-open):not(.is-folding) .sv-home-care-art,#svHomeCare:not(.is-open):not(.is-folding) .sv-home-care-leaf{visibility:hidden!important;opacity:0!important;pointer-events:none!important}';
document.head.append(homeCareStyle);

let homeCareLayer=null,homeCareTimer=0,homeCareClosing=0,homeCareShown='',homeCareManual=false;
const homeCareSeenKey='seyveo-care-reminders-seen-v2';
let homeCareDue=[];
function reminderSeen(){try{const raw=JSON.parse(localStorage.getItem(homeCareSeenKey)||'{}');return raw?.day===today()&&Array.isArray(raw.keys)?raw.keys:[]}catch{return []}}
function markCareReminders(){if(!homeCareDue.length)return;try{localStorage.setItem(homeCareSeenKey,JSON.stringify({day:today(),keys:[...new Set([...reminderSeen(),...homeCareDue])]}))}catch{}homeCareDue=[];}
function homeCareVisible(){
 const orb=$('orb'),home=$('homePage');
 if(!orb||!home||document.hidden||home.hidden||document.querySelector('dialog[open]'))return false;
 const r=orb.getBoundingClientRect(),cs=getComputedStyle(orb);
 return r.width>0&&r.height>0&&r.bottom>0&&r.top<innerHeight&&cs.visibility!=='hidden'&&cs.display!=='none'&&(homeQuick||Number(cs.opacity)>0)&&!!orb.querySelector('canvas[data-seyveo-signature="home"]');
}
function homeCarePosition(){
 if(!homeCareLayer)return;
 const orb=$('orb'),cluster=$('orbCluster'),r=orb.getBoundingClientRect(),c=cluster.getBoundingClientRect();
 const size=Math.min(innerWidth-16,Math.max(r.width,r.height)*1.95,Math.max(0,2*Math.min(r.top+r.height/2-36,innerHeight-r.top-r.height/2-60)),520);
 if(size<r.width+35)return false;
 Object.assign(homeCareLayer.style,{width:size+'px',height:size+'px',left:(r.left+r.width/2-c.left-size/2)+'px',top:(r.top+r.height/2-c.top-size/2)+'px'});
 return true;
}
function homeCareFinish(){
 resetHomeQuick();
 clearTimeout(homeCareTimer);clearTimeout(homeCareClosing);
 homeCareLayer?.remove();homeCareLayer=null;homeCareManual=false;homeCareClosing=0;
 $('orbCluster')?.removeAttribute('data-home-care');document.documentElement.classList.remove('sv-home-care-active');window.SEYVEO_SIGNATURE?.wake?.();
}
function homeCareClose(mark=false,instant=false){
 if(!homeCareLayer)return;
 if(mark&&!homeCareManual)markCareReminders();
 if(instant){homeCareFinish();return;}
 if(homeCareClosing)return;
 if(homeQuick){closeHomeQuick(false,true);return;}
 clearTimeout(homeCareTimer);
 const layer=homeCareLayer,wasOpen=layer.classList.contains('is-open'),cluster=$('orbCluster'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 layer.classList.remove('is-open');layer.classList.add('is-folding');
 cluster.dataset.homeCare='folding';
 const release=()=>{if(homeCareLayer!==layer)return;cluster.dataset.homeCare='releasing';window.SEYVEO_SIGNATURE?.wake?.();homeCareClosing=setTimeout(homeCareFinish,20000);};
 // Reverse the stagger, then wait for the real 3D opening frame.
 homeCareClosing=setTimeout(release,wasOpen&&!reduced?700+Math.max(0,layer.querySelectorAll('.sv-home-care-sector').length-1)*35:0);
}
let homeQuick=null,homeQuickFrame=0;
function resetHomeQuick(){
 clearQuickClose();if(!homeQuick)return;
 cancelAnimationFrame(homeQuickFrame);homeQuickFrame=0;
 const {layer,path,button}=homeQuick;homeQuick=null;
 quickOverlay.hidden=true;$('pwHarmonyFlower').append(quickOverlay);
 $('pwQuickDetail').hidden=false;quickOverlay.classList.remove('is-goal-picker');
 quickButton=null;quickKey='';quickDay='';
 path.remove();layer.classList.remove('is-quick-home');
 $('orbCluster')?.classList.remove('is-home-quick');
 layer.querySelectorAll('.sv-home-care-leaf').forEach(el=>{el.disabled=false;});
 const later=$('svHomeCareLater');if(later)later.hidden=false;
}
function animateHomeQuick(open,done){
 if(!homeQuick)return;cancelAnimationFrame(homeQuickFrame);
 const q=homeQuick,start=q.amount,target=open?1:0,duration=open?420:300;
 const draw=v=>{q.amount=v;q.path.setAttribute('d',quickSectorPath(q.index,q.count,true,v));};
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){draw(target);done?.();return;}
 let first=null;
 const tick=t=>{if(homeQuick!==q)return;if(first===null)first=t;const u=Math.min(1,(t-first)/duration),ease=u*u*(3-2*u);draw(start+(target-start)*ease);if(u<1)homeQuickFrame=requestAnimationFrame(tick);else{homeQuickFrame=0;done?.();}};
 homeQuickFrame=requestAnimationFrame(tick);
}
function closeHomeQuick(focus=true,finishCare=false){
 clearQuickClose();if(!homeQuick||homeQuick.closing)return;
 const q=homeQuick;q.closing=true;quickOverlay.hidden=true;
 animateHomeQuick(false,()=>{if(homeQuick!==q)return;resetHomeQuick();if(finishCare)homeCareClose(true);else if(focus)q.button.focus({preventScroll:true});});
}
function homeCareAction(slot){
 const layer=homeCareLayer;if(!layer||homeCareClosing||homeQuick)return;
 const h=readHarmony(),index=h.slots.indexOf(slot.key),button=layer.querySelector('[data-pwh-slot="'+index+'"]');
 if(index<0||!button)return;
 const path=document.createElementNS(PWH_SVG,'path');path.setAttribute('class','sv-home-quick-unfold');path.setAttribute('fill','url(#svHomeCare-pwhPearl)');path.setAttribute('d',quickSectorPath(index,h.slots.length,true,0));
 layer.querySelector('.sv-home-care-art').append(path);
 homeQuick={layer,path,button,index,count:h.slots.length,amount:0,closing:false};
 layer.classList.add('is-quick-home');$('orbCluster').classList.add('is-home-quick');layer.querySelectorAll('.sv-home-care-leaf').forEach(el=>{el.disabled=true;});
 const later=$('svHomeCareLater');if(later)later.hidden=true;layer.append(quickOverlay);
 openQuick(button,true);
}
function homeCareOpen(stamp,manual=false,due=[]){
 const cluster=$('orbCluster'),slots=window.SEYVEO_CARE_WATCH.circle();if(!cluster||!slots.length||(!manual&&!slots.some(x=>due.includes(x.key))))return false;
 const layer=document.createElement('div');layer.id='svHomeCare';layer.setAttribute('aria-label','Забота на главной');layer.innerHTML='<div class="sv-home-care-heading" role="status">Пора позаботиться о себе</div><svg class="sv-home-care-art" viewBox="0 0 320 320" aria-hidden="true"></svg>'+(manual?'':'<button type="button" id="svHomeCareLater">Позже</button>');
 if(manual)layer.querySelector('.sv-home-care-heading').textContent='Забота';
 cluster.prepend(layer);homeCareLayer=layer;homeCareManual=manual;homeCareDue=manual?[]:due.slice();if(!manual)homeCareShown=stamp;
 if(!homeCarePosition()){layer.remove();homeCareLayer=null;homeCareManual=false;if(!manual)homeCareShown='';return false;}
 const svg=layer.querySelector('.sv-home-care-art'),defs=document.createElementNS(PWH_SVG,'defs');
 for(const id of ['pwhPearl','pwhDialTint']){const source=$(id);if(source){const copy=source.cloneNode(true);copy.id='svHomeCare-'+id;defs.append(copy)}}
 svg.append(defs);
 const active=slots.find(x=>due.includes(x.key))||slots.find(x=>x.goal>0&&x.ratio<1);
 slots.forEach((slot,i)=>{
  const geometry=harmonySector(slots.length,i,true),g=document.createElementNS(PWH_SVG,'g');g.setAttribute('class','sv-home-care-sector'+(slot===active||due.includes(slot.key)?' is-active':''));g.style.setProperty('--fan',(-i*30)+'deg');g.style.setProperty('--delay',(i*35)+'ms');g.style.setProperty('--reverse-delay',((slots.length-1-i)*35)+'ms');
  const path=document.createElementNS(PWH_SVG,'path');path.setAttribute('d',geometry.path);path.setAttribute('fill','url(#svHomeCare-'+(slot===active?'pwhDialTint':'pwhPearl')+')');path.setAttribute('class','sv-home-care-fill');path.setAttribute('stroke','none');path.setAttribute('fill-opacity',slot===active?'.94':'.70');g.append(path);
  if(slots.length>1){const seam=document.createElementNS(PWH_SVG,'path');seam.setAttribute('class','sv-home-care-seam');seam.setAttribute('d',geometry.seam);seam.setAttribute('fill','none');seam.setAttribute('stroke','#fff');seam.setAttribute('stroke-opacity','.92');seam.setAttribute('stroke-width','1.15');seam.setAttribute('stroke-linecap','round');g.append(seam);}
  svg.append(g);
  const button=document.createElement('button');button.type='button';button.className='sv-home-care-leaf';button.dataset.pwhSlot=String(i);button.classList.toggle('is-done',slot.ratio>=1);button.classList.toggle('is-active',slot===active||due.includes(slot.key));button.setAttribute('aria-label',slot.label);button.innerHTML=slot.icon;button.title=slot.label;
  const a=Math.atan2(geometry.cy-160,geometry.cx-160);button.style.setProperty('--leaf-delay',(500+i*35)+'ms');button.style.left=(50+40*Math.cos(a))+'%';button.style.top=(50+40*Math.sin(a))+'%';button.onclick=()=>homeCareAction(slot);layer.append(button);
 });

 const later=$('svHomeCareLater');if(later)later.onclick=()=>homeCareClose(true);
 // Commit the hidden initial frame before the renderer signals the fan to open.
 layer.getBoundingClientRect();
 cluster.setAttribute('data-home-care','closing');document.documentElement.classList.add('sv-home-care-active');window.SEYVEO_SIGNATURE?.wake?.();
 // The fan opens only after the actual shared renderer presents a closed yin-yang frame.
 homeCareTimer=setTimeout(()=>{if(homeCareLayer===layer&&!layer.classList.contains('is-open')){homeCareClose(false,true);if(!manual)homeCareShown='';}},20000);
 return true;
}
function homeCareCheck(){
 if(homeCareLayer){if(!homeCareVisible()||!readHarmony().slots.length||!homeCarePosition())homeCareClose(false,true);return;}
 if(!homeCareVisible()||harmonyDemo.active||window.SEYVEO_HOME_MUSIC_WHEEL?.active?.()||window.SEYVEO_MUSIC?.state?.()?.playing)return;
 state=load();const h=readHarmony();if(!h.slots.length)return;
 const now=new Date(),clock=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'),seen=reminderSeen();
 const due=h.slots.filter(key=>{const r=h.reminders[key],reading=habitReading(key,h);return r?.enabled&&clock>=r.time&&!seen.includes(key)&&(reading.goal<=0||reading.ratio<1)});
 if(!due.length)return;
 const stamp=today()+'T'+due.map(k=>k+':'+h.reminders[k].time).join('|');
 if(homeCareShown!==stamp)homeCareOpen(stamp,false,due);
}
window.addEventListener('seyveo:home-care-closed',()=>{if(homeCareLayer&&!homeCareClosing){clearTimeout(homeCareTimer);homeCareLayer.classList.add('is-open');if(!homeCareManual)markCareReminders();}});
document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(homeQuick){e.preventDefault();closeHomeQuick();}else if(homeCareLayer&&homeCareManual){e.preventDefault();homeCareClose(true);}});
// A second tap on the existing sphere dismisses manually opened Care, not Chat.
// Capture pointerdown as well so the sphere's normal voice hold cannot arm here.
$('orb')?.addEventListener('pointerdown',e=>{if(homeCareLayer&&homeCareManual)e.stopImmediatePropagation();},true);
$('orb')?.addEventListener('click',e=>{if(!homeCareLayer||!homeCareManual)return;e.preventDefault();e.stopImmediatePropagation();homeCareClose(true);},true);
window.addEventListener('seyveo:home-care-released',()=>{if(homeCareLayer&&$('orbCluster')?.dataset.homeCare==='released')homeCareFinish();});
window.SEYVEO_HOME_CARE=Object.freeze({toggle(){
 if(homeCareLayer){if(homeQuick){closeHomeQuick(false,true);return true;}if(!homeCareClosing)homeCareClose(true);return true;}
 if(!homeCareVisible()||harmonyDemo.active)return false;
 return homeCareOpen('',true);
 }});
window.addEventListener('seyveo:route-changed',()=>{if(homeCareLayer&&!homeCareVisible())homeCareClose(false,true);});
window.addEventListener('hashchange',()=>{if(homeCareLayer)homeCareClose(false,true);});
setInterval(homeCareCheck,15000);
window.addEventListener('resize',homeCareCheck);
document.addEventListener('visibilitychange',homeCareCheck);
window.addEventListener('seyveo:wellness-changed',homeCareCheck);

const liveFaceButton=$('pwFaceToggle');
liveFaceButton.addEventListener('pointerdown',e=>{
 if(!liveFace||e.button!==0||e.isPrimary===false)return;
 clearTimeout(faceHold);faceHeld=false;facePointer=e.pointerId;
 try{liveFaceButton.setPointerCapture(e.pointerId)}catch{}
 faceHold=setTimeout(()=>{if(facePointer!==null&&liveFace){faceHeld=true;startFaceVoice()}},520);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])liveFaceButton.addEventListener(event,finishFacePress);
liveFaceButton.addEventListener('contextmenu',e=>{if(liveFace)e.preventDefault()});
liveFaceButton.addEventListener('keydown',e=>{if(liveFace&&e.shiftKey&&e.key==='Enter'&&!e.repeat){e.preventDefault();faceHeld=true;startFaceVoice()}});
liveFaceButton.addEventListener('keyup',e=>{if(e.key==='Enter'&&faceHeld){e.preventDefault();finishFacePress()}});
$('pwHarmonyFlower').addEventListener('keydown',e=>{if(e.key==='Escape'&&liveFace){e.preventDefault();e.stopPropagation();returnFaceToCare();liveFaceButton.focus({preventScroll:true})}});
document.addEventListener('seyveo:assistant-presence',e=>{
 if(!faceVoice)return;
 if(e.detail?.phase==='listening')faceMessage('Слушаю…');
 else if(['listening-end','end','stop'].includes(e.detail?.phase))faceMessage('');
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){finishFacePress();stopFaceSpeech()}});
// Reset the visual day even if Care is left open across midnight.
setInterval(()=>{if(space!=='care'||document.hidden||$('pwCare').classList.contains('is-focused'))return;if(harmonyShownDay!==today()){state=load();render()}else paintDayClock()},15000);
})();
