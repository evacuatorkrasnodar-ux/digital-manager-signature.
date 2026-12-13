/* SEYVEO · local notebook command parser, no external AI or automatic saving. */
(function(){
'use strict';
function parseNoteInstruction(input){
 const phrase=String(input||'').trim();
 if(!phrase)return null;
 let body=phrase.replace(/^(?:сэйви|сейви|сэй|сей|seyveo|сейвео|севео|сейво)\s*[,!:.]?\s*/i,'')
  .replace(/^пожалуйста[,\s]*/i,'').trim();
 const boundary='(?=\\s|$|[,:.!?—–-])';
 const cmds=[
  new RegExp('^(?:запомни|запомните)\\s+(?:(?:эту|мою|важную)\\s+)?(?:мысль|идею|заметку)'+boundary+'\\s*[:.,!?—–-]?\\s*','i'),
  new RegExp('^(?:запиши|сохрани|добавь)\\s+(?:это\\s+)?(?:в\\s+)?(?:мой\\s+)?(?:блокнот|заметки)'+boundary+'\\s*[:.,!?—–-]?\\s*','i'),
  new RegExp('^(?:запиши|сохрани)\\s+(?:(?:эту|мою|важную)\\s+)?(?:мысль|идею|заметку)'+boundary+'\\s*[:.,!?—–-]?\\s*','i'),
  new RegExp('^(?:запомни|запомните)'+boundary+'\\s*[:.,!?—–-]?\\s*','i')
 ];
 let matched=false;
 for(const re of cmds){
  const part=body.match(re);
  if(part){body=body.slice(part[0].length);matched=true;break}
 }
 if(!matched)return null;
 body=body.replace(/^(?:что|о\s+том,\s*что)\s+/i,'').replace(/^[,:.!?\s—–-]+/,'').trim();
 if(!body)return{status:'clarify',message:'Какую мысль сохранить? Скажи, например: «Запомни мысль: открыть новую студию». Ничего пока не записано.'};
 if(body.length>2500)return {status:'clarify',message:'Запись длиннее 2500 символов. Открой блокнот, чтобы сохранить её полностью.'};
 return{status:'ready',text:body};
}
/* Date suggestion from explicit wording only. This does NOT create an event. */
function dateHintFromNote(input,now=new Date()){
 const phrase=String(input||'').toLowerCase().slice(0,2500);
 const weekdays={понедельник:1,вторник:2,среду:3,четверг:4,пятницу:5,субботу:6,воскресенье:0};
 const rel=phrase.match(/(?:^|[\s,;:.!?])(?:на\s+)?(сегодня|завтра|послезавтра)(?=\s|[,.!?:;]|$)/i);
 const week=phrase.match(/(?:^|[\s,;:.!?])(?:в|во|на)\s+(понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=\s|[,.!?:;]|$)/i);
 if(!rel&&!week)return null;
 if(ambiguousSchedule(phrase))return null;
 const offset=rel?(rel[1]==='сегодня'?0:rel[1]==='завтра'?1:2):(weekdays[week[1]]-now.getDay()+7)%7||7;
 const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset);
 const pad=n=>String(n).padStart(2,'0');
 return {date:date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate()),
  label:rel?rel[1]:week[1]};
}
/* Safe local suggestions: an explicit single action, or a small action plan.
   Nothing is stored or sent elsewhere until the person reviews and confirms. */
