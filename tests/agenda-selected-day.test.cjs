const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=readFileSync(join(__dirname,'../assets/personal-tasks.js'),'utf8');
const code=src.slice(src.indexOf('const svAgendaClockMinutes='),src.indexOf('/* The next timed entry'));
function show(day,rows,only,sampleDay=false,hours=false){
 const element=(tag,cls,text='')=>({tag,cls,text,dataset:{},children:[],attrs:{},listeners:{},
  append(...children){this.children.push(...children)},prepend(child){this.children.unshift(child)},
  get childElementCount(){return this.children.length},style:{setProperty(k,v){this[k]=v}},
  setAttribute(n,v){this.attrs[n]=v},addEventListener(n,v){this.listeners[n]=v},querySelector(){return null},scrollIntoView(){}
 });
 const list=element('main','list');
 const env={element,list,day,rows,only,sampleDay,svAgendaHours:hours,svAgendaHoliday:iso=>iso==='2026-01-07'?'Рождество Христово':'',svAgendaSkyAtScroll(force){list.children[0].refreshed=force},svAgendaExpandedDay:'',svAgendaAnchorCache:null,svTaskSelectedDate:day,svTaskISO:()=>day,svAgendaSection:iso=>element('h3','date',iso),
  svAgendaSunset:()=>element('div','sunset'),
  svAgendaAddRows:(items,target)=>target.append(...items.map(item=>element('div','entry',item.title)))};
 vm.runInNewContext(code+'\nsvAgendaRenderList(rows,only,false,sampleDay)',env);
 return list.children;
}
const entries=[
 {due:'2026-11-25',title:'25 ноября'},
 {due:'2026-11-26',title:'26 ноября'},
 {due:'2026-12-21',title:'Сегодня'},
 {due:'',title:'Без даты'}
];
test('Calendar shows only the picked day while preserving the original records',()=>{
 const rows=show('2026-11-26',entries,true);
 assert.equal(rows.length,1);
 assert.equal(rows[0].dataset.agendaDate,'2026-11-26');
 assert.deepEqual(rows[0].children.map(child=>child.cls),['sunset','date','sv-agenda-timeline']);
 assert.equal(rows[0].children[2].children[0].text,'26 ноября');
 assert.equal(entries.length,4);
});
test('a different date gets its own empty state, not the next event or today',()=>{
 const rows=show('2026-11-27',entries,true);
 assert.equal(rows.length,1);
 assert.equal(rows[0].dataset.emptyDay,'2026-11-27');
 assert.deepEqual(rows[0].children.map(child=>child.cls),['sunset','date','sv-agenda-empty-day']);
 assert.equal(rows[0].children[2].text,'На этот день записей нет.');
});
test('selected-day agenda names a holiday without storing it as a task',()=>{
 const [group]=show('2026-01-07',[],true);
 assert.equal(group.children.find(child=>child.cls==='sv-agenda-holiday-name').text,'Рождество Христово');
 assert.equal(group.children.at(-1).cls,'sv-agenda-empty-day');
});
test('legacy grouped agenda still includes all dates and undated records',()=>{
 const rows=show('2026-11-26',entries,false);
 assert.deepEqual(rows.slice(0,3).map(row=>row.dataset.agendaDate),['2026-11-25','2026-11-26','2026-12-21']);
 assert.equal(rows[3].children[1].text,'Без даты');
});

test('a busy day shows four and expands its own remaining records without replacing the day',()=>{
 const day='2026-11-26';
 const data=Array.from({length:7},(_,i)=>({due:day,title:'Запись '+(i+1)})).concat({due:'2026-11-27',title:'Другой день'});
 const [group]=show(day,data,true);
 const timeline=group.children.find(el=>el.cls==='sv-agenda-timeline');
 const button=group.children.find(el=>el.cls==='sv-agenda-more-day');
 assert.equal(button.textContent,'Ещё 3 на этот день');
 assert.equal(button.attrs['aria-expanded'],'false');
 assert.equal(timeline.children.filter(row=>!row.hidden).length,4);
 button.listeners.click();
 assert.equal(button.attrs['aria-expanded'],'true');
 assert.equal(group.refreshed,true);
 assert.equal(timeline.children.filter(row=>!row.hidden).length,7);
 assert.equal(group.dataset.agendaDate,day);
 button.listeners.click();
 assert.equal(timeline.children.filter(row=>!row.hidden).length,4);
 assert.equal(data.length,8);
});

