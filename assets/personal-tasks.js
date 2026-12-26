/* SEYVEO · Personal Tasks v1.
   Real local tasks, not AI or externally executed assignments. No imports from legacy code. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const list=$('personalTaskList'),summary=$('personalBriefList'),dialog=$('personalTaskDialog');
const form=$('personalTaskForm'),input=$('personalTaskTitle'),date=$('personalTaskDue');
const contactsDialog=$('seyveoContactsDialog'),callDialog=$('seyveoCallDialog');
if(!list||!summary||!dialog||!form||!input||!date||!contactsDialog||!callDialog)return;
const notice=$('personalTasksNotice');
const focusPanel=$('tasksContextFocus'),focusWhen=$('tasksContextWhen'),focusTitle=$('tasksContextTitle'),focusOpen=$('tasksContextOpen'),focusArt=$('tasksContextArtwork'),focusHint=$('tasksContextHint'),focusComplete=$('tasksContextComplete');
function renderContext(open){
 if(!focusPanel||!focusWhen||!focusTitle||!focusOpen||!focusArt||!focusComplete||!focusHint)return '';
 const priority=window.SEYVEO_CONTEXT_FOCUS?.selectTask(open)||null;
 focusPanel.hidden=!priority;
 if(!priority){focusOpen.dataset.focusTask='';focusOpen.dataset.focusCall='';focusComplete.hidden=true;return '';}
 const contact=callTargetFromTask(priority.title);
 // Only useful time context belongs above the task. No repeated
 // SEYVEO label or redundant "Срок": the card is already a task card.
 const labels={
  'Срок прошёл':'Просрочено',
  'Срок сегодня':'Сегодня',
  'Срок завтра':'Завтра',
  'Срок в ближайшие дни':'В ближайшие дни'
 };
 focusWhen.textContent=labels[priority.when]||String(priority.when||'').replace(/^Срок\s+/u,'');
 focusWhen.dataset.urgency=priority.when==='Срок прошёл'?'overdue':
  priority.when==='Срок сегодня'?'today':'upcoming';
 focusTitle.textContent=priority.title;
 focusOpen.dataset.focusTask=priority.id;
 focusOpen.dataset.focusCall=contact;
 focusArt.replaceChildren(taskIcon(contact?'phone':'note'));
 focusHint.textContent=contact?'Коснитесь, чтобы подготовить звонок':'Коснитесь, чтобы найти дело';
 focusComplete.hidden=!contact;
 focusComplete.dataset.focusTask=priority.id;
 focusOpen.setAttribute('aria-label',contact?'Подготовить звонок: '+contact:'Перейти к делу: '+priority.title);
 focusOpen.title=contact?'Подготовить звонок':'Показать дело в списке';
 focusPanel.dataset.focusKind=contact?'call':'task';
 return priority.id;
}
focusComplete?.addEventListener('click',()=>{
 const id=focusComplete.dataset.focusTask;
 if(id&&read().some(item=>item.id===id&&!item.done))change(id);
});
focusOpen?.addEventListener('click',()=>{
 const id=focusOpen.dataset.focusTask;
 if(!id||$('tasksPage')?.hidden)return;
 const task=read().find(item=>item.id===id&&!item.done);
 if(!task)return;
 const contact=callTargetFromTask(task.title);
 if(contact&&contact===focusOpen.dataset.focusCall){requestCall(contact);return;}
 const taskRow=[...list.querySelectorAll('.personal-task-row[data-task-id]')].find(item=>item.dataset.taskId===id);
 if(!taskRow)return;
 taskRow.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
 taskRow.querySelector('[data-task-toggle]')?.focus({preventScroll:true});
});
function showTaskError(message){if(!notice)return;notice.textContent=message;notice.hidden=false;}
function clearTaskError(){if(!notice)return;notice.textContent='';notice.hidden=true;}
const KEY='seyveo-personal-tasks-v1',MAX=150;
let pendingSourceNoteId='',justCompletedTaskId='',editingTaskId='';
let taskEditorSavedOnExit=false;
function svTaskLead(value){const n=Number(value);return Number.isInteger(n)&&n>=-1&&n<=1440?n:0;}
function safeNoteId(value){return typeof value==='string'&&value.length>0&&value.length<=128?value:'';}
function creatorOf(item){
 return item?.createdBy==='sayvi'||item?.source==='sayvi'?'sayvi':item?.createdBy==='user'?'user':'';
}
function creatorName(item){return creatorOf(item)==='sayvi'?'Сэйви':creatorOf(item)==='user'?'Вы':'Не указан';}
function showCreator(item){
 const label=$('svTaskCreatedBy');if(!label)return;
 // Self-authored and older records without a known author need no byline.
 const show=creatorOf(item)==='sayvi';
 label.hidden=!show;
 label.textContent=show?'Кто создал: '+creatorName(item):'';
}
function safeParse(raw){try{const v=JSON.parse(raw||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function read(){
 let raw=null;try{raw=localStorage.getItem(KEY)}catch{}
 return safeParse(raw).filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string')
 .slice(-MAX).map(item=>({id:item.id,title:item.title.trim().slice(0,140),
 due:/^\d{4}-\d{2}-\d{2}$/.test(item.due)?item.due:'',time:/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)?item.time:'',done:item.done===true,
 createdAt:typeof item.createdAt==='string'?item.createdAt:'',doneAt:typeof item.doneAt==='string'?item.doneAt:'',
 createdBy:creatorOf(item),
 ...(safeNoteId(item.sourceNoteId)?{sourceNoteId:item.sourceNoteId}:{}),
 ...(typeof item.source==='string'&&['sayvi','work','notebook'].includes(item.source)?{source:item.source}:{}),
 category:item.category==='work'||item.category==='personal'?item.category:(item.source==='work'?'work':'personal'),
 entryType:item.entryType==='event'||item.entryType==='task'?item.entryType:svInferEntryType(item.title),
 tone:['orange','green','red','blue','yellow','purple'].includes(item.tone)?item.tone:'',
 notes:typeof item.notes==='string'?item.notes.slice(0,1000):'',
 url:typeof item.url==='string'?item.url.slice(0,500):'',
 attachment:item.attachment&&typeof item.attachment.name==='string'&&Number.isFinite(item.attachment.size)&&item.attachment.size>0&&item.attachment.size<=10*1024*1024?
  {name:item.attachment.name.slice(0,130),type:String(item.attachment.type||'').slice(0,110),size:item.attachment.size}:null,
 place:window.SEYVEO_TASK_PLACES?.cleanPlace?.(item.place)||null,
 travel:window.SEYVEO_TASK_TRAVEL_CORE?.clean?.(item.travel)||null,
 remindBefore:svTaskLead(item.remindBefore),
 showOnHome:item.showOnHome!==false,
 repeat:['none','daily','weekly','monthly','yearly'].includes(item.repeat)?item.repeat:'none',
 ...(Number.isInteger(item.repeatAnchor)&&item.repeatAnchor>=1&&item.repeatAnchor<=31?{repeatAnchor:item.repeatAnchor}:{}),
 ...(typeof item.repeatNextId==='string'&&item.repeatNextId.length<=160?{repeatNextId:item.repeatNextId}:{}),
 priority:['none','low','medium','high'].includes(item.priority)?item.priority:'none'}));
}
/* Project yearly events without writing copies into the task store. */
function svYearlyEventDate(due,year){
 const base=svTaskDate(due);
 if(!base||!Number.isInteger(year)||year<base.getFullYear()||year>2100)return '';
 const month=base.getMonth(),last=new Date(year,month+1,0,12).getDate();
 return svTaskISO(new Date(year,month,Math.min(base.getDate(),last),12));
}
window.SEYVEO_YEARLY_EVENT_DATE=svYearlyEventDate;
function svAgendaRecurringEvents(items,today){
 const years=new Set();
 for(const date of [today,svTaskSelectedDate||today]){
  const y=Number(date.slice(0,4));years.add(y-1);years.add(y);years.add(y+1);
 }
 const rows=[];
 for(const item of items){
  if(item.done||item.repeat!=='yearly'||item.entryType!=='event'||!item.due)continue;
  for(const year of years){
   const due=svYearlyEventDate(item.due,year);
   if(due&&due!==item.due)rows.push({...item,due,seriesOccurrence:true});
  }
 }
 return rows;
}
/* Calendar appointments keep their own validated store. The agenda reads them
   as views only: it never writes or copies an appointment into Tasks. */
const CAL_EVENTS_KEY='seyveo-calendar-events-v1';
function svCalendarAgendaEvents(){
 let data=[];try{const parsed=JSON.parse(localStorage.getItem(CAL_EVENTS_KEY)||'[]');if(Array.isArray(parsed))data=parsed}catch{}
 const today=svTaskISO(new Date()),reader=window.SEYVEO_CALENDAR_IMPORT;
 const imported=new Map([...reader?.rows(today)||[],...reader?.rows(svTaskSelectedDate||today)||[]].map(row=>[row.id,row]));
 return [...data.slice(-300),...imported.values()].filter(item=>item&&typeof item.id==='string'&&typeof item.title==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date||''))
 .map(item=>({
  id:'calendar:'+item.id,calendarId:item.id,sourceStore:'calendar',
  title:item.title.trim().slice(0,140),due:item.date,
  time:/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time||'')?item.time:'',
  category:item.kind==='business'?'work':'personal',entryType:'event',done:false,
  duration:[30,60,90,120].includes(Number(item.duration))?Number(item.duration):0,
  endTime:typeof item.endTime==='string'?item.endTime:'',
  endDate:/^\d{4}-\d{2}-\d{2}$/.test(item.endDate||'')?item.endDate:'',
  createdAt:typeof item.createdAt==='string'?item.createdAt:'',createdBy:creatorOf(item)
 })).filter(item=>item.title);
}
function save(items){
 try{localStorage.setItem(KEY,JSON.stringify(items.slice(-MAX)));return true}
 catch{return false}
}
// Reuse locale formatters: the 105-day strip must not allocate 210 Intl
// instances on each build. Formatting and accessible labels remain identical.
const svDateFormatters=new Map();
function svDateFormatter(options){
 const key=JSON.stringify(options);
 let formatter=svDateFormatters.get(key);
 if(!formatter){formatter=new Intl.DateTimeFormat('ru-RU',options);svDateFormatters.set(key,formatter);}
 return formatter;
}
function strDate(iso){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso))return '';
 const [y,m,d]=iso.split('-').map(Number);
 const x=new Date(y,m-1,d);
 if(x.getFullYear()!==y||x.getMonth()+1!==m||x.getDate()!==d)return '';
 return svDateFormatter({day:'numeric',month:'short'}).format(x);
}
function element(tag,cls,txt){
 const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;
}
function taskIcon(kind){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const path=document.createElementNS(ns,'path');
 path.setAttribute('d',kind==='phone'
  ?'M7.2 3.8 10 6.6 8.4 8.7a13 13 0 0 0 6.9 6.9l2.1-1.6 2.8 2.8-1.8 3c-.4.7-1.2 1.1-2 1C9 20 4 15 3.2 7.6c-.1-.8.3-1.6 1-2l3-1.8Z'
  :kind==='more'?'M5 12h.1M12 12h.1M19 12h.1'
  :kind==='mail'?'M3.5 6.5h17v11h-17zM3.5 7l8.5 6 8.5-6'
  :kind==='note'?'M7 3.5h8l4 4v13H7zM15 3.5v4h4M10 12h6M10 16h5'
  :'m8 16 8-8M9 8h7v7');
 svg.append(path);return svg;
}
function displayDate(item){
 const label=strDate(item.due);
 const current=new Date(),today=[current.getFullYear(),String(current.getMonth()+1).padStart(2,'0'),String(current.getDate()).padStart(2,'0')].join('-');
 const day=label?(item.due<today?'Срок прошёл · '+label:item.due===today?'Сегодня':'До '+label):'';
 const scheduled=day&&/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time||'')?' · '+item.time:'';
 return day+scheduled;
}
/* Suggest only a next EXPLICIT instruction from the same current note.
   Ignore already saved tasks (even completed), ambiguous notes and old relative
   dates. The suggestion exists only after a user's completion tap. */
function taskKey(value){return String(value||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU');}
function findContinuation(item,all){
 if(!item?.done||!item.sourceNoteId||typeof window.SEYVEO_NOTE_TASK_PLAN!=='function')return null;
 const notes=window.SEYVEO_NOTES_API?.getNotes?.();
 const origin=Array.isArray(notes)?notes.find(note=>note.id===item.sourceNoteId):null;
 if(!origin||origin.paper||origin.preserveLines)return null;
 const plan=window.SEYVEO_NOTE_TASK_PLAN(origin.text);
 if(!plan||!Array.isArray(plan.items))return null;
 const index=plan.items.findIndex(part=>taskKey(part.title)===taskKey(item.title));
 if(index<0)return null;
 const stored=new Set(all.map(part=>taskKey(part.title)));
 for(const candidate of plan.items.slice(index+1)){
  if(typeof candidate?.title==='string'&&!stored.has(taskKey(candidate.title))){
   // Relative dates in old notes must not be reinterpreted as future dates.
   return {title:candidate.title.slice(0,140),sourceNoteId:item.sourceNoteId};
  }
 }
 return null;
}
function continuationPrompt(item,action){
 const card=element('section','personal-task-continuation');
 card.setAttribute('aria-label','SEYVEO предлагает следующий шаг');
 const head=element('strong','personal-task-continuation-title','SEYVEO · Продолжение дела');
 const description=element('p','','После выполнения «'+item.title+'» в исходной заметке осталось ещё одно поручение:');
 const suggestion=element('p','personal-task-continuation-next',action.title);
 const buttons=element('div','personal-task-continuation-actions');
 const prepare=element('button','personal-task-continuation-prepare','Подготовить');
 prepare.type='button';prepare.dataset.taskNext=item.id;
 const dismiss=element('button','personal-task-continuation-dismiss','Не сейчас');
 dismiss.type='button';dismiss.dataset.taskNextDismiss='true';
 buttons.append(prepare,dismiss);
 card.append(head,description,suggestion,buttons);
 return card;
}
/* A deliberately small manual directory, not access to iPhone contacts.
   Private names/numbers remain in unencrypted localStorage: disclose this in UI.
   Only a native tel: link opened by the person's tap can initiate a call. */
const CONTACT_KEY='seyveo-private-contacts-v1',CONTACT_MAX=500;
let editingContact='',deleteContact='',callTargetName='',chosenContact='',returnToCall=false,contactPhoto='',contactPhotoEpoch=0;
const contactName=$('seyveoContactName'),contactPhone=$('seyveoContactPhone');
const contactStatus=$('seyveoContactStatus'),callStatus=$('seyveoCallStatus');
// A PWA can briefly keep its old index with a fresh JS bundle. Install
// the same controls if necessary, never a second search or contact list.
if(!$('seyveoContactPhotoPreview'))$('seyveoContactForm').insertAdjacentHTML('afterbegin',"<div class=\"sv-phonebook-photo-editor\"><span id=\"seyveoContactPhotoPreview\"></span><button type=\"button\" id=\"seyveoContactPhotoPick\">Добавить фото</button><button type=\"button\" id=\"seyveoContactPhotoRemove\" hidden>Удалить фото</button><input id=\"seyveoContactPhotoFile\" type=\"file\" accept=\"image/*\" hidden></div>");
if(!$('seyveoContactFavorite'))$('seyveoContactSave').closest('.personal-contacts-form-actions').insertAdjacentHTML('beforebegin',"<label class=\"sv-phonebook-favorite-setting\"><span><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9Z\"/></svg>В избранное</span><input id=\"seyveoContactFavorite\" type=\"checkbox\"></label>");
if(!$('seyveoContactFavorites'))$('seyveoContactsList').insertAdjacentHTML('beforebegin',"<section id=\"seyveoContactFavorites\" class=\"sv-phonebook-favorites\" hidden aria-labelledby=\"seyveoContactFavoritesTitle\"><h3 id=\"seyveoContactFavoritesTitle\" class=\"sv-phonebook-section-title\">Избранные</h3><div id=\"seyveoContactFavoriteRail\" class=\"sv-phonebook-favorite-rail\"></div></section>");
$('seyveoContactSearchWrap')?.remove();$('seyveoContactCount')?.remove();
const contactPrivacy=$('seyveoContactsPrivacy');if(contactPrivacy)contactPrivacy.innerHTML='Номера и фотографии остаются в этом браузере <strong>без шифрования</strong> и не попадают в контакты телефона. Добавляйте их с согласия владельцев.';

function cleanPhone(raw){
 const value=String(raw||'').replace(/[\s().\-\u2010-\u2015]/g,'');
 return /^\+?\d{7,15}$/.test(value)?value:'';
}
function cleanName(raw){return String(raw||'').trim().replace(/\s+/g,' ').slice(0,70);}
function contactKey(value){return cleanName(value).toLocaleLowerCase('ru-RU');}
function safeContactPhoto(value){return typeof value==='string'&&value.length<=60000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value)?value:'';}
function searchContacts(query){
 const term=contactKey(query).replace(/ё/g,'е');
 if(!term)return [];
 const numeric=/^[+\d\s().\-]+$/.test(term)?term.replace(/\D/g,''):'';
 return readContacts().filter(c=>numeric?c.phone.replace(/\D/g,'').includes(numeric):contactKey(c.name).replace(/ё/g,'е').includes(term))
  .sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'})).slice(0,40);
}
function readContacts(){
 try{
  const raw=JSON.parse(localStorage.getItem(CONTACT_KEY)||'[]');
  return Array.isArray(raw)?raw.filter(x=>x&&typeof x.id==='string'&&
   typeof x.name==='string'&&typeof x.phone==='string'&&cleanName(x.name)&&cleanPhone(x.phone))
   .slice(0,CONTACT_MAX).map(x=>({id:x.id,name:cleanName(x.name),phone:cleanPhone(x.phone),favorite:x.favorite===true,photo:safeContactPhoto(x.photo)})):[];
 }catch{return []}
}
function writeContacts(list){
 try{localStorage.setItem(CONTACT_KEY,JSON.stringify(list));return true}catch{return false}
}
function showContactStatus(message){contactStatus.textContent=message||'';}
function callTargetFromTask(title){
 // Notebook can retain a leading day: «В четверг позвонить Андрею».
 const phrase=String(title||'').trim().replace(/^(?:(?:сегодня|завтра|послезавтра)\s+|(?:в|во|на)\s+(?:понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)\s+)/i,'');
 const match=phrase.match(/^(?:позвонить|позвони|перезвонить|набрать)\s+(?:по\s+телефону\s+)?(.+)$/i);
 if(!match)return '';
 const target=match[1].split(/[,;.!?\n]/)[0]
  .replace(/\s+(?:завтра|послезавтра|сегодня|по\s+поводу|насч[её]т|чтобы|в\s+\d{1,2}(?::\d{2})?)(?:\s.*)?$/i,'')
  .trim();
 return target.length>0&&target.length<=70&&!/\d{4}/.test(target)?target:'';
}
/* Shared, pure voice/text and nickname matching. Real contacts stay here. */
const callIntent=window.SEYVEO_CALL_INTENT;
function matchingContacts(target,rows){return callIntent?.findMatches(target,rows)||[];}
function personFromRequest(raw){return callIntent?.parse(raw)||'';}
/* Native-like contact directory: sort, search, group, and call from a true tel: link.
   The original localStorage key and call-assistant integration remain unchanged. */
function phonebookIcon(kind){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('fill','none');svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 const paths={
  call:'M22 16.9v2.8a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.3 4.2 2 2 0 0 1 4.3 2h2.8a2 2 0 0 1 2 1.7l.5 3.2a2 2 0 0 1-.6 1.8L7 10.6a16 16 0 0 0 6.4 6.4l1.9-2a2 2 0 0 1 1.8-.6l3.2.5a2 2 0 0 1 1.7 2z',
  edit:'M12 20h9M16 3l5 5-12 12-5 1 1-5L17 4a2 2 0 0 1 3 0z',
  person:'M16 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M16 11h6'
 };
 path.setAttribute('d',paths[kind]||paths.person);
 svg.append(path);return svg;
}
function phonebookCount(n){
 const tail=n%10===1&&n%100!==11?'контакт':n%10>=2&&n%10<=4&&(n%100<12||n%100>14)?'контакта':'контактов';
 return n+' '+tail;
}
function contactAvatar(c,large=false){
 const initials=cleanName(c.name).split(/\s+/).slice(0,2).map(x=>x.charAt(0).toLocaleUpperCase('ru-RU')).join('')||'＋';
 const avatar=element('span','sv-phonebook-avatar'+(large?' sv-phonebook-avatar-large':''),initials);
 if(window.SEYVEO_AVATAR_COLORS)avatar.style.setProperty('--sv-avatar-auto-bg',window.SEYVEO_AVATAR_COLORS.tint(initials));
 if(safeContactPhoto(c.photo)){
  const image=document.createElement('img');image.alt='';image.src=c.photo;image.decoding='async';image.loading='lazy';
  avatar.replaceChildren(image);avatar.classList.add('has-photo');
 }
 avatar.setAttribute('aria-hidden','true');
 return avatar;
}
function renderContacts(){
 const all=readContacts().slice().sort((a,b)=>a.name.localeCompare(b.name,'ru',{sensitivity:'base'}));
 const target=$('seyveoContactsList'),favorites=$('seyveoContactFavorites'),rail=$('seyveoContactFavoriteRail');
 target.replaceChildren();rail.replaceChildren();
 const pinned=all.filter(c=>c.favorite);
 favorites.hidden=!pinned.length;
 rail.classList.toggle('has-many-favorites',pinned.length>2);
 for(const c of pinned){
  const button=element('button','sv-phonebook-favorite');button.type='button';button.dataset.contactEdit=c.id;
  button.setAttribute('aria-label','Открыть избранный контакт '+c.name);
  button.append(contactAvatar(c,true),element('span','sv-phonebook-favorite-name',c.name));rail.append(button);
 }
 target.setAttribute('aria-label',phonebookCount(all.length));
 if(!all.length){
  const empty=element('div','sv-phonebook-empty');
  const symbol=element('span','sv-phonebook-empty-icon');symbol.append(phonebookIcon('person'));
  empty.append(symbol,element('strong','','Контактов пока нет'),element('small','','Нажмите «+», чтобы добавить первый контакт.'));
  target.append(empty);return;
 }
 target.append(element('h3','sv-phonebook-section-title','Все контакты'));
 for(const c of all){
  const row=element('div','sv-phonebook-row');
  const person=element('button','sv-phonebook-person');person.type='button';person.dataset.contactEdit=c.id;
  person.setAttribute('aria-label','Открыть контакт '+c.name);
  const copy=element('span','sv-phonebook-person-copy');copy.append(element('strong','',c.name));
  person.append(contactAvatar(c),copy);
  // Only an explicit tap on the handset hands the number to the system.
  // Tapping the actual name/portrait opens the contact, never dials it.
  const call=element('a','sv-phonebook-call');call.href='tel:'+c.phone;
  call.setAttribute('aria-label','Позвонить: '+c.name+', '+c.phone);
  call.append(phonebookIcon('call'));row.append(person,call);target.append(row);
 }
}
function paintContactEditorAvatar(){
 const preview=$('seyveoContactPhotoPreview');
 if(preview)preview.replaceChildren(contactAvatar({name:contactName.value,photo:contactPhoto},true));
 $('seyveoContactPhotoRemove').hidden=!contactPhoto;
 $('seyveoContactPhotoPick').textContent=contactPhoto?'Заменить фото':'Добавить фото';
}
function setContactEditor(show){
 const editor=$('seyveoContactEditor');editor.hidden=!show;
 for(const id of ['seyveoContactFavorites','seyveoContactsList','seyveoContactsPrivacy']){
  const node=$(id);if(node)node.hidden=show||(id==='seyveoContactFavorites'&&!readContacts().some(c=>c.favorite));
 }
 contactsDialog.toggleAttribute('data-contact-editing',show);
 $('seyveoContactAdd').hidden=show;
 $('seyveoContactCancel').hidden=!show;
 $('seyveoContactDeleteForm').hidden=!show||!editingContact;
 $('seyveoContactEditorTitle').textContent=editingContact?'Редактировать контакт':'Новый контакт';
 $('seyveoContactDeleteForm').textContent='Удалить контакт';
 if(show){paintContactEditorAvatar();contactName.focus({preventScroll:true});}
}
function resetContactForm(){
 editingContact='';deleteContact='';contactPhoto='';contactPhotoEpoch++;
 $('seyveoContactForm').reset();
 $('seyveoContactSave').disabled=false;
 $('seyveoContactSave').textContent='Сохранить контакт';
 $('seyveoContactCancel').hidden=true;
 paintContactEditorAvatar();
}
function editContact(id){
 const c=readContacts().find(x=>x.id===id);if(!c)return false;
 if(!contactsDialog.open)openContacts();
 if(!$('seyveoContactEditor').hidden)return false;
 resetContactForm();editingContact=c.id;
 contactName.value=c.name;contactPhone.value=c.phone;contactPhoto=c.photo;
 $('seyveoContactFavorite').checked=c.favorite;
 $('seyveoContactSave').textContent='Сохранить изменения';
 showContactStatus('');setContactEditor(true);return true;
}
async function prepareContactPhoto(file){
 if(!file||file.size>12*1024*1024||!(/^image\/(?:jpeg|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.type)||(!file.type&&/\.(?:jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.name))))throw Error('Выберите обычное фото до 12 МБ.');
 const url=URL.createObjectURL(file);
 try{
  const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('Не удалось открыть фото.'));img.src=url;});
  const w=image.naturalWidth,h=image.naturalHeight,side=Math.min(w,h);
  if(!side||w*h>42000000)throw Error('Фото слишком большое.');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Обработка фото недоступна.');
  for(const [size,quality] of [[192,.84],[192,.68],[144,.78],[128,.7]]){
   canvas.width=canvas.height=size;ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   ctx.fillStyle='#f4f1ef';ctx.fillRect(0,0,size,size);
   ctx.drawImage(image,(w-side)/2,(h-side)/2,side,side,0,0,size,size);
   const result=canvas.toDataURL('image/jpeg',quality);if(safeContactPhoto(result))return result;
  }
  throw Error('Фото не помещается в хранилище.');
 }finally{URL.revokeObjectURL(url);}
}
function openContacts(fromCall=false){
 if(callDialog.open)callDialog.close();
 returnToCall=Boolean(fromCall);
 resetContactForm();showContactStatus('');
 renderContacts();
 if(!contactsDialog.open)contactsDialog.showModal();
 setContactEditor(Boolean(fromCall));
 if(!fromCall){const title=$('seyveoContactsTitle');title.tabIndex=-1;title.focus({preventScroll:true});}
 if(fromCall&&callTargetName){
  contactName.value=callIntent?.isJuliaAlias(callTargetName)?'Юльчик':callTargetName;paintContactEditorAvatar();
 }
}
function renderCallList(){
 const rows=readContacts(),query=contactKey($('seyveoCallSearch').value);
 const target=$('seyveoCallList');target.replaceChildren();
 const visible=rows.filter(c=>!query||contactKey(c.name).includes(query));
 if(!visible.length){target.append(element('p','personal-contacts-empty',rows.length?'Совпадений не найдено.':'Пока нет контактов. Добавьте номер вручную.'));return;}
 for(const c of visible){
  const button=element('button','personal-call-choice');button.type='button';
  button.dataset.callChoice=c.id;button.setAttribute('aria-pressed',String(chosenContact===c.id));
  button.append(element('strong','',c.name),element('small','',c.phone));target.append(button);
 }
}
function showCallChoices(show){
 const inputGroup=$('seyveoCallSearchGroup'),listGroup=$('seyveoCallList'),switchBtn=$('seyveoCallChooseOther');
 if(inputGroup)inputGroup.hidden=!show;
 if(listGroup)listGroup.hidden=!show;
 if(switchBtn){
  switchBtn.hidden=!chosenContact;
  switchBtn.setAttribute('aria-expanded',String(show));
  switchBtn.textContent=show?'Скрыть контакты':'Другой контакт';
 }
}
function chooseCallContact(id){
 const entry=readContacts().find(c=>c.id===id);
 chosenContact=entry?.id||'';
 const picked=$('seyveoCallPicked'),dial=$('seyveoCallDial');
 picked.hidden=!entry;dial.hidden=!entry;
 if(entry){
  $('seyveoCallPickedName').textContent=entry.name;
  $('seyveoCallPickedPhone').textContent=entry.phone;
  dial.href='tel:'+entry.phone;
  dial.setAttribute('aria-label','Позвонить контакту '+entry.name);
  callStatus.textContent='Сэйви нашла номер. Нажмите «Позвонить» — телефон предложит подтвердить вызов.';
 }else{
  dial.removeAttribute('href');callStatus.textContent='Выберите контакт, чтобы подготовить звонок.';
 }
 renderCallList();
}
function openCall(targetName){
 callTargetName=String(targetName||'').slice(0,70);
 chosenContact='';
 $('seyveoCallTitle').textContent='Позвонить'+(callTargetName?' · '+callTargetName:'');
 $('seyveoCallSearch').value='';
 callHandoffPending=false;callWasHidden=false;
 if(!callDialog.open)callDialog.showModal();
 const matches=matchingContacts(callTargetName,readContacts());
 chooseCallContact(matches.length===1?matches[0].id:'');
 if(matches.length>1)callStatus.textContent='Нашла несколько возможных контактов. Выберите, кому звонить.';
 else if(!matches.length)callStatus.textContent='Не нашла номер в «Моём мире». Выберите человека или добавьте контакт.';
 showCallChoices(matches.length!==1);
}
function requestCall(target){
 const person=cleanName(target);
 if(!person)return null;
 const matches=matchingContacts(person,readContacts());
 openCall(person);
 return {
  kind:'contact-call',
  message:matches.length===1
    ?'Нашла контакт «'+matches[0].name+'». Проверь номер и нажми «Позвонить».'
    :matches.length>1
    ?'Нашла несколько возможных контактов. Выбери нужного человека.'
    :'Пока не нашла «'+person+'» в «Моём мире». Можно выбрать или добавить номер.'
 };
}
window.SEYVEO_CONTACTS=Object.freeze({
 taskTarget:callTargetFromTask,understand:personFromRequest,requestCall,
 availability:target=>{
  const matches=matchingContacts(cleanName(target),readContacts());
  return Object.freeze({matches:matches.length,name:matches.length===1?matches[0].name:''});
 },
 state:()=>({count:readContacts().length}),
 search:query=>searchContacts(query).map(({id,name,phone})=>({id,name,phone})),
 openContact:editContact,
 canSearch:()=>contactsDialog.open&&$('seyveoContactEditor').hidden,
 searchBlocked:()=>showContactStatus('Сначала сохраните или отмените редактирование контакта.')
});
window.addEventListener('seyveo:call-request',event=>{
 const target=typeof event.detail?.target==='string'?event.detail.target:'';
 if(target)requestCall(target);
});
/* The only contact directory now lives under Мой мир.
   Reuse the same local data and editors; never migrate or duplicate numbers. */
