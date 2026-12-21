const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const test=require('node:test');
const src=readFileSync(join(__dirname,'../assets/personal-tasks.js'),'utf8');
const code=src.slice(src.indexOf('const SV_AGENDA_SUMMARY_LIMIT='),src.indexOf('/* The next timed entry'));
function show(day,rows,only){
 const element=(tag,cls,text='')=>({tag,cls,text,dataset:{},children:[],attrs:{},listeners:{},
  append(...children){this.children.push(...children)},
  setAttribute(n,v){this.attrs[n]=v},addEventListener(n,v){this.listeners[n]=v},querySelector(){return null},scrollIntoView(){}
 });
 const list=element('main','list');
 const env={element,list,day,rows,only,svAgendaExpandedDay:'',svAgendaAnchorCache:null,svTaskSelectedDate:day,svTaskISO:()=>day,svAgendaSection:iso=>element('h3','date',iso),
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
 assert.equal(timeline.children.filter(row=>!row.hidden).length,7);
 assert.equal(group.dataset.agendaDate,day);
 button.listeners.click();
 assert.equal(timeline.children.filter(row=>!row.hidden).length,4);
 assert.equal(data.length,8);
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
