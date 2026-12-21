const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=readFileSync(join(__dirname,'../assets/personal-tasks.js'),'utf8');
const code=src.slice(src.indexOf('function svAgendaRenderList('),src.indexOf('/* The next timed entry'));
function show(day,rows,only){
 const element=(tag,cls,text='')=>({tag,cls,text,dataset:{},children:[],append(...children){this.children.push(...children)}});
 const list=element('main','list');
 const env={element,list,day,rows,only,svTaskSelectedDate:day,svTaskISO:()=>day,svAgendaSection:iso=>element('h3','date',iso),
  svAgendaSunset:()=>element('div','sunset'),
  svAgendaAddRows:(items,target)=>target.append(...items.map(item=>element('div','entry',item.title)))};
 vm.runInNewContext(code+'\nsvAgendaRenderList(rows,only)',env);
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
 assert.deepEqual(rows[0].children.map(child=>child.cls),['sunset','date','sv-agenda-timeline','sv-agenda-all-tasks']);
 assert.equal(rows[0].children[2].children[0].text,'26 ноября');
 assert.equal(entries.length,4);
});
test('a different date gets its own empty state, not the next event or today',()=>{
 const rows=show('2026-11-27',entries,true);
 assert.equal(rows.length,1);
 assert.equal(rows[0].dataset.emptyDay,'2026-11-27');
 assert.deepEqual(rows[0].children.map(child=>child.cls),['sunset','date','sv-agenda-empty-day','sv-agenda-all-tasks']);
 assert.equal(rows[0].children[2].text,'На этот день записей нет.');
});
test('legacy grouped agenda still includes all dates and undated records',()=>{
 const rows=show('2026-11-26',entries,false);
 assert.deepEqual(rows.slice(0,3).map(row=>row.dataset.agendaDate),['2026-11-25','2026-11-26','2026-12-21']);
 assert.equal(rows[3].children[1].text,'Без даты');
});
