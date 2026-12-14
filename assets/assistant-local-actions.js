/* SEYVEO · Direct local actions.
 * A clear explicit request is authorization for a REVERSIBLE on-device write.
 * The actual Tasks, Calendar and Notebook handlers remain the only writers.
 * External actions (payment, taxi, messages, services) are NOT dispatched here. */
(function(){
'use strict';
function execute(kind,draft){
 if(draft.status!=='ready')return {kind,status:'clarify',message:draft.message||'Уточните поручение.'};
 if(kind==='task'){
  const detail={createdBy:'sayvi',items:[{title:draft.title,due:draft.date||'',time:draft.time||''}]};
  window.dispatchEvent(new CustomEvent('seyveo:tasks-plan-batch',{detail}));
  const result=detail.result||{status:'error',message:'Раздел дел пока недоступен.'};
  if(result.status==='saved')return {kind,status:'saved',
   message:'Готово! Добавила в Дела: «'+draft.title+'»'+(draft.date?' · '+draft.date:'')+(draft.time?' в '+draft.time:'')+'.'+
   (draft.date?' Это срок в списке дел, не фоновый будильник.':'')};
  if(result.status==='already')return {kind,status:'already',message:'Это дело уже записано. Дубликат не создаю.'};
  return {kind,status:result.status||'error',message:result.message||'Не удалось добавить дело.'};
 }
 if(kind==='calendar'){
  const detail={status:'ready',title:draft.title,date:draft.date,time:draft.time||'',remindAtStart:draft.remindAtStart===true};
  window.dispatchEvent(new CustomEvent('seyveo:calendar-save-from-ask',{detail}));
  const result=detail.result||{status:'error',message:'Календарь пока недоступен.'};
  if(result.status==='saved')return {kind,status:'saved',message:draft.remindAtStart===true
   ?'Готово! Напоминание «'+draft.title+'» на '+draft.date+' в '+draft.time+' записано. Оно появится, если SEYVEO открыт.'
   :'Готово! Записала в календарь: «'+draft.title+'» · '+draft.date+(draft.time?' в '+draft.time:'')+'.'};
  if(result.status==='already')return {kind,status:'already',message:draft.remindAtStart===true?'Это напоминание уже есть в календаре.':'Это событие уже есть в календаре. Повторно не записываю.'};
  return {kind,status:result.status||'error',message:result.message||'Не удалось записать событие.'};
 }
 if(kind==='note'){
  const api=window.SEYVEO_NOTES_API;
  if(typeof api?.getNotes!=='function'||typeof api?.putNotes!=='function')
   return {kind,status:'error',message:'Блокнот сейчас недоступен.'};
  const value=String(draft.text||'').trim();
  if(!value||value.length>2500)return {kind,status:'clarify',message:'Что именно нужно запомнить?'};
  const old=api.getNotes();
  if(old[0]?.text===value && Date.now()-Number(old[0]?.createdAt||0)<60000)
   return {kind,status:'already',message:'Эта мысль уже записана в Блокнот.'};
  if(old.length>=100)return {kind,status:'full',message:'В Блокноте уже 100 записей. Освободи место, чтобы сохранить новую мысль. Старые записи не удалены.'};
  const record={id:String(Date.now())+'-'+Math.random().toString(36).slice(2),text:value,createdAt:Date.now()};
  if(!api.putNotes([record,...old]))return {kind,status:'error',message:'Не удалось сохранить запись. Проверьте память устройства.'};
  return {kind,status:'saved',message:'Готово! Записала в Блокнот.'};
 }
 return null;
}
/* Stable tool contract: a future AI may return a structured plan
 * {kind:'task'|'calendar'|'note', draft:{status:'ready', ...}}.
 * All writes still go through the SAME local validators/stores; the AI
 * never writes the browser data directly. External operations are excluded. */
function executePlan(plan){
 if(!plan||typeof plan!=='object'||Array.isArray(plan)||
    !['task','calendar','note'].includes(plan.kind))
  return {status:'unsupported',message:'Это действие пока не подключено.'};
 const {kind,draft}=plan;
 if(!draft||typeof draft!=='object'||draft.status!=='ready')
  return {kind,status:'invalid',message:'Недостаточно данных для выполнения.'};
 if(kind==='note'){
  if(typeof draft.text!=='string'||!draft.text.trim()||draft.text.length>2500)
   return {kind,status:'invalid',message:'Уточни, что сохранить в Блокнот.'};
 }else{
  if(typeof draft.title!=='string'||!draft.title.trim()||draft.title.length>140)
   return {kind,status:'invalid',message:'Уточни название поручения.'};
  if(typeof draft.date!=='string'||(draft.date&&!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)))
   return {kind,status:'invalid',message:'Уточни дату поручения.'};
  if(kind==='task'&&draft.time!==undefined&&(typeof draft.time!=='string'||(draft.time&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)||!draft.date))))
   return {kind,status:'invalid',message:'Уточни дату и время дела.'};
  if(kind==='calendar'&&(
   !draft.date||typeof draft.time!=='string'||
   draft.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(draft.time)
  ))return {kind,status:'invalid',message:'Уточни день и время события.'};
 }
 return execute(kind,draft);
}
/* Short-lived unfinished conversational intent. The same typed and voice
 * entry point uses this. Session-only memory; no second calendar store. */