window.addEventListener('seyveo:contacts-open',()=>{
 callTargetName='';openContacts();
});
window.addEventListener('seyveo:contacts-read',event=>{
 if(event.detail)event.detail.items=readContacts().map(({id,name,phone})=>({id,name,phone}));
});
window.addEventListener('seyveo:contact-call',event=>{
 const entry=readContacts().find(c=>c.id===event.detail?.id);
 if(!entry)return;
 openCall(entry.name);
 chooseCallContact(entry.id);
 showCallChoices(false);
 $('seyveoCallTitle').textContent='Позвонить · '+entry.name;
});
function contactsChanged(){
 window.dispatchEvent(new Event('seyveo:contacts-changed'));
}
/* Header close controls use the shared SEYVEO dialog handler. */
contactName.addEventListener('input',paintContactEditorAvatar);
$('seyveoContactPhotoPick').addEventListener('click',()=>$('seyveoContactPhotoFile').click());
$('seyveoContactPhotoRemove').addEventListener('click',()=>{
 contactPhotoEpoch++;contactPhoto='';$('seyveoContactSave').disabled=false;paintContactEditorAvatar();
});
$('seyveoContactPhotoFile').addEventListener('change',async event=>{
 const file=event.target.files?.[0];event.target.value='';if(!file)return;
 const token=++contactPhotoEpoch;$('seyveoContactSave').disabled=true;showContactStatus('Подготавливаю фото…');
 try{const img=await prepareContactPhoto(file);if(token===contactPhotoEpoch&&!$('seyveoContactEditor').hidden&&contactsDialog.open){contactPhoto=img;paintContactEditorAvatar();showContactStatus('');}}
 catch(error){if(token===contactPhotoEpoch)showContactStatus(error?.message||'Не удалось открыть фото.');}
 finally{if(token===contactPhotoEpoch)$('seyveoContactSave').disabled=false;}
});
$('seyveoContactAdd').addEventListener('click',()=>{
 resetContactForm();showContactStatus('');setContactEditor(true);
});
$('seyveoContactCancel').addEventListener('click',()=>{
 resetContactForm();showContactStatus('');setContactEditor(false);renderContacts();
});
$('seyveoContactForm').addEventListener('submit',event=>{
 event.preventDefault();
 const name=cleanName(contactName.value),phone=cleanPhone(contactPhone.value);
 if(name.length<2||!phone){showContactStatus('Проверьте имя и номер: от 7 до 15 цифр, допускается «+».');return;}
 const existing=readContacts();
 if(existing.some(c=>c.id!==editingContact&&contactKey(c.name)===contactKey(name)&&c.phone===phone)){
  showContactStatus('Такой контакт уже сохранён.');return;
 }
 if(!editingContact&&existing.length>=CONTACT_MAX){
  showContactStatus('В справочнике не больше '+CONTACT_MAX+' контактов.');return;
 }
 const favorite=$('seyveoContactFavorite').checked,photo=safeContactPhoto(contactPhoto);
 const updated=editingContact
  ?existing.map(c=>c.id===editingContact?{...c,name,phone,favorite,photo}:c)
  :[...existing,{id:'contact-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),name,phone,favorite,photo}];
 if(!writeContacts(updated)){showContactStatus('Не удалось сохранить контакт. Проверьте память устройства.');return;}
 const resume=returnToCall;
 resetContactForm();
 setContactEditor(false);renderContacts();
 showContactStatus('Контакт сохранён на этом устройстве.');
 contactsChanged();
 if(resume){returnToCall=false;contactsDialog.close();openCall(callTargetName);}
});
for(const host of [$('seyveoContactsList'),$('seyveoContactFavoriteRail')])host.addEventListener('click',event=>{
 const edit=event.target.closest('button[data-contact-edit]');
 if(edit)editContact(edit.dataset.contactEdit);
});
$('seyveoContactDeleteForm').addEventListener('click',()=>{
 if(!editingContact)return;
 if(deleteContact!==editingContact){
  deleteContact=editingContact;
  $('seyveoContactDeleteForm').textContent='Подтвердить удаление';
  showContactStatus('Нажмите ещё раз, чтобы удалить контакт с этого устройства.');
  return;
 }
 const rows=readContacts();
 if(!writeContacts(rows.filter(x=>x.id!==editingContact))){
  showContactStatus('Не удалось удалить контакт.');return;
 }
 resetContactForm();setContactEditor(false);renderContacts();
 showContactStatus('Контакт удалён с устройства.');
 contactsChanged();
});
$('seyveoCallList').addEventListener('click',event=>{
 const b=event.target.closest('button[data-call-choice]');
 if(b){
  chooseCallContact(b.dataset.callChoice);
  showCallChoices(false);
 }
});
$('seyveoCallChooseOther').addEventListener('click',()=>{
 const showing=!$('seyveoCallList').hidden;
 showCallChoices(!showing);
 if(!showing)$('seyveoCallSearch').focus({preventScroll:true});
});
$('seyveoCallSearch').addEventListener('input',renderCallList);
$('seyveoCallAddContact').addEventListener('click',()=>openContacts(true));
summary.addEventListener('click',event=>{
 const btn=event.target.closest('button[data-task-call]');
 if(!btn)return;
 const task=read().find(x=>x.id===btn.dataset.taskCall&&!x.done);
 const target=task?callTargetFromTask(task.title):'';
 if(target)requestCall(target);
});
// A tel: link hands control to the system. Returning does NOT prove a call
// connected; never close a task or create an invented call record.
let callHandoffPending=false,callWasHidden=false;
function restoreCallContext(){
 if(!callHandoffPending)return;
 if(document.hidden){callWasHidden=true;return;}
 if(!callWasHidden)return;
 callHandoffPending=false;callWasHidden=false;
 if(callDialog.open){
  callStatus.textContent='Сэйви снова рядом. Я не могу определить, состоялся ли разговор. Если поручение выполнено, отметьте его в «Делах».';
  window.dispatchEvent(new CustomEvent('seyveo:call-return',{detail:{verified:false}}));
 }
}
document.addEventListener('visibilitychange',restoreCallContext);
window.addEventListener('pagehide',()=>{if(callHandoffPending)callWasHidden=true;});
window.addEventListener('pageshow',restoreCallContext);
callDialog.addEventListener('close',()=>{callHandoffPending=false;callWasHidden=false;});
$('seyveoCallDial').addEventListener('click',event=>{
 const c=readContacts().find(x=>x.id===chosenContact);
 if(!c){event.preventDefault();chooseCallContact('');return;}
 if($('seyveoCallDial').getAttribute('href')!=='tel:'+c.phone){
  event.preventDefault();chooseCallContact(c.id);
  callStatus.textContent='Номер контакта изменился. Проверьте и нажмите ещё раз.';
  return;
 }
 // Only a real user tap opens the system dialer; no auto-dial or success state.
 callHandoffPending=true;callWasHidden=false;
 callStatus.textContent='Передаю номер в системный «Телефон». Подтвердите вызов там. Дело останется незавершённым.';
});
window.addEventListener('storage',event=>{
 if(event.key===CONTACT_KEY){
  if(contactsDialog.open&&$('seyveoContactEditor').hidden)renderContacts();
  if(callDialog.open)chooseCallContact(chosenContact);
  contactsChanged();
 }
});
/* One real conversation for all task sources. Never auto-send or mark work done. */
function askSayviForTask({title,kind='task',note='',due='',assignee='' }={}){
 const subject=String(title||'').trim().slice(0,140);
 if(!subject)return false;
 const chat=window.SEYVEO_CONVERSATION;
 const editor=$('question'),composer=$('ask');
 if(typeof chat?.open!=='function'||!editor||!composer){
  showTaskError('Чат Сэйви сейчас недоступен. Дело осталось на месте.');return false;
 }
 const notesMode=composer.dataset.composerMode==='notes';
 const current=editor.value.trim();
 if(notesMode&&current){
  showTaskError('Сначала сохраните заметку в Блокноте. Её текст не будет заменён.');return false;
 }
 const lead=kind==='mail'
  ?'Помоги подготовить ответ на отложенное письмо.'
  :kind==='contract'
   ?'Помоги проверить отложенный документ. Если файл не прикреплён, сначала попроси его; не утверждай, что проверка уже выполнена.'
   :kind==='work'
    ?'Помоги разобраться с рабочим поручением, предложи следующий шаг и варианты решения.'
    :'Помоги мне выполнить это дело: предложи конкретные шаги.';
 const context=[lead,'Дело: '+subject,
  assignee?'Ответственный: '+String(assignee).slice(0,80):'',
  due?'Срок: '+String(due).slice(0,40):'',
  note?'Контекст: '+String(note).slice(0,350):'',
  'Не отправляй сообщения и не отмечай дело выполненным без моего подтверждения.'].filter(Boolean).join('\n');
 if(notesMode)$('composerModeAsk')?.click();
 chat.open();
 if(!document.documentElement.classList.contains('seyveo-conversation')){
  showTaskError('Не удалось открыть разговор с Сэйви.');return false;
 }
 if(current&&current!==context){
  chat.status?.('Сохранила ваш текущий черновик. Отправьте или очистите его, затем снова откройте дело через Сэйви.',6000);
  return true;
 }
 editor.value=context;
 editor.dispatchEvent(new Event('input',{bubbles:true}));
 editor.focus({preventScroll:true});
 editor.setSelectionRange?.(context.length,context.length);
 return true;
}
window.SEYVEO_TASK_ASSIST=Object.freeze({open:askSayviForTask});


/* SEYVEO Agenda · one renderer for the iOS-style date ticker and event list.
 * Data, task actions and the global shell remain owned by Personal Tasks. */
let svTaskSelectedDate='';
let svAgendaExpandedDay='';
let svAgendaZoom='week',svAgendaHours=false,svAgendaListBeforeHours=null;
let svAgendaLastRows=[],svAgendaScrollFrame=0,svAgendaJumpThrough=0;
let svAgendaAnchorCache=null,svAgendaInitiallyAligned=false;
let svAgendaUserInteracted=false;
let svAgendaWasOpen=false,svAgendaOpeningUntil=0,svAgendaRequestedDate='';
const SV_AGENDA_IDLE_RETURN=12000;
let svAgendaIdleTimer=0,svAgendaPointerHeld=false,svAgendaRailAnchor='';
// The Calendar's date rail is the source of truth. Keep the legacy grouped
// agenda model outside this surface (including undated and deferred work).
const svAgendaDayOnly=()=>location.hash==='#agenda'&&
 $('svWorkShell')?.matches('[data-signature-agenda="true"][data-agenda-scroll="true"]:not([data-personal-list="true"])');
const svAgendaPreviewMode=()=>new URLSearchParams(location.search).get('calendarPreview');
const svAgendaPreview=()=>svAgendaDayOnly()&&['1','timeline','samples'].includes(svAgendaPreviewMode());
const SV_AGENDA_PREVIEW_DATE='2026-12-17';
const svAgendaPreviewDate=()=>svAgendaPreviewMode()==='samples'?SV_SAMPLE_DAY:SV_AGENDA_PREVIEW_DATE;
function svAgendaPreviewRecords(iso){
 if(svAgendaPreviewMode()==='samples')return svAgendaSampleRows(iso);
 const entries=svAgendaPreviewMode()==='timeline'?[
  ['00:20','Ночной поезд'],['05:50','Встреча на вокзале'],['07:30','Утренняя прогулка'],
  ['09:00','Завтрак'],['10:00','Встреча в студии'],['12:15','Обед'],
  ['14:30','Проверить звук'],['16:30','Репетиция'],['18:20','Вечерняя прогулка'],
  ['20:00','Ужин с семьёй'],['22:10','Вернуться домой'],['23:45','Подготовиться ко сну']
 ]:[
  ['10:00','Встреча в студии'],
  ['14:30','Проверить звук'],
  ['20:00','Ужин с семьёй']
 ];
 return entries.map(([time,title],i)=>({id:'calendar-preview:'+i,due:iso,time,title,entryType:'event',sourceStore:'scene'}));
}
// View-only samples for the requested Monday. They never enter the event
// store, notifications, date indicators, the assistant or the Home count.
const SV_SAMPLE_DAY='2026-12-21';
function svAgendaSampleRows(iso){
 if(iso!==SV_SAMPLE_DAY)return [];
 return [
  ['05:30','Встретить ночной поезд'],['06:40','Кофе на вокзале'],
  ['07:25','Прогулка по набережной'],['08:00','Снять рассвет над Кубанью'],
  ['08:45','Завтрак с семьёй'],['09:30','Утвердить план съёмки'],
  ['10:45','Забрать микрофон'],['11:30','Встреча в студии'],
  ['12:15','Записать вступление'],['13:00','Обед в центре'],
  ['14:20','Послушать первый монтаж'],['15:40','Забрать фотографии'],
  ['16:25','Прогулка в парке'],['16:50','Снять вечерний свет'],
  ['17:40','Вернуть оборудование'],['18:30','Ужин с друзьями'],
  ['20:15','Концерт камерной музыки'],['21:50','Дорога домой'],
  ['22:40','Выбрать снимки дня'],['23:30','Почитать перед сном']
 ].map(([time,title])=>({time,title,due:iso,sourceStore:'scene',sample:true}));
}
const svSkyControllers=new WeakMap();
const svSkyClamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
function svSkySun(iso){
 const daily=window.SAYVI_WEATHER?.getStationData?.()?.daily;
 const i=daily?.time?.indexOf(iso)??-1;
 const read=value=>{
  const match=typeof value==='string'&&value.slice(0,10)===iso&&/T([01]\d|2[0-3]):([0-5]\d)/.exec(value);
  return match?Number(match[1])*60+Number(match[2]):NaN;
 };
 const rise=read(daily?.sunrise?.[i]),set=read(daily?.sunset?.[i]);
 if(i>=0&&set-rise>180)return {rise,set};
 // Approximate seasonal daylight in Krasnodar when the forecast is offline.
 const winter=Math.cos((Number(iso.slice(5,7))%12)*Math.PI/6);
 return {rise:385+95*winter,set:1115-110*winter};
}
function svSkyLight(minutes,sun){
 const {rise,set}=sun;
 const ease=(a,b)=>{const x=svSkyClamp((minutes-a)/(b-a));return x*x*(3-2*x)};
 // Separate dawn/dusk from the moon so the discs never overlap.
 const twilight=Math.max(1-ease(rise-28,rise+14),ease(set-14,set+28));
 const morning=ease(rise-96,rise-28);
 const dusk=ease(set+28,set+96);
 const night=1-morning*(1-dusk);
 const warm=Math.max(ease(rise-60,rise+5)*(1-ease(rise+12,rise+100))*.58,
  ease(set-120,set)*(1-ease(set+15,set+90)));
 const blue=ease(rise+5,rise+130)*(1-ease(set-145,set-15));
 const label=minutes<rise-60||minutes>=set+105?'Ночь':
  minutes<rise+35?'Рассвет':minutes<Math.min(660,(rise+set)/2)?'Утро':
  minutes<set-55?'День':minutes<set+30?'Закат':'Вечер';
 return {night,twilight,warm,blue,label};
}
// Interpolate between measured row centres. Untimed rows take up space,
// but never introduce a fictitious midnight into the schedule.
function svSkyMinutes(points,marker){
 if(!points.length)return null;
 if(marker<=points[0].y)return points[0].minutes;
 let lo=0,hi=points.length-1;
 if(marker>=points[hi].y)return points[hi].minutes;
 while(hi-lo>1){
  const mid=(lo+hi)>>1;
  if(points[mid].y<=marker)lo=mid;else hi=mid;
 }
 const a=points[lo],b=points[hi];
 return a.minutes+(b.minutes-a.minutes)*(marker-a.y)/(b.y-a.y);
}
function svAgendaSkyAtScroll(force=false){
 const scene=list.querySelector('[data-agenda-layout="pearl"] > .sv-agenda-sunset');
 const controller=svSkyControllers.get(scene);
 if(!controller||!list.clientHeight)return;
 const timeline=scene.parentElement.querySelector('.sv-agenda-timeline');
 if(!timeline)return;
 const travel=Math.max(0,list.scrollHeight-list.clientHeight);
 const y=svSkyClamp(list.scrollTop,0,travel);
 const key=[list.clientWidth,list.clientHeight,timeline.offsetHeight,travel].join('/');
 const measure=force||controller.key!==key;
 if(measure){
  // If the month or a short landscape viewport leaves less than a row,
  // let the full panorama scroll away so no appointment is obscured.
  const dock=list.ownerDocument?.getElementById('svAgendaFlatDock')?.offsetHeight||58;
  const fits=list.clientHeight>=scene.offsetHeight+dock+64;
  if(fits)delete scene.dataset.skyUnpinned;
  else scene.dataset.skyUnpinned='true';
  const sticky=scene.parentElement.dataset.agendaOverflow&&fits?scene.offsetHeight+6:4;
  list.style.setProperty('--sv-calendar-sticky',sticky+'px');
  const visible=Array.from(timeline.children).filter(row=>!row.hidden);
  const center=row=>row.offsetTop+row.offsetHeight/2;
  controller.points=visible.filter(row=>row.dataset.skyTime!==undefined)
   .map(row=>({y:center(row),minutes:Number(row.dataset.skyTime)}));
  controller.first=visible.length?center(visible[0]):0;
  controller.last=visible.length?center(visible[visible.length-1]):0;
  controller.key=key;
 }
 if(!measure&&controller.lastY===y)return;
 controller.lastY=y;
 const fraction=travel>1?y/travel:0;
 const marker=controller.first+(controller.last-controller.first)*fraction;
 const minutes=svSkyMinutes(controller.points,marker);
 if(minutes!==null)controller.scroll(minutes,measure);
}
function svSkyPearl(minutes){
 const t=svSkyClamp(minutes/1439);
 // M150 106 Q320 -8 490 106, in the same coordinate system as the jewel.
 return 'translate('+(150+340*t).toFixed(2)+' '+(106-228*t*(1-t)).toFixed(2)+')';
}
function svAgendaSunset(iso){
 const scene=element('div','sv-agenda-sunset');
 const stage=element('div','sv-sunset-stage');
 stage.innerHTML=`
 <svg class="sv-sunset-dial" viewBox="0 0 640 260" aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id="sv-sunset-gold" x1="0" x2="1" y1="0" y2="0">
    <stop stop-color="#ae772e"/><stop offset=".14" stop-color="#e1ae55"/>
    <stop offset=".21" stop-color="#fff5c3"/><stop offset=".29" stop-color="#cf9a43"/>
    <stop offset=".53" stop-color="#b77e29"/><stop offset=".70" stop-color="#f0c46d"/>
    <stop offset=".81" stop-color="#ffeeb2"/><stop offset=".93" stop-color="#c88a34"/>
    <stop offset="1" stop-color="#ab7123"/>
   </linearGradient>
   <radialGradient id="sv-sunset-porcelain" cx=".35" cy=".24" r=".8">
    <stop stop-color="#fff"/><stop offset=".23" stop-color="#fffdf8"/>
    <stop offset=".42" stop-color="#f6eee4"/><stop offset=".62" stop-color="#e4d3bc"/>
    <stop offset=".80" stop-color="#c1a577"/><stop offset=".93" stop-color="#f4dca6"/>
    <stop offset="1" stop-color="#fff8e9"/>
   </radialGradient>
   <radialGradient id="sv-pearl-light">
    <stop stop-color="#fff" stop-opacity=".8"/><stop offset="1" stop-color="#ffeac3" stop-opacity="0"/>
   </radialGradient>
  </defs>
  <g fill="none" stroke-linecap="round">
   <path d="M150 106 Q320 -8 490 106" stroke="#995812" opacity=".29" stroke-width="3.3"/>
   <path d="M150 106 Q320 -8 490 106" stroke="url(#sv-sunset-gold) #d7a94f" stroke-width="2.35"/>
   <path class="sv-sunset-moon-gold" d="M150 106 Q320 -8 490 106" stroke="#ffdb83" stroke-width="1.25"/>
   <path d="M150 106 Q320 -8 490 106" transform="translate(0 -.85)" stroke="#fff1ba" stroke-width=".58"/>
  </g>
  <g class="sv-sunset-bead">
   <circle r="33" fill="url(#sv-pearl-light)"/>
   <circle r="20" fill="url(#sv-sunset-porcelain)"/>
   <image href="assets/seyveo-2030/calendar-pearl.webp?v=1" x="-25.5" y="-26" width="52" height="52"/>
  </g>
 </svg>`;
 const bead=stage.querySelector('.sv-sunset-bead');
 const landscape=element('div','sv-sunset-landscape');
 landscape.setAttribute('aria-hidden','true');
 // CSS picks an aligned set of backgrounds from the active SEYVEO theme.
 landscape.append(element('div','sv-sunset-art'),element('div','sv-sunset-blue'),element('div','sv-sunset-warm'),
  element('div','sv-sunset-twilight'),element('div','sv-sunset-night'));
 stage.prepend(landscape);
 const input=element('input','sv-sunset-switch');
 input.type='range';input.min='0';input.max='1439';input.step='1';
 input.setAttribute('aria-label','Время суток на пейзаже');
 input.title='Проведите по дуге, чтобы изменить время';
 let sun=svSkySun(iso),manual=false,frame=0,lastPaint=-1;
 const now=new Date();
 let current=iso===svTaskISO(now)?now.getHours()*60+now.getMinutes():720,target=current;
 const paint=()=>{
  const minutes=Math.round(current);
  if(lastPaint===minutes)return;
  lastPaint=minutes;
  const phase=svSkyLight(minutes,sun);
  for(const key of ['night','twilight','warm','blue'])scene.style.setProperty('--sky-'+key,phase[key].toFixed(3));
  bead.setAttribute('transform',svSkyPearl(minutes));
  const time=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  input.value=String(minutes);
  input.setAttribute('aria-valuetext',phase.label+', '+time);
 };
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 let lastFrame=0;
 function step(stamp){
  frame=0;
  if(!scene.isConnected)return;
  const elapsed=svSkyClamp(stamp-lastFrame,1,80);
  lastFrame=stamp;
  current+=(target-current)*(1-Math.exp(-elapsed/52));
  if(Math.abs(target-current)<.45)current=target;
  paint();
  if(current!==target)frame=requestAnimationFrame(step);
 }
 function stop(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;target=current;
 }
 input.addEventListener('pointerdown',()=>{manual=true;stop()});
 for(const type of ['pointerup','pointercancel','lostpointercapture','blur'])
  input.addEventListener(type,()=>{manual=false});
 input.addEventListener('input',()=>{
  stop();current=target=svSkyClamp(Number(input.value),0,1439);paint();
 });
 stage.append(input);scene.append(stage);
 paint();
 svSkyControllers.set(scene,{
  weather(){sun=svSkySun(iso);lastPaint=-1;paint()},
  scroll(minutes,instant){
   if(manual)return;
   if(instant||reduced.matches){stop();current=target=minutes;paint();return}
   target=minutes;
   if(!frame){lastFrame=performance.now();frame=requestAnimationFrame(step)}
  }
 });
 return scene;
}
window.addEventListener('seyveo:weather-updated',()=>{
 const scene=list.querySelector('.sv-agenda-sunset');
 svSkyControllers.get(scene)?.weather();
});

function svAgendaReturnToday(){
 if(!svAgendaIsOpen())return;
 clearTimeout(svAgendaIdleTimer);
 const today=svTaskISO(new Date());
 svAgendaJumpToDate(today);
 svAgendaPlaceDate(today,true);
}
function svAgendaQueueIdleReturn(){
 clearTimeout(svAgendaIdleTimer);
 if(!svAgendaIsOpen()||svAgendaDayOnly()||document.hidden||svAgendaPointerHeld)return;
 const today=svTaskISO(new Date());
 if(svTaskSelectedDate===today&&svAgendaRailFirst()===today)return;
 svAgendaIdleTimer=setTimeout(()=>{
  if(!svAgendaIsOpen()||document.hidden)return;
  if(dialog.open||document.querySelector('dialog[open]')||
     document.documentElement.matches('.sv-global-search-open,[data-sv-weather-mode="true"]')){
   svAgendaQueueIdleReturn();return;
  }
  svAgendaReturnToday();
 },SV_AGENDA_IDLE_RETURN);
}
const svTaskCategory=item=>item.category==='work'||item.category==='personal'?item.category:(item.source==='work'?'work':'personal');
/* All categories are always visible; colors distinguish them without screen filters. */
const svTaskMatchesCategory=()=>true;
/* Conservative offline suggestion; the person can always change the category. */
/* Calendar events happen; tasks can be checked off. Preserve explicit choices. */
function svInferEntryType(title){
 const value=String(title||'').toLocaleLowerCase('ru-RU');
 if(/(^|[^а-яё])(напомни|напоминан|купить|подготовить|отправить|оплатить|сделать|проверить|забрать|заказать|позвонить|написать|выслать|убрать|помыть|сдать|завершить|задач)/u.test(value))return 'task';
 if(/(^|[^а-яё])(встреч|встрет|поездк|созвон|совещан|конференц|тренировк|заняти|урок|приём|прием|праздник|день рождени|обед|ужин|концерт|путешеств|мероприят)/u.test(value))return 'event';
 return 'task';
}
function svTaskEntryType(item){return item.entryType==='event'?'event':'task';}
function svTaskDotTone(item){
 const tones=['orange','green','red','blue','yellow','purple'];
 if(tones.includes(item.tone))return item.tone;
 let hash=0;
 for(const char of String(item.id||item.title))hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
 return tones[hash%tones.length];
}
function svSuggestTaskCategory(title){
 const value=String(title||'').toLocaleLowerCase('ru-RU');
 // Explicit intent takes priority over keywords in the remaining phrase.
 if(/^(?:личное|личный|для себя|по личным делам|домашнее)(?=$|[^а-яё])/u.test(value))return 'personal';
 if(/^(?:рабочее|рабочий|рабочая|по работе|для работы|бизнес)(?=$|[^а-яё])/u.test(value))return 'work';
 return /(^|[^а-яё])(клиент|заказчик|поставщик|сотрудник|коллега|контрагент|офис|договор|счёт|счет|отчёт|отчет|совещани|проект|работ|рабоч|бизнес|делов|начальник|бухгалтер|зарплат|командиров|брифинг|планерк)/u.test(value)?'work':'personal';
}
window.SEYVEO_TASK_CLASSIFY=Object.freeze({type:svInferEntryType,category:svSuggestTaskCategory});
function svTaskISO(d){
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function svTaskDate(iso){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return null;
 const d=new Date(iso+'T12:00:00');
 return Number.isNaN(d.getTime())||svTaskISO(d)!==iso?null:d;
}
function svTaskShiftDay(iso,days){
 const d=svTaskDate(iso)||new Date();
 d.setDate(d.getDate()+days);
 return svTaskISO(d);
}
/* Read-only demonstration, shown only before the user has any records. */
const SV_AGENDA_SCENES=Object.freeze([
 {time:'12:00',title:'Подготовить демо'},
 {time:'16:30',title:'Встреча в студии',subtitle:'Студия 2',highlight:true},
 {time:'19:00',title:'Забрать заказ'}
]);
function svAgendaSceneEntries(today){
 return SV_AGENDA_SCENES.map((item,index)=>({
  ...item,id:'scene:'+index,due:today,category:'personal',entryType:'event',sourceStore:'scene'
 }));
}
function svTaskPalette(task){return svTaskCategory(task)==='work'?'blue':'neutral';}
/* The day ticker and agenda share one selected date. Scrolling updates the
 * ticker in the legacy grouped agenda; Calendar instead selects one day. */
function svAgendaMarkSelected(iso){
 if(!svTaskDate(iso))return;
 if(iso!==svTaskSelectedDate)svAgendaExpandedDay='';
 svTaskSelectedDate=iso;
 const nav=document.getElementById('svTasksDateNav');
 const todayButton=nav?.querySelector('.sv-agenda-today-return');
 if(todayButton)todayButton.hidden=iso===svTaskISO(new Date());
 if(!nav?.querySelector('.sv-agenda-day[data-day="'+iso+'"]')||
    iso<svTaskShiftDay(svAgendaRailAnchor,-19)||iso>svTaskShiftDay(svAgendaRailAnchor,32)){
  svAgendaRenderNav(svAgendaLastRows);
  return;
 }
 if(nav.dataset.monthSelected!==iso.slice(0,7)){
  nav.dataset.monthSelected=iso.slice(0,7);
  const date=svTaskDate(iso),month=svDateFormatter({month:'long'}).format(date);
  const name=nav.querySelector('.sv-agenda-month-name'),year=nav.querySelector('.sv-agenda-year');
  if(name)name.textContent=month.charAt(0).toLocaleUpperCase('ru-RU')+month.slice(1);
  if(year)year.textContent=String(date.getFullYear());
  nav.dataset.agendaYear=String(date.getFullYear());
  svAgendaPaintYearEmblem(nav.querySelector('.sv-agenda-year-emblem'),date.getFullYear());
  if(year&&nav.dataset.zoom==='year')
   nav.querySelector('.sv-agenda-month-heading')?.setAttribute('aria-label',year.textContent+' · Свернуть до недели');
  // The month displayed in the shared Work header must follow the day rail.
  document.dispatchEvent(new CustomEvent('seyveo:agenda-month-changed',{
   detail:{month:name?.textContent,year:year?.textContent}
  }));
 }
 svAgendaPaintMonth(nav,svAgendaLastRows,iso);
 if(svAgendaZoom==='year')svAgendaPaintYear(nav,iso);
 for(const button of nav.querySelectorAll('.sv-agenda-day')){
  const selected=button.dataset.day===iso;
  button.setAttribute('aria-pressed',String(selected));
  button.tabIndex=selected?0:-1;
  if(selected)button.dataset.selected='true';
  else delete button.dataset.selected;
 }
}
/* Cache the positions of day headings. A long flick then costs one binary
 * search per animation frame, rather than a layout read for every date. */
function svAgendaGetAnchors(){
 // A hidden Work tab has zero-size groups; never cache those coordinates.
 if(!list.clientHeight||!list.getClientRects().length){svAgendaAnchorCache=null;return [];}
 const layoutKey=[list.clientWidth,list.clientHeight,list.scrollHeight].join(':');
 if(!svAgendaAnchorCache||svAgendaAnchorCache.layoutKey!==layoutKey){
  const listTop=list.getBoundingClientRect().top+list.clientTop;
  const currentScroll=list.scrollTop;
  svAgendaAnchorCache=[...list.querySelectorAll('.sv-agenda-day-group > .sv-agenda-section-heading')]
   .filter(heading=>heading.parentElement.getClientRects().length)
   .map(heading=>({iso:heading.dataset.weatherDate||null,key:heading.dataset.weatherDate||heading.querySelector('strong')?.textContent,heading,top:Math.max(0,currentScroll+heading.parentElement.getBoundingClientRect().top-listTop)}));
  svAgendaAnchorCache.layoutKey=layoutKey;
 }
 return svAgendaAnchorCache;
}
function svAgendaAnchorAt(position){
 const anchors=svAgendaGetAnchors();
 if(!anchors.length)return null;
 let low=0,high=anchors.length-1,result=0;
 while(low<=high){
  const mid=(low+high)>>1;
  if(anchors[mid].top<=position){result=mid;low=mid+1;}
  else high=mid-1;
 }
 return anchors[result];
}
let svAgendaFadeHeading=null,svAgendaActiveHeading=null;
function svAgendaSyncPinnedDate(){
 const panel=list.parentElement;
 if(!panel)return;
 let slot=panel.querySelector('#svAgendaPinnedDate');
 if(!slot){slot=element('div','sv-agenda-pinned-date');slot.id='svAgendaPinnedDate';list.before(slot);}
 const current=svAgendaAnchorAt(list.scrollTop+1);
 // The active date already has the calendar's bottom rule above it.
 // Hide only its duplicate divider, keeping the row's geometry unchanged.
 const activeHeading=current?.heading||null;
 if(svAgendaActiveHeading!==activeHeading){
  svAgendaActiveHeading?.removeAttribute('data-sv-active-day');
  svAgendaActiveHeading=activeHeading;
  activeHeading?.setAttribute('data-sv-active-day','');
 }
 const traveled=current?Math.max(0,list.scrollTop-current.top):0;
 const fadeHeading=traveled>0.5?current.heading:null;
 if(svAgendaFadeHeading!==fadeHeading){
  if(svAgendaFadeHeading){
   svAgendaFadeHeading.removeAttribute('data-sv-edge-fade');
   svAgendaFadeHeading.style.removeProperty('--sv-agenda-edge-opacity');
  }
  svAgendaFadeHeading=fadeHeading;
  if(fadeHeading)fadeHeading.setAttribute('data-sv-edge-fade','');
 }
 if(fadeHeading){
  const alpha=String(Math.min(1,traveled/12).toFixed(2));
  if(fadeHeading.style.getPropertyValue('--sv-agenda-edge-opacity')!==alpha)
   fadeHeading.style.setProperty('--sv-agenda-edge-opacity',alpha);
 }
 if(!current){slot.replaceChildren();delete slot.dataset.key;return;}
 if(slot.dataset.key===current.key&&slot.firstElementChild)return;
 slot.dataset.key=current.key;
 slot.replaceChildren(svAgendaSection(current.iso,current.iso?undefined:current.heading.querySelector('strong')?.textContent||'Без даты'));
 document.dispatchEvent(new Event('seyveo:agenda-pinned-date-changed'));
}
/* Every dated section must be able to reach the top of the actual list. */
function svAgendaEnsureReachable(top){
 if(!list.clientHeight||!Number.isFinite(top))return;
 let tail=list.querySelector(':scope > .sv-agenda-scroll-tail');
 if(!tail){
  tail=element('div','sv-agenda-scroll-tail');
  tail.setAttribute('aria-hidden','true');
  list.append(tail);
 }
 const missing=Math.ceil(top-Math.max(0,list.scrollHeight-list.clientHeight));
 if(missing>0){
  const height=Math.ceil(tail.getBoundingClientRect().height)+missing+3;
  tail.style.setProperty('--sv-agenda-tail-height',height+'px');
  svAgendaAnchorCache=null;
 }
}
function svAgendaPrepareTail(){
 if(!list.clientHeight||svAgendaDayOnly())return;
 const last=svAgendaGetAnchors().filter(item=>item.iso).pop();
 if(last)svAgendaEnsureReachable(last.top);
}
let svAgendaDateJumpToken=0,svAgendaDateJumpFrame=0;
function svAgendaCancelDateJump(){
 ++svAgendaDateJumpToken;
 if(svAgendaDateJumpFrame)cancelAnimationFrame(svAgendaDateJumpFrame);
 svAgendaDateJumpFrame=0;
 svAgendaJumpThrough=0;
}
function svAgendaScrollToDate(iso){
 svAgendaCancelDateJump();
 svAgendaAnchorCache=null;
 svAgendaPrepareTail();
 const anchor=svAgendaGetAnchors().find(item=>item.iso===iso);
 if(!anchor)return false;
 const target=Math.ceil(Math.max(0,anchor.top));
 svAgendaEnsureReachable(target);
 const start=list.scrollTop,distance=target-start;
 const glide=!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&Math.abs(distance)<=list.clientHeight*2.5;
 const token=svAgendaDateJumpToken;
 const duration=glide?Math.min(420,Math.max(180,Math.abs(distance)*.8)):0;
 const started=performance.now();
 svAgendaJumpThrough=Infinity;
 const finish=()=>{
  if(token!==svAgendaDateJumpToken)return;
  svAgendaAnchorCache=null;
  const finalAnchor=svAgendaGetAnchors().find(item=>item.iso===iso);
  if(finalAnchor){
   const finalTop=Math.ceil(finalAnchor.top);
   svAgendaEnsureReachable(finalTop);
   list.scrollTo({top:finalTop,behavior:'instant'});
  }
  svAgendaSyncPinnedDate();
  svAgendaMarkSelected(iso);
  svAgendaDateJumpFrame=0;
  svAgendaJumpThrough=Date.now()+100;
 };
 const advance=now=>{
  if(token!==svAgendaDateJumpToken)return;
  const progress=duration?Math.min(1,(now-started)/duration):1;
  const eased=1-Math.pow(1-progress,3);
  list.scrollTo({top:start+distance*eased,behavior:'instant'});
  if(progress<1){svAgendaDateJumpFrame=requestAnimationFrame(advance);return;}
  finish();
 };
 if(duration&&Math.abs(distance)>1)svAgendaDateJumpFrame=requestAnimationFrame(advance);
 else finish();
 return true;
}
/* Minimize the approved 60px dock only while a touch user reads My Tasks.
 * Material, icons and global navigation are never modified. */
const svAgendaDockMedia=window.matchMedia('(max-width:699px) and (hover:none) and (pointer:coarse)');
let svAgendaDockPreviousY=0,svAgendaDockTravel=0,svAgendaDockDirection=0,svAgendaDockPauseUntil=0;
function svAgendaShowDock(){
 if(document.documentElement.classList.contains('sv-agenda-dock-minimized'))
  document.documentElement.classList.remove('sv-agenda-dock-minimized');
}
function svAgendaPauseDockMotion(){
 svAgendaDockPauseUntil=Date.now()+750;
 svAgendaDockPreviousY=list.scrollTop;
 svAgendaDockTravel=0;
 svAgendaDockDirection=0;
 svAgendaShowDock();
}
function svAgendaSyncDockFromScroll(){
 // Navigation capsules never disappear or move during a vertical flick.
 svAgendaDockPreviousY=list.scrollTop;
 svAgendaShowDock();
}
function svAgendaJumpToDate(iso){
 svAgendaPauseDockMotion();
 svAgendaMarkSelected(iso);
 svAgendaPlaceDate(iso);
 svAgendaQueueIdleReturn();
 svAgendaUserInteracted=true;
 if(svAgendaDayOnly()){
  svAgendaCancelDateJump();
  render();
  list.scrollTop=0;
  svAgendaAnchorCache=null;
  svAgendaSyncPinnedDate();
  if(svAgendaHours)svAgendaHoursAlign();else svAgendaSkyAtScroll(true);
  return;
 }
 const staleEmpty=list.querySelector('[data-empty-day]:not([data-empty-day="'+iso+'"])');
 if(!staleEmpty&&svAgendaScrollToDate(iso))return;
 // Dates without entries still have a selectable heading.
 render();
 svAgendaScrollToDate(iso);
}
/* Keep imported events and Today navigation in sync with the unified agenda. */
window.addEventListener('seyveo:calendar-imported',()=>{if(!$('tasksPage')?.hidden)render()});
window.addEventListener('seyveo:agenda-go-today',svAgendaReturnToday);
// A verified Sayvi save can take the person to the exact date of that task.
// This only moves the existing agenda viewport; it never creates a record.
window.addEventListener('seyveo:tasks-focus-date',event=>{
 const iso=event.detail?.date;
 if(!svTaskDate(iso))return;
 if(svAgendaIsOpen()&&svAgendaWasOpen){svAgendaJumpToDate(iso);return;}
 svAgendaRequestedDate=iso;
 if(location.hash!=='#agenda')location.hash='#agenda';
 svAgendaQueueEntry();
});
function svAgendaSyncFromScroll(){
 svAgendaSyncPinnedDate();
 if(svAgendaDayOnly()){svAgendaSkyAtScroll();return;}
 if(Date.now()<svAgendaJumpThrough||Date.now()<svAgendaOpeningUntil||document.getElementById('svWorkShell')?.dataset.agendaScroll!=='true')return;
 const scrollRange=list.scrollHeight-list.clientHeight;
 if(scrollRange<35)return; // All days fit on screen: retain the explicitly chosen date.
 // A long inertial flick stays on the browser's native compositor. Only
 // the current date is synchronized, via a binary search over cached anchors.
 // Match the pinned heading, rather than selecting the next visible day early.
 const focus=list.scrollTop+1;
 const current=svAgendaAnchorAt(focus);
 const iso=current?.iso;
 if(iso&&iso!==svTaskSelectedDate){
  svAgendaMarkSelected(iso);
  svAgendaPlaceDate(iso);
 }
 svAgendaQueueIdleReturn();
}
function svAgendaRailFirst(strip=$('svTasksDateNav')?.querySelector('.sv-agenda-week')){
 const width=strip?.querySelector('.sv-agenda-day')?.getBoundingClientRect().width;
 if(!width)return '';
 const index=Math.max(0,Math.round(strip.scrollLeft/width));
 return strip.firstElementChild.children[index]?.dataset.day||'';
}
function svAgendaPlaceDate(iso,forceFirst=false,strip=$('svTasksDateNav')?.querySelector('.sv-agenda-week')){
 const button=strip?.querySelector('.sv-agenda-day[data-day="'+iso+'"]');
 const width=button?.getBoundingClientRect().width;
 if(!width||!strip.clientWidth)return;
 const index=Array.prototype.indexOf.call(button.parentElement.children,button);
 const current=Math.round(strip.scrollLeft/width);
 if(forceFirst||index<current||index>=current+7){
  strip.scrollTo({left:width*index,behavior:'instant'});
 }
 // Scroll events generated by alignment are not browsing gestures.
 strip.dataset.leadingDate=svAgendaRailFirst(strip);
}
function svAgendaStepMonth(iso,step){
 const date=svTaskDate(iso);
 if(!date)return iso;
 const month=new Date(date.getFullYear(),date.getMonth()+step,1,12);
 const last=new Date(month.getFullYear(),month.getMonth()+1,0,12).getDate();
 month.setDate(Math.min(date.getDate(),last));
 return svTaskISO(month);
}
const svAgendaIsWeekend=day=>day.getDay()===0||day.getDay()===6;
function svAgendaHoliday(iso){
 const holiday=window.SEYVEO_CALENDAR_PICKER_DATA?.holidayForDate?.(iso);
 return holiday?.kind==='public'?holiday.name:'';
}
function svAgendaHolidayDot(cell){
 const dot=element('i','sv-agenda-holiday-dot');
 dot.setAttribute('aria-hidden','true');cell.append(dot);
}
function svAgendaPaintMonth(nav,rows,iso){
 const grid=nav?.querySelector('.sv-agenda-month-cells');
 const chosen=svTaskDate(iso);
 if(!grid||!chosen)return;
 const first=new Date(chosen.getFullYear(),chosen.getMonth(),1,12);
 const start=svTaskShiftDay(svTaskISO(first),-((first.getDay()+6)%7));
 const count=new Date(chosen.getFullYear(),chosen.getMonth()+1,0,12).getDate();
 const size=Math.ceil((count+(first.getDay()+6)%7)/7)*7;
 const entries=new Set(rows.filter(row=>row.due&&row.sourceStore!=='scene').map(row=>row.due));
 const month=iso.slice(0,7),today=svTaskISO(new Date());
 const signature=JSON.stringify([month,today,!!window.SEYVEO_CALENDAR_PICKER_DATA?.holidayForDate,[...entries].sort()]);
 if(grid.dataset.monthSignature!==signature){
  grid.dataset.monthSignature=signature;
  grid.replaceChildren();
  for(let i=0;i<7;i++){
   const label=svDateFormatter({weekday:'short'}).format(svTaskDate(svTaskShiftDay(start,i))).replace('.','');
   const node=element('span','sv-agenda-month-weekday',label);
   if(i>=5)node.dataset.weekend='true';
   node.setAttribute('aria-hidden','true');grid.append(node);
  }
  for(let i=0;i<size;i++){
   const date=svTaskShiftDay(start,i),day=svTaskDate(date);
   const button=element('button','sv-agenda-month-day');
   button.type='button';button.dataset.monthDay=date;button.dataset.agendaControl='month-'+date;
   button.append(element('span','sv-agenda-month-number',String(day.getDate())));
   if(date.slice(0,7)!==month)button.dataset.outside='true';
   if(entries.has(date))button.dataset.hasEntries='true';
   if(svAgendaIsWeekend(day))button.dataset.weekend='true';
   const holiday=svAgendaHoliday(date);
   if(holiday)svAgendaHolidayDot(button);
   if(date===today)button.setAttribute('aria-current','date');
   button.setAttribute('aria-label',svDateFormatter({weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(day)+(holiday?', '+holiday:'')+(entries.has(date)?', есть записи':''));
   button.addEventListener('click',()=>svAgendaJumpToDate(date));
   button.addEventListener('keydown',event=>{
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[event.key];
    if(!delta)return;
    event.preventDefault();
    const target=svTaskShiftDay(date,delta);
    svAgendaJumpToDate(target);
    nav.querySelector('[data-month-day="'+target+'"]')?.focus({preventScroll:true});
   });
   grid.append(button);
  }
 }
 for(const button of grid.querySelectorAll('[data-month-day]')){
  const selected=button.dataset.monthDay===iso;
  button.setAttribute('aria-pressed',String(selected));button.tabIndex=selected?0:-1;
 }
}
// Decorative civil-year emblem: lunar-cycle artwork, not a label for individual days.
const SV_AGENDA_YEAR_SIGNS = [
 ["M8 23C4 22 3 19 5.2 16.4c1.7-2 4.1-3.1 7.3-3.6 1-2.7 2.8-4.1 5-4.4.4-2.7 3.9-3.7 5.4-1.6.7 1 .8 2.3.2 3.4l6 2.5c1.3.6 1.3 2 .3 2.7-2.5 1.9-5.8 1.4-8 2.7-1.6.9-1 2.2-3.4 3.5l4.4.7-.5 2.2H10.7c-5.9 1.4-9.6.2-9.8-2.7-.1-1.1.4-2 1.3-2.7-1 3.6 3.1 4.7 5.8 3.8Z","M18.1 10.1q1.6-2.1 3-1.6M23.4 12.2l.8.2"],
 ["M10.1 9.1C7.2 8.6 5 6.8 3.4 4c-.5 4.1.7 7 3.7 8.4L3.2 14l3.3 2.6 4-.8 1 5.8 4.5 5.2 4.5-5.2 1-5.8 4 .8 3.3-2.6-3.9-1.6C28 11 29.2 8.1 28.6 4c-1.6 2.8-3.8 4.6-6.7 5.1-3.3-2.5-8.5-2.5-11.8 0Z","M13 21q3-1.7 6 0M11 13.5h2m6 0h2"],
 ["M7.1 11.1C3.9 8.9 5.5 4.2 9 5.2l3.2 2c2.4-.8 5.3-.8 7.6 0l3.2-2c3.5-1 5.1 3.7 1.9 5.9 2.3 3.5 3.1 7.9 1.1 10.7-2 2.8-6.3 4.2-10 5.1-3.7-.9-8-2.3-10-5.1-2-2.8-1.2-7.2 1.1-10.7Z","M16 8.5v3.7M10.1 10.3l2.4 2m9.4-2-2.4 2M8 15.4l3.5 1m12.5-1-3.5 1M9 19.3l3.5.8m10.5-.8-3.5.8M13.5 21.5l2.5 2 2.5-2"],
 ["M11.5 26.8c-4-1.6-5.9-5-4.9-8.7.7-2.5 2.6-4 5.3-4.9-2.9-3.2-5.2-8.5-4-10.9 1.2-2.6 5.8 1.1 7.6 8.7.1-6.6 2.3-10.9 4.6-9.3 2.4 1.6-.4 8.3-1.8 11.5 3.4.3 4.9 1.8 5.9 4.1l2.9 2.8c.8.8.3 2-1 2.4l-3.7.7c-1.3 2.5-5.1 4.4-10.9 3.6Z","M10 5q2.3 2.3 3.4 6.8m5-7.2q.4 2.5-1.1 7m3.3 6.1.6.2"],
 ["M7.8 26.7c-1.8-4.2-.7-8.1 2.2-10.7l-4.4-.1L8 12.4 4 11l5-3.1L7.7 4.6l5.1 2.6L16 2.8l1.5 4.1 4.2-2 .5 4.2 5.9 2.6 1.1 4.5-5.4 1.9-3.4-.9-2.9 2.1 4.2.7c-.8 2.6-3 3.7-5.8 3.2l-1.2 4.4Z","M21.3 11.7l2.2.5M14.4 11q-3.5 2.2-4.8 5.5M25.4 16.1q3.7 1.6 3.1 5.1"],
 ["M7.6 25.9c-3.4 0-5.4-1.6-5.4-4.1 0-3.3 3.9-4.6 7.1-4.6H18c1.6 0 2.6-.5 2.6-1.3 0-1.1-1.4-1.5-3.9-1.5-4.7 0-7.1-2-7.1-5 0-3.8 4-6.4 8.4-6.4h3.4c3.9 0 7.5 2.5 8.2 5.4-2.7 2-7.6 2.8-10.9 1.4-1.3-.5-2.5-.6-2.6.2-.1.9 1.7 1 3.8 1.2 4.2.4 7 2.2 7 5 0 3.1-3.1 5.5-7.7 5.5H9.8c-.9 0-1.4.3-1.4.9s.7.8 1.6.8h11.3c-2.3 2.7-7.5 2.5-13.7 2.5Z","M22.8 6.5l1 .1"],
 ["M4.6 27.1c1.1-4.8 4.5-8.8 9.4-11.6l-.1-2.8 3-3.2.4-6.1 3.2 2.4 3.4-2.2-.6 5 3.2 4.1 3.1 5.1-2 3.9-3.5.2-3.2-3c-1.7 2.6-3 5.1-3.3 8.2Z","M6.9 25.3c1.7-3.6 5.1-7.2 9.4-9.5M22 12.4l1.2.5M26.1 17.9l.8.8"],
 ["M5.2 9.8c-2.1-4 1.1-7.8 5.8-7 3.2.5 5.1 2.9 4.9 5.5 1.4-3.7 4.4-5.7 7.5-5.5 5.2.3 6.7 5.6 2.8 8.3l2.4 3.2-4.2.7-3.3-1-1.2 6.2-1.8 5.9-2.4-1.8-2.3 1.8-1.9-5.8-1.2-6.2-3.4.9-4.2-.7 2.5-3.2Z","M10 9C5.7 10 5.5 5.3 9 4.9q3.5-.4 4.6 3.8m8.3 0q1.8-1.3 3 .1m-13.4 6 .8.2m7.4-.2.8-.2"],
 ["M16 5.8c4.8 0 8.4 2.7 9.2 6.1a4.1 4.1 0 1 1 1 7.5c-.9 4.5-5.1 7.7-10.2 7.7S6.7 23.9 5.8 19.4a4.1 4.1 0 1 1 1-7.5c.8-3.4 4.4-6.1 9.2-6.1Z","M11.2 11.2Q14 9.6 16 13q2-3.4 4.8-1.8M11.8 17.5h.8m6.8 0h.8M12.5 22q3.5 2 7 0M4.8 15.5l.7.8m21-1 .7-.8"],
 ["M6.7 26.4c-.3-4.1 2.7-7.6 6.9-10.2l.7-4.6c-3.8-1.1-5.5-4.1-3.7-5.3 1-.7 2.4-.2 3.5 1-.5-2 .1-4 1.6-4.2 1.5-.2 2.2 1.6 2.4 3.3.4-2 1.9-3.3 3.1-2.3 1 .9.8 2.7.5 3.4 3.2.8 4.8 2.9 5 5.6l3.2 2.6-4.2 1.4c.5 2.8-1.8 4.5-3.2 3.6-.5 2.4-.2 3.7.6 5.7Z","M20.8 13.5l1.1.3M13.6 24.7c.8-2.8 2.3-4.9 4.1-6.3"],
 ["M6.2 26.7c.1-4.7 2.3-7.7 6-10l-.7-4.5-4 4.3-.8-3.3 2.5-6.1L14 3.4l5 2.3 2.8 5.9 6.7 3.6-.7 4-4.1 2.2-3.3-.8-.9 6.1Z","M14.2 8.4q2 1.6.6 5.6l-2.1 3.5M20.2 12.8l1 .4m3.8 3.1 1 .3"],
 ["M5.1 18.5c0-3.6 1.7-6.1 4.7-7.5l-.5-6 5.6 3.7q3.4-1 6.7.2l3-3.4.7 6.1 2.1 2.8 2.9.9-.2 5.7-4.9 2.6-4.6.1c-4.2 2.9-11.9 2.1-14.4-1.2-.9-1.1-1.1-2.7-1.1-4Z","M13 10.1l-1.8-2.4m11.3 6 .6.2M26.2 16.5l3 .7m-2.9 2.2.3-.8m1.3 1.2.3-.7"]
];
function svAgendaPaintYearEmblem(emblem,year){
 if(!emblem)return;
 const count=SV_AGENDA_YEAR_SIGNS.length;
 const index=((year-2020)%count+count)%count;
 if(emblem.dataset.sign===String(index))return;
 emblem.dataset.sign=String(index);
 const [outline,etch]=SV_AGENDA_YEAR_SIGNS[index];
 emblem.innerHTML=`<svg viewBox="0 0 32 32" fill="none" focusable="false" stroke-linecap="round" stroke-linejoin="round"><defs><linearGradient id="sv-agenda-jade-relief" x1=".13" y1="0" x2=".8" y2="1"><stop/><stop offset=".36"/><stop offset=".75"/><stop offset="1"/></linearGradient></defs><path class="sv-year-shade" d="${outline}" stroke-width="1.75" opacity=".19" transform="translate(.14 .4)"/><path class="sv-year-ink" d="${outline}" stroke-width="1.48"/><path class="sv-year-glint" d="${outline}" stroke-width=".34" opacity=".63" transform="translate(-.24 -.28)"/><path class="sv-year-ink" d="${etch}" opacity=".85" stroke-width=".91"/></svg>`;
}
function svAgendaPaintYear(nav,iso){
 const grid=nav?.querySelector('.sv-agenda-year-cells'),date=svTaskDate(iso);
 if(!grid||!date)return;
 const year=date.getFullYear(),today=svTaskISO(new Date());
 const yearSignature=String(year)+'/'+Boolean(window.SEYVEO_CALENDAR_PICKER_DATA?.holidayForDate);
 if(grid.dataset.yearSignature!==yearSignature){
  grid.dataset.yearSignature=yearSignature;
  grid.replaceChildren();
  for(let m=0;m<12;m++){
   const first=new Date(year,m,1,12),month=svTaskISO(first).slice(0,7);
   const name=svDateFormatter({month:'long'}).format(first);
   const button=element('button','sv-agenda-year-month');
   button.type='button';button.dataset.yearMonth=month;
   button.setAttribute('aria-label',name+' '+year);
   button.append(element('strong','',name));
   const days=element('span','sv-agenda-mini-days');
   days.setAttribute('aria-hidden','true');
   const count=new Date(year,m+1,0,12).getDate();
   for(let i=0;i<(first.getDay()+6)%7;i++)days.append(element('span'));
   for(let i=1;i<=count;i++){
    const cell=element('span','',String(i));
    cell.dataset.miniDay=month+'-'+String(i).padStart(2,'0');
    if((first.getDay()+6+i-1)%7>=5)cell.dataset.weekend='true';
    if(svAgendaHoliday(cell.dataset.miniDay))cell.dataset.holiday='true';
    if(cell.dataset.miniDay===today)cell.className='is-today';
    days.append(cell);
   }
   button.append(days);
   button.addEventListener('click',()=>{
    const target=svAgendaStepMonth(svTaskSelectedDate,m-(svTaskDate(svTaskSelectedDate)?.getMonth()??m));
    svAgendaHours=false;svAgendaListBeforeHours=null;
    nav.svAgendaSetZoom?.('month');
    svAgendaJumpToDate(target);
    $('svTasksDateNav')?.querySelector('[data-month-day="'+target+'"]')?.focus({preventScroll:true});
   });
   grid.append(button);
  }
 }
 for(const button of grid.children)button.setAttribute('aria-pressed',String(button.dataset.yearMonth===iso.slice(0,7)));
 for(const mark of grid.querySelectorAll('.is-selected'))mark.classList.remove('is-selected');
 grid.querySelector('[data-mini-day="'+iso+'"]')?.classList.add('is-selected');
}
const SV_AGENDA_SCALES=['week','month','year'];
let svAgendaZoomSizeObserver=null;
function svAgendaInstallZoom(nav,strip){
 const pane=(mode,child)=>{
  const panel=element('div','sv-agenda-zoom-pane sv-agenda-zoom-'+mode);
  panel.append(child);return panel;
 };
 const monthCells=element('div','sv-agenda-month-cells');
 monthCells.setAttribute('role','group');monthCells.setAttribute('aria-label','Даты месяца');
 const yearCells=element('div','sv-agenda-year-cells');
 yearCells.setAttribute('role','group');yearCells.setAttribute('aria-label','Месяцы года');
 const panes=[pane('week',strip),pane('month',monthCells),pane('year',yearCells)];
 const viewport=element('div','sv-agenda-zoom-viewport');
 viewport.id='svAgendaZoomViewport';viewport.append(...panes);
 const heading=nav.querySelector('.sv-agenda-month-heading');
 heading.setAttribute('aria-controls',viewport.id);
 let drag=null,skipClickUntil=0;
 const index=()=>SV_AGENDA_SCALES.indexOf(svAgendaZoom);
 const height=i=>Math.ceil(panes[i].getBoundingClientRect().height);
 function draw(progress){
  const dock=$('svAgendaFlatDock');
  const dockRect=dock?.getBoundingClientRect();
  const top=viewport.getBoundingClientRect().top;
  // Measure the usable area, including device insets and the real dock height.
  const available=dockRect?.height?Math.max(0,Math.floor(dockRect.top-top-10)):0;
  const target=available+'px';
  if(yearCells.style.getPropertyValue('--sv-year-room')!==target)
   yearCells.style.setProperty('--sv-year-room',target);
  const first=Math.floor(progress),last=Math.min(2,first+1),t=progress-first;
  const h1=height(first),h2=height(last)||h1;
  if(h1)viewport.style.height=(h1+(h2-h1)*t)+'px';
  panes.forEach((p,i)=>{p.style.opacity=String(Math.max(0,1-Math.abs(i-progress)))});
 }
 function sync(){
  const i=index(),focused=document.activeElement;
  nav.dataset.zoom=svAgendaZoom;
  if(i===2)svAgendaPaintYear(nav,svTaskSelectedDate);
  if(panes.some((p,j)=>j!==i&&p.contains(focused)))heading.focus({preventScroll:true});
  panes.forEach((p,j)=>{p.inert=j!==i;p.setAttribute('aria-hidden',String(j!==i))});
  draw(i);
  const modeAction=['Развернуть месяц','Развернуть год','Свернуть до недели'][i];
  heading.setAttribute('aria-label',i===2?heading.querySelector('.sv-agenda-year').textContent+' · '+modeAction:modeAction);
  nav.querySelector('[data-agenda-control="prev"]')?.setAttribute('aria-label',['Предыдущая неделя','Предыдущий месяц','Предыдущий год'][i]);
  nav.querySelector('[data-agenda-control="next"]')?.setAttribute('aria-label',['Следующая неделя','Следующий месяц','Следующий год'][i]);
  if(i===0)svAgendaPlaceDate(svTaskSelectedDate,false,strip);
 }
 nav.svAgendaSetZoom=mode=>{
  if(!SV_AGENDA_SCALES.includes(mode))return;
  svAgendaZoom=mode;sync();svAgendaAnchorCache=null;svAgendaPauseDockMotion();
 };
 const step=n=>nav.svAgendaSetZoom(SV_AGENDA_SCALES[svSkyClamp(index()+n,0,2)]);
 heading.addEventListener('click',()=>nav.svAgendaSetZoom(SV_AGENDA_SCALES[(index()+1)%3]));
 heading.addEventListener('keydown',event=>{
  if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
  event.preventDefault();step(event.key==='ArrowDown'?1:-1);
 });
 viewport.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||drag)return;
  skipClickUntil=0;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY,axis:''};
 });
 viewport.addEventListener('pointermove',event=>{
  if(drag?.id!==event.pointerId)return;
  const dy=event.clientY-drag.y,dx=event.clientX-drag.x,i=index();
  if(!drag.axis){
   if(Math.max(Math.abs(dx),Math.abs(dy))<8)return;
   drag.axis=Math.abs(dx)>=Math.abs(dy)?'x':'y';
   if(drag.axis==='y'||i>0){try{viewport.setPointerCapture(event.pointerId)}catch{}}
  }
  if(drag.axis!=='y')return;
  const next=svSkyClamp(i+Math.sign(dy),0,2);
  if(next===2)svAgendaPaintYear(nav,svTaskSelectedDate);
  nav.dataset.zoomDragging='true';
  draw(svSkyClamp(i+dy/Math.max(100,Math.abs(height(next)-height(i))),Math.min(i,next),Math.max(i,next)));
 });
 function finish(event,cancelled=false){
  if(drag?.id!==event.pointerId)return;
  const dy=event.clientY-drag.y,dx=event.clientX-drag.x,axis=drag.axis;
  drag=null;
  if(cancelled||Math.hypot(dx,dy)>9)skipClickUntil=performance.now()+400;
  delete nav.dataset.zoomDragging;
  if(!cancelled&&axis==='x'&&index()>0&&Math.abs(dx)>=36){
   svAgendaJumpToDate(svAgendaStepMonth(svTaskSelectedDate,(dx<0?1:-1)*(index()===2?12:1)));return;
  }
  if(axis!=='y')return;
  void viewport.offsetHeight;
  if(!cancelled&&Math.abs(dy)>=30)step(dy>0?1:-1);
  else draw(index());
 }
 viewport.addEventListener('pointerup',finish);
 viewport.addEventListener('pointercancel',event=>finish(event,true));
 viewport.addEventListener('lostpointercapture',event=>{if(event.target===viewport)finish(event,true)});
 viewport.addEventListener('pointerleave',event=>{
  if(event.pointerType==='mouse'&&!viewport.hasPointerCapture(event.pointerId))finish(event,true);
 });
 viewport.addEventListener('click',event=>{
  if(event.detail&&performance.now()<skipClickUntil){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 nav.append(viewport);sync();
 svAgendaZoomSizeObserver?.disconnect();
 if(window.ResizeObserver){
  svAgendaZoomSizeObserver=new ResizeObserver(()=>{if(!drag)draw(index());});
  for(const p of panes)svAgendaZoomSizeObserver.observe(p);
  for(const box of [$('svAgendaFlatDock'),$('svWorkShell'),nav.querySelector('.sv-agenda-week-heading')]){
   if(box)svAgendaZoomSizeObserver.observe(box);
  }
 }
}
function svAgendaRenderNav(rows){
 const panel=list.parentElement;if(!panel)return;
 let nav=panel.querySelector('#svTasksDateNav');
 if(!nav){
  nav=element('nav','sv-agenda-nav');
  nav.id='svTasksDateNav';
  nav.setAttribute('aria-label','Календарь дел');
  list.before(nav);
 }
 const today=svTaskISO(new Date());
 if(!svTaskSelectedDate)svTaskSelectedDate=today;
 const previousFirst=svAgendaRailFirst();
 // Recenter only near a loaded edge. A fresh range still has dates in both directions.
 if(!svAgendaRailAnchor||svTaskSelectedDate<svTaskShiftDay(svAgendaRailAnchor,-19)||
    svTaskSelectedDate>svTaskShiftDay(svAgendaRailAnchor,32))svAgendaRailAnchor=svTaskSelectedDate;
 const start=svTaskShiftDay(svAgendaRailAnchor,-21),end=svTaskShiftDay(svAgendaRailAnchor,41);
 const byDate=new Map();
 for(const item of rows){
  if(!item.due||item.due<start||item.due>end)continue;
  if(!byDate.has(item.due))byDate.set(item.due,[]);
  byDate.get(item.due).push(item);
 }
 const dayOnly=svAgendaDayOnly();
 const signature=JSON.stringify([start,today,dayOnly,!!window.SEYVEO_CALENDAR_PICKER_DATA?.holidayForDate,[...byDate]]);
 if(nav.dataset.modelSignature===signature&&nav.querySelector('.sv-agenda-day')){
  svAgendaMarkSelected(svTaskSelectedDate);
  return;
 }
 const focused=document.activeElement;
 const focusedControl=nav.contains(focused)?focused.dataset.agendaControl:'';
 nav.replaceChildren();
 nav.dataset.modelSignature=signature;
 nav.dataset.monthSelected=svTaskSelectedDate.slice(0,7);
 const picked=svTaskDate(svTaskSelectedDate)||new Date();
 const month=element('button','sv-agenda-month-heading');
 month.type='button';month.dataset.agendaControl=dayOnly?'zoom':'today';
 if(!dayOnly){
  month.setAttribute('aria-label','Вернуться к сегодняшнему дню');
  month.addEventListener('click',svAgendaReturnToday);
 }
 const monthName=svDateFormatter({month:'long'}).format(picked);
 const monthLabel=element('strong','sv-agenda-month-name',monthName.charAt(0).toLocaleUpperCase('ru-RU')+monthName.slice(1));
 const year=element('span','sv-agenda-year',String(picked.getFullYear()));
 nav.dataset.agendaYear=String(picked.getFullYear());
 month.append(monthLabel,year);
 if(dayOnly){
  const emblem=element('span','sv-agenda-year-emblem');
  emblem.setAttribute('aria-hidden','true');
  month.append(emblem);
  svAgendaPaintYearEmblem(emblem,picked.getFullYear());
 }

 const header=element('div','sv-agenda-week-heading');
 function weekButton(step){
  const button=element('button','sv-agenda-week-step');
  button.type='button';button.dataset.agendaControl=step<0?'prev':'next';
  button.setAttribute('aria-label',step<0?'Предыдущая неделя':'Следующая неделя');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+(step<0?'m14 5-7 7 7 7':'m10 5 7 7-7 7')+'"/></svg>';
  button.addEventListener('click',()=>{
   if(dayOnly&&svAgendaZoom!=='week'){svAgendaJumpToDate(svAgendaStepMonth(svTaskSelectedDate,step*(svAgendaZoom==='year'?12:1)));return;}
   const date=svTaskShiftDay(svAgendaRailFirst()||svTaskSelectedDate,step*7);
   svAgendaJumpToDate(date);
   svAgendaPlaceDate(date,true);
  });
  return button;
 }
 if(dayOnly){
  const returnToday=element('button','sv-agenda-today-return','Сегодня');
  returnToday.type='button';returnToday.dataset.agendaControl='return-today';
  returnToday.hidden=svTaskSelectedDate===today;
  returnToday.setAttribute('aria-label','Перейти к сегодняшнему дню');
  returnToday.addEventListener('click',svAgendaReturnToday);
  header.append(returnToday);
 }
 header.append(weekButton(-1),month,weekButton(1));
 const strip=element('div','sv-agenda-week');
 strip.setAttribute('role','group');strip.setAttribute('aria-label','Даты, листайте влево и вправо');
 const track=element('div','sv-agenda-track');
 strip.append(track);
 for(let i=0;i<63;i++){
  const iso=svTaskShiftDay(start,i),day=svTaskDate(iso),entries=byDate.get(iso)||[];
  const btn=element('button','sv-agenda-day');
  btn.type='button';btn.dataset.day=iso;btn.dataset.agendaControl=iso;
  if(entries.some(entry=>entry.sourceStore!=='scene'))btn.dataset.agendaHasEntries='true';
  btn.setAttribute('aria-pressed',String(iso===svTaskSelectedDate));
  btn.tabIndex=iso===svTaskSelectedDate?0:-1;
  const dayLabel=svDateFormatter({weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(day);
  const holiday=dayOnly?svAgendaHoliday(iso):'';
  if(dayOnly&&svAgendaIsWeekend(day))btn.dataset.weekend='true';
  btn.setAttribute('aria-label',dayLabel+(holiday?', '+holiday:'')+(entries.length?', записей: '+entries.length:', записей нет'));
  if(iso===today){btn.dataset.today='true';btn.setAttribute('aria-current','date');}
  if(iso===svTaskSelectedDate)btn.dataset.selected='true';
  const shortDay=svDateFormatter({weekday:'short'}).format(day).replace('.','');
  btn.append(element('span','sv-agenda-weekday',shortDay),element('span','sv-agenda-day-number',String(day.getDate())));
  if(holiday)svAgendaHolidayDot(btn);
  btn.addEventListener('click',()=>svAgendaJumpToDate(iso));
  btn.addEventListener('keydown',event=>{
   if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
   event.preventDefault();
   const target=svTaskShiftDay(iso,event.key==='ArrowLeft'?-1:1);
   svAgendaJumpToDate(target);
   nav.querySelector('[data-day="'+target+'"]')?.focus({preventScroll:true});
  });
  track.append(btn);
 }
 let settleTimer=0;
 const settle=()=>{
  clearTimeout(settleTimer);
  if(!strip.isConnected||!svAgendaIsOpen()||svAgendaZoom!=='week')return;
  if(svAgendaPointerHeld){settleTimer=setTimeout(settle,160);return;}
  const first=svAgendaRailFirst(strip);
  if(first&&first!==strip.dataset.leadingDate){
   strip.dataset.leadingDate=first;
   svAgendaJumpToDate(first);
  }
  svAgendaQueueIdleReturn();
 };
 strip.addEventListener('scroll',()=>{
  clearTimeout(svAgendaIdleTimer);
  clearTimeout(settleTimer);
  settleTimer=setTimeout(settle,160);
 },{passive:true});
 nav.append(header);
 if(dayOnly){
  svAgendaInstallZoom(nav,strip);
  svAgendaPaintMonth(nav,rows,svTaskSelectedDate);
 }else nav.append(strip);
 const oldStart=previousFirst&&track.querySelector('[data-day="'+previousFirst+'"]');
 const placeFrom=oldStart&&svTaskSelectedDate>=previousFirst&&svTaskSelectedDate<=svTaskShiftDay(previousFirst,6)?previousFirst:svTaskSelectedDate;
 svAgendaPlaceDate(placeFrom,true,strip);
 requestAnimationFrame(()=>{
  if(strip.isConnected&&!strip.dataset.leadingDate)svAgendaPlaceDate(svTaskSelectedDate,true,strip);
  window.SAYVI_WEATHER?.syncRail?.();
 });
 if(focusedControl&&focused!==document.activeElement)
  nav.querySelector('[data-agenda-control="'+focusedControl+'"]')?.focus({preventScroll:true});
 document.dispatchEvent(new CustomEvent('seyveo:agenda-month-changed',{
  detail:{month:monthLabel.textContent,year:year.textContent}
 }));
}
function svAgendaSection(iso,titleOverride,interactive=false){
 const header=element('h3','sv-agenda-section-heading');
 const day=svTaskDate(iso);
 const today=svTaskISO(new Date()),tomorrow=svTaskShiftDay(today,1);
 let caption=titleOverride||'';
 if(!caption){
  caption=iso===today?'Сегодня':iso===tomorrow?'Завтра':
   svDateFormatter({weekday:'long'}).format(day);
 }
 if(iso===today)header.dataset.today='true';
 const label=element('strong','',caption.toLocaleUpperCase('ru-RU'));
 if(interactive&&day){
  const button=element('button','sv-agenda-day-view');
  button.type='button';
  button.setAttribute('aria-pressed',String(svAgendaHours));
  button.setAttribute('aria-label',caption+(svAgendaHours?': вернуться к списку':': открыть расписание по часам'));
  button.title=svAgendaHours?'Список событий':'Расписание по часам';
  const arrow=element('span','sv-agenda-day-view-chevron');
  arrow.setAttribute('aria-hidden','true');button.append(label,arrow);
  button.addEventListener('click',svAgendaToggleHours);
  header.append(button);
 }else header.append(label);
 if(day){
  header.dataset.weatherDate=iso;
  header.append(element('span','sv-agenda-section-date',svDateFormatter({day:'numeric',month:'numeric',year:'numeric'}).format(day)));
  const weather=element('span','sv-agenda-weather');
  weather.hidden=true;
  header.append(weather);
 }
 return header;
}
function svAgendaAddRows(items,target=list){
 items.sort((a,b)=>(a.time||'00:00').localeCompare(b.time||'00:00')||a.title.localeCompare(b.title,'ru'));
 items.forEach(item=>{
  const entry=row(item);
  if(/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time||'')){
   const [hours,minutes]=item.time.split(':').map(Number);
   entry.dataset.skyTime=String(hours*60+minutes);
  }
  target.append(entry);
 });
}
const svAgendaClockMinutes=value=>{
 const m=typeof value==='string'&&/^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
 return m?Number(m[1])*60+Number(m[2]):null;
};
function svAgendaHourEnd(item,start,iso){
 if(item.endDate&&item.endDate>iso)return 1440;
 const explicit=svAgendaClockMinutes(item.endTime);
 if(explicit!==null&&explicit>start)return explicit;
 return item.duration>0?Math.min(1440,start+item.duration):null;
}
function svAgendaClockText(minutes){
 return String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
}
function svAgendaHourCard(item,iso){
 const real=item.sourceStore!=='scene'&&!item.seriesOccurrence&&!item.done;
 const card=element(real?'button':'div','sv-agenda-hour-event');
 const start=svAgendaClockMinutes(item.time);
 const end=start!==null?svAgendaHourEnd(item,start,iso):null;
 if(real){
  card.type='button';
  if(item.sourceStore==='calendar')card.dataset.calendarOpen=item.calendarId;
  else card.dataset.taskEdit=item.id;
 }
 if(start!==null)card.append(element('span','sv-agenda-hour-time',item.time+(end!==null?'–'+svAgendaClockText(end):'')));
 card.append(element('span','sv-agenda-hour-title',item.title));
 if(item.done){card.dataset.completed='true';card.setAttribute('aria-label',item.title+' · Выполнено');}
 if(item.sample)card.append(element('small','','Демо'));
 return card;
}
// Clock, start ticks and the first appointment use the same minute scale.
const svAgendaHourFraction=minute=>String((minute/60).toFixed(4));
function svAgendaPaintClock(container,iso){
 const now=new Date(),today=svTaskISO(now)===iso;
 const previous=container.querySelector('.sv-agenda-hour-now');
 const time=now.getHours()*60+now.getMinutes();
 if(today&&previous?.textContent===svAgendaClockText(time))return;
 previous?.remove();
 if(!today)return;
 const row=container.querySelector('[data-agenda-hour="'+now.getHours()+'"]');
 if(!row)return;
 const marker=element('span','sv-agenda-hour-now',svAgendaClockText(time));
 marker.style.setProperty('--hour-fraction',svAgendaHourFraction(now.getMinutes()));
 marker.setAttribute('aria-label','Сейчас '+svAgendaClockText(time));
 row.append(marker);
}
function svAgendaRenderHours(iso,items){
 const grid=element('div','sv-agenda-hours');
 grid.id='svAgendaHours';grid.dataset.hourDate=iso;
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Расписание на день по часам');
 const timed=items.map(item=>({item,start:svAgendaClockMinutes(item.time)})).filter(e=>e.start!==null)
  .sort((a,b)=>a.start-b.start);
 const untimed=items.filter(item=>svAgendaClockMinutes(item.time)===null);
 if(untimed.length){
  const header=element('div','sv-agenda-hours-untimed');
  header.append(element('h4','','Весь день и без времени'),...untimed.map(item=>svAgendaHourCard(item,iso)));
  grid.append(header);
 }
 for(let hour=0;hour<24;hour++){
  const block=element('div','sv-agenda-hour');
  block.dataset.agendaHour=String(hour);
  block.append(element('time','sv-agenda-hour-label',svAgendaClockText(hour*60)));
  const slots=element('div','sv-agenda-hour-slots');
  const starts=timed.filter(e=>Math.floor(e.start/60)===hour);
  const ongoing=timed.filter(e=>e.start<hour*60&&(svAgendaHourEnd(e.item,e.start,iso)??-1)>hour*60);
  for(const entry of ongoing)slots.append(element('span','sv-agenda-hour-continuation','До '+svAgendaClockText(svAgendaHourEnd(entry.item,entry.start,iso))+' · '+entry.item.title));
  if(starts.length&&!ongoing.length)block.style.setProperty('--hour-lead',svAgendaHourFraction(starts[0].start%60));
  for(let i=0;i<starts.length;i++){
   const entry=starts[i],card=svAgendaHourCard(entry.item,iso);
   // Keep overlapping appointments readable; their ticks still show the exact minute.
   if(i)card.style.setProperty('--hour-gap',svAgendaHourFraction(entry.start-starts[i-1].start));
   slots.append(card);
  }
  if(!slots.childElementCount)block.dataset.empty='true';
  block.append(slots);
  for(const minute of new Set(starts.map(entry=>entry.start%60))){
   const tick=element('span','sv-agenda-hour-tick');
   tick.setAttribute('aria-hidden','true');
   tick.style.setProperty('--hour-fraction',svAgendaHourFraction(minute));
   block.append(tick);
  }
  grid.append(block);
 }
 svAgendaPaintClock(grid,iso);
 return grid;
}
function svAgendaHoursAlign(){
 const grid=list.querySelector('.sv-agenda-hours');
 if(!grid)return;
 const now=new Date(),today=svTaskISO(now)===grid.dataset.hourDate;
 const first=grid.querySelector('.sv-agenda-hour:not([data-empty])');
 const hour=today?now.getHours():first?Number(first.dataset.agendaHour):8;
 const row=grid.querySelector('[data-agenda-hour="'+Math.max(0,hour-1)+'"]');
 const header=grid.parentElement.querySelector('.sv-agenda-section-heading');
 if(row){
  // Align a whole hour directly below the sticky date, with no sliver of the row above.
  const stickyBottom=list.getBoundingClientRect().top+list.clientTop+(header?.offsetHeight||44);
  list.scrollTop+=row.getBoundingClientRect().top-stickyBottom;
 }
}
function svAgendaToggleHours(){
 if(!svAgendaDayOnly())return;
 if(!svAgendaHours)svAgendaListBeforeHours={date:svTaskSelectedDate,top:list.scrollTop};
 svAgendaHours=!svAgendaHours;
 svAgendaCancelDateJump();svAgendaPauseDockMotion();
 render();
 list.querySelector('.sv-agenda-day-view')?.focus({preventScroll:true});
 if(svAgendaHours)svAgendaHoursAlign();
 else{
  list.scrollTop=svAgendaListBeforeHours?.date===svTaskSelectedDate?svAgendaListBeforeHours.top:0;
  svAgendaListBeforeHours=null;svAgendaSkyAtScroll(true);
 }
}
const SV_AGENDA_SUMMARY_LIMIT=4;
function svAgendaDayDisclosure(iso,timeline){
 const rows=Array.from(timeline.children);
 const extra=rows.slice(SV_AGENDA_SUMMARY_LIMIT);
 if(!extra.length)return null;
 timeline.id='svAgendaSelectedDayTimeline';
 const more=element('button','sv-agenda-more-day');
 more.type='button';
 more.setAttribute('aria-controls',timeline.id);
 function paint(){
  const expanded=svAgendaExpandedDay===iso;
  for(const entry of extra)entry.hidden=!expanded;
  more.setAttribute('aria-expanded',String(expanded));
  more.textContent=expanded?'Свернуть расписание':'Ещё '+extra.length+' на этот день';
 }
 more.addEventListener('click',()=>{
  const opening=svAgendaExpandedDay!==iso;
  svAgendaExpandedDay=opening?iso:'';
  paint();
  svAgendaAnchorCache=null;
  // Continue reading from the first additional entry, not from a new route.
  if(opening){
   const first=extra[0],link=first.querySelector('button.personal-task-name');
   if(link)link.focus({preventScroll:true});
   first.scrollIntoView({block:'nearest',behavior:'instant'});
  }else more.scrollIntoView({block:'nearest',behavior:'instant'});
  svAgendaSkyAtScroll(true);
 });
 paint();
 return more;
}
function svAgendaRenderList(rows,dayOnly=false,preview=false,sampleDay=false){
 const selected=svTaskSelectedDate||svTaskISO(new Date());
 const dated=new Map(),undated=[];
 for(const item of rows){
  if(dayOnly&&item.due!==selected)continue;
  if(!item.due){undated.push(item);continue;}
  if(!dated.has(item.due))dated.set(item.due,[]);
  dated.get(item.due).push(item);
 }
 if(!dated.has(selected))dated.set(selected,[]);
 // Only the legacy grouped agenda shows multiple dates together.
 for(const iso of [...dated.keys()].sort()){
  const items=dated.get(iso);
  const group=element('section','sv-agenda-day-group');
  group.dataset.agendaDate=iso;
  const demo=!sampleDay&&items.length>0&&items.every(item=>item.sourceStore==='scene');
  if(demo)group.dataset.demo='true';
  if(dayOnly){
   group.dataset.agendaLayout='pearl';
   group.append(svAgendaSunset(iso));
  }
  group.append(svAgendaSection(iso,preview?'Пример':demo?'Демо-записи':'',dayOnly));
  const holiday=dayOnly?svAgendaHoliday(iso):'';
  if(holiday)group.append(element('p','sv-agenda-holiday-name',holiday));
  if(preview){
   const info=element('p','sv-agenda-preview-note','Примеры не сохраняются · ');
   const exit=element('a','sv-agenda-preview-exit','Обычный календарь');
   const url=new URL(location.href);url.searchParams.delete('calendarPreview');
   exit.href=url.href;
   info.append(exit);
   group.append(info);
  }
  if(dayOnly&&svAgendaHours){
   group.dataset.agendaHours='true';group.append(svAgendaRenderHours(iso,items));
  }else if(items.length){
   const timeline=element('div','sv-agenda-timeline');
   svAgendaAddRows(items,timeline);group.append(timeline);
   if(dayOnly){
    const fullSample=sampleDay&&items.some(item=>item.sample);
    if(items.length>SV_AGENDA_SUMMARY_LIMIT)group.dataset.agendaOverflow='true';
    if(!fullSample){
     const more=svAgendaDayDisclosure(iso,timeline);
     if(more)group.append(more);
    }
   }
  }
  else if(iso===selected){
   group.dataset.emptyDay=iso;
   group.append(element('p','sv-agenda-empty-day',dayOnly||rows.length?'На этот день записей нет.':'Пока нет дел. Нажми +, чтобы добавить первое.'));

  }
  list.append(group);
 }
 if(undated.length){
  const group=element('section','sv-agenda-day-group');
  group.append(svAgendaSection(null,'Без даты'));
  svAgendaAddRows(undated,group);
  list.append(group);
 }
}

/* The next timed entry is derived from the local clock, never stored. */
function svAgendaUpdateNextEntry(){
 const now=new Date(),date=svTaskISO(now);
 const time=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const timeline=list.querySelector('[data-agenda-date="'+date+'"] > .sv-agenda-timeline');
 const next=timeline&&Array.from(timeline.children).find(entry=>entry.dataset.agendaTime>=time);
 const previous=list.querySelector('[data-agenda-next]');
 if(previous===next)return;
 previous?.removeAttribute('data-agenda-next');
 if(next)next.dataset.agendaNext='true';
}

function row(item,compact=false,deferred=false){
 if(!compact&&item.sourceStore==='scene'){
  const section=element('div','personal-task-row sv-agenda-entry sv-agenda-scene');
  section.dataset.timed='true';
  if(item.highlight)section.dataset.highlight='true';
  const marker=element('span','sv-agenda-scene-dot');
  marker.setAttribute('aria-hidden','true');
  const copy=element('span','personal-task-content');
  copy.append(element('time','sv-agenda-entry-time',item.time),element('span','personal-task-name',item.title));
  if(item.subtitle){
   const place=element('small','sv-agenda-scene-note');
   place.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.2"/></svg>';
   place.append(document.createTextNode(item.subtitle));copy.append(place);
  }
  section.append(marker,copy);
  if(item.sample)section.append(element('small','sv-agenda-sample-badge','Демо'));
  return section;
 }
 const section=element('div',compact?'personal-brief-row':'personal-task-row');
 section.dataset.taskId=item.id;
 if(item.done)section.dataset.completed='true';
 if(item.sourceStore==='calendar')section.dataset.calendarId=item.calendarId;
 if(!compact){section.classList.add('sv-agenda-entry');section.dataset.kind=svTaskCategory(item);section.dataset.entryType=item.done?'task':svTaskEntryType(item);
  section.dataset.tone=svTaskDotTone(item);
  if(item.time)section.dataset.scheduled='true';
  if(!deferred&&!item.done&&item.due&&/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time||''))section.dataset.agendaTime=item.time;
 }
 const label=element('span','personal-task-content');
 const contact=callTargetFromTask(item.title);
 const name=element('button',compact&&contact?'personal-task-call-title':'personal-task-name',item.title);
 name.type='button';
 if(compact&&contact){
  name.dataset.taskCall=item.id;
  name.setAttribute('aria-label','Подготовить звонок: '+contact);
 }else if(!compact){
  if(item.sourceStore==='calendar')name.dataset.calendarOpen=item.calendarId;
  else if(!item.done)name.dataset.taskEdit=item.id;
  else name.dataset.taskMenu=item.id;
  name.setAttribute('aria-label',item.sourceStore==='calendar'?'Изменить событие: '+item.title:
   item.done?'Показать действия с делом: '+item.title:'Изменить дело: '+item.title);
  if(item.done)name.setAttribute('aria-expanded','false');
 }else{
  name.disabled=true;
 }
 if(item.done)name.classList.add('is-done');
 if(!compact){
  const timeLabel=deferred?'Отложено':item.time||(!item.due?'Без срока':'Весь день');
  label.append(element('span','sv-agenda-entry-time',timeLabel));
 }
 label.append(name);
 if(!compact&&!item.done&&item.travel&&item.due&&item.time){
  const departure=window.SEYVEO_TASK_TRAVEL_CORE?.departure?.(item.due,item.time,item.travel);
  const left=departure?departure.at-Date.now():NaN;
  if(Number.isFinite(left)&&left>-15*60000&&left<3*3600000){
   const line=left<=0?'Пора выходить':left<=5*60000?'Выходить скоро · '+departure.time:'Лучше выйти в '+departure.time;
   label.append(element('small','sv-travel-list-notice',line));
  }
 }
 const due=displayDate(item);
 if(compact&&(due||item.done||deferred))label.append(element('small','',item.done?'Завершено':deferred?'Отложено':due));
 if(!compact){
  if(item.sourceNoteId){
   const inAgenda=svAgendaDayOnly();
   const origin=element('button','personal-task-origin',inAgenda?'Открыть заметку':'Из Блокнота · Открыть запись');
   if(inAgenda)origin.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h4"/></svg>');
   origin.type='button';origin.dataset.taskOrigin=item.id;
   origin.setAttribute('aria-label','Открыть исходную заметку для дела: '+item.title);
   label.append(origin);
  }
  const art=element(contact&&!item.done?'button':'span','personal-task-art');
  art.append(taskIcon(contact?'phone':'note'));
  if(art.tagName==='BUTTON'){
   art.type='button';art.dataset.taskCall=item.id;
   art.setAttribute('aria-label','Подготовить звонок: '+contact);
   art.title='Позвонить';
  }else art.setAttribute('aria-hidden','true');
  const checkbox=element('button','personal-task-check',item.done?'✓':'');
  checkbox.type='button';checkbox.dataset.taskToggle=item.id;
  checkbox.setAttribute('aria-label',item.done?'Вернуть дело: '+item.title:'Завершить дело: '+item.title);
  checkbox.setAttribute('aria-pressed',String(item.done));
  const menu=element('div','personal-task-menu');menu.hidden=true;
  const detailsButton=element('button','personal-task-menu-details','Подробнее');
  detailsButton.type='button';detailsButton.dataset.taskDetails=item.id;
  detailsButton.setAttribute('aria-expanded','false');
  detailsButton.setAttribute('aria-label','Подробнее о деле: '+item.title);
  const details=element('div','personal-task-detail-data');details.hidden=true;
  const created=Date.parse(item.createdAt||'');
  const creation=Number.isFinite(created)?
   svDateFormatter({day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(created)):'Неизвестно';
  const scheduled=item.due?(strDate(item.due)+(item.time?' · '+item.time:'')):'Не назначено';
  details.append(
   element('div','personal-task-detail-entry','Создано: '+creation),
   element('div','personal-task-detail-entry','Кто создал: '+creatorName(item)),
   element('div','personal-task-detail-entry',(svTaskEntryType(item)==='event'?'Когда: ':'Выполнить: ')+scheduled),
   element('div','personal-task-detail-entry','Тип: '+(svTaskEntryType(item)==='event'?'Событие':'Задача'))
  );
  if(item.travel&&item.due&&item.time){
   const departure=window.SEYVEO_TASK_TRAVEL_CORE?.departure?.(item.due,item.time,item.travel);
   if(departure)details.append(element('div','personal-task-detail-entry','Дорога: '+item.travel.minutes+' мин · выход в '+departure.time));
  }
  if(item.place){
   const mapButton=element('button','personal-task-menu-details sv-task-view-map','Посмотреть на карте');
   mapButton.type='button';mapButton.setAttribute('aria-haspopup','dialog');
   mapButton.addEventListener('click',()=>window.SEYVEO_TASK_PLACE_EDITOR?.openMapViewer?.(item.place));
   details.append(mapButton);
  }
  if(item.attachment){
   const attachmentButton=element('button','personal-task-detail-attachment','📎 '+item.attachment.name);
   attachmentButton.type='button';attachmentButton.dataset.taskAttachment=item.id;
   attachmentButton.setAttribute('aria-label','Скачать вложение: '+item.attachment.name);
   details.append(attachmentButton);
  }
  menu.append(detailsButton,details);
  const editButton=element('button','personal-task-menu-details','Изменить');
  editButton.type='button';
  if(item.sourceStore==='calendar')editButton.dataset.calendarOpen=item.calendarId;
  else editButton.dataset.taskEdit=item.id;
  if(!item.done)menu.prepend(editButton);
  const remove=element('button','personal-task-menu-delete','Удалить дело');
  remove.type='button';remove.dataset.taskDelete=item.id;
  remove.setAttribute('aria-label','Удалить дело: '+item.title);
  if(item.sourceStore!=='calendar')menu.append(remove);
  if(deferred){
   const resume=element('button','personal-task-menu-delete','Вернуть на Главную');
   resume.type='button';resume.dataset.taskResume=item.id;
   menu.prepend(resume);
  }
  const sayvi=element('button','personal-task-sayvi','Сэйви');
  sayvi.type='button';sayvi.dataset.taskSayvi=item.id;
  sayvi.setAttribute('aria-label','Обсудить с Сэйви дело: '+item.title);
  /* A single moving surface exposes the red action underneath. The outer
     calendar row never moves, so vertical scroll and date anchors stay put. */
  const surface=element('div','sv-task-swipe-foreground');
  if(item.done)surface.append(art,label,checkbox);
  else surface.append(art,label,sayvi,checkbox);
  if(item.sourceStore!=='calendar'&&!item.seriesOccurrence){
   const swipeDelete=element('button','sv-task-swipe-delete');
   swipeDelete.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" focusable="false"><path d="M4.5 7h15M9 7V5.5h6V7m-9 0 .7 12h10.6L18 7M10 10.5v5.5m4-5.5v5.5"/></svg><span>Удалить</span>';
   swipeDelete.type='button';swipeDelete.dataset.taskSwipeDelete=item.id;
   swipeDelete.setAttribute('aria-label','Удалить дело: '+item.title);
   swipeDelete.setAttribute('aria-hidden','true');
   swipeDelete.tabIndex=-1;
   section.append(swipeDelete);
  }
  section.append(surface,menu);
 }else section.append(label);
 return section;
}
/* All saved tasks and postponed Home previews appear inside this ONE list.
   The previews are read-only training data, never written to personal-tasks-v1. */
function deferredPreviewRow(item){
 const section=element('div','personal-task-row personal-deferred-row');
 section.dataset.deferredKind=item.kind;
 const art=element('span','personal-task-art');art.append(taskIcon(item.kind==='mail'?'mail':'note'));
 art.setAttribute('aria-hidden','true');
 const copy=element('span','personal-task-content');
 const header=element('button','personal-deferred-toggle',item.title);
 header.type='button';header.dataset.deferredExpand=item.kind;
 header.setAttribute('aria-expanded','false');
 const detailsId='sv-deferred-details-'+(item.kind==='mail'?'mail':'contract');
 header.setAttribute('aria-controls',detailsId);
 const compact=element('small','personal-deferred-kind',item.kind==='mail'?'Письмо · отложено':'Документ · отложено');
 copy.append(header,compact);
 const sayvi=element('button','personal-task-sayvi','Сэйви');
 sayvi.type='button';sayvi.dataset.deferredSayvi=item.kind;
 sayvi.setAttribute('aria-label','Обсудить с Сэйви: '+item.title);
 const details=element('div','personal-deferred-details');details.id=detailsId;details.hidden=true;
 const note=element('p','personal-deferred-note',item.note);
 const actions=element('div','personal-deferred-actions');
 const open=element('button','','Подробнее');
 open.type='button';open.dataset.deferredOpen=item.kind;
 open.setAttribute('aria-label','Открыть источник: '+item.title);
 const restore=element('button','','Вернуть на Главную');
 restore.type='button';restore.dataset.deferredRestore=item.kind;
 restore.setAttribute('aria-label','Вернуть карточку на Главную: '+item.title);
 actions.append(open,restore);details.append(note,actions);
 section.append(art,copy,sayvi,details);
 return section;
}
let svAgendaRenderedModel='',svAgendaRenderedRail='';
// A completed record remains on its original scheduled day. Undated tasks
// use the real local completion day for history, without changing their saved due date.
function svCompletedCalendarDate(task){
 if(svTaskDate(task.due))return task.due;
 for(const raw of [task.doneAt,task.createdAt]){
  if(!raw)continue;
  const stamp=new Date(raw);
  if(Number.isFinite(stamp.getTime()))return svTaskISO(stamp);
 }
 return '';
}
function render(reuseOnEntry=false){
 clearTaskError();
 const all=read(),open=all.filter(item=>!item.done)
 .sort((a,b)=>(a.due||'9999-12-31').localeCompare(b.due||'9999-12-31')||a.createdAt.localeCompare(b.createdAt));
 const done=all.filter(item=>item.done).reverse();
 const living=window.SEYVEO_LIVING_MOMENT;
 const deferredIds=new Set(living?.deferredTaskIds?.()||[]);
 const preview=Array.isArray(living?.deferred?.())?living.deferred():[];
 const postponed=open.filter(item=>deferredIds.has(item.id));
 const active=open.filter(item=>!deferredIds.has(item.id));
 const today=svTaskISO(new Date()),dayOnly=svAgendaDayOnly(),previewMode=svAgendaPreview();
 if(!svTaskSelectedDate)svTaskSelectedDate=today;
 const events=svCalendarAgendaEvents();
 const sampleDay=previewMode&&svAgendaPreviewMode()==='samples';
 const demo=!dayOnly&&!all.length&&!events.length&&!preview.length?svAgendaSceneEntries(today):[];
 const visibleActive=[...active,...svAgendaRecurringEvents(active,today),...events,...demo].sort((a,b)=>(a.due||'9999-12-31').localeCompare(b.due||'9999-12-31')||(a.time||'').localeCompare(b.time||''));
 // Keep the existing list/week on a normal re-entry only when
 // its complete model, date and actual rail are unchanged. A live travel
 // countdown or continuation is deliberately rebuilt rather than cached.
 let model='';
 if(!justCompletedTaskId&&!open.some(item=>item.travel)){
  try{model=JSON.stringify([today,svTaskSelectedDate,dayOnly,svAgendaHours,all,visibleActive,postponed,preview,previewMode,sampleDay]);}catch{}
 }
 const rail=$('svTasksDateNav');
 if(reuseOnEntry===true&&model&&model===svAgendaRenderedModel&&rail?.dataset.modelSignature===svAgendaRenderedRail&&rail.querySelector('.sv-agenda-day[data-today="true"]')&&list.querySelector('.sv-agenda-section-heading[data-weather-date="'+today+'"]')){
  svAgendaAnchorCache=null;
  return;
 }
 renderContext(active);
 const hasDeferred=postponed.length>0||preview.length>0;
 const wasRendered=!!list.querySelector('.sv-agenda-section-heading');
 const previousScroll=list.scrollTop;
 const previousAnchor=wasRendered?svAgendaAnchorAt(previousScroll+1):null;
 const offsetWithinDay=previousAnchor?previousScroll-previousAnchor.top:0;
 const completedForCalendar=dayOnly?done.map(task=>({...task,due:svCompletedCalendarDate(task)})).filter(task=>task.due):[];
 const shown=previewMode?svAgendaPreviewRecords(svTaskSelectedDate):[...visibleActive,...completedForCalendar];
 svAgendaLastRows=shown;
 svAgendaRenderNav(shown);
 list.replaceChildren();
 svAgendaAnchorCache=null;
 svAgendaRenderList(shown,dayOnly,previewMode,sampleDay);
 svAgendaUpdateNextEntry();
 list.dataset.long=String((dayOnly?shown.filter(item=>item.due===svTaskSelectedDate).length:visibleActive.length+postponed.length)>=18);
 if(hasDeferred&&!dayOnly){
  const group=element('section','sv-agenda-day-group');
  group.append(svAgendaSection(null,'Отложено'));
  postponed.forEach(task=>group.append(row(task,false,true)));
  preview.forEach(item=>group.append(deferredPreviewRow(item)));
  list.append(group);
 }
 list.classList.remove('is-empty');
 const overview=$('tasksOverview');
 if(overview){
  const count=postponed.length+preview.length;
  const countLabel=(n,one,few,many)=>{
   const rem10=n%10,rem100=n%100;
   return n+' '+(rem10===1&&rem100!==11?one:
    rem10>=2&&rem10<=4&&(rem100<12||rem100>14)?few:many);
  };
  const current=active.length?countLabel(active.length,'дело','дела','дел'):'';
  const deferred=count?countLabel(count,'отложенное дело','отложенных дела','отложенных дел'):'';
  overview.textContent=[current,deferred].filter(Boolean).join(' · ')
   ||(done.length?'Все текущие дела выполнены':'Пока нет текущих дел');
 }
 // A continuation is offered only after a real task has been completed.
 const completed=all.find(item=>item.id===justCompletedTaskId&&item.done);
 if(completed&&!dayOnly){
  const action=findContinuation(completed,all);
  if(action)list.prepend(continuationPrompt(completed,action));
 }
 svAgendaPrepareTail();
 // Restore after all sections and optional prompts have been inserted.
 if(wasRendered){
  svAgendaAnchorCache=null;
  const matching=previousAnchor&&svAgendaGetAnchors().find(item=>item.key===previousAnchor.key);
  const restore=matching?Math.max(0,matching.top+offsetWithinDay):dayOnly?0:previousScroll;
  const selected=svAgendaGetAnchors().find(item=>item.iso===svTaskSelectedDate);
  if(!dayOnly&&selected&&matching?.iso===selected.iso)svAgendaEnsureReachable(Math.max(restore,selected.top));
  list.scrollTop=restore;
 }
 summary.replaceChildren();
 if(open.length)open.slice(0,2).forEach(task=>summary.append(row(task,true)));
 else summary.append(element('p','personal-brief-empty',all.length?'Все личные дела завершены. Отличная работа.':'Личных дел пока нет.'));
 $('personalBriefCount').textContent=open.length?String(open.length):'';
 $('personalBriefCount').hidden=!open.length;
 $('personalBrief').hidden=open.length===0;
 window.dispatchEvent(new CustomEvent('seyveo:tasks-changed',{detail:{open:open.length,total:all.length}}));
 svAgendaAnchorCache=null;
 svAgendaSyncPinnedDate();
 if(dayOnly)svAgendaSkyAtScroll(true);
 svAgendaRenderedModel=model;
 svAgendaRenderedRail=$('svTasksDateNav')?.dataset.modelSignature||'';
 document.dispatchEvent(new Event('seyveo:agenda-rendered'));
}
window.addEventListener('seyveo:home-deferred-changed',render);
function syncDueDateDisplay(){
 const display=$('personalTaskDueDisplay'),control=date.closest('.personal-task-date-control');
 if(!display||!control)return;
 const value=date.value;
 let label='Не выбрана';
 if(/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const [year,month,day]=value.split('-').map(Number);
  const parsed=new Date(year,month-1,day);
  if(parsed.getFullYear()===year&&parsed.getMonth()===month-1&&parsed.getDate()===day)
   label=svDateFormatter({day:'numeric',month:'short',year:'numeric'}).format(parsed);
 }
 display.textContent=label;
 control.dataset.filled=String(label!=='Не выбрана');
}
for(const eventName of ['input','change','blur'])date.addEventListener(eventName,syncDueDateDisplay);
/* Save becomes available only when a title exists. Keep the same visual
   button geometry and the original submit validation/persistence path. */
const taskSaveButton=$('personalTaskSave');
function syncTaskSaveState(){
 if(!taskSaveButton)return;
 const filled=Boolean(input.value.trim());
 taskSaveButton.disabled=!filled;
 taskSaveButton.setAttribute('aria-disabled',String(!filled));
 taskSaveButton.title=filled?(editingTaskId?'Сохранить изменения':'Сохранить дело'):'Сначала напишите название дела';
}
let svTaskCategoryTouched=false,svTaskTypeTouched=false;
const svTaskListChoice=$('svNewTaskListChoice');
function svSyncTaskListChoice(){
 if(svTaskListChoice)svTaskListChoice.value=form.querySelector('input[name="personalTaskCategory"]:checked')?.value==='work'?'work':'personal';
}
svTaskListChoice?.addEventListener('change',()=>{
 const choice=form.querySelector('input[name="personalTaskCategory"][value="'+svTaskListChoice.value+'"]');
 if(choice){choice.checked=true;svTaskCategoryTouched=true;}
});
form.querySelectorAll('input[name="personalTaskType"]').forEach(choice=>choice.addEventListener('change',()=>{svTaskTypeTouched=true;}));
form.querySelectorAll('input[name="personalTaskCategory"]').forEach(choice=>choice.addEventListener('change',()=>{svTaskCategoryTouched=true;}));
input.addEventListener('input',()=>{
 syncTaskSaveState();
 if(editingTaskId)return;
 if(!svTaskCategoryTouched){
  const category=svSuggestTaskCategory(input.value);
  const choice=form.querySelector('input[name="personalTaskCategory"][value="'+category+'"]');
  if(choice)choice.checked=true;
  svSyncTaskListChoice();
 }
 if(!svTaskTypeTouched){
  const type=form.querySelector('input[name="personalTaskType"][value="'+svInferEntryType(input.value)+'"]');
  if(type)type.checked=true;
 }
});
function homeVisibilityForSave(){
 const control=$('personalTaskShowOnHome');
 // This legacy option is hidden in the current editor; do not silently opt out.
 return control?.closest('[hidden]')?true:control?.checked!==false;
}
function focusTaskWriting(){
 if(!dialog.open||input.disabled)return;
 // Keep iPhone keyboard activation inside the opening tap; do not pan the
 // whole Home screen just to reveal a caret in the task's own editor.
 input.focus({preventScroll:true});
 const end=input.value.length;
 input.setSelectionRange(end,end);
}
/* Temporary, opt-in prototype dataset. Real local task records are used
   so editing, filtering, completion and scrolling use their real handlers.
   Never seed automatically or schedule any external operation. */
const SV_TASK_SAMPLE_PREFIX='sv-task-example-20261124-';
const SV_TASK_SAMPLES=[
 [0,'08:30','Подготовить план на день','work','task','blue'],
 [0,'09:00','Завтрак с семьёй','personal','event','green'],
 [0,'10:00','Совещание по проекту','work','event','purple'],
 [0,'11:30','Проверить документы по заказу','work','task','orange'],
 [0,'12:30','Встреча с поставщиком','work','event','blue'],
 [0,'14:00','Подготовить коммерческое предложение','work','task','yellow'],
 [0,'16:00','Купить продукты','personal','task','green'],
 [0,'18:30','Тренировка в спортзале','personal','event','red'],
 [0,'20:00','Разобрать фотографии','personal','task','purple'],
 [1,'09:00','Планёрка команды','work','event','blue'],
 [1,'10:30','Проверить складские остатки','work','task','orange'],
 [1,'12:00','Обед с другом','personal','event','green'],
 [1,'15:00','Подготовить еженедельный отчёт','work','task','purple'],
 [1,'18:00','Забрать заказ из пункта выдачи','personal','task','yellow'],
 [2,'08:00','Утренняя прогулка','personal','event','green'],
 [2,'11:00','Обсуждение нового проекта','work','event','blue'],
 [2,'16:30','Составить список покупок','personal','task','orange'],
 [3,'10:00','Встреча команды по итогам недели','work','event','purple'],
 [4,'15:00','Посещение выставки','personal','event','red'],
 [null,'','Навести порядок в рабочей папке','work','task','yellow']
];
const taskExamplesEnabled=()=>new URLSearchParams(location.search).get('taskExamples')==='1';
const sampleButton=element('button','sv-task-example-launch','Добавить 20 примеров');
sampleButton.type='button';sampleButton.hidden=true;
form.querySelector('.sv-new-task-main')?.after(sampleButton);
function syncTaskSampleButton(){
 sampleButton.hidden=!taskExamplesEnabled()||!!editingTaskId||!!input.value.trim()||read().some(t=>t.id.startsWith(SV_TASK_SAMPLE_PREFIX));
}
input.addEventListener('input',syncTaskSampleButton);
dialog.addEventListener('sv-task-editor-sync',syncTaskSampleButton);
sampleButton.addEventListener('click',()=>{
 if(!taskExamplesEnabled()||editingTaskId||input.value.trim())return;
 const all=read();
 if(all.some(t=>t.id.startsWith(SV_TASK_SAMPLE_PREFIX))){syncTaskSampleButton();return;}
 if(all.length+SV_TASK_SAMPLES.length>MAX){
  $('personalTaskStatus').textContent='Не хватает места для 20 примеров. Ваши дела не изменены.';return;
 }
 const today=svTaskISO(new Date()),createdAt=new Date().toISOString();
 const examples=SV_TASK_SAMPLES.map(([offset,time,title,category,entryType,tone],i)=>({
  id:SV_TASK_SAMPLE_PREFIX+i,title,due:offset===null?'':svTaskShiftDay(today,offset),
  time,category,entryType,tone,done:false,createdAt,doneAt:'',
  createdBy:'user',notes:'Вымышленный пример для проверки SEYVEO.',
  remindBefore:0,showOnHome:false,repeat:'none',priority:'none'
 }));
 if(!save(all.concat(examples))){
  $('personalTaskStatus').textContent='Не удалось сохранить примеры. Ваши дела не изменены.';return;
 }
 sampleButton.hidden=true;
 taskEditorSavedOnExit=true;
 if(dialog.open)dialog.close();
 render();
 window.dispatchEvent(new Event('seyveo:personal-tasks-changed'));
});
function openDialog({focusWriting=true,selectedDay=''}={}){
 if(!dialog.open&&dialog.dataset.svTaskPlayerPreview){
  dialog.dispatchEvent(new Event('sv-task-search-return'));
  return false;
 }
 pendingSourceNoteId='';editingTaskId='';taskEditorSavedOnExit=false;svTaskCategoryTouched=false;svTaskTypeTouched=false;
 showCreator(null);
 window.SEYVEO_TASK_PLACE_EDITOR?.reset?.();
 window.SEYVEO_TASK_TRAVEL_EDITOR?.reset?.();
 window.SEYVEO_TASK_ATTACHMENTS?.reset?.();
 $('personalTaskDialogTitle').textContent='Новое дело';
 $('personalTaskSave').setAttribute('aria-label','Сохранить дело');$('personalTaskSave').title='Сохранить дело';
 form.reset();
 const newCategory=form.querySelector('input[name="personalTaskCategory"][value="personal"]');
 if(newCategory)newCategory.checked=true;
 svSyncTaskListChoice();
 // Only a deliberate opening from the date rail supplies a due date.
 date.value=svTaskDate(selectedDay)?selectedDay:'';
 if(date.value)dialog.dataset.svCalendarDate=date.value;
 else delete dialog.dataset.svCalendarDate;
 dialog.dispatchEvent(new Event('sv-task-editor-sync'));syncDueDateDisplay();syncTaskSaveState();$('personalTaskStatus').textContent='';
 if(!dialog.open)dialog.showModal();
 form.scrollTop=0;
 window.requestAnimationFrame(syncDueDateDisplay);
 if(focusWriting)focusTaskWriting();
 return true;
}
let taskFileSaving=false;
async function put(e){
 e.preventDefault();
 const createdBy=form.dataset.svCreatedBy==='sayvi'?'sayvi':'user';
 delete form.dataset.svCreatedBy;
 if(taskFileSaving)return;
 if(window.SEYVEO_TASK_SCREEN?.needsReview?.()){
  $('personalTaskStatus').textContent='Сэйви увидела больше четырёх дел. Раздели сообщение на две части, чтобы сохранить все дела.';
  return;
 }
 const title=(window.SEYVEO_TASK_SCREEN?.titleForSave?.()||input.value).trim().replace(/\s+/g,' ');
 if(!title){$('personalTaskStatus').textContent='Напишите, что нужно сделать.';input.focus();return}
 const attachments=window.SEYVEO_TASK_ATTACHMENTS;
 const attachmentMeta=attachments?.getMeta?.()||null;
 async function persistFile(taskIds){
  if(!attachments?.persist)return true;
  taskFileSaving=true;taskSaveButton.disabled=true;
  try{await attachments.persist(taskIds);return true}
  catch{$('personalTaskStatus').textContent='Не удалось сохранить вложение. Проверь память устройства и попробуй снова.';return false}
  finally{taskFileSaving=false;syncTaskSaveState()}
 }
 if(editingTaskId){
  const all=read(),record=all.find(task=>task.id===editingTaskId&&!task.done);
  if(!record){$('personalTaskStatus').textContent='Дело изменилось или уже выполнено. Откройте список заново.';return}
  const previousDue=record.due;
  record.title=title.slice(0,140);record.due=date.value;record.time=date.value?($('personalTaskTime')?.value||''):'';
  record.notes=$('personalTaskNotes')?.value.trim().slice(0,1000)||'';
  record.url=$('personalTaskURL')?.value.trim().slice(0,500)||'';
  record.attachment=attachmentMeta;
  record.place=window.SEYVEO_TASK_PLACE_EDITOR?.placeForSave?.()||null;
  record.travel=window.SEYVEO_TASK_TRAVEL_EDITOR?.forSave?.()||null;
  const nextRepeat=record.due?($('personalTaskRepeat')?.value||'none'):'none';
  if(nextRepeat==='monthly'&&(record.repeat!==nextRepeat||!record.repeatAnchor||previousDue!==record.due))record.repeatAnchor=Number(record.due.slice(8,10))||undefined;
  if(nextRepeat!=='monthly')delete record.repeatAnchor;
  record.repeat=nextRepeat;
  record.remindBefore=record.due&&record.time?svTaskLead($('personalTaskLead')?.value):0;
  record.priority=$('personalTaskPriority')?.value||'none';
  record.showOnHome=homeVisibilityForSave();
  record.category=form.querySelector('input[name="personalTaskCategory"]:checked')?.value==='work'?'work':'personal';
  record.entryType=form.querySelector('input[name="personalTaskType"]:checked')?.value==='event'?'event':'task';
  if(!await persistFile([record.id]))return;
  if(!save(all)){$('personalTaskStatus').textContent='Не удалось сохранить изменения.';return}
  void attachments?.afterSave?.([record.id]);
  editingTaskId='';taskEditorSavedOnExit=true;if(dialog.open)dialog.close();render();
  window.dispatchEvent(new CustomEvent('seyveo:future-committed',{detail:{area:'tasks'}}));
  return;
 }
 const all=read();
 const planned=window.SEYVEO_TASK_SCREEN?.draftsForSave?.();
 const multiple=Array.isArray(planned)&&planned.length>1;
 const drafts=multiple?planned:[{
  title,category:form.querySelector('input[name="personalTaskCategory"]:checked')?.value==='work'?'work':'personal',
  entryType:form.querySelector('input[name="personalTaskType"]:checked')?.value==='event'?'event':'task',
  remindBefore:svTaskLead($('personalTaskLead')?.value)
 }];
 if(window.SEYVEO_TASK_SCREEN?.needsReview?.()||drafts.length>12){$('personalTaskStatus').textContent='В сообщении больше 12 дел. Раздели список на части, чтобы ничего не потерялось.';return}
 if(drafts.some(draft=>!draft.title?.trim())){$('personalTaskStatus').textContent='Проверь названия дел перед сохранением.';return}
 if(all.length+drafts.length>MAX){$('personalTaskStatus').textContent='Не хватает места для всех дел. Удалите ненужные завершённые дела.';return}
 const common={due:date.value,time:date.value?($('personalTaskTime')?.value||''):'',
  notes:$('personalTaskNotes')?.value.trim().slice(0,1000)||'',url:$('personalTaskURL')?.value.trim().slice(0,500)||'',
  attachment:attachmentMeta,
  repeat:date.value?($('personalTaskRepeat')?.value||'none'):'none',priority:$('personalTaskPriority')?.value||'none',
  showOnHome:homeVisibilityForSave(),done:false,createdAt:new Date().toISOString(),doneAt:'',createdBy};
 const suggestedPlace=window.SEYVEO_TASK_PLACE_EDITOR?.placeForSave?.()||null;
 const additions=drafts.map(draft=>{
  const category=draft.category==='work'?'work':'personal';
  return {...common,id:'personal-'+Date.now()+'-'+Math.random().toString(36).slice(2,9),
   due:multiple?(draft.date||''):common.due,
   time:multiple?(draft.date?draft.time||'':''):common.time,
   title:draft.title.trim().replace(/\s+/g,' ').slice(0,140),category,
   tone:category==='work'?'blue':(multiple?draft.tone||'orange':'orange'),
   entryType:draft.entryType==='event'?'event':'task',
   place:multiple&&draft.entryType!=='event'?null:suggestedPlace,
   travel:(!multiple||draft.entryType==='event')?(window.SEYVEO_TASK_TRAVEL_EDITOR?.forSave?.()||null):null,
   remindBefore:(multiple?draft.date&&draft.time:common.due&&common.time)?svTaskLead(draft.remindBefore):0,
   ...(pendingSourceNoteId?{sourceNoteId:pendingSourceNoteId}:{})};
 });
 // A repeated handoff from the same note must not silently duplicate a task.
 if(pendingSourceNoteId&&additions.some(item=>all.some(old=>old.sourceNoteId===pendingSourceNoteId&&taskKey(old.title)===taskKey(item.title)&&old.due===item.due&&(old.time||'')===(item.time||'')))){
  $('personalTaskStatus').textContent='Такое дело из этой заметки уже есть. Проверьте список дел.';return;
 }
 const next=[...all,...additions];
 if(!await persistFile(additions.map(item=>item.id)))return;
 if(!save(next)){$('personalTaskStatus').textContent='Не удалось сохранить. Проверьте память браузера.';return}
 void attachments?.afterSave?.(additions.map(item=>item.id));
 pendingSourceNoteId='';justCompletedTaskId='';
 taskEditorSavedOnExit=true;if(dialog.open)dialog.close();render();
 window.dispatchEvent(new CustomEvent('seyveo:future-committed',{detail:{area:'tasks'}}));
}
/* Manual creation commits ONLY from the checkmark. X / Escape means cancel. */
function exitTaskEditor(){
 if(!dialog.open)return;
 dialog.close();
}
/* Modify existing records without reconstructing the stored task schema.
   A failed read or an ambiguous ID must never overwrite other records. */
function svPatchTasks(ids,transform,finalize=null){
 if(!Array.isArray(ids)||!ids.length||ids.length>MAX||ids.some(id=>typeof id!=='string'||!id||id.length>160))return false;
 const chosen=new Set(ids);
 let records;try{records=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return false}
 if(!Array.isArray(records))return false;
 const targets=records.filter(t=>t&&chosen.has(t.id));
 if(targets.length!==chosen.size||new Set(targets.map(t=>t.id)).size!==chosen.size)return false;
 const revised=new Map();
 for(const task of targets){
  if(typeof task.title!=='string'||!task.title.trim())return false;
  const patch=transform(task);
  if(!patch)return false;
  revised.set(task.id,{...task,...patch});
 }
 let next=records.map(t=>t&&revised.has(t.id)?revised.get(t.id):t);
 if(finalize){next=finalize(next,targets);if(!Array.isArray(next)||next.length>MAX)return false;}
 if(JSON.stringify(records)===JSON.stringify(next))return true;
 try{
  localStorage.setItem(KEY,JSON.stringify(next));
  const check=JSON.parse(localStorage.getItem(KEY)||'[]');
  if(JSON.stringify(check)!==JSON.stringify(next))return false;
 }catch{return false}
 return true;
}
/* Recurrence advances from the scheduled date, not the completion time.
   Keep the original day of the month across shorter months. */
function svNextRecurringDue(task,now=new Date()){
 const rule=task.repeat;
 if(!['daily','weekly','monthly','yearly'].includes(rule))return null;
 const today=svTaskISO(now),base=svTaskDate(task.due)||svTaskDate(today);
 if(!base)return null;
 const cutoff=svTaskDate(task.due&&svTaskDate(task.due)&&task.due>today?task.due:today);
 const anchor=Number.isInteger(task.repeatAnchor)&&task.repeatAnchor>=1&&task.repeatAnchor<=31?task.repeatAnchor:base.getDate();
 const utc=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
 const gap=Math.max(0,Math.floor((utc(cutoff)-utc(base))/86400000));
 let next;
 if(rule==='yearly'){
  const month=base.getMonth();
  const yearAt=year=>new Date(year,month,Math.min(anchor,new Date(year,month+1,0,12).getDate()),12);
  const year=Math.max(base.getFullYear()+1,cutoff.getFullYear());
  next=yearAt(year);if(svTaskISO(next)<=svTaskISO(cutoff))next=yearAt(year+1);
 }else if(rule==='monthly'){
  let offset=Math.max(1,(cutoff.getFullYear()-base.getFullYear())*12+cutoff.getMonth()-base.getMonth());
  const monthAt=n=>{const first=new Date(base.getFullYear(),base.getMonth()+n,1,12),last=new Date(first.getFullYear(),first.getMonth()+1,0,12).getDate();first.setDate(Math.min(anchor,last));return first};
  next=monthAt(offset);if(svTaskISO(next)<=svTaskISO(cutoff))next=monthAt(++offset);
 }else{
  const step=rule==='weekly'?7:1;
  next=new Date(base.getFullYear(),base.getMonth(),base.getDate()+(Math.floor(gap/step)+1)*step,12);
 }
 if(!Number.isFinite(next.getTime())||next.getFullYear()>2100)return null;
 return {due:svTaskISO(next),anchor};
}
function svFinishTaskRecords(next,targets,now=new Date()){
 const old=targets[0],at=next.findIndex(t=>t?.id===old.id);
 if(at<0||old.done===true||next[at].done!==true||old.repeatNextId||!['daily','weekly','monthly','yearly'].includes(old.repeat))return next;
 const schedule=svNextRecurringDue(old,now);
 if(!schedule||next.length>=MAX)return null;
 const id='personal-repeat-'+now.getTime()+'-'+Math.random().toString(36).slice(2,12);
 if(next.some(t=>t?.id===id))return null;
 // File attachments belong to their original ID; do not pretend they were copied.
 const child={...old,id,due:schedule.due,done:false,doneAt:'',createdAt:now.toISOString(),attachment:null};
 delete child.repeatNextId;
 if(old.repeat==='monthly'||old.repeat==='yearly')child.repeatAnchor=schedule.anchor;
 next[at]={...next[at],repeatNextId:id};
 return [...next,child];
}
function svSetTaskCompleted(id,wanted){
 if(typeof wanted!=='boolean')return false;
 const before=read().find(t=>t.id===id);
 if(!before)return false;
 const now=new Date();
 const ok=svPatchTasks([id],task=>((task.done===true)===wanted?{}:{done:wanted,doneAt:wanted?now.toISOString():''}),wanted?(next,targets)=>svFinishTaskRecords(next,targets,now):null);
 if(!ok)return false;
 if(before.done!==wanted){
  justCompletedTaskId=wanted?id:'';
  render();svNotifyTaskStoreChanged();
 }
 return true;
}
function svRescheduleTasks(ids,due){
 if(typeof due!=='string'||!strDate(due))return false;
 const ok=svPatchTasks(ids,task=>{
  if(task.done===true)return null;
  if(task.time){
   if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(task.time))return null;
   const local=new Date(due+'T'+task.time+':00');
   if(!Number.isFinite(local.getTime())||svTaskISO(local)!==due||local.getHours()!==Number(task.time.slice(0,2))||local.getMinutes()!==Number(task.time.slice(3)))return null;
  }
  return task.repeat==='monthly'?{due,repeatAnchor:Number(due.slice(8,10))}:{due};
 });
 if(ok){render();svNotifyTaskStoreChanged()}
 return ok;
}
function svSetTaskPriority(id,priority){
 if(!['none','low','medium','high'].includes(priority))return false;
 const ok=svPatchTasks([id],task=>task.done===true?null:{priority});
 if(ok){render();svNotifyTaskStoreChanged()}
 return ok;
}
function change(id,del=false){
 const all=read(),target=all.find(item=>item.id===id);if(!target)return;
 if(del){
   if(!window.confirm('Удалить дело «'+target.title+'»?'))return;
   if(!svTrashArchiveMany([id])){showTaskError('Не удалось переместить дело в «Недавно удалённые». Проверьте память устройства.');return}
   return;
 }else{
   if(!svSetTaskCompleted(id,!target.done))showTaskError('Не удалось сохранить изменение. Проверьте память устройства.');
 }
}
/* SEYVEO · Recently Deleted. Deletion is reversible for thirty days;
   attachments stay attached until final disposal, not until a toast expires. */
const SV_TASK_TRASH_KEY='seyveo-personal-tasks-trash-v1';
const SV_TASK_TRASH_AGE_MS=30*24*60*60*1000;
const SV_TASK_TRASH_LIMIT=600;
function svTrashWrite(entries){
 try{localStorage.setItem(SV_TASK_TRASH_KEY,JSON.stringify(entries));return true}
 catch{return false}
}
function svTrashRead(){
 let parsed=[];
 try{const value=JSON.parse(localStorage.getItem(SV_TASK_TRASH_KEY)||'[]');if(Array.isArray(value))parsed=value}catch{}
 const now=Date.now(),active=[],expired=[];
 for(const row of parsed){
  if(!row?.task||typeof row.task.id!=='string'||typeof row.task.title!=='string'||
     !Number.isFinite(Date.parse(row.deletedAt)))continue;
  if(now-Date.parse(row.deletedAt)>=SV_TASK_TRASH_AGE_MS)expired.push(row.task.id);
  else active.push(row);
 }
 if(expired.length&&svTrashWrite(active))void window.SEYVEO_TASK_ATTACHMENTS?.removeFor?.(expired);
 return active;
}
function svTrashChanged(){
 justCompletedTaskId='';render();
 window.dispatchEvent(new Event('seyveo:personal-tasks-changed'));
 window.dispatchEvent(new CustomEvent('seyveo:future-committed',{detail:{area:'tasks'}}));
}
function svTrashArchiveMany(ids){
 if(!Array.isArray(ids)||!ids.length)return false;
 const wanted=new Set(ids.filter(id=>typeof id==='string'));
 const all=read(),moving=all.filter(item=>wanted.has(item.id));
 if(!moving.length)return false;
 const previous=svTrashRead();
 const remainingTrash=previous.filter(row=>!wanted.has(row.task.id));
 if(remainingTrash.length+moving.length>SV_TASK_TRASH_LIMIT)return false;
 const deletedAt=new Date().toISOString();
 if(!svTrashWrite([...remainingTrash,...moving.map(task=>({task,deletedAt}))]))return false;
 if(!save(all.filter(item=>!wanted.has(item.id)))){
  svTrashWrite(previous);return false;
 }
 svTrashChanged();return true;
}
function svTrashRestoreMany(ids){
 if(!Array.isArray(ids)||!ids.length)return false;
 const wanted=new Set(ids.filter(id=>typeof id==='string'));
 const trash=svTrashRead(),found=trash.filter(row=>wanted.has(row.task.id));
 const all=read(),existing=new Set(all.map(item=>item.id));
 const restoring=found.filter(row=>!existing.has(row.task.id)).map(row=>row.task);
 if(!found.length||all.length+restoring.length>MAX)return false;
 if(!save([...all,...restoring]))return false;
 if(!svTrashWrite(trash.filter(row=>!wanted.has(row.task.id)))){
  save(all);return false;
 }
 svTrashChanged();return true;
}
function svTrashRemoveMany(ids){
 if(!Array.isArray(ids)||!ids.length)return false;
 const wanted=new Set(ids.filter(id=>typeof id==='string'));
 const trash=svTrashRead(),removed=trash.filter(row=>wanted.has(row.task.id));
 if(!removed.length||!svTrashWrite(trash.filter(row=>!wanted.has(row.task.id))))return false;
 void window.SEYVEO_TASK_ATTACHMENTS?.removeFor?.(removed.map(row=>row.task.id));
 window.dispatchEvent(new Event('seyveo:personal-tasks-changed'));
 return true;
}
window.SEYVEO_PERSONAL_TASK_TRASH=Object.freeze({
 list:()=>svTrashRead().map(row=>({id:row.task.id,title:row.task.title,
  due:row.task.due,done:row.task.done,deletedAt:row.deletedAt,
  expiresAt:new Date(Date.parse(row.deletedAt)+SV_TASK_TRASH_AGE_MS).toISOString()}))
  .sort((a,b)=>b.deletedAt.localeCompare(a.deletedAt)),
 restore:ids=>svTrashRestoreMany(Array.isArray(ids)?ids:[ids]),
 removePermanently:ids=>svTrashRemoveMany(Array.isArray(ids)?ids:[ids]),
 archive:ids=>svTrashArchiveMany(Array.isArray(ids)?ids:[ids])
});
/* Completed personal tasks remain in the original local store for History. */
window.SEYVEO_PERSONAL_TASK_HISTORY=Object.freeze({
 completed:()=>read().filter(item=>item.done).sort((a,b)=>(b.doneAt||b.createdAt).localeCompare(a.doneAt||a.createdAt)),
 removeCompleted:id=>{
  const all=read(),item=all.find(task=>task.id===id&&task.done);
  if(!item)return false;
  return svTrashArchiveMany([id]);
 },
 clearCompleted:()=>{
  const ids=read().filter(item=>item.done).map(item=>item.id);
  return ids.length?svTrashArchiveMany(ids):true;
 },
 restore:id=>{
  const all=read(),task=all.find(item=>item.id===id&&item.done);
  if(!task)return false;
  return svSetTaskCompleted(id,false);
 }
});
/* Shared Tasks toolbar: selection deletes from the SAME validated local
   store. No duplicate history database or unconfirmed automatic removals. */
window.SEYVEO_PERSONAL_TASK_TOOLS=Object.freeze({
 calendarDateForCompleted:svCompletedCalendarDate,
 list:()=>read().map(item=>({id:item.id,title:item.title,due:item.due,done:item.done,
  createdAt:item.createdAt,doneAt:item.doneAt,time:item.time,priority:item.priority,repeat:item.repeat})),
 voiceList:()=>{
  try{
   const stored=JSON.parse(localStorage.getItem(KEY)||'[]');
   if(!Array.isArray(stored)||stored.some(t=>!t||typeof t.id!=='string'||typeof t.title!=='string'))return null;
   return read().map(t=>({id:t.id,title:t.title,due:t.due,time:t.time,done:t.done,priority:t.priority,repeat:t.repeat}));
  }catch{return null}
 },
 removeMany:ids=>{
  if(!Array.isArray(ids)||!ids.length||ids.length>MAX)return false;
  return svTrashArchiveMany(ids);
 },
 rescheduleMany:svRescheduleTasks,
 voiceMove(old,due,time){
  if(window.SEYVEO_DISCREET_MODE===true)return 'unavailable';
  if(!old||!strDate(due)||due<svTaskISO(new Date())||typeof time!=='string'||(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))return 'invalid';
  if(time){const local=new Date(due+'T'+time+':00');if(!Number.isFinite(local.getTime())||svTaskISO(local)!==due||local.getHours()!==Number(time.slice(0,2))||local.getMinutes()!==Number(time.slice(3))||local.getTime()<=Date.now())return 'invalid';}
  let stale=false;
  const ok=svPatchTasks([old.id],x=>{
   if(x.done===true||x.title.trim().slice(0,140)!==old.title||(x.due||'')!==old.date||(x.time||'')!==old.time){stale=true;return null;}
   return x.repeat==='monthly'?{due,time,repeatAnchor:Number(due.slice(8,10))}:{due,time};
  });
  if(!ok)return stale?'stale':'error';
  render();svNotifyTaskStoreChanged();return 'changed';
 },
 setCompleted:svSetTaskCompleted,
 setPriority:svSetTaskPriority
});
/* Task edits from the Center of Decisions use the existing local editor.
   This is not a second store; edits require explicit confirmation. */
window.addEventListener('seyveo:home-task-edit',event=>{
 const detail=event.detail;
 const id=detail?.id;
 const task=typeof id==='string'?read().find(item=>item.id===id&&!item.done):null;
 if(!task){
  if(detail)detail.result={status:'unavailable',message:'Дело уже изменилось или выполнено.'};
  return;
 }
 if(!openDialog({focusWriting:false}))return;
 editingTaskId=id;
 showCreator(task);
 $('personalTaskDialogTitle').textContent='Изменить дело';
 $('personalTaskSave').setAttribute('aria-label','Сохранить изменения');$('personalTaskSave').title='Сохранить изменения';
 input.value=task.title;syncTaskSaveState();
 const categoryChoice=form.querySelector('input[name="personalTaskCategory"][value="'+svTaskCategory(task)+'"]');
 if(categoryChoice)categoryChoice.checked=true;
 svSyncTaskListChoice();
 const typeChoice=form.querySelector('input[name="personalTaskType"][value="'+svTaskEntryType(task)+'"]');
 if(typeChoice)typeChoice.checked=true;
 date.value=task.due;
 if($('personalTaskNotes'))$('personalTaskNotes').value=task.notes||'';
 if($('personalTaskURL'))$('personalTaskURL').value=task.url||'';
 if($('personalTaskRepeat'))$('personalTaskRepeat').value=task.repeat||'none';
 window.SEYVEO_TASK_SCREEN?.setLead?.(task.remindBefore);
 if($('personalTaskPriority'))$('personalTaskPriority').value=task.priority||'none';
 if($('personalTaskShowOnHome'))$('personalTaskShowOnHome').checked=task.showOnHome===undefined?true:task.showOnHome===true;
 if($('personalTaskTime'))$('personalTaskTime').value=task.time||'';
 dialog.dispatchEvent(new Event('sv-task-editor-sync'));
 window.SEYVEO_TASK_PLACE_EDITOR?.load?.(task.place);
 window.SEYVEO_TASK_TRAVEL_EDITOR?.load?.(task.travel);
 window.SEYVEO_TASK_ATTACHMENTS?.load?.(task.id,task.attachment);
 syncDueDateDisplay();
 $('personalTaskStatus').replaceChildren(element('span','sv-task-edit-hint','Чтобы сохранить изменения, нажмите галочку.'));
 if(detail)detail.result={status:'opened'};
});
/* Home collections do not own a second database. Completing a saved task
   goes through the SAME validated Personal Tasks writer and renderer. */
window.addEventListener('seyveo:home-task-complete',event=>{
 const detail=event.detail;
 const id=detail?.id;
 if(typeof id!=='string'||!id||id.length>160){
  if(detail)detail.result={ok:false,message:'Не удалось определить дело.'};
  return;
 }
 const task=read().find(item=>item.id===id&&!item.done);
 if(!task){
  if(detail)detail.result=read().some(item=>item.id===id&&item.done)?{ok:true,message:'Дело уже выполнено.'}:{ok:false,message:'Дело не найдено или изменено.'};
  return;
 }
 const completed=svSetTaskCompleted(id,true)&&read().some(item=>item.id===id&&item.done);
 if(detail)detail.result=completed?{ok:true,message:'Дело отмечено выполненным.'}:
   {ok:false,message:'Не удалось сохранить. Проверьте память устройства.'};
});
/* Home Center of Decisions opens the exact saved task, not just the
   generic Tasks screen. Navigation remains routed through existing #tasks. */
window.addEventListener('seyveo:home-task-open',event=>{
 const id=event.detail?.id;
 if(typeof id!=='string'||!id)return;
 const task=read().find(item=>item.id===id&&!item.done);
 if(!task)return;
 if(location.hash!=='#tasks')location.hash='#tasks';
 const showTarget=()=>{
  if($('tasksPage')?.hidden)return;
  const item=[...document.querySelectorAll('#svWorkShell .sv-personal-checklist .sv-checklist-row')]
   .find(row=>row.dataset.id===id);
  if(!item)return;
  item.scrollIntoView({block:'center',behavior:'auto'});
  item.querySelector('.sv-checklist-copy')?.focus({preventScroll:true});
 };
 window.requestAnimationFrame(()=>window.setTimeout(showTarget,100));
});
/* One deliberate tap opens the real editor. A horizontal drag only reveals a
   button; it NEVER deletes by itself. Touch scrolling stays native on iOS. */
const SV_SWIPE_WIDTH=88;
let svSwipeOpenRow=null,svSwipePointer=null,svSwipeLongTimer=0,svSwipeIgnoreClickUntil=0;
let svSwipeIgnoredRow=null;
let svTaskContext=null,svTaskUndo=null;
function svSetTaskSwipe(row,offset,dragging=false){
 if(!row)return;
 const value=Math.max(-SV_SWIPE_WIDTH,Math.min(0,offset));
 row.style.setProperty('--sv-task-swipe-offset',value+'px');
 row.classList.toggle('is-swipe-dragging',dragging);
 row.classList.toggle('is-swipe-open',value<=-SV_SWIPE_WIDTH/2);
 const button=row.querySelector('[data-task-swipe-delete]');
 if(button){
  button.tabIndex=value<=-SV_SWIPE_WIDTH/2?0:-1;
  button.setAttribute('aria-hidden',value<=-SV_SWIPE_WIDTH/2?'false':'true');
 }
 if(value===-SV_SWIPE_WIDTH)svSwipeOpenRow=row;
 else if(svSwipeOpenRow===row)svSwipeOpenRow=null;
}
function svCloseTaskSwipe(except){
 if(svSwipeOpenRow&&svSwipeOpenRow!==except)svSetTaskSwipe(svSwipeOpenRow,0);
}
function svCloseTaskContext(){
 svTaskContext?.remove();svTaskContext=null;
}
function svOpenTaskEditor(row){
 if(!row)return;
 svCloseTaskSwipe();svCloseTaskContext();
 if(row.dataset.calendarId){
  window.dispatchEvent(new CustomEvent('seyveo:calendar-open-entry',{detail:{id:row.dataset.calendarId}}));
  return;
 }
 const id=row.dataset.taskId;
 const task=read().find(item=>item.id===id&&!item.done);
 if(task)window.dispatchEvent(new CustomEvent('seyveo:home-task-edit',{detail:{id}}));
 else row.querySelector('[data-task-menu]')?.click();
}
function svOpenTaskContext(row){
 svCloseTaskContext();svCloseTaskSwipe();
 const id=row.dataset.taskId;
 if(!id)return;
 const menu=element('div','sv-task-context-menu');
 menu.setAttribute('role','menu');menu.setAttribute('aria-label','Действия с делом');
 const completed=read().some(task=>task.id===id&&task.done);
 const edit=element('button','',completed?'Подробнее':'Изменить');
 edit.type='button';edit.setAttribute('role','menuitem');
 const editGlyph=window.SEYVEO_DOCUMENT_ICONS?.markup('edit');if(editGlyph)edit.insertAdjacentHTML('afterbegin',editGlyph);
 edit.addEventListener('click',()=>svOpenTaskEditor(row));
 menu.append(edit);
 if(!row.dataset.calendarId){
  const remove=element('button','sv-task-context-delete','Удалить');
  remove.type='button';remove.setAttribute('role','menuitem');
  const deleteGlyph=window.SEYVEO_DOCUMENT_ICONS?.markup('delete');if(deleteGlyph)remove.insertAdjacentHTML('afterbegin',deleteGlyph);
  remove.addEventListener('click',()=>{svCloseTaskContext();svDeleteTaskWithUndo(id)});
  menu.append(remove);
 }
 document.body.append(menu);svTaskContext=menu;
 const rect=row.getBoundingClientRect(),width=menu.offsetWidth,height=menu.offsetHeight;
 const left=Math.max(12,Math.min(rect.left+Math.min(35,rect.width/4),innerWidth-width-12));
 const preferredTop=rect.bottom+height+16<innerHeight-74?rect.bottom+6:rect.top-height-6;
 const top=Math.max(12,Math.min(preferredTop,innerHeight-height-12));
 menu.style.left=left+'px';menu.style.top=top+'px';
 menu.dataset.svOpensUp=String(top<rect.top);
 edit.focus({preventScroll:true});
}
function svNotifyTaskStoreChanged(){
 window.dispatchEvent(new Event('seyveo:personal-tasks-changed'));
 window.dispatchEvent(new CustomEvent('seyveo:future-committed',{detail:{area:'tasks'}}));
}
function svFinalizeTaskUndo(){
 if(!svTaskUndo)return;
 const pending=svTaskUndo;svTaskUndo=null;
 clearTimeout(pending.timeout);pending.toast.remove();
 // The archived task and its attachments remain recoverable for 30 days.
}
function svDeleteTaskWithUndo(id){
 const all=read(),index=all.findIndex(task=>task.id===id);
 if(index<0)return;
 svFinalizeTaskUndo();
 if(!svTrashArchiveMany([id])){
  showTaskError('Не удалось переместить дело в «Недавно удалённые». Проверьте память устройства.');return;
 }
 svCloseTaskSwipe();svCloseTaskContext();
 const toast=element('div','sv-task-undo-toast');
 toast.setAttribute('role','status');
 const message=element('span','','Дело в «Недавно удалённых»');
 const undo=element('button','','Отменить');undo.type='button';
 toast.append(message,undo);document.body.append(toast);
 const pending={task:all[index],index,toast,timeout:0};svTaskUndo=pending;
 undo.addEventListener('click',()=>{
  if(svTaskUndo!==pending)return;
  if(!svTrashRestoreMany([pending.task.id])){
   showTaskError('Не удалось вернуть дело. Проверьте память устройства.');return;
  }
  clearTimeout(pending.timeout);pending.toast.remove();svTaskUndo=null;
 });
 pending.timeout=window.setTimeout(svFinalizeTaskUndo,6000);
}
function svClearTaskLongTimer(){clearTimeout(svSwipeLongTimer);svSwipeLongTimer=0;}
list.addEventListener('pointerdown',event=>{
 if(event.pointerType==='mouse'&&event.button!==0)return;
 const row=event.target.closest?.('.sv-agenda-entry[data-task-id]');
 if(!row||event.target.closest('[data-task-swipe-delete]'))return;
 if(event.target.closest('[data-task-toggle],[data-task-call],[data-task-origin]'))return;
 svSwipeIgnoreClickUntil=0;svSwipeIgnoredRow=null;
 svCloseTaskContext();svCloseTaskSwipe(row);
 svSwipePointer={id:event.pointerId,row,x:event.clientX,y:event.clientY,
  initial:row.classList.contains('is-swipe-open')?-SV_SWIPE_WIDTH:0,dragging:false,long:false};
 if(event.pointerType!=='mouse'){
  svClearTaskLongTimer();
  svSwipeLongTimer=window.setTimeout(()=>{
   if(!svSwipePointer||svSwipePointer.id!==event.pointerId||svSwipePointer.dragging)return;
   svSwipePointer.long=true;svSwipeIgnoredRow=row;svSwipeIgnoreClickUntil=performance.now()+700;
   svOpenTaskContext(row);
  },570);
 }
},{passive:true});
list.addEventListener('pointermove',event=>{
 const state=svSwipePointer;
 if(!state||state.id!==event.pointerId||state.long)return;
 const dx=event.clientX-state.x,dy=event.clientY-state.y;
 if(!state.dragging){
  if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){svClearTaskLongTimer();svSwipePointer=null;return;}
  if(Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.3){
   svClearTaskLongTimer();
   if(!state.row.querySelector('[data-task-swipe-delete]')){svSwipePointer=null;return;}
   state.dragging=true;
  }else if(Math.abs(dx)>9||Math.abs(dy)>9)svClearTaskLongTimer();
 }
 if(state.dragging)svSetTaskSwipe(state.row,state.initial+dx,true);
},{passive:true});
function svFinishTaskPointer(event,cancelled=false){
 const state=svSwipePointer;
 if(!state||state.id!==event.pointerId)return;
 svClearTaskLongTimer();svSwipePointer=null;
 if(state.dragging){
  const distance=state.initial+event.clientX-state.x;
  svSetTaskSwipe(state.row,!cancelled&&distance<-(SV_SWIPE_WIDTH/2)?-SV_SWIPE_WIDTH:0);
  svSwipeIgnoredRow=state.row;
  svSwipeIgnoreClickUntil=performance.now()+480;
 }else if(state.long){svSwipeIgnoredRow=state.row;svSwipeIgnoreClickUntil=performance.now()+650;}
}
document.addEventListener('pointerup',event=>svFinishTaskPointer(event),{capture:true,passive:true});
document.addEventListener('pointercancel',event=>svFinishTaskPointer(event,true),{capture:true,passive:true});
list.addEventListener('click',event=>{
 if(performance.now()>=svSwipeIgnoreClickUntil||
  event.target.closest?.('[data-task-swipe-delete]')||
  event.target.closest?.('.sv-agenda-entry[data-task-id]')!==svSwipeIgnoredRow)return;
 event.preventDefault();event.stopImmediatePropagation();
},{capture:true});
list.addEventListener('contextmenu',event=>{
 const row=event.target.closest?.('.sv-agenda-entry[data-task-id]');
 if(!row)return;
 event.preventDefault();svClearTaskLongTimer();svSwipePointer=null;
 svOpenTaskContext(row);
});
list.addEventListener('scroll',()=>{svClearTaskLongTimer();svCloseTaskContext();svCloseTaskSwipe();},{passive:true});
document.addEventListener('pointerdown',event=>{
 if(svTaskContext&&!svTaskContext.contains(event.target))svCloseTaskContext();
 if(svSwipeOpenRow&&!svSwipeOpenRow.contains(event.target))svCloseTaskSwipe();
},{capture:true,passive:true});
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'){svCloseTaskContext();svCloseTaskSwipe();}
});
window.addEventListener('hashchange',()=>{svCloseTaskContext();svCloseTaskSwipe();});
form.addEventListener('submit',put);
$('personalAddHome').addEventListener('click',openDialog);
$('personalAddTasks').addEventListener('click',()=>openDialog({selectedDay:svAgendaDayOnly()&&!svAgendaPreview()?svTaskSelectedDate:''}));
$('personalTaskCancel').addEventListener('click',exitTaskEditor);
list.addEventListener('click',e=>{
 const btn=e.target.closest('button');
 if(!btn){
  const row=e.target.closest('.sv-task-swipe-foreground')?.closest('.sv-agenda-entry[data-task-id]');
  if(row)svOpenTaskEditor(row);
  return;
 }
 if(btn.dataset.taskSwipeDelete)svDeleteTaskWithUndo(btn.dataset.taskSwipeDelete);
 else if(btn.dataset.deferredSayvi){
  const kind=btn.dataset.deferredSayvi;
  const item=(window.SEYVEO_LIVING_MOMENT?.deferred?.()||[]).find(entry=>entry.kind===kind);
  if(item)askSayviForTask({title:item.title,kind:kind==='mail'?'mail':'contract',note:item.note});
 }
 else if(btn.dataset.calendarOpen){
  const event=svCalendarAgendaEvents().find(item=>item.calendarId===btn.dataset.calendarOpen);
  if(!event)return;
  window.dispatchEvent(new CustomEvent('seyveo:calendar-open-entry',{detail:{id:event.calendarId}}));
 }
 else if(btn.dataset.taskEdit){
  window.dispatchEvent(new CustomEvent('seyveo:home-task-edit',{detail:{id:btn.dataset.taskEdit}}));
 }
 else if(btn.dataset.taskSayvi){
  const task=read().find(entry=>entry.id===btn.dataset.taskSayvi);
  if(task)askSayviForTask({title:task.title,kind:'task',due:task.due,
   note:[task.done?'Дело уже отмечено выполненным. Помоги проверить результат или следующий шаг.':'',
    task.sourceNoteId?'Дело создано из Блокнота. Для анализа исходного текста откройте запись.':''].filter(Boolean).join(' ')});
 }
 else if(btn.dataset.deferredExpand){
  const toggle=btn,detail=toggle.closest('.personal-deferred-row')?.querySelector('.personal-deferred-details');
  if(detail){
   const expanded=toggle.getAttribute('aria-expanded')==='true';
   list.querySelectorAll('.personal-deferred-details').forEach(node=>node.hidden=true);
   list.querySelectorAll('[data-deferred-expand]').forEach(node=>node.setAttribute('aria-expanded','false'));
   detail.hidden=expanded;toggle.setAttribute('aria-expanded',String(!expanded));
  }
 }
 else if(btn.dataset.deferredOpen){
  const kind=btn.dataset.deferredOpen==='mail'?'mail':'contract';
  const api=window.SEYVEO_SAYVI_SURFACES;
  if(api?.open)api.open(kind);
  else location.hash=kind==='mail'?'#sayvi-mail':'#sayvi-documents';
 }
 else if(btn.dataset.deferredRestore){
  window.SEYVEO_LIVING_MOMENT?.restoreDeferred?.(btn.dataset.deferredRestore);
 }
 else if(btn.dataset.taskResume){
  window.SEYVEO_LIVING_MOMENT?.restoreTask?.(btn.dataset.taskResume);
 }
 else if(btn.dataset.taskToggle)change(btn.dataset.taskToggle);
 else if(btn.dataset.taskMenu){
  const taskRow=btn.closest('.personal-task-row');
  if(!taskRow)return;
  const expanded=btn.getAttribute('aria-expanded')==='true';
  list.querySelectorAll('[data-task-menu]').forEach(other=>other.setAttribute('aria-expanded','false'));
  list.querySelectorAll('.personal-task-menu').forEach(other=>{other.hidden=true});
  btn.setAttribute('aria-expanded',String(!expanded));
  const menu=taskRow.querySelector('.personal-task-menu');
  if(menu)menu.hidden=expanded;
 }
 else if(btn.dataset.taskDetails){
  const menu=btn.closest('.personal-task-menu');
  const details=menu?.querySelector('.personal-task-detail-data');
  if(details){
   details.hidden=!details.hidden;
   btn.setAttribute('aria-expanded',String(!details.hidden));
  }
 }
 else if(btn.dataset.taskAttachment){
  void window.SEYVEO_TASK_ATTACHMENTS?.openFor?.(btn.dataset.taskAttachment)
   ?.then(ok=>{if(!ok)showTaskError('Не удалось открыть файл на этом устройстве.')});
 }
 else if(btn.dataset.taskCall){
  const task=read().find(x=>x.id===btn.dataset.taskCall);
  const target=task?callTargetFromTask(task.title):'';
  if(target)requestCall(target);
 }
 else if(btn.dataset.taskDelete)change(btn.dataset.taskDelete,true);
 else if(btn.dataset.taskNextDismiss){
  justCompletedTaskId='';render();
 }
 else if(btn.dataset.taskNext){
  const completed=read().find(item=>item.id===btn.dataset.taskNext&&item.done);
  const suggestion=completed?findContinuation(completed,read()):null;
  if(!suggestion){justCompletedTaskId='';render();showTaskError('Следующее поручение уже создано или исходная заметка изменилась.');return;}
  justCompletedTaskId='';
  if(!openDialog())return;
  input.value=suggestion.title;syncTaskSaveState();
  pendingSourceNoteId=suggestion.sourceNoteId;
  date.value='';syncDueDateDisplay();
  $('personalTaskStatus').textContent='Из исходной заметки. Проверьте текст и укажите срок, если он нужен. Сохранение — только по вашему решению.';
  focusTaskWriting();
 }
 else if(btn.dataset.taskOrigin){
  const target=read().find(row=>row.id===btn.dataset.taskOrigin);
  if(!target?.sourceNoteId)return;
  const detail={id:target.sourceNoteId};
  window.dispatchEvent(new CustomEvent('seyveo:note-open-source',{detail}));
  if(detail.result?.status!=='opened')
   showTaskError(detail.result?.message||'Не удалось открыть исходную заметку.');
 }
});
dialog.addEventListener('click',event=>{
 if(event.target===dialog)exitTaskEditor();
});
dialog.addEventListener('cancel',event=>{
 event.preventDefault();exitTaskEditor();
});
dialog.addEventListener('close',()=>{taskEditorSavedOnExit=false});
window.addEventListener('hashchange',()=>{if(dialog.open)exitTaskEditor();});
/* Prepared from a Notebook note; the existing task form is the only
   writer and still requires the person's explicit Save action. */
window.addEventListener('seyveo:task-plan-note',event=>{
 const draft=event.detail||{};
 const title=typeof draft.title==='string'?draft.title.trim().replace(/\s+/g,' ').slice(0,140):'';
 if(!title)return;
 if(!openDialog())return;
 input.value=title;syncTaskSaveState();
 const suggested=form.querySelector('input[name="personalTaskCategory"][value="'+svSuggestTaskCategory(title)+'"]');
 if(suggested)suggested.checked=true;
 const suggestedType=form.querySelector('input[name="personalTaskType"][value="'+svInferEntryType(title)+'"]');
 if(suggestedType)suggestedType.checked=true;
 pendingSourceNoteId=safeNoteId(draft.sourceNoteId);
 const requested=typeof draft.date==='string'?draft.date:'';
 if(strDate(requested)){
  date.value=requested;
  const clock=$('personalTaskTime');
  if(clock&&/^([01]\d|2[0-3]):[0-5]\d$/.test(String(draft.time||'')))clock.value=draft.time;
 }
 dialog.dispatchEvent(new Event('sv-task-editor-sync'));
 syncDueDateDisplay();
 $('personalTaskStatus').textContent='SEYVEO заметил возможное дело в заметке. Проверьте название и срок, затем сохраните.';
 focusTaskWriting();
});
/* A draft explicitly requested in Sayvi's separate chat opens this same
   validated editor; neither the chat nor this handoff saves the task. */
function openSayviTaskDraft(){
 const handoff=window.SEYVEO_TASK_HANDOFF;
 const title=handoff?.take?.();
 if(!title||dialog.open||dialog.dataset.svTaskPlayerPreview)return;
 // Personal Tasks is loaded before the date/venue readers on Home. The
 // handoff must wait for DOMContentLoaded: timers may run while the HTML
 // parser is still waiting for later scripts on a slower phone connection.
 if(!window.SEYVEO_TASK_SMART_NL||!window.SEYVEO_TASK_PLACE_EDITOR||!window.SEYVEO_TASK_SCREEN)return;
 handoff.clear();
 openDialog();
 input.value=title;
 input.dispatchEvent(new Event('input',{bubbles:true}));
 dialog.dispatchEvent(new Event('sv-task-editor-sync'));
 // Recognition and venue selection are shown in their proper cards; do not
 // show a red error/status message for a normal draft handoff.
 $('personalTaskStatus').textContent='';
 syncTaskSaveState();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openSayviTaskDraft,{once:true});
else setTimeout(openSayviTaskDraft,0);
/* Explicit one-click approval of up to five tasks from a reviewed Notebook plan.
   Same local task store and renderer as the normal task editor. Atomic write,
   existing and within-plan duplicates are skipped; never truncate old tasks. */
window.addEventListener('seyveo:tasks-plan-batch',event=>{
 const detail=event.detail;
 if(window.SEYVEO_TASK_COMMIT?.saveBatch){
  const result=window.SEYVEO_TASK_COMMIT.saveBatch(detail?.items,{
   createdBy:detail?.createdBy,sourceNoteId:safeNoteId(detail?.sourceNoteId),
   classify:window.SEYVEO_TASK_CLASSIFY
  });
  if(detail)detail.result=result;
  if(result.status==='saved'){
   justCompletedTaskId='';render();
   window.dispatchEvent(new CustomEvent('seyveo:future-committed',{detail:{area:'tasks'}}));
  }
  return;
 }
 if(!detail||!Array.isArray(detail.items)||!detail.items.length||detail.items.length>5){
  if(detail)detail.result={status:'invalid',message:'Не удалось прочитать план.'};
  return;
 }
 const sourceNoteId=safeNoteId(detail.sourceNoteId);
 const all=read(),seen=new Set(all.map(item=>
  item.title.replace(/\s+/g,' ').trim().toLocaleLowerCase('ru-RU')+'|'+item.due+'|'+(item.time||'')));
 const pending=[];
 let duplicates=0;
 for(const draft of detail.items){
  if(!draft||typeof draft.title!=='string'||typeof draft.due!=='string'){
   detail.result={status:'invalid',message:'Проверьте текст дел и сроки.'};return;
  }
  const title=draft.title.trim().replace(/\s+/g,' ').slice(0,140);
  const due=draft.due,time=typeof draft.time==='string'?draft.time:'';
  if(!title||(due&&!strDate(due))||(time&&(!due||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)))){
   detail.result={status:'invalid',message:'Проверьте текст дел и даты.'};return;
  }
  const key=title.toLocaleLowerCase('ru-RU')+'|'+due+'|'+time;
  if(seen.has(key)){duplicates++;continue}
  seen.add(key);pending.push({title,due,time});
 }
 if(!pending.length){
  detail.result={status:'already',added:0,duplicates,
   message:'Такие дела уже есть. Повторно ничего не добавлено.'};return;
 }
 if(all.length+pending.length>MAX){
  detail.result={status:'full',added:0,duplicates,
   message:'Для плана не хватает места в списке дел. Освободите место и повторите.'};return;
 }
 const stamp=Date.now(),createdAt=new Date(stamp).toISOString();
 const createdBy=detail.createdBy==='sayvi'?'sayvi':'user';
 const next=all.concat(pending.map((draft,index)=>({
  id:'personal-'+stamp+'-'+index+'-'+Math.random().toString(36).slice(2,9),
  title:draft.title,due:draft.due,time:draft.time||'',category:svSuggestTaskCategory(draft.title),entryType:svInferEntryType(draft.title),done:false,createdAt,doneAt:'',createdBy,
  ...(sourceNoteId?{sourceNoteId}:{})
 })));
 if(!save(next)){
  detail.result={status:'error',added:0,duplicates,
   message:'Не удалось сохранить план. Проверьте память устройства.'};return;
 }
 justCompletedTaskId='';
 render();
 detail.result={status:'saved',added:pending.length,duplicates,
  message:'Добавлено в Дела: '+pending.length+(duplicates?' · уже были: '+duplicates:'')+'.'};
});
window.addEventListener('storage',event=>{if(event.key===KEY||event.key===CAL_EVENTS_KEY){justCompletedTaskId='';render()}});
window.addEventListener('seyveo:calendar-changed',()=>{if(!$('tasksPage')?.hidden)render()});
// Agenda entry owns its one render. The route event and Work visibility
// changes below are coalesced, instead of rebuilding on hashchange too.
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!svAgendaIsOpen())render();
});
// The list owns vertical momentum. Never intercept touchmove or emulate
// scrolling with JavaScript: iOS handles the gesture and its deceleration.
function svAgendaAlignInitial(){
 if(svAgendaInitiallyAligned||svAgendaUserInteracted||!document.documentElement.classList.contains('sv-agenda-scroll-active')||!list.clientHeight)return;
 if(!$('svTasksDateNav')?.clientWidth)return;
 const preview=svAgendaPreview(),initial=preview?svAgendaPreviewDate():svAgendaDayOnly()&&svTaskSelectedDate?svTaskSelectedDate:svTaskISO(new Date());
 svAgendaInitiallyAligned=true;
 svAgendaMarkSelected(initial);
 svAgendaPlaceDate(preview?svTaskShiftDay(initial,-3):initial,true);
 svAgendaAnchorCache=null;
 if(svAgendaDayOnly()){
  list.scrollTop=0;
  svAgendaDockPreviousY=0;
  svAgendaSyncPinnedDate();
  svAgendaSkyAtScroll(true);
  return;
 }
 const anchor=svAgendaGetAnchors().find(item=>item.iso===initial);
 if(anchor){
  svAgendaEnsureReachable(anchor.top);
  svAgendaDockPreviousY=anchor.top;
  list.scrollTo({top:anchor.top,behavior:'instant'});
 }
 svAgendaSyncPinnedDate();
}
/* Every fresh entry starts with today, including a PWA resume. */
function svAgendaIsOpen(){
 const shell=$('svWorkShell');
 return location.hash==='#agenda'&&!$('tasksPage')?.hidden&&
  document.documentElement.classList.contains('sv-agenda-scroll-active')&&
  (!shell||(shell.dataset.active==='personal'&&shell.dataset.taskToolMode!=='all'));
}
let svAgendaEntryFrame=0;
function svAgendaQueueEntry(){
 if(!svAgendaIsOpen()){svAgendaWasOpen=false;clearTimeout(svAgendaIdleTimer);svAgendaPointerHeld=false;}
 if(svAgendaEntryFrame)return;
 svAgendaEntryFrame=requestAnimationFrame(()=>{svAgendaEntryFrame=0;svAgendaOpenAtToday();});
}
function svAgendaOpenAtToday(){
 const open=svAgendaIsOpen();
 if(!open){svAgendaWasOpen=false;return;}
 if(svAgendaWasOpen)return;
 svAgendaWasOpen=true;
 const requestedDate=svAgendaRequestedDate;
 svAgendaRequestedDate='';
 svAgendaExpandedDay='';
 svAgendaCancelDateJump();
 svAgendaUserInteracted=false;svAgendaInitiallyAligned=false;
 svAgendaOpeningUntil=Date.now()+900;
 svTaskSelectedDate=svAgendaPreview()?svAgendaPreviewDate():requestedDate||svTaskISO(new Date());
 render(true);
 // This entry already runs inside a coalesced frame. Align now, without
 // another frame showing an old scroll position. ResizeObserver can retry.
 svAgendaAlignInitial();
}
new MutationObserver(()=>{svAgendaAnchorCache=null;})
 .observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