test('hours mode shows all 24 slots, untimed entries and an existing event through its known end',()=>{
 const day='2026-11-26';
 const [group]=show(day,[
  {due:day,title:'Длительная встреча',time:'10:30',duration:90,sourceStore:'calendar',calendarId:'meeting'},
  {due:day,title:'Без времени',id:'untimed'},
  {due:'2026-11-27',title:'Завтра',time:'12:00',id:'tomorrow'}
 ],true,false,true);
 const grid=group.children.at(-1),slots=grid.children.filter(node=>node.cls==='sv-agenda-hour');
 assert.equal(group.dataset.agendaHours,'true');
 assert.equal(grid.cls,'sv-agenda-hours');
 assert.equal(slots.length,24);
 assert.equal(grid.children[0].children[1].dataset.taskEdit,'untimed');
 assert.equal(slots[10].style['--hour-lead'],'0.5000');
 assert.equal(slots[10].children[2].style['--hour-fraction'],'0.5000');
 assert.equal(slots[10].children[1].children[0].children[0].text,'10:30–12:00');
 assert.equal(slots[10].children[1].children[0].dataset.calendarOpen,'meeting');
 assert.match(slots[11].children[1].children[0].text,/До 12:00/);
 assert.equal(slots[12].dataset.empty,'true');
});
test('month arrows clamp to the last day of the target month',()=>{
 const code=src.slice(src.indexOf('function svAgendaStepMonth('),src.indexOf('function svAgendaPaintMonth('));
 const result=vm.runInNewContext(code+`[
  svAgendaStepMonth('2026-01-31',1),
  svAgendaStepMonth('2028-01-31',1),
  svAgendaStepMonth('2026-03-31',-1),
  svAgendaStepMonth('2026-12-21',1)
 ]`,{
  svTaskDate:iso=>new Date(iso+'T12:00:00'),
  svTaskISO:d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 });
 assert.deepEqual(Array.from(result),['2026-02-28','2028-02-29','2026-02-28','2027-01-21']);
});

const sampleDay='2026-12-21';
function sky(reduced=true){
 const handlers={},storage=new Map(),frames=new Map();
 let frame=0;
 const daily={time:[sampleDay],sunrise:[sampleDay+'T07:59'],sunset:[sampleDay+'T16:45']};
 const bead={setAttribute(name,value){this[name]=value}};
 function element(tag,cls,textContent=''){
  return {tag,cls,textContent,dataset:{},children:[],attrs:{},listeners:{},isConnected:true,
   style:{setProperty(k,v){this[k]=v}},
   append(...children){this.children.push(...children)},
   prepend(child){this.children.unshift(child)},
   setAttribute(k,v){this.attrs[k]=v},
   addEventListener(k,v){this.listeners[k]=v},
   querySelector(sel){return sel==='.sv-sunset-bead'?bead:null}
  };
 }
 const list=Object.assign(element('main','list'),{clientHeight:480,clientWidth:375,scrollHeight:1480,scrollTop:0});
 const env={element,list,bead,daily,storage,handlers,frames,
  window:{addEventListener(k,v){handlers[k]=v},matchMedia:()=>({matches:reduced}),SAYVI_WEATHER:{getStationData:()=>({daily})}},
  performance:{now:()=>0},requestAnimationFrame:cb=>{frames.set(++frame,cb);return frame},cancelAnimationFrame:id=>frames.delete(id),
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},svTaskISO:()=>sampleDay,
  svAgendaExpandedDay:'',render:()=>{env.renderedAt=list.scrollTop}
 };
 vm.runInNewContext(src.slice(src.indexOf('const SV_SAMPLE_DAY='),src.indexOf('function svAgendaReturnToday(')),env);
 const scene=env.svAgendaSunset(sampleDay);
 const timeline={children:[],offsetHeight:600};
 scene.offsetHeight=144;
 scene.parentElement={dataset:{agendaOverflow:'true'},querySelector:()=>timeline};
 list.querySelector=()=>scene;
 const range=scene.children[0].children.at(-1);
 return Object.assign(env,{scene,timeline,range});
}
const slot=(top,height,minutes,hidden=false)=>({offsetTop:top,offsetHeight:height,hidden,
 dataset:minutes===null?{}:{skyTime:String(minutes)}});