// Unfinished reminder data stays in RAM; discard legacy session drafts.
let pendingReminder=null;
try{sessionStorage.removeItem('seyveo-pending-reminder-v1')}catch{}
function rememberReminder(value){
 pendingReminder=value?{title:value.title,date:value.date||'',time:value.time||'',ready:value.status==='ready',needsCorrection:value.needsCorrection===true,at:Date.now(),route:window.location?.hash||''}:null;
}
function saveReminder(response){
 const due=new Date(response.date+'T'+response.time+':00');
 if(!response.title||!response.date||!response.time||!Number.isFinite(due.getTime())||due.getTime()<=Date.now()){
  return {kind:'reminder',status:'clarify',message:'Это время уже прошло или указано неверно. Назови другое время.'};
 }
 return executePlan({kind:'calendar',draft:{status:'ready',title:response.title,date:response.date,time:response.time,remindAtStart:true}});
}
// V34: distinguish explicit consent from conversational acknowledgement.
function dialogueReply(raw){
 const q=cleanFollowup(raw).toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[,!\s]+/gu,' ').trim();
 if(/^(?:да|да да|да конечно|да все верно|да верно|да правильно|да подтверждаю|да сохрани|да сохраняй|да записывай|да запиши|подтверждаю|сохрани|сохраняй|записывай|запиши|все верно|верно|правильно)$/u.test(q))return 'confirm';
 if(/^(?:нет|нет нет|ой нет|ну нет|нет спасибо|нет не надо|нет не записывай|не надо|не записывай|отмена|отмени|забудь|стоп|передумал(?:а)?|оставь как есть|оставь как было)$/u.test(q))return 'cancel';
 if(/^(?:ага|угу|ок|окей|понятно|понял(?:а)?|хорошо|ладно|ясно|спасибо)$/u.test(q))return 'ack';
 return null;
}
function dialogueCorrection(raw){
 return cleanFollowup(raw).replace(/^(?:ой|ну)[,\s]+(?=нет(?:[,\s]|$))/iu,'');
}
function followReminder(phrase){
 const p=pendingReminder,grammar=window.SEYVEO_REMINDER_NL;
 if(!p||!grammar)return null;
 if(Date.now()-p.at>120000||p.route!==(window.location?.hash||'')){rememberReminder(null);return null;}
 const text=dialogueCorrection(phrase),answer=dialogueReply(text);
 if(window.SEYVEO_DISCREET_MODE===true){rememberReminder(null);return {kind:'reminder',status:'unavailable',message:'Открой личные планы.'};}
 if(answer==='cancel'){rememberReminder(null);return {kind:'reminder',status:'cancelled',message:'Хорошо, напоминание не создаю.'};}
 if(answer==='ack')return {kind:'reminder',status:'clarify',message:p.ready&&!p.needsCorrection?'Скажи «да», если нужно сохранить напоминание.':!p.title?'О чём напомнить?':!p.date?'На какой день?':'Уточни дату или время.'};
 if(answer==='confirm'){
  if(p.needsCorrection)return {kind:'reminder',status:'clarify',message:'Сначала уточни правильную дату или время.'};
  if(!p.ready)return {kind:'reminder',status:'clarify',message:!p.title?'О чём тебе напомнить?':!p.date?'На какой день?':'Во сколько напомнить?'};
  rememberReminder(null);
  const out=saveReminder(p);
  if(out.status==='clarify')rememberReminder({...p,status:'clarify'});
  return out;
 }
 const response=grammar.followup(text,p);
 if(!response){rememberReminder(null);return null;}
 if(response.status==='cancelled'){rememberReminder(null);return response;}
 rememberReminder(response);
 if(response.status==='ready')return {kind:'reminder',status:'clarify',message:'Напомнить «'+response.title+'» на '+response.date+' в '+response.time+'? Скажи «да» или уточни дату и время.'};
 return response;
}
function processReminder(phrase){
 const grammar=window.SEYVEO_REMINDER_NL;
 if(!grammar)return null;
 const response=grammar.fromPhrase(phrase);
 if(!response)return null;
 if(window.SEYVEO_DISCREET_MODE===true){rememberReminder(null);clearPendingLocal();return {kind:'reminder',status:'unavailable',message:'Открой личные планы.'};}
 clearPendingLocal();
 if(response.status==='clarify'){rememberReminder(response);return response;}
 if(response.status==='ready'){rememberReminder(null);return saveReminder(response);}
 return response;
}
/* Explicit spoken or typed water entries; never infer consumption from a question. */
function careWater(raw){
 if(typeof raw!=='string'||raw.length>200)return null;
 const phrase=raw.toLowerCase().replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,!.:\s]+/i,'').replace(/^пожалуйста\s*,?\s*/,'').replace(/[.!]+$/,'').trim();
 const m=phrase.match(/^(?:(?:я\s+)?выпил(?:а)?\s+|(?:запиши|добавь|отметь)\s+(?:мне\s+)?)(?:(\d{1,4})\s*(?:мл|миллилитр(?:а|ов)?)\s*воды|(?:один\s+)?стакан\s+воды)$/i);
 if(!m)return null;
 const ml=m[1]?Number(m[1]):250;
 if(ml<1||ml>6000)return {kind:'care-water',status:'clarify',message:'Уточните выпитый объем в миллилитрах.'};
 let api=window.SEYVEO_CARE_QUICK;
 if(!api)try{if(window.parent!==window&&window.parent.location.origin===window.location.origin)api=window.parent.SEYVEO_CARE_QUICK;}catch{}
 if(!api)return {kind:'care-water',status:'error',message:'Откройте Сэйви из основного приложения, чтобы записать воду в Заботу.'};
 return api.addWater(ml);
}
/* Record self-reported sleep only for explicit first-person or logging phrases. */
function careSleep(raw){
 if(typeof raw!=='string'||raw.length>200)return null;
 const phrase=raw.toLowerCase().replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,!.:\s]+/i,'').replace(/^пожалуйста\s*,?\s*/,'').replace(/[.!]+$/,'').trim();
 const m=phrase.match(/^(?:(?:я\s+)?(?:спал(?:а)?|поспал(?:а)?)\s+|(?:запиши|отметь)\s+(?:сон\s+)?)([0-9]{1,2}(?:[.,]5)?|один|одну|два|две|три|четыре|пять|шесть|семь|восемь|девять|десять|одиннадцать|двенадцать)\s*(?:час(?:а|ов)?|ч)(?:\s+сна)?$/i);
 if(!m)return null;
 const words={один:1,одну:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10,одиннадцать:11,двенадцать:12};
 const hours=words[m[1]]??Number(m[1].replace(',','.'));
 if(hours<.5||hours>24)return {kind:'care-sleep',status:'clarify',message:'Уточните фактическое количество часов сна.'};
 let api=window.SEYVEO_CARE_QUICK;
 if(!api)try{if(window.parent!==window&&window.parent.location.origin===window.location.origin)api=window.parent.SEYVEO_CARE_QUICK;}catch{}
 if(!api?.recordSleep)return {kind:'care-sleep',status:'error',message:'Откройте Сэйви из основного приложения, чтобы записать сон в Заботу.'};
 return api.recordSleep(hours);
}
// Keep only an unfinished, explicit local request; never reinterpret an old
// completed action or a bare "yes" as a new write. This memory lives in this page.
let pendingLocal=null;
const clearPendingLocal=()=>{pendingLocal=null;};
function cleanFollowup(raw){
 return String(raw||'').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,!.:\s]+/iu,'')
 .replace(/[.!?]+$/u,'').trim();
}
// Explicit multi-turn creation. Nothing is written before the final confirmation.
function beginCreation(raw){
 const q=cleanFollowup(raw).toLocaleLowerCase('ru-RU').replace(/\s+/gu,' ').replace(/^пожалуйста[,\s]+/u,'').replace(/[,\s]+пожалуйста$/u,'');
 const m=q.match(/^(?:(?:создай|добавь|запиши|запланируй|назначь|поставь)(?: мне)?|давай (?:создадим|добавим|запишем|запланируем|назначим)|(?:мне )?нужно (?:создать|добавить|записать|запланировать|назначить)) (?:новое |новую )?(дело|задачу|встречу|событие)$/u);
 if(!m)return null;
 if(window.SEYVEO_DISCREET_MODE===true)return {status:'unavailable',message:'Открой личные планы в разделе «Мои дела».'};
 rememberReminder(null);
 window.SEYVEO_COMMAND?.clearConversation?.();
 const kind=/^(дело|задачу)$/u.test(m[1])?'task':'calendar';
 pendingLocal={kind,creation:true,title:'',date:'',time:'',stage:'title',route:window.location?.hash||'',at:Date.now()};
 return {kind,status:'clarify',message:kind==='task'?'Что нужно сделать?':'Как назвать встречу или событие?'};
}
function followCreation(p,text){
 const reply=message=>({kind:p.kind,status:'clarify',message});
 const keep=(patch,message)=>{pendingLocal={...p,...patch,at:Date.now()};return reply(message)};
 const ready=(patch={})=>{
  const d={...p,...patch};
  const label=d.date?d.date.split('-').reverse().join('.'):'без срока';
  return keep({...patch,needsCorrection:false,stage:'confirm'},'Записать «'+d.title+'» '+label+(d.time?' в '+d.time:'')+(d.date&&!d.time?' без указанного времени':'')+'? Скажи «да» или уточни название, дату и время.');
 };
 if(window.SEYVEO_DISCREET_MODE===true){clearPendingLocal();return {kind:p.kind,status:'unavailable',message:'Открой личные планы.'};}
 const answer=dialogueReply(text);
 if(answer==='cancel'){clearPendingLocal();return {kind:p.kind,status:'cancelled',message:'Хорошо, ничего не записываю.'};}
 if(answer==='ack')return reply(p.awaitingTitle||p.stage==='title'?'Назови поручение, пожалуйста.':p.stage==='confirm'&&!p.needsCorrection?'Скажи «да», если всё верно и нужно сохранить.':p.stage==='time'?'Во сколько? Можно сказать «без времени».':'Уточни дату или время.');
 const yes=answer==='confirm';
 if(yes&&p.awaitingTitle)return reply('Сначала назови новое название.');
 if(yes&&p.stage==='confirm'&&p.needsCorrection)return reply('Сначала уточни правильную дату и время.');
 if(yes&&p.stage==='confirm'){
  if(p.date){const local=new Date(p.date+'T'+(p.time||'23:59')+':00');if(!Number.isFinite(local.getTime())||local.getTime()<=Date.now()){return keep({date:'',time:'',stage:'date'},'Эта дата или время уже прошли. На какой день записать?')}}
  clearPendingLocal();
  return executePlan({kind:p.kind,draft:{status:'ready',title:p.title,date:p.date,time:p.time,remindAtStart:false}});
 }
 if(yes)return reply(p.stage==='title'?'Сначала назови поручение.':p.stage==='date'?'Сначала назови дату.':'Укажи время или скажи «без времени».');
 // Explicit field corrections belong to the current creation, not another action.
 const correction=text.replace(/^(?:(?:нет[,\s]+|лучше[,\s]+|тогда[,\s]+|давай[,\s]+)){1,4}/iu,'').trim();
 const rename=correction.match(/^(?:(?:измени|поменяй|исправь)\s+название|переименуй(?:\s+(?:встречу|событие|дело|задачу))?|назови(?:\s+(?:встречу|событие|дело|задачу))?|новое название)(?:\s*:\s*|\s+(?:на\s+|в\s+)?|$)(.*)$/iu);
 if(rename&&p.title){
  const title=rename[1].trim().replace(/^[«"]|[»"]$/gu,'').trim();
  if(!title||title.length>140)return keep({awaitingTitle:true},'Как теперь назвать поручение?');
  if(p.stage==='confirm'&&!p.needsCorrection)return ready({title,awaitingTitle:false});
  return keep({title,awaitingTitle:false},p.needsCorrection||p.stage==='date'?'Название изменено. Уточни дату и время.':'Название изменено. Во сколько? Можно сказать «без времени».');
 }
 if(p.awaitingTitle){
  if(yes)return reply('Сначала назови новое название.');
  if(/^(?:включи|выключи|открой|покажи|создай|добавь|запиши|напомни|перенеси|расскажи|объясни|почему|зачем|как|сколько|где|когда|привет|спасибо)(?:\s|$)/iu.test(text)||window.SEYVEO_COMMAND?.understand?.(text)){clearPendingLocal();return null;}
  const title=text.trim().replace(/^[«"]|[»"]$/gu,'').trim();
  if(!title||title.length>140)return reply('Назови новое название, пожалуйста.');
  if(p.stage==='confirm'&&!p.needsCorrection)return ready({title,awaitingTitle:false});
  return keep({title,awaitingTitle:false},p.needsCorrection||p.stage==='date'?'Название изменено. Уточни дату и время.':'Название изменено. Во сколько? Можно сказать «без времени».');
 }
 // An explicit new command or question abandons this draft.
 if(window.SEYVEO_COMMAND?.understand?.(text)||/^(?:включи|выключи|открой|покажи|создай|добавь|запиши|напомни|перенеси|расскажи|объясни|почему|зачем|как|сколько|где|когда|привет|спасибо)(?:\s|$)/iu.test(text)){clearPendingLocal();return null;}
 if(p.stage==='title'){
  // Accept a bounded title, not a generic yes, date or command.
  const title=text.replace(/^(?:название|дело|встреча)\s*:\s*/iu,'').trim();
  const parts=window.SEYVEO_REMINDER_NL?.parseParts?.(title,new Date(),true);
  if(!title||title.length>140||parts?.recognized&&!parts.rest)return reply('Назови само поручение, пожалуйста.');
  if(parts?.error)return reply(parts.error);
  const name=parts?.rest||title;
  if(parts?.date&&parts?.time)return ready({title:name,date:parts.date,time:parts.time});
  if(parts?.date)return keep({title:name,date:parts.date,stage:'time'},'Во сколько? Можно сказать «без времени».');
  return keep({title:name,time:parts?.time||'',stage:'date'},p.kind==='task'?'На какой день? Можно сказать «без срока».':'На какой день назначить встречу?');
 }
 const value=text.replace(/^(?:(?:нет[,\s]+|лучше[,\s]+|тогда[,\s]+|давай[,\s]+|всё-таки[,\s]+|все-таки[,\s]+)){1,4}/iu,'').trim().replace(/^(?:(?:измени|поменяй|исправь)\s+(?:дату|время)(?:\s+на)?|(?:дата|время)\s*:)(?:\s+|$)/iu,'').trim();
 if(p.kind==='task'&&/^(?:без срока|без даты)$/iu.test(value))return ready({date:'',time:''});
 if(p.date&&/^(?:без времени|весь день)$/iu.test(value))return ready({time:''});
 const parts=window.SEYVEO_REMINDER_NL?.parseParts?.(value,new Date(),true);
 if(parts?.error)return keep({needsCorrection:true},parts.error);
 if(!parts?.recognized||parts.rest){
  // An explicit correction must not leave the old date confirmable.
  if(p.stage==='confirm'&&value!==text)return keep({needsCorrection:true},'Уточни новую дату или время, пожалуйста.');
  clearPendingLocal();return null;
 }
 const date=parts.date||p.date,time=parts.time||p.time;
 if(!date)return keep({time,stage:'date'},'На какой день записать?');
 const local=new Date(date+'T'+(time||'23:59')+':00');
 const pad=n=>String(n).padStart(2,'0');
 if(!Number.isFinite(local.getTime())||[local.getFullYear(),pad(local.getMonth()+1),pad(local.getDate())].join('-')!==date||(time&&pad(local.getHours())+':'+pad(local.getMinutes())!==time)||local.getTime()<=Date.now())return keep({date:'',time:'',stage:'date'},'Уточни будущую дату и время.');
 if(!time&&p.stage!=='confirm')return keep({date,time:'',stage:'time'},'Во сколько? Можно сказать «без времени».');
 return ready({date,time});
}

