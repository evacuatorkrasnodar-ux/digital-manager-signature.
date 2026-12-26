const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('calendar app icon contains local day and updates its existing copies at midnight',()=>{
 let time=new Date(2026,11,23,23,59,59).getTime(),tick=null;
 class LocalDate extends Date{constructor(...a){super(...(a.length?a:[time]))}}
 const days=[];
 const document={querySelectorAll:s=>s==='[data-app-calendar-day]'?days:[],addEventListener(){},
  createElementNS(){const day={textContent:''};const node={dataset:{},setAttribute(){},querySelector:s=>s==='[data-app-calendar-day]'?day:null};days.push(day);return node}};
 const window={setTimeout(fn){tick=fn;return 1},clearTimeout(){},addEventListener(){}};
 vm.runInNewContext(read('assets/seyveo-app-icons.js'),{window,document,Date:LocalDate});
 const icon=window.SEYVEO_APP_ICONS.svg('calendar'),day=icon.querySelector('[data-app-calendar-day]');
 assert.equal(day.textContent,'23');assert.match(icon.innerHTML,/data-app-calendar-day/);
 time=new Date(2026,11,24,0,0,1).getTime();tick();assert.equal(day.textContent,'24');
 assert.equal(window.SEYVEO_APP_ICONS.svg('calendar').querySelector('[data-app-calendar-day]').textContent,'24');
 const globe=window.SEYVEO_APP_ICONS.glyphs.browser;
 assert.equal((globe.match(/<circle/g)||[]).length,1);assert.match(globe,/<circle cx="32" cy="32" r="24"/);
});

test('home and weather use a plain date, while app glyphs retain the day',()=>{
 const js=read('assets/seyveo-2030/interface.js'),start=js.indexOf(' function renderAgenda(now){'),end=js.indexOf(' if(setting)',start);
 const day={textContent:''},strong={textContent:''},span={textContent:''};
 const line={title:'',querySelector:s=>({'[data-day]':day,strong,span})[s],toggleAttribute(){},setAttribute(name,value){this[name]=value}};
 const env={line,mode:'day',root:{classList:{contains:()=>true}},document:{hidden:false},hourPreview:()=>null,upcoming:[],discreet:()=>false,clearTimeout(){},agendaTimer:0,entryIndex:-1,showingEvent:false,askedAgenda:null,activeReminder:null,homeAgendaScene:()=>env.mode==='hello',date:'2026-12-23',weekday:new Intl.DateTimeFormat('ru-RU',{weekday:'long'}),words:new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}),matchMedia:()=>({matches:true}),pad:n=>String(n).padStart(2,'0'),iso:d=>d.toISOString().slice(0,10)};
 vm.runInNewContext(js.slice(start,end),env);
 env.renderAgenda(new Date(2026,11,23,12));assert.equal(day.textContent,'23');assert.equal(strong.textContent,'23 декабря');assert.equal(span.textContent,'среда');assert.match(line['aria-label'],/23 декабря/);
 env.renderAgenda(new Date(2027,0,1,12));assert.equal(day.textContent,'1');assert.equal(strong.textContent,'1 января');
 env.mode='hello';env.renderAgenda(new Date(2026,11,26,12));assert.equal(strong.textContent,'26 декабря');assert.equal(span.textContent,'суббота');assert.match(line['aria-label'],/26 декабря/);
 env.renderAgenda(new Date(2027,0,1,12));assert.equal(strong.textContent,'1 января');
 const css=read('assets/seyveo-2030/interface.css');assert.match(css,/data-s30-scene=hello\] #stage \.s30-agenda>svg:has\(\[data-day\]\)\{display:none!important\}/);
});

test('all calendar navigation glyphs show today, including the personal-tasks dock',()=>{
 const js=read('assets/seyveo-app-icons.js'),shell=read('assets/seyveo-work-shell.js'),index=read('index.html');
 let at=new Date(2026,11,23,23,59,59).getTime(),tick,ready;
 class LocalDate extends Date{constructor(...a){super(...(a.length?a:[at]))}}
 const nodes=[];
 const document={querySelectorAll:s=>s==='[data-app-calendar-day]'?nodes:[],addEventListener:(name,fn)=>{if(name==='DOMContentLoaded')ready=fn}};
 const window={setTimeout(fn){tick=fn;return 1},clearTimeout(){},addEventListener(){}};
 vm.runInNewContext(js,{window,document,Date:LocalDate});
 const glyph=window.SEYVEO_APP_ICONS.calendarDockGlyph();
 assert.match(glyph,/data-app-calendar-day=""[^>]+>23<\/text>/);assert.doesNotMatch(glyph,/h\.01/);
 assert.match(shell,/\['calendars','Календарь',null,window\.SEYVEO_APP_ICONS\?\.calendarDockGlyph/);
 for(const selector of ['data-manager-calendar-tab="calendar"','data-unified-tasks-tab="calendar"','id="svCalList"','data-calendar-space="calendar"']){
  const start=index.indexOf(selector);assert.ok(start>=0,selector);const end=index.indexOf('</svg>',start);
  assert.match(index.slice(start,end),/data-app-calendar-day/);
  nodes.push({textContent:''});
 }
 ready();assert.deepEqual(nodes.map(n=>n.textContent),['23','23','23','23']);
 at=new Date(2026,11,24,0,0,1).getTime();tick();assert.deepEqual(nodes.map(n=>n.textContent),['24','24','24','24']);
 assert.match(window.SEYVEO_APP_ICONS.calendarDockGlyph(),/>24<\/text>/);
});
