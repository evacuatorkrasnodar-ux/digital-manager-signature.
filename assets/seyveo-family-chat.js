/* SEYVEO Family · local UI prototype only. No messages or files leave the device.
 * Future family transport must require accounts, participant opt-in and end-to-end
 * privacy analysis. Business membership never grants access to this space.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id),dialog=$('seyveoFamilyDialog');
if(!dialog||!$('svfChatForm'))return;
const MSG_KEY='seyveo-family-chat-demo-messages-v1';
const PLAN_KEY='seyveo-family-chat-demo-plans-v1';
const MAX_MSG=55,MAX_PLAN=40;
const read=(key)=>{
 try{const v=JSON.parse(sessionStorage.getItem(key)||'[]');return Array.isArray(v)?v:[]}
 catch{return []}
};
const persist=(key,value)=>{
 try{sessionStorage.setItem(key,JSON.stringify(value));return true}
 catch{status('Не удалось сохранить в этой вкладке. Проверьте настройки хранилища.');return false}
};
const validMessage=m=>m&&typeof m.text==='string'&&typeof m.at==='number';
const validPlan=p=>p&&typeof p.text==='string'&&typeof p.id==='string';
let messages=read(MSG_KEY).filter(validMessage).slice(-MAX_MSG);
let plans=read(PLAN_KEY).filter(validPlan).slice(-MAX_PLAN);
let selectedFile=null,previewUrl=null,pendingSuggestion=null;
/* The same single-line-to-four-line behavior as SEYVEO Input in work chat. */
const familyDraft=$('svfMessageInput');
function resizeFamilyDraft(){
 if(!familyDraft)return;
 familyDraft.style.height='44px';
 const h=familyDraft.value?Math.min(112,Math.max(44,familyDraft.scrollHeight)):44;
 familyDraft.style.height=h+'px';
 familyDraft.style.overflowY=familyDraft.scrollHeight>112?'auto':'hidden';
}
familyDraft?.addEventListener('input',resizeFamilyDraft);
resizeFamilyDraft();
const make=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node};
const button=(txt,fn,cls)=>{
 const node=make('button',cls,txt);node.type='button';node.addEventListener('click',fn);return node;
};
let statusTimer;
const status=txt=>{const el=$('svfStatus');clearTimeout(statusTimer);el.textContent=txt;statusTimer=setTimeout(()=>{el.textContent=''},5500)};
const familyThread=$('svfMessages'),familyJump=$('svfScrollBottom');
const familyComposer=dialog.querySelector('.svf-composer-wrap');
function syncFamilyJump(){
 familyJump.hidden=!dialog.open||$('svfChatPanel').hidden||familyThread.scrollHeight-familyThread.clientHeight-familyThread.scrollTop<125;
 if(!familyJump.hidden)familyJump.style.bottom=Math.ceil(familyComposer.getBoundingClientRect().height+12)+'px';
}
familyThread.addEventListener('scroll',syncFamilyJump,{passive:true});
familyJump.addEventListener('click',()=>familyThread.scrollTo({top:familyThread.scrollHeight,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(syncFamilyJump);observer.observe(familyThread);observer.observe(familyComposer);}
const emojiTray=$('svfEmojiTray');
function closeEmoji(){emojiTray.hidden=true}
$('svfAttachEmoji').addEventListener('click',()=>{closeFamilyAttachMenu();emojiTray.hidden=!emojiTray.hidden});
for(const emoji of ['😀','😂','❤️','👍','🙏','🥰','😘','😊','🎉','🤗','😎','👏','🔥','🌷','☀️','🏠','🚗','☕']){
 const item=button(emoji,()=>{const field=familyDraft,a=field.selectionStart,b=field.selectionEnd;
 if(field.value.length-(b-a)+emoji.length>field.maxLength)return;
 field.setRangeText(emoji,a,b,'end');resizeFamilyDraft();field.focus()},'svf-emoji-option');item.setAttribute('aria-label',emoji);emojiTray.append(item);
}

function changeTab(which){
 if(which!=='chat'&&which!=='plans')return;
 for(const tab of dialog.querySelectorAll('[data-svf-tab]')){
  const yes=tab.dataset.svfTab===which;
  tab.setAttribute('aria-selected',String(yes));tab.tabIndex=yes?0:-1;
 }
 for(const panel of dialog.querySelectorAll('[data-svf-panel]')){
  panel.hidden=panel.dataset.svfPanel!==which;
 }
 if(which==='chat')renderMessages();else {closeEmoji();renderPlans();} requestAnimationFrame(syncFamilyJump);
}
function open(){
 changeTab('chat');
 if(!dialog.open){
  if(typeof dialog.showModal==='function'){dialog.showModal();requestAnimationFrame(()=>{familyThread.scrollTop=familyThread.scrollHeight;syncFamilyJump()});}
  else {status('Ваш браузер не поддерживает окно семейного чата.');return}
 }
}
function close(){if(dialog.open)dialog.close()}
function smartSuggestion(txt){
 if(/(?:купить|покупк|в магазин|закупить|заказать|молоко|хлеб|продукт)/i.test(txt)){
  return {text:txt,kind:'Список покупок',description:'Похоже на покупку. Добавить в семейные планы?'}
 }
 if(/(?:завтра|послезавтра|в субботу|в воскресенье|встреч|поедем|приедем|праздник|в выходные|день рождения)/i.test(txt)){
  return {text:txt,kind:'Семейная встреча',description:'Похоже на общий план. Сохранить его, чтобы не забыть?'}
 }
 if(/(?:не забудь|напомни|забрать|нужно|надо |сделать|успеть|помог|получить)/i.test(txt)){
  return {text:txt,kind:'Общее дело',description:'Похоже на просьбу или дело. Добавить в семейный список?'}
 }
 return null;
}
function suggestionView(){
 const wrap=$('svfSuggestion');wrap.replaceChildren();
 wrap.hidden=!pendingSuggestion;
 if(!pendingSuggestion)return;
 wrap.append(make('strong',null,'Сэйви · '+pendingSuggestion.kind),
  make('p',null,pendingSuggestion.description));
 wrap.append(button('Добавить в планы',()=>{
  if(!pendingSuggestion)return;
  plans.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,8),text:pendingSuggestion.text.slice(0,220),done:false});
  plans=plans.slice(-MAX_PLAN);persist(PLAN_KEY,plans);
  pendingSuggestion=null;suggestionView();changeTab('plans');
  status('Добавлено в локальные семейные планы. Родным пока не отправляется.');
 },'svf-action is-strong'));
 wrap.append(make('p',null,'Пока это подсказка по словам, без подключения ИИ и без чтения чужих переписок.'));
}