function followPendingLocal(raw){
 const reminder=followReminder(raw);if(reminder)return reminder;
 const previous=pendingLocal;
 if(!previous)return null;
 if(Date.now()-previous.at>120000||previous.route!==(window.location?.hash||'')){clearPendingLocal();return null;}
 const text=dialogueCorrection(raw),answer=dialogueReply(text);
 if(window.SEYVEO_DISCREET_MODE===true){clearPendingLocal();return {kind:previous.kind,status:'unavailable',message:'Открой личные планы.'};}
 if(previous.creation)return followCreation(previous,text);
 if(answer==='cancel'){
  clearPendingLocal();return {kind:previous.kind,status:'cancelled',message:'Хорошо, ничего не записываю.'};
 }
 if(answer==='ack')return {kind:previous.kind,status:'clarify',message:previous.draft&&!previous.needsCorrection?'Скажи «да», если нужно сохранить.':'Уточни дату и время.'};
 if(answer==='confirm'){
  if(!previous.draft||previous.needsCorrection)return {kind:previous.kind,status:'clarify',message:'Сначала уточни дату и время, пожалуйста.'};
  clearPendingLocal();return executePlan({kind:previous.kind,draft:previous.draft});
 }
 const value=text.replace(/^(?:нет[,\s]+|лучше\s+|давай\s+|тогда\s+)/iu,'').trim();
 const grammar=window.SEYVEO_REMINDER_NL;
 const parts=grammar?.parseParts?.(value,new Date(),true);
 if(!parts?.recognized||parts.rest){clearPendingLocal();return null;}
 if(parts.error){pendingLocal={...previous,needsCorrection:true};return {kind:previous.kind,status:'clarify',message:parts.error};}
 if(!parts.date&&!previous.draft?.date){pendingLocal={...previous,partialTime:parts.time||previous.partialTime||'',at:Date.now()};return {kind:previous.kind,status:'clarify',message:'На какой день? Например, завтра.'};}
 const date=parts.date||previous.draft.date;
 const time=parts.time||previous.draft?.time||previous.partialTime||'';
 const parser=previous.kind==='calendar'?window.SEYVEO_CALENDAR_NL:window.SEYVEO_TASK_NL;
 const [y,m,d]=date.split('-');
 let plan;
 if(previous.draft){
  // Validate a corrected draft through the original grammar; preserve its title.
  const local=new Date(date+'T'+(time||'12:00')+':00');
  if(!Number.isFinite(local.getTime())||local.getFullYear()!==+y||local.getMonth()+1!==+m||local.getDate()!==+d||
    (time&&(local.getHours()!==+time.slice(0,2)||local.getMinutes()!==+time.slice(3)))){pendingLocal={...previous,needsCorrection:true};return {kind:previous.kind,status:'clarify',message:'Такого местного времени нет. Назови другое.'};}
  plan={...previous.draft,date,time};
 }else{
  const suffix=' на '+d+'.'+m+'.'+y+(time?' в '+time:'');
  plan=parser?.(previous.phrase+suffix);
 }
 if(plan?.status!=='ready'){pendingLocal={...previous,needsCorrection:true};return {kind:previous.kind,status:'clarify',message:plan?.message||'Уточни дату и время.'};}
 pendingLocal={...previous,draft:plan,needsCorrection:false,at:Date.now()};
 return {kind:previous.kind,status:'clarify',message:'Записать «'+plan.title+'» на '+plan.date+(plan.time?' в '+plan.time:'')+'? Скажи «да» или уточни дату и время.'};
}
function rememberLocalClarification(kind,phrase,plan){
 if(plan?.status!=='clarify'||!['task','calendar'].includes(kind))return;
 // Only a missing-date question is safe to resume by appending a date.
 if(!/^(?:Уточните дату\.|На какой день запланировать)/iu.test(plan.message||''))return;
 rememberReminder(null);
 pendingLocal={kind,phrase,draft:null,route:window.location?.hash||'',at:Date.now()};
}
function handle(raw){
 const continuation=followPendingLocal(raw);if(continuation)return continuation;
 const creation=beginCreation(raw);if(creation)return creation;
 const water=careWater(raw);if(water)return water;
 const sleep=careSleep(raw);if(sleep)return sleep;
 const phrase=typeof raw==='string'?raw.trim():'';
 if(!phrase)return null;
 // Explicit notebook instructions keep their content even when it mentions a task or meeting.
 const notePlan=window.SEYVEO_NOTE_NL?.(phrase);
 if(notePlan){rememberReminder(null);return execute('note',notePlan);}
 const reminder=processReminder(phrase);
 if(reminder)return reminder;
 const sequence=[
  ['task',window.SEYVEO_TASK_NL],
  ['calendar',window.SEYVEO_CALENDAR_NL]
 ];
 for(const [kind,parser] of sequence){
  const plan=typeof parser==='function'?parser(phrase):null;
  if(plan){rememberLocalClarification(kind,phrase,plan);return execute(kind,plan);}
 }
 return null;
}

