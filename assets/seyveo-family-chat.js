/* SEYVEO Family · local UI prototype only. No messages or files leave the device.
 * Future family transport must require accounts, participant opt-in and end-to-end
 * privacy analysis. Business membership never grants access to this space.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id),dialog=$('seyveoFamilyDialog');
if(!dialog||!$('svfChatForm'))return;
const LEGACY_MSG_KEY='seyveo-family-chat-demo-messages-v1';
const ROOM_KEY='seyveo-family-local-rooms-v1';
let MSG_KEY=LEGACY_MSG_KEY;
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
const defaultRoom={id:'family',name:'Семья',kind:'group',favorite:false};
let rooms=read(ROOM_KEY).filter(r=>r&&typeof r.id==='string'&&/^[a-z0-9-]{1,60}$/.test(r.id)&&typeof r.name==='string'&&['personal','group'].includes(r.kind)).slice(0,40);
if(!rooms.some(r=>r.id==='family'))rooms.unshift(defaultRoom);
let activeRoom=rooms.find(r=>r.id==='family'),filter='all',createKind='personal',plansBack='list';
const roomKey=r=>r.id==='family'?LEGACY_MSG_KEY:LEGACY_MSG_KEY+'-'+r.id;
const roomDrafts=new Map();
let messages=read(MSG_KEY).filter(validMessage).slice(-MAX_MSG);
let plans=read(PLAN_KEY).filter(validPlan).slice(-MAX_PLAN);
let selectedFile=null,previewUrl=null,pendingSuggestion=null;
let voiceDraft=null,voiceRecorder=null,voiceStream=null,voiceTimer=null,voiceGeneration=0,voicePending=false;
/* The same single-line-to-four-line behavior as SEYVEO Input in work chat. */
const familyDraft=$('svfMessageInput');
function resizeFamilyDraft(){
 if(!familyDraft)return;
 familyDraft.style.height='38px';
 const h=familyDraft.value?Math.min(112,Math.max(38,familyDraft.scrollHeight)):38;
 familyDraft.style.height=h+'px';
 familyDraft.style.overflowY=familyDraft.scrollHeight>112?'auto':'hidden';
 syncVoiceControls();
}
familyDraft?.addEventListener('input',resizeFamilyDraft);
const make=(tag,cls,txt)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(txt!==undefined)node.textContent=txt;return node};
const button=(txt,fn,cls)=>{
 const node=make('button',cls,txt);node.type='button';node.addEventListener('click',fn);return node;
};
let statusTimer;
const status=txt=>{const el=$('svfStatus');clearTimeout(statusTimer);el.textContent=txt;statusTimer=setTimeout(()=>{el.textContent=''},5500)};
const familyThread=$('svfMessages'),familyJump=$('svfScrollBottom');
const voiceButton=$('svfVoice'),sendButton=$('svfChatForm').querySelector('[type="submit"]'),voicePreview=$('svfVoicePreview');
const micMarkup=voiceButton.innerHTML,stopMarkup='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>';
function syncVoiceControls(){
 const recording=voiceRecorder?.state==='recording',hasContent=!!(familyDraft.value.trim()||selectedFile||voiceDraft);
 sendButton.hidden=recording||voicePending||!hasContent;voiceButton.hidden=!recording&&!voicePending&&hasContent;
 voiceButton.disabled=voicePending;voiceButton.innerHTML=recording?stopMarkup:micMarkup;
 voiceButton.setAttribute('aria-label',recording?'Остановить запись':'Записать голосовое сообщение');
 voiceButton.title=voiceButton.getAttribute('aria-label');
 $('svfChatForm').classList.toggle('svf-expanded',parseFloat(familyDraft.style.height)>38);
}
function releaseVoiceStream(){if(voiceStream){voiceStream.getTracks().forEach(t=>t.stop());voiceStream=null}}
function discardVoice(){
 voiceGeneration++;clearTimeout(voiceTimer);voicePending=false;
 if(voiceRecorder&&voiceRecorder.state!=='inactive')voiceRecorder.stop();
 voiceRecorder=null;releaseVoiceStream();voiceDraft=null;voicePreview.replaceChildren();voicePreview.hidden=true;syncVoiceControls();
}
function showVoicePreview(){
 voicePreview.replaceChildren();voicePreview.hidden=!voiceDraft;if(!voiceDraft)return;
 const audio=make('audio');audio.controls=true;audio.preload='metadata';audio.src=voiceDraft;
 voicePreview.append(audio,button('Убрать',discardVoice,'svf-button-lite'));
}
voiceButton.addEventListener('click',async()=>{
 if(voiceRecorder?.state==='recording'){voiceRecorder.stop();return}
 if(voicePending)return;
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder!=='function'){status('Запись голоса недоступна в этом браузере.');return}
 const gen=++voiceGeneration;voicePending=true;syncVoiceControls();
 try{
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});
  if(gen!==voiceGeneration||!dialog.open||dialog.dataset.familyView!=='chat'){stream.getTracks().forEach(t=>t.stop());return}
  voiceStream=stream;const recorder=new MediaRecorder(stream);voiceRecorder=recorder;const chunks=[];let bytes=0;
  recorder.ondataavailable=e=>{if(e.data.size){bytes+=e.data.size;if(bytes<=1000000)chunks.push(e.data);if(bytes>1000000&&recorder.state==='recording')recorder.stop()}};
  recorder.onstop=()=>{
   clearTimeout(voiceTimer);if(gen!==voiceGeneration)return;
   releaseVoiceStream();voiceRecorder=null;voicePending=false;syncVoiceControls();
   if(bytes>1000000||!chunks.length){status('Запись слишком большая или пустая.');return}
   const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0].type});
   const reader=new FileReader();reader.onload=()=>{if(gen!==voiceGeneration||!dialog.open)return;voiceDraft=String(reader.result);showVoicePreview();syncVoiceControls();status('Запись готова. Прослушайте и сохраните её в этой вкладке.')};reader.onerror=()=>status('Не удалось прочитать запись.');reader.readAsDataURL(blob);
  };
  recorder.onerror=()=>{if(gen===voiceGeneration){discardVoice();status('Ошибка записи голоса.')}};
  recorder.start(250);voicePending=false;syncVoiceControls();status('Запись голоса · до 30 секунд');
  voiceTimer=setTimeout(()=>{if(recorder.state==='recording')recorder.stop()},30000);
 }catch(e){if(gen===voiceGeneration){discardVoice();status('Микрофон недоступен. Проверьте разрешение браузера.')}}
});
resizeFamilyDraft();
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