if(window.ResizeObserver)new ResizeObserver(()=>{
 svAgendaAnchorCache=null;
 svAgendaPrepareTail();
 if(svAgendaDayOnly())svAgendaSkyAtScroll();
 if(!svAgendaInitiallyAligned)requestAnimationFrame(svAgendaAlignInitial);
}).observe(list);
window.addEventListener('resize',()=>{svAgendaAnchorCache=null;if(!svAgendaInitiallyAligned)requestAnimationFrame(svAgendaAlignInitial);},{passive:true});
document.fonts?.ready?.then(()=>{svAgendaAnchorCache=null;if(!svAgendaInitiallyAligned)requestAnimationFrame(svAgendaAlignInitial);});
list.addEventListener('pointerdown',svAgendaCancelDateJump,{passive:true});
list.addEventListener('touchstart',svAgendaCancelDateJump,{passive:true});
list.addEventListener('wheel',svAgendaCancelDateJump,{passive:true});
list.addEventListener('scroll',()=>{
 svAgendaSyncDockFromScroll();
 if(svAgendaScrollFrame)return;
 svAgendaScrollFrame=requestAnimationFrame(()=>{
  svAgendaScrollFrame=0;
  svAgendaSyncFromScroll();
 });
},{passive:true});
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden){svAgendaWasOpen=false;svAgendaQueueEntry();svAgendaUpdateNextEntry();}
});
document.addEventListener('pointerdown',event=>{
 if(svAgendaIsOpen()&&event.target.closest?.('#svWorkShell')){
  svAgendaPointerHeld=true;clearTimeout(svAgendaIdleTimer);
 }
},{capture:true,passive:true});
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,()=>{
 if(!svAgendaPointerHeld)return;
 svAgendaPointerHeld=false;svAgendaQueueIdleReturn();
},{passive:true});
document.addEventListener('keydown',()=>{
 if(svAgendaIsOpen())svAgendaQueueIdleReturn();
});
dialog.addEventListener('close',svAgendaPauseDockMotion);
new MutationObserver(()=>{
 if(!document.documentElement.classList.contains('sv-agenda-scroll-active')&&
    document.documentElement.classList.contains('sv-agenda-dock-minimized'))svAgendaPauseDockMotion();
 svAgendaQueueEntry();
}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
window.addEventListener('seyveo:route-changed',()=>svAgendaQueueEntry());
if(svAgendaDockMedia.addEventListener)svAgendaDockMedia.addEventListener('change',svAgendaPauseDockMotion);
render();
svAgendaQueueEntry();
setInterval(()=>{
 if(document.hidden||!svAgendaIsOpen())return;
 svAgendaUpdateNextEntry();
 const grid=svAgendaHours&&list.querySelector('.sv-agenda-hours');
 if(grid)svAgendaPaintClock(grid,grid.dataset.hourDate);
},15000);
window.addEventListener('pageshow',()=>{
 svAgendaWasOpen=false;
 svAgendaQueueEntry();
});
// The optional “Посмотреть в делах” action from Sayvi selects the saved day.
try{
 const focused=sessionStorage.getItem('seyveo.sayvi.task-focus-date.v1');
 sessionStorage.removeItem('seyveo.sayvi.task-focus-date.v1');
 if(svTaskDate(focused)){
  svAgendaRequestedDate=focused;
  if(location.hash!=='#agenda')location.hash='#agenda';
  svAgendaQueueEntry();
 }
}catch{}
})();