function previewAction(raw){
 if(typeof raw!=='string'||raw.length>700)return null;
 const phrase=raw.trim().replace(/\s+/g,' ').replace(/^(?:сэйва|сейва)(?=[,!.:\s])/i,'Сэйви');
 const normalized=phrase.replace(/^(?:(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,!.:\s]+)?(?:пожалуйста\s+)?(?:создай|сделай|добавь|поставь|запиши)\s+(?:мне\s+)?напоминание(?=\s|$)/i,'Напомни мне');
 const reminder=window.SEYVEO_REMINDER_NL?.fromPhrase(normalized);
 if(reminder?.status==='ready')return{kind:'calendar',source:'reminder',draft:{title:reminder.title,date:reminder.date,time:reminder.time,remindAtStart:true}};
 const task=window.SEYVEO_TASK_NL?.(phrase);
 if(task?.status==='ready')return{kind:'task',source:'task',draft:{title:task.title,date:task.date||'',time:task.time||''}};
 const event=window.SEYVEO_CALENDAR_NL?.(phrase);
 if(event?.status==='ready')return{kind:'calendar',source:'event',draft:{title:event.title.trim().replace(/\s+/g,' '),date:event.date,time:event.time||'',remindAtStart:false}};
 return null;
}
window.SEYVEO_LOCAL_ACTIONS=Object.freeze({handle,executePlan,previewAction,clearPendingReminder:()=>{rememberReminder(null);clearPendingLocal()},followPendingLocal,clearPendingLocal,beginCreation,dialogueReply});