const ACTION_WORDS='позвонить|позвони|позвоню|созвониться|встретиться|встреча|встречу|встречаемся|подготовить|отправить|купить|забрать|оплатить|написать|записаться|обсудить|проверить|сделать|заказать|напомнить|согласовать|поговорить';
const ACTION=new RegExp('(?:^|[\\s,(])(?:'+ACTION_WORDS+')(?=\\s|[,.!?;:]|$)','i');
const MEETING=/(?:^|[\s,(])(?:встретиться|встреча|встречу|встречаемся)(?=\s|[,.!?;:]|$)/i;
function actionClauses(input){
 const raw=String(input||'').trim();
 if(!raw||raw.length>8000)return [];
 // Commas only divide a note when a new actionable verb follows them.
 const re=new RegExp(',\\s*(?=(?:'+ACTION_WORDS+')(?:\\s|[,.!?;:]|$))','i');
 return raw.split(/[\n;]|[.!?](?=\s|$)/).flatMap(part=>part.split(re))
  .map(value=>value.replace(/^\s*[-•\d.)]+\s*/,'').trim())
  .filter(Boolean).slice(0,30);
}
// Do not extract plans from negated, hypothetical or conflicting instructions.
function ambiguousSchedule(phrase){
 const text=String(phrase||'').toLowerCase();
 const dates=[...text.matchAll(/(?:^|[\s,;])(?:на\s+|в\s+|во\s+)?(сегодня|завтра|послезавтра|понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье|\d{1,2}[./-]\d{1,2}(?:[./-]\d{4})?)(?=$|[\s,.!?;:])/giu)];
 return dates.length>1||/(?:^|[\s,;])(?:следующ[а-яё]*|прошл[а-яё]*|через|кажд[а-яё]*)(?=$|[\s,.!?;:])/iu.test(text);
}
function blockedAction(text){
 return /(?:^|[\s,(])(?:не|нельзя|никогда|если|возможно|может быть|отменить|отменил[аи]?|передумал[аи]?)(?=$|[\s,.!?;:])/iu.test(text);
}
function clockHint(phrase){
 const matches=[...phrase.matchAll(/(?:^|\s)в\s+(\d{1,2}):(\d{2})(?=$|[\s,.!?;])/giu)];
 if(matches.length>1)return null;
 if(!matches.length)return '';
 const [,h,m]=matches[0];
 return Number(h)>23||Number(m)>59?null:String(Number(h)).padStart(2,'0')+':'+m;
}
function actionHintFromNote(input,now=new Date()){
 const candidates=actionClauses(input).filter(text=>ACTION.test(text));
 if(candidates.length!==1)return null;
 const phrase=candidates[0];
 if(phrase.length>140||blockedAction(phrase)||ambiguousSchedule(phrase))return null;
 const event=MEETING.test(phrase);
 const hint=dateHintFromNote(phrase,now);
 // For precise clock times use the existing Calendar's editable review form.
 const time=clockHint(phrase);
 if(time===null||time&&!hint)return null;
 return{
  type:event?'event':'task',
  title:phrase.slice(0,140),
  ...(hint?{date:hint.date,dateLabel:hint.label}:{}),
  ...(hint&&time?{time}:{}),
 };
}
/* A single plan of 2–5 clear tasks. Mixed meeting/task notes are left for
   individual review; never quietly convert a meeting into a to-do. */
function taskPlanFromNote(input,now=new Date()){
 const candidates=actionClauses(input).filter(text=>ACTION.test(text));
 if(candidates.length<2||candidates.length>5||candidates.some(text=>MEETING.test(text)||blockedAction(text)||ambiguousSchedule(text)||text.length>140))return null;
 const seen=new Set(),items=[];
 for(const phrase of candidates){
  const hint=dateHintFromNote(phrase,now);
  const title=phrase.slice(0,140).trim();
  const due=hint?.date||'',time=clockHint(phrase);
  if(time===null||time&&!due)return null;
  const key=title.toLocaleLowerCase('ru-RU').replace(/\s+/g,' ')+'|'+due+'|'+time;
  if(seen.has(key))continue;
  seen.add(key);
  items.push({title,due,...(time?{time}:{})});
 }
 return items.length>=2?{items}:null;
}
window.SEYVEO_NOTE_TASK_PLAN=taskPlanFromNote;
window.SEYVEO_NOTE_ACTION_HINT=actionHintFromNote;
window.SEYVEO_NOTE_SCHEDULE_HINT=dateHintFromNote;
window.SEYVEO_NOTE_NL=parseNoteInstruction;
})();