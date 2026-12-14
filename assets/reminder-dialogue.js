/* SEYVEO · Pure Russian reminder conversation grammar. No writes or AI. */
(function(){
'use strict';
const pad=n=>String(n).padStart(2,'0');
const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const plus=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n);
const valid=(y,m,d)=>{const x=new Date(y,m-1,d);return y>=1900&&y<=2100&&x.getFullYear()===y&&x.getMonth()+1===m&&x.getDate()===d?x:null};
function parseParts(input,now=new Date(),short=false){
 let rest=String(input||'').trim().replace(/\s+/g,' '),date='',time='',recognized=false;
 const take=m=>{rest=(rest.slice(0,m.index)+' '+rest.slice(m.index+m[0].length)).replace(/\s+/g,' ').trim()};
 let m=/(?:^|\s)(?:на\s+|в\s+)?(сегодня|завтра|послезавтра)(?=\s|$|[,.!?])/i.exec(rest);
 if(m){date=iso(plus(now,{сегодня:0,завтра:1,послезавтра:2}[m[1].toLowerCase()]));recognized=true;take(m)}
 if(!date){
  m=/(?:^|\s)(?:на\s+|в\s+)?(\d{1,2})[./-](\d{1,2})(?:[./-](\d{4}))?(?=\s|$|[,.!?])/i.exec(rest);
  if(m){
   const y=m[3]?+m[3]:now.getFullYear(),mon=+m[2],d=+m[1];let x=valid(y,mon,d);
   if(!x)return {recognized:true,error:'Такой даты нет. Уточни день и месяц.'};
   if(!m[3]&&iso(x)<iso(now)){x=valid(y+1,mon,d);if(!x)return {recognized:true,error:'Уточни год даты.'}}
   date=iso(x);recognized=true;take(m);
  }
 }
 if(!date){
  const months={января:1,февраля:2,марта:3,апреля:4,мая:5,июня:6,июля:7,августа:8,сентября:9,октября:10,ноября:11,декабря:12};
  m=/(?:^|\s)(?:на\s+|в\s+)?(\d{1,2})\s+(января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?:\s+(\d{4}))?(?=\s|$|[,.!?])/i.exec(rest);
  if(m){
   const y=m[3]?+m[3]:now.getFullYear(),mon=months[m[2].toLowerCase()],d=+m[1];let x=valid(y,mon,d);
   if(!x)return {recognized:true,error:'Такой даты нет. Уточни день и месяц.'};
   if(!m[3]&&iso(x)<iso(now)){x=valid(y+1,mon,d);if(!x)return {recognized:true,error:'Уточни год даты.'}}
   date=iso(x);recognized=true;take(m);
  }
 }
 if(!date){
  const weekdays={понедельник:1,вторник:2,среду:3,четверг:4,пятницу:5,субботу:6,воскресенье:0};
  m=/(?:^|\s)(?:в\s+|во\s+|на\s+)?(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=\s|$|[,.!?])/i.exec(rest);
  if(m){const n=(weekdays[m[1].toLowerCase()]-now.getDay()+7)%7;date=iso(plus(now,n||7));recognized=true;take(m)}
 }
 if(/(?:^|\s)(?:через|следующ[а-яё]*|кажд[а-яё]*|ежедневно|еженедельно)(?=\s|$|[,.!?])/iu.test(rest))
  return {recognized:true,error:'Уточни конкретный день и время.'};
 const words={ноль:0,один:1,одна:1,два:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12};
 const clocks=/(?:^|\s)(?:в\s+|к\s+)?(\d{1,2}|ноль|один|одна|два|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать)(?::(\d{1,2}))?\s*(утра|утром|вечера|вечером|дня)?(?=\s|$|[,.!?])/giu;
 const candidates=[...rest.matchAll(clocks)].filter(x=>{
  const token=x[0].trim();
  const explicit=/^(?:в|к)\s+/iu.test(token)||/^\d{1,2}:\d{1,2}/u.test(token)||!!x[3];
  // Bare hours are allowed at the start after a date, or in a time-only reply.
  // Quantities in a task title are not time: "купить 2 билета".
  const suffix=rest.slice(x.index+x[0].length).trim();
  const quantity=/^(?:этаж[а-яё]*|билет[а-яё]*|штук[а-яё]*|рубл[а-яё]*|литр[а-яё]*|кг|карт[а-яё]*|документ[а-яё]*)(?=\s|$|[,.!?])/iu.test(suffix);
  return explicit||(!quantity&&((date&&!rest.slice(0,x.index).trim())||(short&&rest.replace(/[.!?]$/u,'').trim()===token)));
 });
 if(candidates.length>1)return {recognized:true,error:'Уточни одно время, пожалуйста.'};
 m=candidates[0];
 if(m){
   let hour=words[m[1].toLowerCase()]??Number(m[1]),minute=m[2]?Number(m[2]):0;
   if(/вечера|вечером|дня/i.test(m[3]||'')&&hour>0&&hour<12)hour+=12;
   if(/утра|утром/i.test(m[3]||'')&&hour===12)hour=0;
   if(hour>23||minute>59)return {recognized:true,error:'Уточни время, например «в 08:00».'};
   time=pad(hour)+':'+pad(minute);recognized=true;take(m);
 }
 if(/(?:^|\s)(?:сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=\s|$|[,.!?])/iu.test(rest)||
 /(?:^|\s)\d{1,2}[./-]\d{1,2}(?:[./-]\d{4})?(?=\s|$|[,.!?])/u.test(rest)||
 /(?:^|\s)\d{1,2}\s+(?:января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?=\s|$|[,.!?])/iu.test(rest))return {recognized:true,error:'Уточни одну дату, пожалуйста.'};
 if(/(?:утром|вечером|ночью|после обеда)(?=\s|$)/i.test(rest))
  return {recognized:true,error:'Нужен точный час, например «в 08:00» или «в 20:00».'};
 return {date,time,rest:rest.replace(/^[,.!?:\s]+|[,.!?:\s]+$/g,'').trim(),recognized};
}
const question=(title,date,time)=>!title?'О чём тебе напомнить?':!date?'Когда напомнить? Например, «завтра в 8».':!time?'Во сколько напомнить? Например, «в 8 утра».':'';
function build(title,date,time,now){
 if(title.length>140)return {status:'clarify',kind:'reminder',title:'',date,time,message:'Сократи название напоминания.'};
 const due=date&&time?new Date(date+'T'+time+':00'):null;
 const invalid=due&&(!Number.isFinite(due.getTime())||iso(due)!==date||pad(due.getHours())+':'+pad(due.getMinutes())!==time);
 const old=due&&!invalid&&due.getTime()<=now.getTime();
 const ask=invalid?'Такого местного времени нет. Назови другое время.':old?'Это время уже прошло. Назови другое время.':question(title,date,time);
 return {status:ask?'clarify':'ready',kind:'reminder',title,date,time,message:ask};
}
function fromPhrase(input,now=new Date()){
 if(typeof input!=='string'||input.length>700)return null;
 const phrase=input.trim().replace(/\s+/g,' ');
 const intro=/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo|сейвео)[,!.:\s]+)?(?:пожалуйста[,\s]+)?(?:напомни(?:те)?(?:\s+мне)?|(?:создай|добавь|запиши|поставь)\s+(?:мне\s+)?напоминание|давай\s+создадим\s+напоминание)(?=\s|$|[,.!?:])/i.exec(phrase);
 if(!intro)return null;
 const parts=parseParts(phrase.slice(intro[0].length).replace(/^[,.:!\s]+/,''),now);
 if(parts.error)return {status:'clarify',kind:'reminder',title:'',date:'',time:'',message:parts.error};
 const title=parts.rest.replace(/^(?:мне|про|о том\s+что|что)\s+/i,'').trim();
 return build(title,parts.date,parts.time,now);
}
function followup(input,pending,now=new Date()){
 if(!pending||typeof pending.title!=='string'||typeof input!=='string'||input.length>130)return null;
 const value=input.trim().replace(/^(?:сэйви|сейви|сэй|сей)[,!.:\s]+/i,'').trim();
 if(/^(?:отмена|отмени|не надо|забудь|стоп|нет|передумал(?:а)?)[.!?]?$/i.test(value))
  return {status:'cancelled',kind:'reminder',message:'Хорошо, напоминание не создаю.'};
 if(/^(?:добавь|запиши|создай|поставь|открой|покажи|привет|спасибо)(?=\s|$)/i.test(value))return null;
 const cleaned=value.replace(/^(?:(?:нет[,\s]+|лучше[,\s]+|тогда[,\s]+|давай[,\s]+|все-таки[,\s]+|всё-таки[,\s]+)){1,3}/iu,'').trim();
 // A name change is explicit and never silently replaces the old reminder.
 const rename=cleaned.match(/^(?:(?:измени|поменяй|исправь)\s+(?:название|текст)|переименуй(?:\s+напоминание)?|назови(?:\s+напоминание)?)(?:\s*:\s*|\s+(?:на\s+)?|$)(.*)$/iu);
 if(rename){
  const title=rename[1].trim().replace(/^[«"]|[»"]$/gu,'').trim();
  if(!title||title.length>140)return {status:'clarify',kind:'reminder',title:'',date:pending.date||'',time:pending.time||'',message:'О чём теперь напомнить?'};
  return build(title,pending.date||'',pending.time||'',now);
 }
 const field=cleaned.replace(/^(?:(?:измени|поменяй|исправь)\s+(?:дату|время)(?:\s+на)?|(?:дата|время)\s*:)(?:\s+|$)/iu,'').trim();
 const parts=parseParts(field,now,true);
 if(parts.error)return {status:'clarify',kind:'reminder',title:pending.title,date:pending.date||'',time:pending.time||'',needsCorrection:true,message:parts.error};
 let title=pending.title;
 if(!title&&parts.rest){
  // A bounded infinitive or explicit "про ..." answer, not an arbitrary command.
  const explicit=/^(?:про|о том что|о том, что)\s+(.+)$/iu.exec(parts.rest);
  const action=/^(?:позвонить|купить|забрать|отправить|проверить|оплатить|встретить|встретиться|сделать|записаться|заполнить|забронировать|посетить|сходить|принять|выпить|подготовить|поговорить|прочитать|завершить|покормить|вынести|помыть)(?:\s+.+)?$/iu.test(parts.rest);
  if(!explicit&&!action)return null;
  title=explicit?explicit[1]:parts.rest;
 }else if(parts.rest||!parts.recognized){
  if(field!==value)return {status:'clarify',kind:'reminder',title:pending.title,date:pending.date||'',time:pending.time||'',needsCorrection:true,message:'Уточни новую дату или время.'};
  return null;
 }
 return build(title,parts.date||pending.date||'',parts.time||pending.time||'',now);
}
if(typeof module!=='undefined'&&module.exports)module.exports={parseParts,fromPhrase,followup};
if(typeof window!=='undefined')window.SEYVEO_REMINDER_NL=Object.freeze({parseParts,fromPhrase,followup});
})();