if(typeof module!=='undefined'&&module.exports)module.exports={handle,execute,executePlan};
})();

/* Visible local execution: one user intent, real editor inputs, owner save,
 * read-back verification. Never announce success before the original store
 * confirms it. No synthetic background notification. */
(function(){
'use strict';
const HANDOFF='seyveo-live-action-handoff-v1',PENDING='seyveo-live-action-pending-v2',RECEIPT='seyveo-live-action-receipt-v1',PREF='seyveo-live-action-show-v1',TASKS='seyveo-personal-tasks-v1',CAL='seyveo-calendar-events-v1';
const $=id=>document.getElementById(id);
const delay=ms=>new Promise(done=>window.setTimeout(done,ms));
const validTime=v=>/^([01]\d|2[0-3]):[0-5]\d$/.test(String(v||''));
function validDate(v){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(v||'')))return false;
 const d=new Date(v+'T12:00:00');
 return !Number.isNaN(d.getTime())&&d.getFullYear()===Number(v.slice(0,4))&&d.getMonth()+1===Number(v.slice(5,7))&&d.getDate()===Number(v.slice(8,10));
}
function rows(key){try{const x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x:[]}catch{return []}}
let job=null,progress=null,receipt=null;
const enabled=()=>{try{return localStorage.getItem(PREF)!=='off'}catch{return true}};
const setEnabled=on=>{try{localStorage.setItem(PREF,on?'on':'off')}catch{}window.dispatchEvent(new CustomEvent('seyveo:live-action-setting',{detail:{enabled:!!on}}));return !!on};
function receiptWrite(j){try{localStorage.setItem(RECEIPT,JSON.stringify({plan:j.plan,id:j.saved.id,already:!!j.already,at:Date.now()}))}catch{}}
function receiptRead(){try{const r=JSON.parse(localStorage.getItem(RECEIPT)||'null');return r&&Date.now()-r.at<86400000&&r.id&&r.plan?r:null}catch{return null}}
function receiptClear(){try{localStorage.removeItem(RECEIPT)}catch{}}

function queueRead(){try{
 const v=JSON.parse(localStorage.getItem(PENDING)||'null');
 if(v&&Date.now()-Number(v.at)>43200000){localStorage.removeItem(PENDING);return null}
 return v&&v.plan&&typeof v.at==='number'&&Date.now()-v.at>=0?v:null;
}catch{return null}}
function queueWrite(j){
 try{localStorage.setItem(PENDING,JSON.stringify({at:Date.now(),token:j.token,plan:j.plan}));return true}
 catch{return false}
}
function queueClear(j){
 try{const v=JSON.parse(localStorage.getItem(PENDING)||'null');
  if(!j||v?.token===j.token)localStorage.removeItem(PENDING);
 }catch{}
}
function setError(message){
 panel('Не удалось выполнить: '+String(message||'Ошибка сохранения'));
 if(progress){
  progress.querySelectorAll('button').forEach(b=>b.hidden=true);
  const item=progress;
  window.setTimeout(()=>{if(progress===item)clearPanel()},5000);
 }
}

