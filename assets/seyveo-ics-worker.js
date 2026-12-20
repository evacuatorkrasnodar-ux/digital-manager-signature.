/* Local iCalendar import. Resource limits keep parsing and expansion off the
   UI thread. Only VEVENT calendar fields are retained; no network or alarm. */
'use strict';
importScripts('./vendor/ical-2.2.1.min.js');
const fields=new Set(['uid','summary','description','location','dtstart','dtend','duration','rrule','rdate','exdate','recurrence-id','status','sequence']);
const zoneFormat=new Map();
const LIMIT=2400;
const pad=n=>String(n).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const clock=d=>pad(d.getHours())+':'+pad(d.getMinutes());
const when=d=>new Date(d+'T00:00:00');
const sel=(e,p)=>e.component.getFirstProperty(p)?.getParameter('tzid')||'';
function zoneFormatter(zone){
 if(!zoneFormat.has(zone)){
  zoneFormat.set(zone,new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}));
 }
 return zoneFormat.get(zone);
}
function wallAsUTC(d){return Date.UTC(d.year,d.month-1,d.day,d.hour||0,d.minute||0,d.second||0);}
function localTime(time,tzid){
 if(!time)return null;
 if(time.isDate)return new Date(time.year,time.month-1,time.day);
 if(!tzid||time.zone!==ICAL.Timezone.localTimezone)return time.toJSDate();
 // Apple/Google exports usually embed VTIMEZONE. For recognized IANA IDs
 // without a definition, use the device timezone database, never assume local.
 const fmt=zoneFormatter(tzid),wall=wallAsUTC(time);
 let instant=wall;
 for(let i=0;i<4;i++){
  const p=Object.fromEntries(fmt.formatToParts(new Date(instant)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));
  const diff=wall-wallAsUTC(p);if(!diff)break;instant+=diff;
 }
 return new Date(instant);
}
const isCancelled=e=>String(e?.component.getFirstPropertyValue('status')||'').toUpperCase()==='CANCELLED';
function calendars(text){
 const raw=ICAL.parse(text);
 return raw[0]==='vcalendar'?[raw]:Array.isArray(raw[0])?raw.filter(x=>x[0]==='vcalendar'):[];
}
function registerZones(zones){
 ICAL.TimezoneService.reset();
 for(const zone of zones){
  try{const comp=new ICAL.Component(zone),id=comp.getFirstPropertyValue('tzid');
   if(typeof id==='string'&&id)ICAL.TimezoneService.register(id,new ICAL.Timezone(comp));
  }catch{}
 }
}
function prepare(text){
 if(typeof text!=='string'||text.length>1600000)throw Error('Файл слишком большой.');
 let roots;
 try{roots=calendars(text.replace(/^\uFEFF/,''));}catch{throw Error('Не удалось прочитать файл .ics. Проверьте экспорт календаря.');}
 if(!roots.length)throw Error('В файле нет календаря .ics.');
 let ignored=0,repeat=0,allDay=0,count=0;
 const packs=[];
 for(const raw of roots){
  const root=new ICAL.Component(raw);
  const title=String(root.getFirstPropertyValue('x-wr-calname')||root.getFirstPropertyValue('name')||'').trim().slice(0,100);
  const zones=root.getAllSubcomponents('vtimezone').map(c=>c.toJSON());
  if(zones.length>128)throw Error('В файле слишком много часовых поясов.');
  registerZones(zones);
  const byId=new Map(),events=root.getAllSubcomponents('vevent');
  ignored+=root.getAllSubcomponents('vtodo').length;
  if((count+=events.length)>LIMIT)throw Error('Файл содержит больше 2400 записей. Выгрузите календари по отдельности.');
  for(const comp of events){
   try{
    const event=new ICAL.Event(comp),id=event.uid;
    if(typeof id!=='string'||!id||id.length>512){ignored++;continue;}
    const start=event.startDate;
    if(!isCancelled(event)){
     const mapped=localTime(start,sel(event,'dtstart'));
     if(!mapped||!Number.isFinite(mapped.getTime())){ignored++;continue;}
     if(event.endDate)localTime(event.endDate,sel(event,'dtend')||sel(event,'dtstart'));
    }
    const cut=comp.toJSON();
    const clean=['vevent',cut[1].filter(prop=>fields.has(prop[0])),[]];
    let group=byId.get(id);
    if(!group){group={uid:id,base:null,exceptions:[]};byId.set(id,group);}
    if(event.isRecurrenceException())group.exceptions.push(clean);
    else if(!group.base||Number(event.sequence||0)>=group.sequence){
     group.base=clean;group.sequence=Number(event.sequence||0);
     group.allDay=Boolean(start?.isDate);group.repeat=event.isRecurring();
    }
   }catch{ignored++;}
  }
  const groups=[];
  for(const group of byId.values()){
   if(!group.base&&!group.exceptions.length)continue;
   if(group.base&&isCancelled(new ICAL.Event(new ICAL.Component(group.base))))continue;
   if(group.allDay)allDay++;
   if(group.repeat)repeat++;
   groups.push({uid:group.uid,base:group.base,exceptions:group.exceptions});
  }
  if(groups.length)packs.push({title,zones,groups});
 }
 return {packs,ignored,repeat,allDay,total:packs.reduce((n,x)=>n+x.groups.length,0)};
}
function occurrences(packs,from,to){
 const start=when(from),limit=when(to),out=[],seen=new Set();
 if(!Number.isFinite(start.getTime())||!Number.isFinite(limit.getTime())||limit<=start)throw Error('Неверные границы календаря.');
 let truncated=false,budget=180000;
 for(const pack of packs){
  registerZones(pack.zones);
  for(const group of pack.groups){
   try{
    const root=new ICAL.Component(['vcalendar',[],[]]);
    if(group.base)root.addSubcomponent(new ICAL.Component(structuredClone(group.base)));
    for(const row of group.exceptions)root.addSubcomponent(new ICAL.Component(structuredClone(row)));
    const all=root.getAllSubcomponents('vevent').map(x=>new ICAL.Event(x,{exceptions:[]}));
    const base=all.find(x=>!x.isRecurrenceException());
    const exceptions=all.filter(x=>x.isRecurrenceException());
    const show=(event,beg,finish,id)=>{
     if(isCancelled(event))return;
     const tz=sel(event,'dtstart')||(base?sel(base,'dtstart'):'');
     const begins=localTime(beg,tz),ends=localTime(finish,sel(event,'dtend')||(base?sel(base,'dtend'):'')||tz);
     if(!begins||begins>=limit)return;
     // All-day DTEND is exclusive. A timed event keeps its start and true end.
     const allday=beg.isDate,comparisonEnd=ends>begins?ends:begins;
     if(begins<start&&(!allday||comparisonEnd<=start))return;
     const item={title:String(event.summary||base?.summary||'Событие').trim().slice(0,140)||'Событие',
      time:allday?'':clock(begins),kind:'personal',duration:allday?0:Math.max(0,Math.round((comparisonEnd-begins)/60000)),
      note:String(event.description||base?.description||'').slice(0,900),
      location:String(event.location||base?.location||'').slice(0,250),calendar:pack.title,
      allDay:allday,startDate:iso(begins),endDate:iso(comparisonEnd),endTime:allday?'':clock(comparisonEnd),zone:tz||(!allday&&beg.zone===ICAL.Timezone.utcTimezone?'UTC':'')};
     const first=begins<start?new Date(start):new Date(begins);
     first.setHours(0,0,0,0);
     const firstTime=first.getTime();
     for(const day=first;day<limit;day.setDate(day.getDate()+1)){
      if(allday&&day.getTime()!==firstTime&&day>=comparisonEnd)break;
      const date=iso(day),key='ics:'+encodeURIComponent(group.uid)+'@'+encodeURIComponent(id)+'@'+date;
      if(!seen.has(key)){out.push({...item,id:key,date});seen.add(key);}
      if(out.length>=12000){truncated=true;break;}
      if(!allday||day>=comparisonEnd)break;
     }
    };
    if(base&&!isCancelled(base)){
     for(const ex of exceptions)try{base.relateException(ex)}catch{}
     if(!base.isRecurring())show(base,base.startDate,base.endDate,'single');
     else{
      const iterator=base.iterator(),zone=sel(base,'dtstart');
      let size=0;
      // Negative timezone offsets/advanced exceptions can cross a day boundary.
      const scanEnd=new Date(limit.getTime()+2*86400000);
      for(let value;budget>0&&size<45000&&(value=iterator.next());budget--,size++){
       if(localTime(value,zone)>=scanEnd)break;
       const item=base.getOccurrenceDetails(value);
       show(item.item,item.startDate,item.endDate,value.toString());
       if(out.length>=12000)break;
      }
      if(!budget||size>=45000)truncated=true;
     }
    }
    // Detached or moved exceptions may land in range even if the original
    // occurrence was outside it. The same recurrence ID deduplicates them.
    for(const ex of exceptions)show(ex,ex.startDate,ex.endDate,ex.recurrenceId.toString());
   }catch{}
   if(out.length>=12000||!budget)break;
  }
  if(out.length>=12000||!budget)break;
 }
 return {rows:out.sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time)||a.title.localeCompare(b.title,'ru')),truncated};
}
self.onmessage=event=>{
 const {action,text,packs,from,to}=event.data||{};
 try{self.postMessage({ok:true,result:action==='prepare'?prepare(text):occurrences(packs,from,to)});}
 catch(error){self.postMessage({ok:false,error:String(error.message||error)});}
};