/* Family polls use the same UI as Work, but persist only in this tab.
   The only voter is "Вы"; no relatives are connected or impersonated. */
function renderFamilyPoll(msg,index){
 const Polls=window.SEYVEO_CHAT_POLLS;
 if(!Polls?.validPoll?.(msg.poll))return null;
 let view;
 view=Polls.render({
  poll:msg.poll,currentUser:'me',names:{me:'Вы'},canClose:true,outgoing:true,
  onUpdate:next=>{
   if(!messages[index]?.poll||messages[index].poll.id!==msg.poll.id)return;
   const updated=messages.map((entry,i)=>i===index?{...entry,poll:next}:entry);
   if(!persist(MSG_KEY,updated))return;
   messages=updated;msg.poll=next;
   const replacement=renderFamilyPoll(msg,index);
   if(replacement&&view.isConnected){view.replaceWith(replacement);view=replacement;}
   status(next.closed?'Опрос завершён.':'Голос учтён.');
  }
 });
 return view;
}
let familyPollEditor=null;
function openFamilyPollEditor(){
 const Polls=window.SEYVEO_CHAT_POLLS;if(!Polls)return;
 familyPollEditor=Polls.openEditor({
  mount:dialog,heading:'Семейный опрос',
  onCreate:poll=>{
   const next=messages.concat({text:poll.question,at:Date.now(),poll:{...poll,creator:'me'}}).slice(-MAX_MSG);
   if(!persist(MSG_KEY,next))return false;
   messages=next;
   pendingSuggestion=null;renderMessages();
   status('Опрос создан.');
   return true;
  }
 });
}