function styles(){
 if($('svLiveStyles'))return;
 const el=document.createElement('style');el.id='svLiveStyles';el.textContent="\n#svLiveProgress{position:fixed;z-index:2147483000;left:50%;bottom:calc(100px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:min(375px,calc(100vw - 24px));box-sizing:border-box;display:flex;align-items:center;gap:10px;min-height:56px;padding:11px 12px;background:rgba(251,252,254,.98);border:1px solid rgba(76,108,146,.15);box-shadow:0 10px 34px rgba(19,34,53,.16);border-radius:17px;color:#252A32;font:500 13px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}\n#svLiveProgress .sv-la-mark{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;border-radius:50%;background:#EAF0FA;color:#5479AD;font-size:19px;animation:svLivePulse 1.2s ease-in-out infinite}\n#svLiveProgress span.sv-la-message{flex:1;min-width:0}\n#svLiveProgress .sv-la-controls{display:flex;align-items:center;gap:4px;flex:0 0 auto}\n#svLiveProgress button{min-height:40px;padding:7px 8px;border:0;border-radius:11px;background:#EDEFF3;color:#495361;font:550 11px -apple-system,system-ui,sans-serif;cursor:pointer}\n#svLiveProgress button:first-child{background:#E9F1FB;color:#38699A}\n@media(max-width:370px){#svLiveProgress{gap:6px!important;padding-inline:8px!important}#svLiveProgress .sv-la-mark{display:none!important}#svLiveProgress button{padding-inline:5px!important;font-size:10px!important}}\n#svLiveReceipt{position:fixed;z-index:2147483000;left:50%;bottom:calc(106px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);box-sizing:border-box;width:min(375px,calc(100vw - 24px));padding:15px 17px;border-radius:19px;border:1px solid rgba(76,108,146,.13);background:#FBFCFE;box-shadow:0 12px 36px rgba(19,34,53,.16);color:#20252D;font:450 14px/1.45 -apple-system,system-ui,sans-serif}\n#svLiveReceipt .sv-la-top{display:flex;justify-content:space-between;align-items:center;color:#4B76A6;font-size:12px;font-weight:600}\n#svLiveReceipt strong{display:block;font-weight:600;font-size:16px;margin:6px 0 2px}\n#svLiveReceipt p{margin:0 0 13px;color:#6B7380;font-size:12.5px}\n#svLiveReceipt button{border:0;border-radius:11px;padding:10px 16px;background:#EAF1FA;color:#366B9F;font:600 13px -apple-system,system-ui,sans-serif;min-height:40px}\n#svLiveReceipt .sv-la-x{padding:0 6px;background:transparent;color:#89919B;font-size:21px;min-height:30px}\n.sv-live-focus{outline:2px solid rgba(81,131,196,.60)!important;outline-offset:3px;border-radius:8px!important;transition:outline-color .2s}\n@keyframes svLivePulse{50%{opacity:.55;transform:scale(.91)}}\n:root[data-theme=dark] #svLiveProgress,:root[data-theme=dark] #svLiveReceipt{background:rgba(42,44,51,.98);color:#F4F5F7;border-color:rgba(255,255,255,.10)}\n:root[data-theme=dark] #svLiveProgress button{background:#444650;color:#F3F4F8}\n:root[data-theme=dark] #svLiveReceipt p{color:#B8BEC8}\n@media(prefers-reduced-motion:reduce){#svLiveProgress .sv-la-mark{animation:none}}\n";document.head.append(el);
}
function panel(text){
 styles();
 if(!progress){
  progress=document.createElement('div');progress.id='svLiveProgress';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');
  const mark=document.createElement('span');mark.className='sv-la-mark';mark.textContent='✧';
  const msg=document.createElement('span');msg.className='sv-la-message';
  const actions=document.createElement('span');actions.className='sv-la-controls';
  const finish=document.createElement('button');finish.type='button';finish.textContent='Завершить';finish.setAttribute('aria-label','Сохранить поручение сейчас');finish.addEventListener('click',finishNow);
  const stop=document.createElement('button');stop.type='button';stop.textContent='Отменить';stop.setAttribute('aria-label','Отменить несохранённое поручение');stop.addEventListener('click',cancel);
  actions.append(finish,stop);progress.append(mark,msg,actions);
 }
 const target=job?.dialog?.open?job.dialog:document.body;
 if(progress.parentNode!==target)target.append(progress);
 progress.querySelector('.sv-la-message').textContent=text;
 progress.querySelectorAll('.sv-la-controls button').forEach(b=>b.hidden=!job||!!job.committing);
}
function clearPanel(){progress?.remove();progress=null}
function cancel(){
 if(!job||job.committing)return;
 const j=job;job=null;j.cancelled=true;
 j.focused?.classList.remove('sv-live-focus');
 if(j.dialog?.open)j.dialog.close();
 queueClear(j);clearPanel();
 window.dispatchEvent(new CustomEvent('seyveo:live-action-cancelled',{detail:{kind:j.plan.kind}}));
}
function finishNow(){
 if(!job||job.committing)return;
 completeFast(job,{visible:true});
}
function check(j){if(j.cancelled||job!==j)throw new Error('Остановлено')}
async function pause(j,ms){await delay(ms);check(j)}
// The Tasks submit handler is asynchronous (attachment persistence happens
// before the write). requestSubmit() only dispatches submit; it does not wait
// for the record to reach storage. Poll the owner store and the editor state
// before reporting success or switching to the recovery writer.
async function awaitSaved(j,key,match){
 for(let attempt=0;attempt<40;attempt++){
  check(j);
  const record=rows(key).find(match);
  if(record&&!j.dialog?.open)return record;
  await delay(100);
 }
 return null;
}
function focus(j,node){
 j.focused?.classList.remove('sv-live-focus');
 j.focused=node;
 node?.classList.add('sv-live-focus');
}
function set(field,value){
 if(!field)throw new Error('Поле не найдено');
 field.value=value;
 field.dispatchEvent(new Event('input',{bubbles:true}));
 field.dispatchEvent(new Event('change',{bubbles:true}));
}
function dateText(v){
 if(!validDate(v))return 'Без срока';
 return new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(new Date(v+'T12:00:00'));
}
function verify(j){
 const d=j.plan.draft;
 if(!d||typeof d.title!=='string'||!d.title.trim()||d.title.length>140||
  (d.date&&!validDate(d.date))||(d.time&&(!validTime(d.time)||!d.date))||
  (j.plan.kind==='calendar'&&!validDate(d.date)))throw new Error('Уточни название, дату или время');
}
async function taskFlow(j){
 const d=j.plan.draft;
 panel('Сэйви открывает «Мои дела»');
 j.expectedHash='#tasks';
 if(window.SEYVEO_UNIFIED_TASKS?.openPersonal)window.SEYVEO_UNIFIED_TASKS.openPersonal();
 else location.hash='#tasks';
 await pause(j,430);
 const button=$('personalAddTasks');
 if(!button)throw new Error('Редактор дел недоступен');
 button.click();
 await pause(j,300);
 j.dialog=$('personalTaskDialog');
 if(!j.dialog?.open)throw new Error('Не удалось открыть новое дело');
 panel('Сэйви заполняет название');
 focus(j,$('personalTaskTitle'));set($('personalTaskTitle'),d.title);
 await pause(j,340);
 if(d.date){
  panel('Сэйви выбирает дату');
  focus(j,$('personalTaskDue'));set($('personalTaskDue'),d.date);
  await pause(j,430);
 }
 if(d.time){
  const time=$('personalTaskTime');
  if(!time)throw new Error('Поле времени не подключено');
  panel('Сэйви устанавливает время · '+d.time);
  focus(j,time.closest('.sv-task-time-row')||time);await pause(j,390);
  set(time,d.time);
  j.dialog.dispatchEvent(new Event('sv-task-time-sync'));
  await pause(j,270);
 }
 focus(j,$('personalTaskSave'));
 panel('Сэйви сохраняет дело');
 await pause(j,400);
 const before=new Set(rows(TASKS).map(x=>x.id));
 const form=$('personalTaskForm');
 if(!form?.checkValidity())throw new Error('Редактор не принял обязательные поля');
 j.committing=true;j.internalSubmit=true;
 form.dataset.svCreatedBy='sayvi';
 try{
  form.requestSubmit();
  j.internalSubmit=false;
  const entry=await awaitSaved(j,TASKS,x=>!before.has(x.id)&&x.title===d.title&&
   x.due===(d.date||'')&&(x.time||'')===(d.time||'')&&x.createdBy==='sayvi');
  if(!entry)throw new Error('Сохранение дела не подтверждено');
  j.saved=entry;queueClear(j);receiptWrite(j);
  return entry;
 }finally{
  delete form.dataset.svCreatedBy;
  j.internalSubmit=false;j.committing=false;
 }
}
async function calendarFlow(j){
 const d=j.plan.draft;
 panel('Сэйви открывает календарь');
 j.expectedHash='#calendar';location.hash='#calendar';
 await pause(j,390);
 window.dispatchEvent(new CustomEvent('seyveo:calendar-from-ask',{detail:{status:'ready',title:'',date:d.date,time:''}}));
 await pause(j,340);
 j.dialog=$('calendarEventDialog');
 if(!j.dialog?.open)throw new Error('Не удалось открыть редактор календаря');
 panel('Сэйви записывает событие');
 focus(j,$('calendarEventName'));set($('calendarEventName'),d.title);
 await pause(j,350);
 panel('Сэйви выбирает дату');
 focus(j,$('calendarEventDate'));set($('calendarEventDate'),d.date);
 await pause(j,400);
 if(d.time){
  panel('Сэйви устанавливает время · '+d.time);
  focus(j,$('calendarEventTime'));await pause(j,360);
  set($('calendarEventTime'),d.time);await pause(j,220);
 }
 if(d.remindAtStart){
  const radio=document.querySelector('#calendarEventForm input[name="calendarReminder"][value="-1"]');
  if(!radio)throw new Error('Выбор напоминания недоступен');
  radio.checked=true;radio.dispatchEvent(new Event('change',{bubbles:true}));
  await pause(j,220);
 }
 focus(j,$('#calendarEventForm button[type="submit"]')||$('calendarEventTime'));
 panel('Сэйви сохраняет событие');
 await pause(j,430);
 const before=new Set(rows(CAL).map(x=>x.id));
 const form=$('calendarEventForm');
 if(!form?.checkValidity())throw new Error('Редактор календаря не принял дату или название');
 j.committing=true;j.internalSubmit=true;
 form.dataset.svCreatedBy='sayvi';
 try{form.requestSubmit()}finally{delete form.dataset.svCreatedBy;j.internalSubmit=false;j.committing=false}
 const entry=rows(CAL).find(x=>!before.has(x.id)&&x.title===d.title&&x.date===d.date&&
  (x.time||'')===(d.time||'')&&(!d.remindAtStart||x.remind===-1));
 if(!entry||j.dialog?.open)throw new Error('Календарь не подтвердил сохранение. Проверь время и пересечения.');
 j.saved=entry;queueClear(j);receiptWrite(j);
 return entry;
}
function showReceipt(j,result){
 styles();receipt?.remove();
 receipt=document.createElement('aside');receipt.id='svLiveReceipt';receipt.setAttribute('role','status');
 const top=document.createElement('div');top.className='sv-la-top';
 const label=document.createElement('span');label.textContent=j.already?'✧ Сэйви · Уже записано':'✧ Сэйви · Готово, проверь';
 const close=document.createElement('button');close.type='button';close.className='sv-la-x';close.textContent='×';close.setAttribute('aria-label','Закрыть карточку');close.addEventListener('click',()=>{receipt?.remove();receipt=null});
 top.append(label,close);
 const title=document.createElement('strong');title.textContent=result.title;
 const when=document.createElement('p');when.textContent=dateText(j.plan.draft.date)+(j.plan.draft.time?' · '+j.plan.draft.time:'')+(j.plan.draft.remindAtStart?' · сигнал в приложении, пока оно открыто':'');
 const view=document.createElement('button');view.type='button';view.textContent='Проверить';
 view.addEventListener('click',()=>{
  receipt?.remove();receipt=null;
  if(j.plan.kind==='task'){
   window.SEYVEO_UNIFIED_TASKS?.openPersonal?.();location.hash='#tasks';
   window.requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent('seyveo:tasks-focus-date',{
    detail:{date:j.plan.draft.date}
   })));
  }
  else{location.hash='#calendar';window.dispatchEvent(new CustomEvent('seyveo:calendar-focus-date',{detail:{date:j.plan.draft.date}}))}
 });
 receipt.append(top,title,when,view);
 document.body.append(receipt);
 receiptClear();
 window.SEYVEO_LOCAL_ACTIONS?.clearPendingReminder?.();
 window.dispatchEvent(new CustomEvent('seyveo:live-action-finished',{detail:{kind:j.plan.kind,id:result.id,status:'saved'}}));
}

