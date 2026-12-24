const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const page=read('index.html'),shell=read('assets/seyveo-work-shell.js'),css=read('assets/seyveo-work-dock-axis.css'),header=read('assets/seyveo-work-header.js');
test('one mounted Work dock serves the four personal routes, retaining real actions',()=>{
 assert.equal((shell.match(/agendaDock\.id='svAgendaFlatDock'/g)||[]).length,1);
 assert.equal((shell.match(/shell\.append\(agendaDock\)/g)||[]).length,1);
 assert.match(shell,/notes:\['notes-list'\],calendar:\['today','calendar-mode','calendar-tasks'\]/);
 assert.match(shell,/tasks:\['cards','calendars'\],agenda:\['personal'\]/);
 assert.match(shell,/setHidden\(agendaDock,!workDock\)/);
 assert.match(shell,/notes-list','Список записей Блокнота','#svNotebookDockList'/);
 assert.match(shell,/calendar-mode','Вид календаря','#svCalList'/);
 assert.match(page,/!e.target.closest\?\.\('\[data-agenda-dock-action=calendar-mode\]'\)/);
 assert.match(shell,/SEYVEO_CONVERSATION_TOGGLE_VOICE\(\)/);
 assert.match(shell,/sayvi-porcelain\.webp\?v=balanced-light-v6" width="40" height="40"/);
 assert.match(css,/#svNotebookDockSayvi,#svNotebookDockList,#svAgendaSearch,#svAgendaCards,#svAgendaCalendars,#svCalendarTools,#svAppDock,\.s30-shared-player-note/);
});
test('common fixed axis reserves the same sphere, search, music and navigation slots',()=>{
 assert.match(css,/position:fixed!important;inset:auto!important;left:50%!important;bottom:var\(--sv-work-dock-bottom\)/);
 assert.match(css,/data-agenda-dock-action=sayvi\]\{left:calc\(50% - 22px\)/);
 assert.match(css,/data-agenda-dock-action=search\]\{right:0!important/);
 assert.match(css,/data-agenda-dock-action=music\]\{right:44px!important/);
 assert.match(css,/> img\{[\s\S]*?width:40px!important;height:40px!important/);
 assert.match(css,/width:44px!important;min-width:44px!important;height:44px!important/);
 assert.match(css,/padding-bottom:calc\(var\(--sv-work-dock-depth\) \+ 8px\)/);
 assert.match(css,/body:has\(dialog\[open\]\)[\s\S]*?display:none!important/);
});
test('the real Work header uses a single title and action geometry, in both themes',()=>{
 assert.match(shell,/setData\(heading,'workAxis',String\(Boolean\(workDock\)\)\)/);
 assert.match(header,/:host\(\[data-work-axis="true"\]\) \.bar\{[\s\S]*?grid-template-columns:44px minmax\(0,1fr\) 44px/);
 assert.match(header,/padding:var\(--sv-page-nav-top-gap,8px\) max\(var\(--sv-work-dock-gutter,16px\)/);
 assert.match(header,/font:650 var\(--nb-heading-size,clamp\(20px,5.8vw,27px\)\)\/44px/);
 assert.match(header,/data-long-period=true/);
 assert.match(css,/background:var\(--sv-paper,#f7f3ed\)!important/);
});
test('internal Work handoffs retain the dock, other route handoffs retain the existing paint fence',()=>{
 const controller=page.match(/<script id="sv-route-paint-controller">([\s\S]*?)<\/script>/)[1];
 const dataset={},root={dataset,hasAttribute:k=>k==='data-sv-route-pending'&&'svRoutePending'in dataset},location={hash:'#tasks'},frames=new Map(),handlers={},window={addEventListener:(name,fn)=>handlers[name]=fn};
 let id=0;
 vm.runInNewContext(controller,{window,location,document:{documentElement:root},requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:i=>frames.delete(i),setTimeout:()=>++id,clearTimeout(){}});
 const paint=window.SEYVEO_ROUTE_PAINT,frame=()=>{const work=[...frames.values()];frames.clear();work.forEach(fn=>fn())};
 location.hash='#calendar';handlers.hashchange();assert.ok('svWorkTransition'in dataset);assert.ok('svRoutePending'in dataset);
 paint.commit();frame();frame();assert.ok(!('svWorkTransition'in dataset));assert.ok(!('svRoutePending'in dataset));
 location.hash='#home';handlers.hashchange();assert.ok(!('svWorkTransition'in dataset));assert.ok('svRoutePending'in dataset);
 assert.match(page,/html\[data-sv-route-pending\]:not\(\[data-sv-work-transition\]\) body #svAgendaFlatDock/);
});