function renderMessages(){
 const thread=$('svfMessages');thread.replaceChildren();
 if(!messages.length){
  const empty=make('div','svf-empty');
  const svg=make('span');svg.innerHTML='<svg viewBox="0 0 40 40" aria-hidden="true"><path d="M7 8h26v18H18l-8 7v-7H7zM13 15h14M13 20h9"/></svg>';
  empty.append(svg,make('strong',null,'Семья начинается с общения'),
   make('span',null,'Напишите первое сообщение. Пока сообщения сохраняются только в этой вкладке.'));
  thread.append(empty);
 }else{
  for(const [index,msg] of messages.entries()){
   const value=msg.text.slice(0,1150),bubble=make('div','svf-msg');
   const emojiOnly=/^[\p{Extended_Pictographic}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]{1,14}$/u.test(value.trim());
   if(emojiOnly&&!msg.poll)bubble.classList.add('svf-emoji-only');
   if(msg.poll&&window.SEYVEO_CHAT_POLLS?.validPoll?.(msg.poll)){
    bubble.classList.add('is-poll');
    const card=renderFamilyPoll(msg,index);if(card)bubble.append(card);
   }else bubble.append(make('span','svf-message-text',value));
   const when=new Date(msg.at);
   if(Number.isFinite(when.getTime())){
    const stamp=make('span','svf-message-stamp');
    const time=make('time','svf-message-time',when.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}));
    time.dateTime=when.toISOString();
    const saved=make('span','svf-message-local-check','✓');
    saved.setAttribute('aria-hidden','true');saved.title='Сохранено в этой вкладке · доставка не подтверждена';
    stamp.append(time,saved);bubble.append(stamp);
   }
   thread.append(bubble);
  }
 }
 thread.scrollTop=thread.scrollHeight;
 suggestionView();requestAnimationFrame(syncFamilyJump);
}
function renderPlans(){
 const container=$('svfPlanList');container.replaceChildren();
 if(!plans.length)container.append(make('p','svf-privacy','Пока нет семейных планов. Можно добавить первый или попросить Сэйви сохранить идею из сообщения.'));
 for(const [index,item] of plans.entries()){
  const row=make('div','svf-plan-entry');row.dataset.done=String(!!item.done);
  const label=make('label'),check=make('input');
  check.type='checkbox';check.checked=!!item.done;
  check.setAttribute('aria-label','Отметить выполнение '+item.text);
  check.addEventListener('change',()=>{item.done=check.checked;persist(PLAN_KEY,plans);renderPlans()});
  label.append(check,make('span',null,item.text.slice(0,220)));
  row.append(label,button('Убрать',()=>{plans.splice(index,1);persist(PLAN_KEY,plans);renderPlans()},'svf-button-lite'));
  container.append(row);
 }
}
function discardFile(){
 if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl=null}
 selectedFile=null;
 const preview=$('svfAttachment');preview.hidden=true;preview.replaceChildren();
}
const fileInput=$('svfFile');
const familyAttachMenu=$('svfAttachMenu');
function closeFamilyAttachMenu(){
 if(familyAttachMenu)familyAttachMenu.hidden=true;
 $('svfAttachButton')?.setAttribute('aria-expanded','false');
}
$('svfAttachButton').addEventListener('click',event=>{
 event.stopPropagation();
 if(!familyAttachMenu)return fileInput.click();
 const open=familyAttachMenu.hidden;
 if(open)closeEmoji();
 familyAttachMenu.hidden=!open;
 $('svfAttachButton').setAttribute('aria-expanded',String(open));
});
$('svfAttachChooseFile')?.addEventListener('click',()=>{closeFamilyAttachMenu();fileInput.click();});
$('svfAttachScan')?.addEventListener('click',()=>{closeFamilyAttachMenu();window.SEYVEO_SCAN_AUTO?.capture(file=>dialog.open&&previewSharedFile(file));});
$('svfAttachChoosePoll')?.addEventListener('click',()=>{closeFamilyAttachMenu();openFamilyPollEditor();});
document.addEventListener('pointerdown',event=>{
 if(familyAttachMenu?.hidden)return;
 if(familyAttachMenu?.contains(event.target)||$('svfAttachButton')?.contains(event.target))return;
 closeFamilyAttachMenu();
});
document.addEventListener('keydown',event=>{if(event.key==='Escape'){closeFamilyAttachMenu();closeEmoji();}});
function previewSharedFile(file){
 if(!(file instanceof File))return false;
 const valid=/\.(jpe?g|png|webp|gif|heic|heif|pdf|docx?|xlsx?|txt)$/i.test(file.name);
 if(!valid||file.size>12*1024*1024){
  fileInput.value='';status('Выберите фото или документ до 12 МБ для локального предпросмотра.');
  return false;
 }
 discardFile();selectedFile=file;
 const preview=$('svfAttachment');preview.hidden=false;
 if(/\.(jpe?g|png|webp|gif)$/i.test(file.name)){
  previewUrl=URL.createObjectURL(file);
  const img=make('img');img.src=previewUrl;img.alt='Выбранное фото, локальный предпросмотр';
  preview.append(img);
 }
 const name=make('button','svf-button-lite',file.name+' · предпросмотр');name.type='button';
 name.setAttribute('aria-label','Открыть вложение '+file.name);
 name.addEventListener('click',()=>{
  if(selectedFile!==file)return;
  if(!window.SEYVEO_DOCS_VIEWER?.open?.(file))status('Просмотр этого формата недоступен.');
 });
 preview.append(name);
 preview.append(button('Убрать',()=>{fileInput.value='';discardFile()},'svf-button-lite'));
 status('Вложение пока видно только здесь. Файл не загружается на сервер.');
 return true;
}
fileInput.addEventListener('change',()=>previewSharedFile(fileInput.files?.[0]));
$('svfChatForm').addEventListener('submit',event=>{
 event.preventDefault();
 const field=$('svfMessageInput'),value=field.value.trim();
 if(!value&&!selectedFile){status('Напишите сообщение или выберите фото или документ.');return}
 const text=[value,selectedFile?'[Выбран файл: '+selectedFile.name+' · не отправлен и не сохранён]':''].filter(Boolean).join('\n');
 messages.push({text,at:Date.now()});messages=messages.slice(-MAX_MSG);
 persist(MSG_KEY,messages);
 pendingSuggestion=smartSuggestion(value);
 field.value='';resizeFamilyDraft();fileInput.value='';discardFile();closeEmoji();
 renderMessages();
 status('Запись только в этой вкладке. Родные её не видят.');
});
$('svfPlanForm').addEventListener('submit',event=>{
 event.preventDefault();
 const field=$('svfPlanText'),text=field.value.trim();
 if(!text)return;
 plans.push({id:String(Date.now())+'-'+Math.random().toString(36).slice(2,8),text:text.slice(0,220),done:false});
 plans=plans.slice(-MAX_PLAN);persist(PLAN_KEY,plans);field.value='';
 renderPlans();status('Семейный план добавлен только в демо.');
});
for(const tab of dialog.querySelectorAll('[data-svf-tab]')){
 tab.addEventListener('click',()=>changeTab(tab.dataset.svfTab));
}
$('svfClose').addEventListener('click',close);
dialog.addEventListener('click',event=>{if(event.target===dialog)close()});
dialog.addEventListener('close',()=>{fileInput.value='';discardFile();closeFamilyAttachMenu();closeEmoji();const info=dialog.querySelector('.svf-info');if(info)info.open=false;familyPollEditor?.close?.();familyPollEditor=null;});
window.addEventListener('seyveo:family-open',open);
window.SEYVEO_FAMILY_CHAT=Object.freeze({open,prepareSharedFile:file=>{if(!(file instanceof File)||file.size>12*1024*1024||!/\.(jpe?g|png|webp|gif|heic|heif|pdf|docx?|xlsx?|txt)$/i.test(file.name))return false;open();return dialog.open&&previewSharedFile(file);}});
changeTab('chat');
})();