function matchingRecord(plan){
 const d=plan.draft,key=plan.kind==='task'?TASKS:CAL;
 return rows(key).slice().reverse().find(x=>
  typeof x?.id==='string'&&x.title===d.title&&
  (plan.kind==='task'?(x.done!==true&&x.due===(d.date||'')):x.date===d.date)&&
  (x.time||'')===(d.time||'')&&
  (plan.kind!=='calendar'||!d.remindAtStart||x.remind===-1)
 );
}
// Safety path: an accepted command is ALWAYS finished via the existing
// validated owner writers when the visual walkthrough is interrupted.
// Never fake the receipt or write directly to a second task/calendar store.
function completeFast(j,options={}){
 if(!j||j.cancelled)return false;
 if(j.committing)return false;
 j.committing=true;
 try{
  let record=j.saved||matchingRecord(j.plan),already=j.saved?Boolean(j.already):Boolean(record);
  if(!record){
   const d=j.plan.draft;
   const outcome=window.SEYVEO_LOCAL_ACTIONS?.executePlan?.({
    kind:j.plan.kind,draft:{status:'ready',title:d.title,date:d.date||'',time:d.time||'',remindAtStart:!!d.remindAtStart}
   });
   if(!['saved','already'].includes(outcome?.status))throw new Error(outcome?.message||'Не удалось сохранить');
   already=outcome.status==='already';
   record=matchingRecord(j.plan);
   if(!record)throw new Error('Запись отсутствует после сохранения');
  }
  j.saved=record;j.already=already;
  queueClear(j);receiptWrite(j);
  j.cancelled=true;
  if(job===j)job=null;
  j.focused?.classList.remove('sv-live-focus');
  if(j.dialog?.open)j.dialog.close();
  clearPanel();
  if(options.goHome&&document.visibilityState==='visible')$('navHome')?.click();
  if(options.visible!==false&&document.visibilityState==='visible')showReceipt(j,record);
  return true;
 }catch(error){
  j.committing=false;
  if(options.visible!==false&&document.visibilityState==='visible')setError(error?.message||'Ошибка записи');
  return false;
 }
}
async function run(j){
 try{
  check(j);verify(j);
  if(document.querySelector('dialog[open]')){
   completeFast(j,{visible:true});return;
  }
  const record=j.plan.kind==='task'?await taskFlow(j):await calendarFlow(j);
  check(j);
  focus(j,null);
  j.saved=record;
  if(job===j)job=null;
  clearPanel();
  if(document.visibilityState==='visible'){
   $('navHome')?.click();
   await delay(240);
   showReceipt(j,record);
  }
 }catch(error){
  if(j.cancelled)return;
  // Unexpected view failure must not discard an accepted command.
  if(completeFast(j,{visible:true}))return;
  if(job===j){
   j.committing=false;
   panel('Не удалось завершить показ. Можно повторить сохранение или отменить.');
  }
 }
}
function startPlan(plan){
 if(!plan||!['task','calendar'].includes(plan.kind))return false;
 if(job){
  // Preserve the first accepted request before starting a second one.
  if(!completeFast(job,{visible:false}))return false;
 }
 if(!$('personalTaskForm')||!$('calendarEventForm')){
  if(!location.pathname.endsWith('/sayvi-chat-new.html'))return false;
  try{localStorage.setItem(HANDOFF,JSON.stringify({plan,at:Date.now()}))}
  catch{return false}
  const url='./index.html?seyveoLiveAction=1#home';
  if(typeof window.SEYVEO_CHAT_NAVIGATE==='function')window.SEYVEO_CHAT_NAVIGATE(url);
  else location.assign(url);
  return true;
 }
 const j={plan,token:'la-'+Date.now()+'-'+Math.random().toString(36).slice(2,9),
  cancelled:false,committing:false,internalSubmit:false,dialog:null,focused:null,saved:null,already:false,expectedHash:null};
 try{verify(j)}catch(error){setError(error.message);return true}
 // Duplicate commands should not create a second task.
 const existing=matchingRecord(plan);
 if(existing){
  j.saved=existing;j.already=true;receiptWrite(j);showReceipt(j,existing);return true;
 }
 if(!queueWrite(j)){
  setError('Не удалось запомнить поручение. Проверь память браузера.');
  return true;
 }
 receipt?.remove();receipt=null;
 if(!enabled()||document.visibilityState!=='visible'){
  completeFast(j,{visible:document.visibilityState==='visible'});return true;
 }
 job=j;
 panel('Сэйви начинает выполнять поручение');
 window.setTimeout(()=>run(j),160);
 return true;
}
function start(raw){
 const plan=window.SEYVEO_LOCAL_ACTIONS?.previewAction?.(raw);
 return plan?startPlan(plan):false;
}
function configure(raw){
 const q=String(raw||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim();
 if(!/(?:показ|действия|live action|лайв экшен|обучени)/.test(q)||
    !/(?:включ|выключ|отключ|убер|покажи|скрой|скрыть)/.test(q))return null;
 if(/(?:выключ|отключ|убер|скрой|скрыть)/.test(q)){
  if(job)completeFast(job,{visible:true});setEnabled(false);
  return {status:'saved',message:'Показ действий Сэйви отключён. Поручения по-прежнему выполняются.'};
 }
 if(/(?:включ|покажи)/.test(q)){
  setEnabled(true);
  return {status:'saved',message:'SEYVEO LIVE ACTION включён. Показываю работу в приложении, не мешая выполнению команд.'};
 }
 return null;
}

function restore(){
 if(job||document.visibilityState==='hidden')return;
 // A queued request survived page termination. Save it through the existing
 // owner store now; do not pretend that Safari executed code while closed.
 const pending=queueRead();
 if(pending){
  const j={plan:pending.plan,token:pending.token,cancelled:false,
   committing:false,dialog:null,focused:null,saved:null,already:false};
  try{verify(j);completeFast(j,{visible:true})}
  catch(error){queueClear(j);setError(error.message)}
  return;
 }
 const info=receiptRead();
 if(!info)return;
 const record=matchingRecord(info.plan);
 if(record)showReceipt({plan:info.plan,already:info.already},record);
 else receiptClear();
}
// The editor is Sayvi's real editor, but accidental human input must not
// create an extra record or turn the form into a competing second author.
document.addEventListener('submit',event=>{
 const j=job;
 if(!j||!['personalTaskForm','calendarEventForm'].includes(event.target?.id)||
    j.internalSubmit)return;
 event.preventDefault();event.stopImmediatePropagation();
 if(!j.committing)completeFast(j,{visible:true});
},true);
// A casual screen touch stops the walkthrough, NOT the accepted assignment.
// The same validated writer finishes immediately, even if navigation follows.
document.addEventListener('pointerdown',event=>{
 const j=job;
 if(!j||!event.isTrusted||j.committing||event.target?.closest?.('#svLiveProgress'))return;
 if(j.dialog?.contains?.(event.target))event.preventDefault();
 completeFast(j,{visible:true});
},true);
document.addEventListener('keydown',event=>{
 if(!job||job.committing||event.key!=='Escape')return;
 event.preventDefault();event.stopImmediatePropagation();
 completeFast(job,{visible:true});
},true);
for(const id of ['personalTaskDialog','calendarEventDialog']){
 $(id)?.addEventListener('close',()=>{
  if(job&&!job.committing&&!job.saved&&job.dialog?.id===id)
   completeFast(job,{visible:true});
 });
}
window.addEventListener('hashchange',()=>{
 const j=job;if(!j||j.committing)return;
 if(j.expectedHash&&location.hash===j.expectedHash){j.expectedHash=null;return}
 completeFast(j,{visible:document.visibilityState==='visible'});
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden'){
  if(job)completeFast(job,{visible:false});
 }else restore();
});
window.addEventListener('pagehide',()=>{
 if(job)completeFast(job,{visible:false});
});
window.addEventListener('pageshow',restore);

