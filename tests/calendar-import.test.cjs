'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict'),test=require('node:test');
const assets=path.join(__dirname,'../assets');
function start(){
 let answer;
 const c=vm.createContext({structuredClone,self:{postMessage:r=>answer=structuredClone(r)}});
 c.importScripts=name=>vm.runInContext(fs.readFileSync(path.join(assets,name),'utf8'),c);
 vm.runInContext(fs.readFileSync(path.join(assets,'seyveo-ics-worker.js'),'utf8'),c);
 return payload=>{c.self.onmessage({data:payload});return answer;};
}
const wrap=(...lines)=>['BEGIN:VCALENDAR','VERSION:2.0','X-WR-CALNAME:Пример',...lines,'END:VCALENDAR'].join('\r\n');
const event=(uid,...lines)=>['BEGIN:VEVENT','UID:'+uid,...lines,'END:VEVENT'];
test('invalid file is rejected and non-event tasks are reported',()=>{
 const w=start();
 assert.equal(w({action:'prepare',text:'garbage'}).ok,false);
 const r=w({action:'prepare',text:wrap('BEGIN:VTODO','UID:missing','SUMMARY:Task','END:VTODO')});
 assert.equal(r.result.ignored,1);assert.equal(r.result.total,0);
});
test('all-day exclusive end, TZID and daylight saving, exceptions, and locally retained details',()=>{
 const w=start();
 const fixture=wrap(...event('holiday','DTSTART;VALUE=DATE:20260304','DTEND;VALUE=DATE:20260306','SUMMARY:Отпуск'),
  ...event('series','DTSTART;TZID=America/New_York:20260304T090000','DTEND;TZID=America/New_York:20260304T100000','RRULE:FREQ=WEEKLY;COUNT=4','EXDATE;TZID=America/New_York:20260311T090000','SUMMARY:Планёрка','DESCRIPTION:Пример','LOCATION:Студия 2','ATTACH:https://example.invalid/ignore'),
  ...event('series','RECURRENCE-ID;TZID=America/New_York:20260318T090000','DTSTART;TZID=America/New_York:20260319T110000','DTEND;TZID=America/New_York:20260319T120000','SUMMARY:Перенос'),
  ...event('series','RECURRENCE-ID;TZID=America/New_York:20260325T090000','STATUS:CANCELLED'));
 const staged=w({action:'prepare',text:fixture});
 assert.equal(staged.ok,true);assert.equal(staged.result.total,2);assert.equal(staged.result.repeat,1);
 assert.equal(JSON.stringify(staged).includes('example.invalid'),false);
 const rows=w({action:'rows',packs:staged.result.packs,from:'2026-03-01',to:'2026-04-01'}).result.rows;
 assert.deepEqual(rows.filter(x=>x.allDay).map(x=>x.date),['2026-03-04','2026-03-05']);
 assert.deepEqual(rows.filter(x=>!x.allDay).map(x=>[x.title,x.date,x.duration]),[['Планёрка','2026-03-04',60],['Перенос','2026-03-19',60]]);
 assert.equal(rows.find(x=>x.title==='Планёрка').location,'Студия 2');
});