const listMenu=dialog.querySelector('.svf-list-menu'),roomMenu=dialog.querySelector('.svf-info'),roomList=$('svfRoomList'),createForm=$('svfCreateRoom');
/* Family roster is explicitly local. Only actual entered names/photos are
   shown; placeholders never masquerade as connected relatives. */
const faces=dialog.querySelector('.svf-faces'),rosterNames=$('svfRosterNames'),membersCard=$('svfMembersCard'),infoCard=roomMenu.querySelector('.svf-info-card'),memberForm=$('svfMemberForm'),memberName=$('svfMemberName'),memberPhoto=$('svfMemberPhoto');
const MAX_MEMBERS=40,personMark='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="3.5"/><path d="M4.5 21v-2.5a7.5 7.5 0 0 1 15 0V21"/></svg>';
let editMemberId=null,memberBusy=false;
const rosterRoom=()=>dialog.dataset.familyView==='plans'?rooms.find(r=>r.id===defaultRoom.id):activeRoom;
function rosterOf(room){
 const members=Array.isArray(room?.members)?room.members.filter(m=>m&&typeof m.id==='string'&&typeof m.name==='string'&&m.name.trim()):[];
 const seen=new Set(),unique=members.filter(m=>{if(seen.has(m.id))return false;seen.add(m.id);return true});
 const self=unique.find(m=>m.id==='me')||{id:'me',name:'Вы'};
 return [self,...unique.filter(m=>m.id!=='me')].slice(0,MAX_MEMBERS);
}
function faceContent(node,member){
 if(typeof member?.photo==='string'&&/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(member.photo)&&member.photo.length<100000){
  const img=make('img');img.src=member.photo;img.alt='';img.addEventListener('error',()=>{img.remove();node.textContent=Array.from(member.name.trim())[0]?.toUpperCase()||'•'},{once:true});node.append(img);
 }else if(member?.name&&member.name!=='Вы')node.textContent=Array.from(member.name.trim())[0]?.toUpperCase()||'•';
 else node.innerHTML=personMark;
}
function rosterCaption(members){
 const names=members.slice(0,members.length>4?3:members.length).map(member=>member.name.trim());
 if(members.length>4)return names.join(', ')+' и ещё '+(members.length-3);
 return names.length>1?names.slice(0,-1).join(', ')+' и '+names.at(-1):names[0]||'';
}
function renderFaces(){
 faces.replaceChildren();rosterNames.hidden=true;rosterNames.textContent='';
 if(!dialog.hasAttribute('data-family-group'))return;
 const members=rosterOf(rosterRoom()),visible=members.length>4?members.slice(0,3):members;
 rosterNames.textContent=rosterCaption(members);rosterNames.title=rosterNames.textContent;rosterNames.hidden=false;
 faces.dataset.count=String(members.length>4?4:Math.max(2,visible.length));
 faces.setAttribute('aria-label','Участники: '+members.length+' · локальный список');
 visible.forEach(member=>{const face=button('',()=>openMembers(member.id),'svf-face');face.title=member.name;face.setAttribute('aria-label',member.name+' · изменить участника');faceContent(face,member);faces.append(face)});
 if(members.length>4){const extra=button('+'+(members.length-3),()=>openMembers(),'svf-face svf-more-face');extra.setAttribute('aria-label','Показать всех участников: '+members.length);faces.append(extra)}
 else if(members.length===1){const add=button('+',()=>openMembers(),'svf-face svf-add-face');add.setAttribute('aria-label','Добавить близкого');faces.append(add)}
}
function resetMemberForm(){
 editMemberId=null;memberName.value='';memberPhoto.value='';$('svfMemberSave').textContent='Добавить';$('svfMemberCancel').hidden=true;
}
function editMember(id){
 const member=rosterOf(rosterRoom()).find(m=>m.id===id);if(!member)return;
 editMemberId=id;memberName.value=member.name;memberPhoto.value='';$('svfMemberSave').textContent='Сохранить';$('svfMemberCancel').hidden=false;memberName.focus();
}
function renderMembers(){
 const list=$('svfMembersList');list.replaceChildren();
 for(const member of rosterOf(rosterRoom())){
  const row=make('div','svf-member-row'),face=make('span','svf-member-thumb');
  faceContent(face,member);face.setAttribute('aria-hidden','true');
  const label=button(member.name,()=>editMember(member.id),'svf-member-name');label.setAttribute('aria-label','Изменить '+member.name);
  row.append(face,label);
  // Remove only a user-selected local roster entry, never chat history.
  if(member.id!=='me'){const remove=button('×',()=>{if(saveRoster(rosterOf(rosterRoom()).filter(m=>m.id!==member.id))){if(editMemberId===member.id)resetMemberForm();renderMembers();renderFaces()}},'svf-member-remove');remove.setAttribute('aria-label','Убрать '+member.name+' из локального списка');row.append(remove)}
  list.append(row);
 }
}
function saveRoster(members){
 const room=rosterRoom();if(!room)return false;
 const next=rooms.map(r=>r.id===room.id?{...r,members}:r);
 if(!persist(ROOM_KEY,next))return false;rooms=next;activeRoom=rooms.find(r=>r.id===activeRoom.id);return true;
}
function openMembers(id){
 if(!dialog.hasAttribute('data-family-group'))return;
 roomMenu.open=true;infoCard.hidden=true;membersCard.hidden=false;resetMemberForm();renderMembers();if(id)editMember(id);
 else $('svfMembersBack').focus({preventScroll:true});
}
function closeMembers(){membersCard.hidden=true;infoCard.hidden=false;resetMemberForm()}
$('svfMembersOpen').addEventListener('click',()=>openMembers());
$('svfMembersBack').addEventListener('click',()=>{closeMembers();$('svfMembersOpen').focus({preventScroll:true})});
$('svfMemberCancel').addEventListener('click',resetMemberForm);
roomMenu.addEventListener('toggle',()=>{if(!roomMenu.open)closeMembers()});
async function memberImage(file){
 if(!file||!/^image\/(?:jpeg|png|webp|gif)$/.test(file.type)||file.size>12*1024*1024)throw Error('photo');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const c=document.createElement('canvas');c.width=c.height=160;const ctx=c.getContext('2d');const side=Math.min(img.naturalWidth,img.naturalHeight);ctx.fillStyle='#fbf6f4';ctx.fillRect(0,0,160,160);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,160,160);return c.toDataURL('image/jpeg',.84);
 }finally{URL.revokeObjectURL(url)}
}
memberForm.addEventListener('submit',async e=>{
 e.preventDefault();if(memberBusy)return;const name=memberName.value.trim(),members=rosterOf(rosterRoom()),id=editMemberId,roomId=rosterRoom()?.id,file=memberPhoto.files?.[0];
 if(!name)return;if(!id&&members.length>=MAX_MEMBERS){status('В локальном списке до 40 участников.');return}
 let photo=members.find(m=>m.id===id)?.photo;memberBusy=true;$('svfMemberSave').disabled=true;
 try{
  if(file)photo=await memberImage(file);
  if(!dialog.open||membersCard.hidden||rosterRoom()?.id!==roomId)return;
  const entry={id:id||'m-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),name,...(photo?{photo}:{})};
  if(saveRoster(id?members.map(m=>m.id===id?entry:m):members.concat(entry))){resetMemberForm();renderMembers();renderFaces()}
 }catch{status('Не удалось прочитать фото. Выберите JPG, PNG или WebP до 12 МБ.')}
 finally{memberBusy=false;$('svfMemberSave').disabled=false}
});

function renderRoomList(){
 roomList.replaceChildren();
 const entries=rooms.map(room=>({room,last:read(roomKey(room)).filter(validMessage).slice(-1)[0]})).filter(({room})=>filter==='all'||filter==='favorite'&&room.favorite||room.kind===filter).sort((a,b)=>(b.last?.at||0)-(a.last?.at||0));
 for(const {room,last} of entries){
  const row=button('',()=>enterRoom(room),'svf-room-row');
  const avatar=make('span','svf-room-avatar');
  if(room.kind==='group')avatar.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/></svg>';
  else avatar.textContent=Array.from(room.name.trim())[0]?.toUpperCase()||'•';
  const body=make('span','svf-room-body'),top=make('span','svf-room-top');
  top.append(make('strong',null,room.name));
  if(last&&Number.isFinite(new Date(last.at).getTime()))top.append(make('time','svf-room-date',new Date(last.at).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})));
  body.append(top,make('span','svf-room-sub',(room.kind==='group'?'Группа':'Личная')+' · '+(last?(last.voice?'Голосовое сообщение':last.poll?'Опрос: '+last.text:last.text):'Начать переписку')));
  const arrow=make('span','svf-room-chevron','›');arrow.setAttribute('aria-hidden','true');
  row.append(avatar,body,arrow);roomList.append(row);
 }
 if(!entries.length)roomList.append(make('p','svf-list-empty',filter==='favorite'?'Нет избранных переписок':'Нет переписок'));
}
function updateFavorite(){ $('svfFavoriteRoom').textContent=activeRoom.favorite?'Убрать из избранного':'В избранное';}
function stashDraft(){pauseFamilyVoices();roomDrafts.set(activeRoom.id,familyDraft.value);discardVoice();discardFile();$('svfFile').value='';pendingSuggestion=null;closeFamilyAttachMenu();closeEmoji();familyPollEditor?.close?.();familyPollEditor=null;}
function enterRoom(room){
 if(dialog.dataset.familyView==='chat')stashDraft();
 activeRoom=room;MSG_KEY=roomKey(room);messages=read(MSG_KEY).filter(validMessage).slice(-MAX_MSG);
 familyDraft.value=roomDrafts.get(room.id)||'';resizeFamilyDraft();changeTab('chat');
}
// Move the existing tabs out of the closed information menu; retain their listeners.
const familyTabs=dialog.querySelector('.svf-tabs');
dialog.querySelector('.svf-head').after(familyTabs);
familyTabs.addEventListener('keydown',e=>{
 if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 e.preventDefault();
 const selected=familyTabs.querySelector('[aria-selected=true]');
 const next=e.key==='Home'?'chat':e.key==='End'?'plans':selected?.dataset.svfTab==='chat'?'plans':'chat';
 changeTab(next);
 familyTabs.querySelector('[aria-selected=true]').focus();
});
function changeTab(which){
 if(!['list','chat','plans'].includes(which))return;
 const prev=dialog.dataset.familyView;
 if(which==='plans'&&prev!=='plans')plansBack=prev==='chat'?'chat':'list';
 if(prev==='chat'&&which!=='chat')stashDraft();
 for(const tab of dialog.querySelectorAll('[data-svf-tab]')){
  const yes=tab.dataset.svfTab===which;tab.setAttribute('aria-selected',String(yes));tab.tabIndex=yes?0:-1;
 }
 for(const panel of dialog.querySelectorAll('[data-svf-panel]'))panel.hidden=panel.dataset.svfPanel!==which;
 roomMenu.open=false;closeMembers();listMenu.open=false;roomMenu.hidden=which==='list';listMenu.hidden=which!=='list';
 createForm.hidden=true;dialog.dataset.familyView=which;
 familyTabs.hidden=which==='list';
 dialog.toggleAttribute('data-family-group',which==='plans'||which==='chat'&&activeRoom.kind==='group');
 $('svfMembersOpen').hidden=!dialog.hasAttribute('data-family-group');renderFaces();
 $('svfTitle').textContent=which==='list'?'Сообщения':which==='plans'?'Семья':activeRoom.name;
 $('svfIntroduction').textContent=which==='chat'?'Локальный чат. Сообщения не отправляются близким.':which==='plans'?'Локальные планы.':'';
 if(which==='chat'){updateFavorite();renderMessages();}else if(which==='plans')renderPlans();else renderRoomList();
 requestAnimationFrame(syncFamilyJump);
}
let familyFullHeight=0, familyViewportTimer=0;
function fitFamilyViewport(){
 if(!dialog.open)return;
 const vv=window.visualViewport,height=vv?.height||innerHeight;
 const editing=dialog.contains(document.activeElement)&&document.activeElement.matches('textarea,input:not([type=checkbox],[type=file])');
 // A resize/orientation change without an active editor is not a keyboard.
 if(!editing)familyFullHeight=height;
 const touch=window.matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const keyboard=touch&&editing&&familyFullHeight-height>100;
 dialog.toggleAttribute('data-family-keyboard',keyboard);
 if(keyboard){dialog.style.setProperty('--svf-viewport-height',height+'px');dialog.style.setProperty('--svf-viewport-top',(vv?.offsetTop||0)+'px')}
}
function scheduleFamilyViewport(){clearTimeout(familyViewportTimer);familyViewportTimer=setTimeout(fitFamilyViewport,60)}
window.visualViewport?.addEventListener('resize',scheduleFamilyViewport,{passive:true});
window.addEventListener('resize',scheduleFamilyViewport,{passive:true});
dialog.addEventListener('focusin',scheduleFamilyViewport);
dialog.addEventListener('focusout',scheduleFamilyViewport);
dialog.addEventListener('close',()=>{dialog.removeAttribute('data-family-keyboard');clearTimeout(familyViewportTimer)});
function open(){
 if(!dialog.open){familyFullHeight=window.visualViewport?.height||innerHeight;changeTab('list');if(typeof dialog.showModal==='function')dialog.showModal();else status('Ваш браузер не поддерживает окно семейного чата.');}
}
function close(){if(dialog.dataset.familyView==='plans'){changeTab(plansBack);return}if(dialog.dataset.familyView==='chat'){changeTab('list');return}if(dialog.open)dialog.close()}
for(const item of dialog.querySelectorAll('[data-svf-filter]'))item.addEventListener('click',()=>{filter=item.dataset.svfFilter;for(const b of dialog.querySelectorAll('[data-svf-filter]'))b.setAttribute('aria-pressed',String(b===item));renderRoomList()});
function beginCreate(kind){createKind=kind;listMenu.open=false;createForm.hidden=false;$('svfRoomNameLabel').textContent=kind==='personal'?'Имя близкого':'Название группы';$('svfRoomName').value='';$('svfRoomName').focus()}
$('svfNewPersonal').addEventListener('click',()=>beginCreate('personal'));
$('svfNewGroup').addEventListener('click',()=>beginCreate('group'));
$('svfCancelRoom').addEventListener('click',()=>{createForm.hidden=true});
$('svfListPlans').addEventListener('click',()=>changeTab('plans'));
$('svfFavoriteRoom').addEventListener('click',()=>{const next=rooms.map(r=>r.id===activeRoom.id?{...r,favorite:!r.favorite}:r);if(persist(ROOM_KEY,next)){rooms=next;activeRoom=rooms.find(r=>r.id===activeRoom.id);updateFavorite();roomMenu.open=false;}});
createForm.addEventListener('submit',e=>{e.preventDefault();const name=$('svfRoomName').value.trim();if(!name)return;if(rooms.length>=40){status('Достигнут лимит локальных переписок.');return}const room={id:'r-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8),name,kind:createKind,favorite:false};const next=rooms.concat(room);if(!persist(ROOM_KEY,next))return;rooms=next;createForm.hidden=true;enterRoom(room)});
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
 const counts=msg.poll.options.map(opt=>Array.isArray(opt.voters)?opt.voters.length:0);
 const total=counts.reduce((sum,n)=>sum+n,0);
 view?.querySelectorAll('.sv-poll-choice').forEach((choice,i)=>{
  const votes=make('span','pearl-votes',String(counts[i]));
  votes.setAttribute('aria-hidden','true');
  choice.querySelector('.sv-poll-choice-side')?.prepend(votes);
  choice.style.setProperty('--family-votes',(total?counts[i]*100/total:0)+'%');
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

/* The illustrated voice bubble is only a view of the actual local recording.
   One audio element owns playback; waveform is measured from the real voice. */
let familyVoiceMeasureQueue=Promise.resolve();
function pauseFamilyVoices(except){for(const audio of familyThread.querySelectorAll("audio")){if(audio!==except)audio.pause()}}
function familyVoice(message){
 const box=make('div','svf-voice-row'),audio=make('audio','svf-voice-native');
 audio.controls=true;audio.preload='metadata';audio.src=message.voice;
 const toggle=button('',()=>{if(audio.paused)audio.play().catch(()=>{audio.controls=true;box.classList.remove('svf-voice-ready')});else audio.pause()},'svf-voice-play');
 const playMark='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5l12 7-12 7Z" fill="currentColor"/></svg>',pauseMark='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14m8-14v14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
 const wave=make('div','svf-voice-wave'),bars=make('div','svf-voice-bars'),seek=make('input','svf-voice-seek'),time=make('span','svf-voice-duration','0:00');
 seek.type='range';seek.min='0';seek.max='1000';seek.value='0';seek.setAttribute('aria-label','Позиция голосового сообщения');seek.disabled=true;bars.setAttribute('aria-hidden','true');
 wave.append(bars,seek);box.append(audio,toggle,wave,time);
 const format=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
 function paint(){
  const duration=Number.isFinite(audio.duration)?audio.duration:0,p=duration?audio.currentTime/duration:0;
  if(!seek.matches(':active'))seek.value=String(Math.round(p*1000));seek.disabled=!duration;
  wave.style.setProperty('--svf-voice-progress',Math.min(100,p*100)+'%');
  [...bars.children].forEach((bar,i)=>bar.classList.toggle('is-played',(i+1)/bars.children.length<=p));
  time.textContent=format(audio.paused&&!audio.currentTime?duration:audio.currentTime||0);
  toggle.innerHTML=audio.paused?playMark:pauseMark;toggle.setAttribute('aria-label',audio.paused?'Прослушать голосовое сообщение':'Пауза');
 }
 seek.addEventListener('input',()=>{if(Number.isFinite(audio.duration))audio.currentTime=audio.duration*Number(seek.value)/1000;paint()});
 for(const type of ['loadedmetadata','durationchange','timeupdate','play','pause','ended'])audio.addEventListener(type,paint);
 audio.addEventListener('play',()=>pauseFamilyVoices(audio));
 audio.addEventListener('error',()=>{box.classList.remove('svf-voice-ready');audio.controls=true});
 audio.addEventListener('loadedmetadata',()=>{box.classList.add('svf-voice-ready');audio.controls=false;paint()},{once:true});
 paint();
 const Audio=window.AudioContext||window.webkitAudioContext;
 if(Audio)familyVoiceMeasureQueue=familyVoiceMeasureQueue.then(async()=>{
  if(!box.isConnected)return;let ac;
  try{
   const encoded=message.voice.split(',')[1],raw=atob(encoded),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));
   ac=new Audio();const buffer=await ac.decodeAudioData(bytes.buffer),data=buffer.getChannelData(0),count=40,peaks=[];
   for(let i=0;i<count;i++){const start=Math.floor(i*data.length/count),end=Math.floor((i+1)*data.length/count);let peak=0;for(let j=start;j<end;j+=Math.max(1,Math.floor((end-start)/140)))peak=Math.max(peak,Math.abs(data[j]));peaks.push(peak)}
   const max=Math.max(.001,...peaks);if(!box.isConnected)return;
   for(const peak of peaks){const bar=make('i');bar.style.height=(3+22*peak/max)+'px';bars.append(bar)}
   box.classList.add('svf-voice-measured');paint();
  }catch{}finally{if(ac)await ac.close().catch(()=>{})}
 });
 return box;
}

function renderMessages(){
 const thread=$('svfMessages');pauseFamilyVoices();thread.replaceChildren();
 if(!messages.length)thread.append(make('p','svf-empty','Здесь можно написать сообщение, записать голос или создать опрос.'));
 let previousDay='';
 if(messages.length){
  for(const [index,msg] of messages.entries()){
   const value=msg.text.slice(0,1150),bubble=make('div','svf-msg');
   const emojiOnly=/^[\p{Extended_Pictographic}\uFE0F\u200D\u{1F3FB}-\u{1F3FF}]{1,14}$/u.test(value.trim());
   if(emojiOnly&&!msg.poll)bubble.classList.add('svf-emoji-only');
   if(msg.poll&&window.SEYVEO_CHAT_POLLS?.validPoll?.(msg.poll)){
    bubble.classList.add('is-poll');
    const card=renderFamilyPoll(msg,index);if(card)bubble.append(card);
   }else{
    if(msg.voice&&typeof msg.voice==='string'&&/^data:audio\/[a-z0-9.+-]+(?:;[^,]*)?,/i.test(msg.voice)&&msg.voice.length<1400000){bubble.classList.add('svf-voice-bubble');bubble.append(familyVoice(msg))}
    if(value)bubble.append(make('span','svf-message-text',value));
   }
   const when=new Date(msg.at);
   if(Number.isFinite(when.getTime())){
    const date=when.toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'});
    if(date!==previousDay){
     const isToday=new Date().toDateString()===when.toDateString();
     thread.append(make('time','pearl-chat-date',isToday?'Сегодня':date));previousDay=date;
    }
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
 selectedFile=null;syncVoiceControls();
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
 discardFile();selectedFile=file;syncVoiceControls();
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
 if(voicePending||voiceRecorder?.state==='recording')return;
 if(!value&&!selectedFile&&!voiceDraft){status('Напишите сообщение или выберите фото или документ.');return}
 const text=[value,selectedFile?'[Выбран файл: '+selectedFile.name+' · не отправлен и не сохранён]':''].filter(Boolean).join('\n');
 const next=messages.concat({text,at:Date.now(),...(voiceDraft?{voice:voiceDraft}:{})}).slice(-MAX_MSG);
 if(!persist(MSG_KEY,next))return;
 messages=next;discardVoice();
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
dialog.addEventListener('close',()=>{pauseFamilyVoices();if(dialog.dataset.familyView==='chat')roomDrafts.set(activeRoom.id,familyDraft.value);discardVoice();fileInput.value='';discardFile();closeFamilyAttachMenu();closeEmoji();const info=dialog.querySelector('.svf-info');if(info)info.open=false;familyPollEditor?.close?.();familyPollEditor=null;});
window.addEventListener('pagehide',discardVoice);
window.addEventListener('seyveo:family-open',open);
window.SEYVEO_FAMILY_CHAT=Object.freeze({open,prepareSharedFile:file=>{if(!(file instanceof File)||file.size>12*1024*1024||!/\.(jpe?g|png|webp|gif|heic|heif|pdf|docx?|xlsx?|txt)$/i.test(file.name))return false;open();if(!dialog.open)return false;enterRoom(rooms.find(r=>r.id==='family'));return previewSharedFile(file);}});
changeTab('list');
})();