test('the explicit sample preview has twenty display-only entries and no panorama footer',()=>{
 const s=sky(),examples=s.svAgendaSampleRows(sampleDay);
 assert.equal(examples.length,20);
 assert.ok(examples.every(e=>e.due===sampleDay&&e.sample&&e.sourceStore==='scene'&&!e.id));
 assert.equal(examples[0].time,'05:30');
 assert.equal(examples.at(-1).time,'23:30');
 assert.equal(s.svAgendaSampleRows('2026-12-22').length,0);
 const [group]=show(sampleDay,examples,true,true);
 assert.equal(group.dataset.agendaOverflow,'true');
 assert.equal(group.children.at(-1).cls,'sv-agenda-timeline');
 assert.equal(group.children.at(-1).children.filter(r=>!r.hidden).length,20);
 assert.equal(s.storage.size,0);
 assert.equal(s.scene.children.length,1);
 assert.equal(show(sampleDay,entries,true)[0].children.at(-1).children[0].text,'Сегодня');
});
test('the timeline assigns minutes only to valid timed rows and sorts examples with real tasks',()=>{
 const rows=[],s=sky();
 vm.runInNewContext(src.slice(src.indexOf('function svAgendaAddRows('),src.indexOf('const SV_AGENDA_SUMMARY_LIMIT=')),s);
 s.row=item=>({dataset:{},time:item.time});
 s.svAgendaAddRows([...s.svAgendaSampleRows(sampleDay),{title:'Запись',time:'10:13'},{title:'Без времени'},{title:'Ошибка',time:'25:50'}],{append:r=>rows.push(r)});
 assert.equal(rows[0].dataset.skyTime,undefined);
 assert.equal(rows.at(-1).dataset.skyTime,undefined);
 const i=rows.findIndex(r=>r.time==='10:13');
 assert.equal(rows[i].dataset.skyTime,'613');
 assert.equal(rows[i-1].time,'09:30');
 assert.equal(rows[i+1].time,'10:45');
});
test('scrolling both ways follows measured row centres, skips hidden and untimed rows, clamps overscroll',()=>{
 const s=sky();
 s.timeline.children=[slot(0,40,330),slot(40,40,600,true),slot(40,60,null),slot(100,40,780),slot(180,80,1410)];
 for(const [y,value,text] of [[-50,330,'05:30 · Ночь'],[250,555,'09:15 · Утро'],[500,780,'13:00 · День'],[1200,1410,'23:30 · Ночь'],[500,780,'13:00 · День'],[0,330,'05:30 · Ночь']]){
  s.list.scrollTop=y;s.svAgendaSkyAtScroll();
  assert.equal(s.range.value,String(value));
  assert.equal(s.range.attrs['aria-valuetext'],text.split(' · ').reverse().join(', '));
  assert.equal(s.bead.transform,s.svSkyPearl(value));
 }
 assert.equal(s.list.style['--sv-calendar-sticky'],'150px');
 s.timeline.children=[slot(0,120,613)];
 s.list.scrollHeight=s.list.clientHeight;
 s.svAgendaSkyAtScroll(true);
 assert.equal(s.range.attrs['aria-valuetext'],'Утро, 10:13');
 assert.equal(s.svSkyMinutes([],32),null);
});
test('forecast controls sunrise and sunset for that date, seasonal fallback works offline',()=>{
 const s=sky(),sun=s.svSkySun(sampleDay);
 assert.equal(sun.rise,479);assert.equal(sun.set,1005);
 assert.deepEqual([330,480,590,775,1010,1060,1390].map(m=>s.svSkyLight(m,sun).label),
  ['Ночь','Рассвет','Утро','День','Закат','Вечер','Ночь']);
 assert.equal(s.svSkyLight(1100,s.svSkySun('2026-06-21')).label,'День');
 s.range.value='1010';s.range.listeners.input();
 assert.equal(s.range.attrs['aria-valuetext'],'Закат, 16:50');
 s.daily.sunset[0]=sampleDay+'T19:45';
 s.handlers['seyveo:weather-updated']();
 assert.equal(s.range.attrs['aria-valuetext'],'День, 16:50');
 s.window.SAYVI_WEATHER=null;
 assert.equal(s.svSkySun(sampleDay).set,1005);
});
test('the pearl tracks the quadratic arc and lighting stays continuous across every minute',()=>{
 const s=sky(),sun=s.svSkySun(sampleDay);
 let prev=s.svSkyLight(0,sun);
 for(let i=0;i<1440;i++){
  const phase=s.svSkyLight(i,sun);
  for(const key of ['night','warm','blue']){
   assert.ok(phase[key]>=0&&phase[key]<=1);
   assert.ok(Math.abs(phase[key]-prev[key])<.025);
  }
  const [x,y]=s.svSkyPearl(i).match(/[\d.]+/g).map(Number);
  const t=(x-150)/340;
  assert.ok(Math.abs(y-(106*(1-t)**2-16*t*(1-t)+106*t*t))<.01);
  prev=phase;
 }
});
test('kinetic scrolling coalesces frames, direct input cancels them, and vertical scrolling resumes',()=>{
 const s=sky(false);
 s.timeline.children=[slot(0,50,330),slot(200,50,1410)];
 s.svAgendaSkyAtScroll();
 s.list.scrollTop=500;s.svAgendaSkyAtScroll();
 s.list.scrollTop=1000;s.svAgendaSkyAtScroll();
 assert.equal(s.frames.size,1);
 for(let stamp=16;s.frames.size&&stamp<=640;stamp+=16){
  const [id,cb]=s.frames.entries().next().value;s.frames.delete(id);cb(stamp);
 }
 assert.equal(s.frames.size,0);assert.equal(s.range.value,'1410');
 s.list.scrollTop=300;s.svAgendaSkyAtScroll();
 s.range.listeners.pointerdown();
 assert.equal(s.frames.size,0);
 s.range.value='720';s.range.listeners.input();
 assert.equal(s.range.attrs['aria-valuetext'],'День, 12:00');
 s.range.listeners.pointerup();
 s.list.scrollTop=0;s.svAgendaSkyAtScroll();
 assert.equal(s.frames.size,1);
});

