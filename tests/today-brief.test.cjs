const test=require('node:test');
const assert=require('node:assert/strict');
const brief=require('../assets/seyveo-today-brief.js');
test('readout and explicit navigation have different intents',()=>{
 for(const q of ['Что у меня сегодня?', 'Сэйви, какие планы на сегодня?', 'Что мне сегодня надо сделать?'])
  assert.equal(brief.intent(q),'today');
 for(const q of ['Открой календарь','Сэйви, покажи мне мой календарь на сегодня'])
  assert.equal(brief.intent(q),'calendar');
 for(const q of ['Напомни сегодня купить газ','Когда я свободен сегодня?','Что у меня завтра?'])
  assert.equal(brief.intent(q),'');
 assert.equal(brief.validDate('2026-02-29'),false);
});
test('solely personal incomplete records, with yearly events and nearest appointment',async()=>{
 const store=new Map([
  ['seyveo-personal-tasks-v1',JSON.stringify([
   {id:'done',title:'Сделанное',due:'2026-02-28',done:true},
   {id:'past',title:'В прошлом',due:'2026-02-27'},
   {id:'daily',title:'Личное дело',due:'2026-02-28',time:'13:00'},
   {id:'anniversary',title:'Годовщина',due:'2024-02-29',entryType:'event',repeat:'yearly'}
  ])],
  ['seyveo-calendar-events-v1',JSON.stringify([
   {id:'business',title:'Рабочее',date:'2026-02-28',kind:'business'},
   {id:'event',title:'Встреча',date:'2026-02-28',time:'12:00',kind:'personal'}
  ])]
 ]);
 globalThis.localStorage={getItem:k=>store.get(k)??null};
 const now=new Date(2026,1,28,12,30);
 const plan=await brief.read(now);
 assert.equal(plan.title,'Сегодня три дела.');
 assert.equal(plan.next.title,'Личное дело');
 assert.deepEqual(plan.rows.map(x=>x.title),['Встреча','Личное дело','Годовщина']);
 store.set('seyveo-discreet-mode-v1','on');
 const privateResult=await brief.read(now);
 assert.equal(privateResult.status,'private');
 assert.equal(privateResult.rows,undefined);
 store.delete('seyveo-discreet-mode-v1');
 store.set('seyveo-imported-calendar-v1','[{');
 const partial=await brief.read(now);
 assert.equal(partial.partial,true);
 assert.equal(partial.count,3);
});