const NAV_HANDOFF='seyveo-live-action-navigation-v1';
function mailRequest(raw){
 const q=String(raw||'').trim().toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
  .replace(/^(?:(?:сейви|сейва|сэйви|сэйва|сэй|сей|seyveo)[,.!:\s]+)?(?:а\s+)?/,'')
  .replace(/[?!.]+$/,'').replace(/\s+/g,' ').trim();
 return /^(?:(?:а\s+)?где(?: у нас| моя| находится| находится у нас)? (?:почта|личная почта|рабочая почта)(?: покажи(?: мне)?)?|покажи(?: мне)? (?:почту|личную почту|рабочую почту)|открой(?: мне)? (?:почту|личную почту|рабочую почту))$/.test(q);
}
function navigate(raw,force=false){
 if(!mailRequest(raw))return false;
 if(!$('personalTaskForm')||!$('calendarEventForm')){
  if(!location.pathname.endsWith('/sayvi-chat-new.html'))return false;
  try{localStorage.setItem(NAV_HANDOFF,JSON.stringify({raw,at:Date.now()}))}catch{return false}
  const url='./index.html?seyveoLiveAction=1#home';
  if(typeof window.SEYVEO_CHAT_NAVIGATE==='function')window.SEYVEO_CHAT_NAVIGATE(url);
  else location.assign(url);
  return true;
 }
 if(!enabled()&&!force)return false;
 // No write, permission grant or mail sending. Reuse the actual Mail tile.
 if(document.querySelector('dialog[open]'))return false;
 if(enabled()){
  panel('Сэйви показывает, где находится Почта');
  location.hash='#life';
 }
 const open=()=>{
  const tile=$('calendarSpaces')?.querySelector('[data-calendar-space="mail"]');
  if(tile)tile.click();
  else if(!window.SEYVEO_SAYVI_SURFACES?.open?.('mail','personal'))location.hash='#sayvi-mail';
  clearPanel();
 };
 if(enabled())window.setTimeout(open,480);else open();
 return true;
}
function consumeHandoffs(initial=false){
 if(!$('personalTaskForm')||!$('calendarEventForm'))return false;
 let pendingNav=null;
 try{pendingNav=JSON.parse(localStorage.getItem(NAV_HANDOFF)||'null');localStorage.removeItem(NAV_HANDOFF)}catch{}
 if(pendingNav?.raw&&Date.now()-Number(pendingNav.at)<12*3600000)
  window.setTimeout(()=>navigate(pendingNav.raw,true),250);
 let pending=null;
 try{pending=JSON.parse(localStorage.getItem(HANDOFF)||'null');localStorage.removeItem(HANDOFF)}catch{}
 if(pending?.plan&&Date.now()-Number(pending.at)<12*3600000)
  window.setTimeout(()=>startPlan(pending.plan),150);
 else if(initial)window.setTimeout(restore,300);
 return true;
}
window.SEYVEO_LIVE_ACTION=Object.freeze({start,startPlan,configure,navigate,cancel,isBusy:()=>!!job,enabled,setEnabled,consumeHandoffs});
consumeHandoffs(true);
})();

// Russian keyboard-layout helper for typed messages.
window.SEYVEO_RU_LAYOUT=function(input){
 const en='qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
 const ru='йцукенгшщзхъфывапролджэячсмитьбю';
 const raw=String(input||'');
 if(!/[a-z]{3}/i.test(raw)||/https?:|@|www\./i.test(raw))return raw;
 const converted=Array.from(raw,c=>{const i=en.indexOf(c.toLowerCase());return i<0?c:c===c.toUpperCase()?ru[i].toUpperCase():ru[i]}).join('');
 return /(?:привет|брат|давай|сэйви|сейви|помоги|напиши|что|как|меня|спасибо|дальше|понял)/i.test(converted)?converted:raw;
};