test('the moon rises only after the sun has disappeared, including in summer and winter',()=>{
 const s=sky();
 for(const date of [sampleDay,'2026-06-21']){
  const sun=s.svSkySun(date);
  assert.equal(s.svSkyLight(0,sun).night,1);
  assert.equal(s.svSkyLight(720,sun).twilight,0);
  assert.equal(s.svSkyLight(sun.set+28,sun).twilight,1);
  assert.equal(s.svSkyLight(sun.set+28,sun).night,0);
  let prev=s.svSkyLight(0,sun).twilight;
  for(let i=0;i<1440;i++){
   const {twilight,night}=s.svSkyLight(i,sun);
   assert.ok(night===0||twilight===1);
   assert.ok(twilight>=0&&twilight<=1&&Math.abs(twilight-prev)<.036);
   prev=twilight;
  }
 }
});
test('a short month viewport releases the full-width scene and restoring height pins it again',()=>{
 const s=sky();
 s.timeline.children=[slot(0,40,330),slot(150,60,780),slot(270,40,1410)];
 s.list.ownerDocument={getElementById:()=>({offsetHeight:92})};
 s.list.clientHeight=290;
 s.svAgendaSkyAtScroll();
 assert.equal(s.scene.dataset.skyUnpinned,'true');
 assert.equal(s.list.style['--sv-calendar-sticky'],'4px');
 s.list.clientHeight=460;
 s.svAgendaSkyAtScroll();
 assert.equal(s.scene.dataset.skyUnpinned,undefined);
 assert.equal(s.list.style['--sv-calendar-sticky'],'150px');
 assert.equal(s.scene.offsetHeight,144);
});
