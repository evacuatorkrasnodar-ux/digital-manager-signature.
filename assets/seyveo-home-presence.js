/* SEYVEO · Quiet Presence under the original sphere.
 * A little handwritten onboarding, then rare useful thoughts and honest
 * "soon" possibilities. Never invent emergencies or alter cards/dock/orb. */
(()=>{
 'use strict';
 const home=document.getElementById('homePage');
 const stage=document.getElementById('stage');
 const message=stage?.querySelector('.message');
 const headline=document.getElementById('headline');
 if(!home||!stage||!message||!headline)return;
 const line=document.createElement('p');
 line.id='svHomeLivingLine';
 line.className='sv-home-living-line';
 line.setAttribute('aria-live','off');
 line.hidden=true;
 const mark=document.createElement('span');
 mark.className='sv-home-living-mark';
 mark.setAttribute('aria-hidden','true');
 mark.classList.add('sv-sayvi-symbol');
 const heading=document.createElement('strong');
 heading.className='sv-home-living-heading';
 heading.hidden=true;
 const content=document.createElement('span');
 content.className='sv-home-living-copy';
 const actionRow=document.createElement('span');
 actionRow.className='sv-home-living-actions';
 actionRow.hidden=true;
 actionRow.dataset.revealed='false';
 const actionButton=document.createElement('button');
 actionButton.type='button';
 actionButton.className='sv-home-living-action';
 actionButton.dataset.svSayviAction='';
 const actionIcon=document.createElement('span');
 actionIcon.className='sv-home-living-action-icon';
 actionIcon.setAttribute('aria-hidden','true');
 const actionLabel=document.createElement('span');
 actionLabel.className='sv-home-living-action-label';
 actionButton.append(actionIcon,actionLabel);
 const actionGlyphs={
  music:'<path d="M9 18V5l11-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>',
  drawing:'<path d="m4 20 4-1L20 7l-4-4L4 15zM13 6l4 4"/>',
  tasks:'<path d="m3 6 2 2 3-4m3 3h10M3 16l2 2 3-4m3 3h10"/>',
  documents:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  chat:'<path d="M21 11a8 8 0 0 1-8 8H5l1-4a8 8 0 1 1 15-4z"/>',
  notes:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/>',
  broadcast:'<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>',
  'broadcast-preferences':'<path d="M3 6h18M3 12h18M3 18h18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
  profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8"/>'
 };
 function setActionGlyph(kind){
  actionIcon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" focusable="false" aria-hidden="true">'+(actionGlyphs[kind]||actionGlyphs.chat)+'</svg>';
 }
 actionRow.append(actionButton);
 const announcement=document.createElement('span');
 announcement.className='sv-home-reply-announcement';
 announcement.setAttribute('role','status');
 announcement.setAttribute('aria-live','polite');
 announcement.setAttribute('aria-atomic','true');
 line.append(mark,heading,content,actionRow,announcement);
 message.insertAdjacentElement('afterend',line);
 // The greeting uses one stable anchor below the actual Signature canvas.
 // Reserve the original flow slot. Never center it in a moving weather gap.
 let greetingPositionFrame=0,greetingGeometry=null,greetingStableFrames=0;
 function resetGreetingAnchor(){greetingGeometry=null;greetingStableFrames=0;delete message.dataset.svGreetingPositioned;}
 function positionGreeting(){
  greetingPositionFrame=0;
  const flags=document.documentElement.classList;
  if(home.hidden||!flags.contains('sv-home-empty-sphere')||flags.contains('sv-music-ambient')){
   resetGreetingAnchor();flags.remove('sv-r162-greeting-rest');return;
  }
  if(flags.contains('sv-home-launch-pending')||flags.contains('sv-home-empty-arriving')||flags.contains('sv-r162-home-flight')||!flags.contains('sv-home-empty-arrived')){resetGreetingAnchor();return;}
  const sphere=document.getElementById('orb');
  const orb=sphere?.getBoundingClientRect();
  const box=message.getBoundingClientRect();
  if(!orb?.height||!box.height)return;
  // Measure the stable model footprint, not the changing weather or copy.
  const visualBottom=orb.bottom-Math.min(45,orb.height*.135);
  const targetTop=visualBottom+20;
  const computed=message.ownerDocument.defaultView.getComputedStyle(message).transform;
  let applied=0;
  try{if(computed&&computed!=='none')applied=new DOMMatrixReadOnly(computed).m42}catch{}
  const next=Math.round(targetTop-(box.top-applied));
  const value=next+'px';
  if(message.style.getPropertyValue('--sv-r162-greeting-shift')!==value)message.style.setProperty('--sv-r162-greeting-shift',value);
  // Reveal only after the final sphere and untransformed text slot settle.
  // While the launch layout changes, keep the greeting in its original flow slot but unpainted.
  if(!message.dataset.svGreetingPositioned){
   const geometry=[orb.top,orb.height,box.top-applied,box.height];
   if(greetingGeometry&&geometry.every((n,i)=>Math.abs(n-greetingGeometry[i])<.75))greetingStableFrames++;else greetingStableFrames=0;
   greetingGeometry=geometry;
   if(greetingStableFrames<2){queueGreetingPosition();return;}
   message.dataset.svGreetingPositioned='1';
  }
  flags.toggle('sv-r162-greeting-rest',(line.hidden||line.dataset.svSpace==='no-room')&&!voicePhase);
 }
 function queueGreetingPosition(){
  if(!greetingPositionFrame)greetingPositionFrame=requestAnimationFrame(positionGreeting);
 }
 if(typeof ResizeObserver==='function'){
  const greetingLayoutObserver=new ResizeObserver(queueGreetingPosition);
  for(const node of [stage,message,document.getElementById('orb'),document.getElementById('orbCluster')])if(node)greetingLayoutObserver.observe(node);
 }
 const greetingFlags=()=>['sv-home-empty-sphere','sv-music-ambient','sv-home-empty-arrived','sv-home-empty-arriving','sv-home-launch-pending','sv-r162-home-flight'].map(c=>document.documentElement.classList.contains(c)).join(',');
 let previousGreetingFlags=greetingFlags();
 new MutationObserver(()=>{const next=greetingFlags();if(next!==previousGreetingFlags){previousGreetingFlags=next;queueGreetingPosition()}}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
 window.addEventListener('resize',queueGreetingPosition);
 window.visualViewport?.addEventListener('resize',queueGreetingPosition);
 window.addEventListener('seyveo:home-sayvi-arrived',queueGreetingPosition);
 window.addEventListener('seyveo:route-changed',queueGreetingPosition);
 window.addEventListener('seyveo:home-greeting-finished',queueGreetingPosition);
 document.addEventListener('seyveo:music-state',queueGreetingPosition);
 queueGreetingPosition();
 // Position short thoughts relative to Sayvi's painted globe, not other text.
 function positionThought(){
  if(line.hidden||home.hidden)return;
  const sphere=document.getElementById('orb');if(!sphere)return;
  // The thought is absolutely positioned INSIDE #stage. Its old top value
  // was measured from #homePage, an entirely different origin. In Safari
  // that pushed "Красота!" below the globe even when the upper slot fit.
  const host=(line.offsetParent||stage).getBoundingClientRect();
  const orb=sphere.getBoundingClientRect();
  // The touch target is larger than the painted glass sphere. Its empty
  // transparent upper rim must not steal the room reserved for Sayvi's text.
  const visualInset=Math.min(45,orb.height*.135);
  const visibleSphereTop=orb.top+visualInset;
  const visibleSphereBottom=orb.bottom-visualInset;
  const online=home.querySelector('.sv-sayvi-home-online')?.getBoundingClientRect();
  const minViewportTop=online?.height?Math.max(30,online.bottom+8):32;
  const clearance=12,minimumTop=minViewportTop-host.top;
  const availableAbove=visibleSphereTop-host.top-minimumTop-clearance;
  line.dataset.svThoughtDensity=availableAbove<116?'compact':'regular';
  const height=Math.max(line.getBoundingClientRect().height,line.scrollHeight);
  if(!height||!orb.height)return;
  const above=visibleSphereTop-host.top-height-clearance;
  // Center the complete thought (copy + action) in the real free gap between
  // “СЭЙВИ · НА СВЯЗИ” and the visible glass, not against the sphere's edge.
  // Bias the thought up by 7px for extra air above the painted sphere.
  let top=Math.max(minimumTop,(minimumTop+above)/2-7),placement='above';
  if(above<minimumTop&&line.dataset.svMusicWeather!=='true'){
   // Only truly short phones use the lower gap; do not jump there because
   // the safe top margin was a few pixels too conservative.
   // A short phone has less space above the orb. Use the gap beneath it
   // only if the entire thought fits before the weather/shortcut row.
   const weather=document.getElementById('svSayviHomeWeather');
   const weatherTop=weather&&!weather.hidden&&getComputedStyle(weather).display!=='none'
    ?weather.getBoundingClientRect().top:window.innerHeight-105;
   const below=visibleSphereBottom-host.top+16;
   if(weatherTop-host.top-below-height>=12){top=below;placement='below';}
   else{top=minimumTop;placement='no-room';}
  }
  if(above<minimumTop&&line.dataset.svMusicWeather==='true')placement='no-room';
  line.dataset.svSpace=placement;
  const value=Math.round(top)+'px';
  if(line.style.getPropertyValue('--sv-thought-top')!==value)
   line.style.setProperty('--sv-thought-top',value);
 }
 const thoughtObserver=new ResizeObserver(()=>requestAnimationFrame(positionThought));
 thoughtObserver.observe(line);
 if(document.getElementById('orb'))thoughtObserver.observe(document.getElementById('orb'));
 window.addEventListener('resize',positionThought);
 window.addEventListener('seyveo:home-sayvi-arrived',()=>requestAnimationFrame(positionThought));
 document.getElementById('orb')?.addEventListener('transitionend',()=>requestAnimationFrame(positionThought));

 const HELLO_MS=3600;
 let ready=false,voicePhase='',voiceTimer=null;
 const root=document.documentElement;
 // Home greeting is semantic UI state, not part of the old sphere renderer.
 // Once per page session: greet, reveal the original weather row, then
 // enable the existing quiet suggestions. No changes to the R162 scene.
 let greetingTimer=0,greetingFadeTimer=0,greetingStarted=false;
 const welcomeKey='seyveo.home.daypart.shown.v1';
 try{
  if(sessionStorage.getItem(welcomeKey)==='1'){
   greetingStarted=true;
   root.classList.add('sv-home-greeting-expired','sv-home-weather-available');
  }
 }catch{}
 function finishGreeting(){
  if(root.classList.contains('sv-home-greeting-expired'))return;
  clearTimeout(greetingTimer);greetingTimer=0;
  if(greetingFadeTimer)return;
  root.classList.add('sv-home-greeting-fading');
  greetingFadeTimer=setTimeout(()=>{
   greetingFadeTimer=0;
   root.classList.add('sv-home-greeting-expired','sv-home-weather-available');
   window.dispatchEvent(new Event('seyveo:home-greeting-finished'));
   idleSince=Date.now();
   update();
  },matchMedia('(prefers-reduced-motion: reduce)').matches?0:390);
 }
 function startGreeting(){
  if(greetingStarted||home.hidden||document.hidden||
   (location.hash&&location.hash!=='#home')||
   !root.classList.contains('sv-home-empty-sphere')||
   !root.classList.contains('sv-home-empty-arrived')||
   root.classList.contains('sv-home-launch-pending'))return;
  greetingStarted=true;
  try{sessionStorage.setItem(welcomeKey,'1')}catch{}
  queueGreetingPosition();
  greetingTimer=setTimeout(finishGreeting,3500);
 }
 const FIRST_IDLE_MS=4200;
 const REPEAT_IDLE_MS=60*1000;
 const HINT_HOLD_MS=18000;
 const HINT_COOLDOWN_MS=90*1000;
 const HINT_KEY='seyveo.sayvi.quiet-home-hint.v2';
 const CELEBRATION_KEY='seyveo.sayvi.completed-cards-greeting.v1';
 const intro=[
  'Хочешь поговорить? Коснись Сэйви.',
  'Удерживай Сэйви, чтобы говорить голосом.'
 ];
 const invitation=(text,kind,label,icon)=>({text,action:{kind,label,icon}});
 // Short, calm invitations; keep future capabilities explicitly future.
 const ideas=[
  'Говори своими словами. Особые команды не нужны.',
  'Свет от Солнца идёт до Земли около восьми минут.',
  invitation('Как насчёт музыки?','music','Музыка','🎵'),
  invitation('Хочешь дать волю воображению?','drawing','Порисовать','🎨'),
  invitation('Много дел? Начнём с самого важного.','tasks','Мои дела','✅'),
  invitation('Нужна помощь с документами?','documents','Документы','📄'),
  invitation('Есть планы? Запишем их в календарь.','calendar','Календарь','📅'),
  'Мне важно то, что важно тебе.',
  'На Луне тоже бывают землетрясения. Их называют лунотрясениями.',
  'Я учусь помогать и не отвлекать.',
  'О чём напомнить ближе к вечеру?',
  'Знаешь, у осьминога три сердца.',
  invitation('Хочешь просто поговорить?','chat','Поговорить','💬'),
  invitation('Появилась идея? Сохраним её.','notes','Блокнот','📝'),
  'В будущем смогу точнее подбирать музыку под твой вкус.',
  'Несрочные дела могут подождать.',
  'Дела и встречи — всё под рукой.',
  'Иногда полезно просто улыбнуться.',
  'Учусь точнее находить главное в документах.',
  'У каждого свой ритм.',
  'О чём думаешь?',
  'Здесь есть место для твоих идей.',
  'Учусь помогать с повседневными делами.',
  'Хочешь рассказать, как прошёл день?',
  'Хорошие технологии оставляют больше свободы.',
  'Одна идея может изменить день.',
  'Учусь напоминать о важном вовремя.',
  'Венера вращается вокруг оси дольше, чем вокруг Солнца.',
  'Я подсказываю. Ты решаешь.',
  'Можем вместе разобрать планы.',
  'Хочешь узнать, чем я могу помочь?',
  'Я продолжаю учиться.',
  'Если хочется тишины, я не буду отвлекать.'
 ];
 const celebrationIdeas=[
  invitation('На главной всё разобрали. Включим музыку?','music','Музыка','🎵'),
  invitation('На главной спокойно. Хочешь порисовать?','drawing','Порисовать','🎨'),
  invitation('Всё разобрали. Поговорим?','chat','Поговорить','💬'),
  invitation('Можно немного отдохнуть под музыку.','music','Музыка','🎵'),
  invitation('Время для чистого листа.','drawing','Порисовать','🎨'),
  invitation('Есть место для новой идеи.','notes','Блокнот','📝'),
  'На главной спокойно. Приятный момент.',
  invitation('Как насчёт любимой музыки?','music','Музыка','🎵')
 ];
 ideas.push(
  'Свет Солнца достигает Земли примерно за восемь минут.',
  'У календаря всё по дням.',
  'Некоторые пингвины строят гнёзда из камешков.',
  'Необязательно делать всё сразу.',
  'Антарктида — самая большая пустыня Земли.',
  'Мой список дел попросил выходной.',
  '«Краткость — сестра таланта». Антон Чехов.',
  '«И нет величия там, где нет простоты, добра и правды». Лев Толстой.'
 );
 const ghost=document.createElement('span');
 ghost.className='sv-home-living-copy-ghost';
 ghost.setAttribute('aria-hidden','true');
 const typed=document.createElement('span');
 typed.className='sv-home-living-copy-typed';
 let idleSince=Date.now(),idleHint='',idleTyped='',idleTyping=false,idleAction=null;
 let idleMusicWeather=false,lastMusicWeatherAt=0;
 const MUSIC_WEATHER_GAP=5*60*1000;
 let miniReply='',miniTyped='',miniTyping=false,miniTimer=0,miniHideTimer=0,miniSequence=0;
 let celebrationTimer=0,celebrationPending=false,celebrationIndex=0;
 let idleRevealTimer=0,idleTypeTimer=0,idleHideTimer=0;
 let idleLastShownAt=0,idleIdeaIndex=0,introDone=false,introStep=0;
 let firstThoughtPending=true;
 let idleMarkupMounted=false,idleSequence=0;
 try{
  const stored=JSON.parse(sessionStorage.getItem(HINT_KEY)||'null');
  if(Number.isFinite(stored?.at))idleLastShownAt=stored.at;
  if(Number.isInteger(stored?.next)&&stored.next>=0)idleIdeaIndex=stored.next;
  introDone=stored?.introDone===true;
  celebrationIndex=Number.isInteger(stored?.celebration)&&stored.celebration>=0?
   stored.celebration:0;
 }catch{}
 try{
  const raw=localStorage.getItem(CELEBRATION_KEY);
  const saved=raw===null?NaN:Number(raw);
  if(Number.isInteger(saved)&&saved>=0)celebrationIndex=saved;
 }catch{}
 const homeVisible=()=>!home.hidden&&!document.hidden&&
  (!location.hash||location.hash==='#home')&&
  !document.documentElement.classList.contains('seyveo-conversation');
 const hasTextScene=()=>!root.classList.contains('s30-home')||
  (['hello','day','night'].includes(root.dataset.s30Scene)&&!root.classList.contains('sv-home-weather-preview'));
 const quietHome=()=>ready&&homeVisible()&&!voicePhase&&hasTextScene()&&
  !root.classList.contains('sv-home-launch-pending')&&
  root.classList.contains('sv-home-greeting-expired')&&
  root.classList.contains('sv-home-empty-sphere')&&
  root.classList.contains('sv-home-empty-arrived')&&
  !root.classList.contains('sv-broadcast-onboarding')&&
  !root.classList.contains('sv-broadcast-sheet-open')&&
  !root.classList.contains('sv-broadcast-active')&&
  !root.classList.contains('sv-home-empty-arriving')&&
  !root.classList.contains('sv-home-empty-sphere-leaving')&&
  !root.classList.contains('sv-music-ambient')&&
  !root.classList.contains('sv-global-search-open')&&
  !document.querySelector('dialog[open]')&&
  !document.activeElement?.matches?.('input,textarea,[contenteditable="true"]');
 const canDisplayReply=()=>ready&&homeVisible()&&hasTextScene()&&
  root.classList.contains('sv-home-empty-sphere')&&
  root.classList.contains('sv-home-empty-arrived')&&
  !root.classList.contains('sv-broadcast-sheet-open')&&
  !root.classList.contains('sv-broadcast-active')&&
  !root.classList.contains('sv-home-empty-sphere-leaving')&&
  !root.classList.contains('sv-music-ambient')&&
  !document.querySelector('dialog[open]');

 function navigateSuggestion(kind){
  if(kind==='broadcast')return window.SEYVEO_BROADCAST?.start?.({gesture:true})===true;
  if(kind==='broadcast-preferences')return window.SEYVEO_BROADCAST?.openPreferences?.()===true;
  if(kind==='profile')return window.SEYVEO_BROADCAST?.openProfile?.()===true;
  if(kind==='music'){
   if(!window.SEYVEO_MUSIC?.open)return false;
   window.SEYVEO_MUSIC.open();return true;
  }
  if(kind==='drawing'){
   if(!window.SEYVEO_PAPER?.open)return false;
   window.SEYVEO_PAPER.open();return true;
  }
  if(kind==='notes'){
   if(!window.SEYVEO_NOTES_API?.openNotes)return false;
   window.SEYVEO_NOTES_API.openNotes();return true;
  }
  if(kind==='documents'){
   if(window.SEYVEO_SAYVI_SURFACES?.open?.('contract')===true)return true;
   location.hash='#sayvi-documents';return true;
  }
  if(kind==='tasks'){
   const nav=document.getElementById('navTasks');
   if(nav){nav.click();return true;}
   location.hash='#tasks';return true;
  }
  if(kind==='calendar'){location.hash='#calendar';return true;}
  if(kind==='chat'){
   if(!window.SEYVEO_CONVERSATION?.open)return false;
   window.SEYVEO_CONVERSATION.open();return true;
  }
  return false;
 }
 actionButton.addEventListener('click',event=>{
  event.preventDefault();event.stopPropagation();
  if(!idleAction||idleTyping||!quietHome())return;
  const kind=idleAction.kind;
  // Dismiss first, so the new page never inherits a Home suggestion.
  dropIdle();
  navigateSuggestion(kind);
 });

 function update(){
  requestAnimationFrame(positionThought);
  queueGreetingPosition();
  const visible=ready&&homeVisible();
  const replyVisible=visible&&!!miniReply&&canDisplayReply();
  const idleVisible=!replyVisible&&visible&&!!idleHint&&quietHome();
  if(replyVisible||idleVisible){
   if(!idleMarkupMounted){
    content.replaceChildren(ghost,typed);
    idleMarkupMounted=true;
   }
   const phrase=replyVisible?miniReply:idleHint;
   const written=replyVisible?miniTyped:idleTyped;
   const typing=replyVisible?miniTyping:idleTyping;
   const profileInvite=!replyVisible&&idleAction?.kind==='profile';
   heading.hidden=!profileInvite;
   if(profileInvite)heading.textContent='Давай познакомимся';
   if(ghost.textContent!==phrase)ghost.textContent=phrase;
   if(typed.textContent!==written)typed.textContent=written;
   if(!replyVisible&&idleAction){
    actionRow.hidden=false;
    actionRow.dataset.revealed=typing?'false':'true';
    if(actionButton.dataset.svSayviAction!==idleAction.kind||actionLabel.textContent!==idleAction.label){
     actionButton.dataset.svSayviAction=idleAction.kind;
     setActionGlyph(idleAction.kind);
     actionLabel.textContent=idleAction.label;
     actionButton.setAttribute('aria-label',idleAction.label);
    }
    actionIcon.hidden=false;
   }else actionRow.hidden=true;
   line.dataset.svMusicWeather=String(!replyVisible&&idleMusicWeather);
   line.dataset.svPresence=replyVisible?'reply':'idle';
   line.dataset.svTyping=typing?'true':'false';
   line.setAttribute('aria-label',phrase);
   // The live region announces the finished reply once, not every typed
   // character. Rapid per-letter announcements overwhelm VoiceOver on iOS.
   line.setAttribute('aria-live','off');
   if(line.hidden)line.hidden=false;
   return;
  }
  delete line.dataset.svMusicWeather;
  if(idleMarkupMounted){content.replaceChildren();idleMarkupMounted=false;}
  actionRow.hidden=true;
  heading.hidden=true;
  actionRow.dataset.revealed='false';
  line.dataset.svTyping='false';
  line.setAttribute('aria-label','');
  line.setAttribute('aria-live','off');
  // All voice states belong in the persistent top status. Keep the legacy
  // listening acknowledgement only if the top status module failed to load.
  const status=voicePhase==='listening'&&!window.SEYVEO_HOME_STATUS_LIGHT?'Слушаю…':'';
  if(!visible||!status){
   if(!line.hidden)line.hidden=true;
   return;
  }
  if(content.textContent!==status)content.textContent=status;
  if(line.hidden)line.hidden=false;
  const phase=voicePhase||'quiet';
  if(line.dataset.svPresence!==phase)line.dataset.svPresence=phase;
 }
 function persistIdle(){
  try{sessionStorage.setItem(HINT_KEY,JSON.stringify({
   at:idleLastShownAt,next:idleIdeaIndex,introDone,celebration:celebrationIndex
  }));}catch{}
 }
 function dropIdle({resetClock=true}={}){
  clearTimeout(idleRevealTimer);idleRevealTimer=0;
  clearTimeout(idleTypeTimer);idleTypeTimer=0;
  clearTimeout(idleHideTimer);idleHideTimer=0;
  ++idleSequence;
  if(resetClock)idleSince=Date.now();
  if(resetClock&&!introDone)introStep=0;
  line.classList.remove('sv-home-idle-fading');
  if(!idleHint&&!idleMarkupMounted)return;
  idleHint='';idleTyped='';idleTyping=false;idleAction=null;idleMusicWeather=false;update();
 }
 function noteActivity(event){
  if(!homeVisible())return;
  // Safari emits pointerdown and touchstart before click. Do not remove an
  // offered button during those events or its click would be lost.
  if(event?.target?.closest?.('#svHomeLivingLine [data-sv-sayvi-action]'))return;
  dropIdle();
 }
 function finishIdle(sequence){
  idleHideTimer=0;
  if(sequence!==idleSequence||!quietHome())return;
  if(!introDone&&introStep<intro.length-1){
   introStep++;
   line.classList.add('sv-home-idle-fading');
   idleHideTimer=setTimeout(()=>{
    if(sequence!==idleSequence||!quietHome())return;
    line.classList.remove('sv-home-idle-fading');
    showIdle({continuation:true});
   },470);
   return;
  }
  introDone=true;
  idleLastShownAt=Date.now();
  persistIdle();
  dropIdle({resetClock:false});
 }
 function typeIdle(sequence){
  if(sequence!==idleSequence||!idleHint||!quietHome())return;
  // Night weather reveals the whole line softly instead of showing an unfinished word.
  if(root.classList.contains('s30-home')&&root.dataset.s30Scene!=='night'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const letters=Array.from(idleHint);
   let count=0;
   const step=()=>{
    if(sequence!==idleSequence||!idleHint||!quietHome())return;
    count+=Math.max(1,Math.ceil(letters.length/64));
    idleTyped=letters.slice(0,count).join('');
    typed.textContent=idleTyped;
    if(count<letters.length){idleTypeTimer=setTimeout(step,38);return;}
    idleTypeTimer=0;
    revealIdle(sequence);
   };
   step();return;
  }
  idleTyped=idleHint;
  revealIdle(sequence);
 }
 function revealIdle(sequence){
  idleTyping=false;
  update();
  idleHideTimer=setTimeout(()=>finishIdle(sequence),idleAction?HINT_HOLD_MS+6500:HINT_HOLD_MS);
 }
 function beginSuggestion(suggestion){
  idleMusicWeather=typeof suggestion==='object'&&suggestion.musicWeather===true;
  idleHint=typeof suggestion==='string'?suggestion:suggestion.text;
  idleAction=typeof suggestion==='string'?null:(suggestion.action||null);
  // The pictogram belongs on the action button, not twice in one thought.
  if(idleAction?.icon&&idleHint.startsWith(idleAction.icon))
   idleHint=idleHint.slice(idleAction.icon.length).trimStart();
  idleTyped='';idleTyping=true;
  const sequence=++idleSequence;
  firstThoughtPending=false;
  update();
  typeIdle(sequence);
 }
 function showIdle({continuation=false}={}){
  idleRevealTimer=0;
  const now=Date.now();
  const delay=firstThoughtPending?FIRST_IDLE_MS:(introDone?REPEAT_IDLE_MS:FIRST_IDLE_MS);
  if(!quietHome()||(!continuation&&now-idleSince<delay))return;
  if(root.classList.contains('sv-home-greeting-fading')&&
     !root.classList.contains('sv-home-greeting-expired'))return;
  // Use the ordinary quiet-text slot only: never replace transport, pause
  // audio, interrupt a reply or overlap an ongoing gesture.
  const playing=window.SEYVEO_MUSIC?.state?.().playing===true;
  if(introDone&&!continuation&&playing&&now-lastMusicWeatherAt>=MUSIC_WEATHER_GAP){
   const text=window.SEYVEO_WEATHER_BRIEF?.musicHomeText?.();
   if(text){lastMusicWeatherAt=now;beginSuggestion({text,musicWeather:true});return;}
  }
  const position=introDone?idleIdeaIndex++:idleIdeaIndex;
  const personalized=introDone&&position%4===0?
   window.SEYVEO_BROADCAST?.nextSuggestion?.():null;
  const suggestion=introDone?(personalized||ideas[position%ideas.length]):intro[introStep];
  beginSuggestion(suggestion);
 }
 function showCelebration(){
  celebrationTimer=0;
  if(!celebrationPending)return;
  if(!ready){celebrationTimer=setTimeout(showCelebration,450);return;}
  if(!quietHome()){celebrationPending=false;return;}
  if(!root.classList.contains('sv-home-greeting-expired')){
   window.dispatchEvent(new Event('seyveo:home-idle-prompt'));
   celebrationTimer=setTimeout(showCelebration,550);
   return;
  }
  celebrationPending=false;
  // A completed stack is a milestone, not the first-use tutorial.
  introDone=true;
  const suggestion=celebrationIdeas[celebrationIndex++%celebrationIdeas.length];
  try{localStorage.setItem(CELEBRATION_KEY,String(celebrationIndex));}catch{}
  idleSince=Date.now();
  persistIdle();
  beginSuggestion(suggestion);
 }
 function checkIdle(){
  if(!quietHome()){
   if(idleHint||idleRevealTimer||idleTypeTimer||idleHideTimer)
    dropIdle({resetClock:false});
   return;
  }
  const now=Date.now();
  if(idleHint||idleRevealTimer||now-idleSince<
     (firstThoughtPending?FIRST_IDLE_MS:(introDone?REPEAT_IDLE_MS:FIRST_IDLE_MS)))return;
  if(!firstThoughtPending&&introDone&&idleLastShownAt&&now>=idleLastShownAt&&
     now-idleLastShownAt<HINT_COOLDOWN_MS)return;
  // The original greeting fades before a new thought appears. Never stack
  // a second text block over it or move the approved globe/weather layout.
  if(!root.classList.contains('sv-home-greeting-expired')){
   window.dispatchEvent(new Event('seyveo:home-idle-prompt'));
   idleRevealTimer=setTimeout(showIdle,520);
  }else showIdle();
 }
 function resetMini(){
  clearTimeout(miniTimer);miniTimer=0;
  clearTimeout(miniHideTimer);miniHideTimer=0;
  ++miniSequence;
  miniReply='';miniTyped='';miniTyping=false;
  announcement.textContent='';
 }
 function clearVoice(){
  if(voiceTimer){clearTimeout(voiceTimer);voiceTimer=null}
  resetMini();
  voicePhase='';update();
 }
 function showMiniReply(value){
  const response=String(value||'').trim();
  if(!canDisplayReply()||!response||response.length>190||
    /(?:https?:\/\/|www\.|\n|\.(?:pdf|docx?|png|jpe?g)\b|<img|!\[|data:image|фотографи|изображени|вложени|прикреп|скриншот)/iu.test(response))return false;
  dropIdle();
  if(voiceTimer){clearTimeout(voiceTimer);voiceTimer=null;}
  resetMini();
  miniReply=response;miniTyped=response;miniTyping=false;
  voicePhase='reply';
  const sequence=++miniSequence;
  update();
  announcement.textContent=response;
  miniHideTimer=setTimeout(()=>{
   if(sequence===miniSequence)clearVoice();
  },11500);
  return true;
 }
 function onPresence(event){
  const phase=event.detail?.phase;
  if(phase==='ack'&&event.detail?.reply&&showMiniReply(event.detail.reply))return;
  if(phase==='listening')voicePhase='listening';
  else if(phase==='speaking')voicePhase='speaking';
  else if(phase==='ack'){resetMini();voicePhase='thinking';}
  else if(['listening-end','end','stop','text'].includes(phase)){
   resetMini();voicePhase='';
  }
  else return;
  if(voicePhase)dropIdle();
  if(voiceTimer)clearTimeout(voiceTimer);
  if(voicePhase){
   // A lost mobile lifecycle event must not leave a permanent “listening” claim.
   voiceTimer=setTimeout(clearVoice,18000);
  }
  update();
 }
 document.addEventListener('seyveo:assistant-presence',onPresence);
 document.addEventListener('seyveo:sayvi-notice',event=>{
  if(!quietHome()||!root.classList.contains('s30-home')||window.SEYVEO_DISCREET_MODE)return;
  if(typeof event.detail?.message==='string')showMiniReply(event.detail.message);
 });
 document.addEventListener('seyveo:music-state',()=>{if(idleMusicWeather&&!window.SEYVEO_MUSIC?.state?.().playing)dropIdle()});
 for(const name of ['seyveo:life-events-changed','seyveo:tasks-changed',
  'seyveo:home-recommendation-changed','seyveo:fan-workshop-changed']){
  window.addEventListener(name,update);
 }
 // Route changes are handled once by the coalesced handler below.
 // A presence idea is never an alert: emergencies require a separately
 // verified regional source, timestamp and expiry before anything is shown.
 for(const name of ['pointerdown','keydown','touchstart','scroll'])
  document.addEventListener(name,noteActivity,{capture:true,passive:true});
 let presenceRoute=location.hash||'#home';
 function onPresenceRoute(){
  const next=location.hash||'#home';
  if(next===presenceRoute)return;
  presenceRoute=next;dropIdle();update();
 }
 window.addEventListener('hashchange',onPresenceRoute);
 window.addEventListener('seyveo:route-changed',onPresenceRoute);
 window.addEventListener('seyveo:home-sayvi-arrived',event=>{
  dropIdle();
  if(event.detail?.firstLaunch)idleSince=Date.now()+3500;
  if(event.detail?.afterCards){
   celebrationPending=true;
   clearTimeout(celebrationTimer);
   celebrationTimer=setTimeout(showCelebration,850);
  }
  update();
 });
 window.addEventListener('storage',e=>{
  if(!e.key||['seyveo-personal-tasks-v1','seyveo-calendar-events-v1'].includes(e.key))update();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearVoice();dropIdle();}
  else{idleSince=Date.now();update();}
 });
 // Safari safety: do not observe Home mutations while update() itself
 // modifies Home classes. That feedback loop can freeze all tap handlers.
 // Existing app events, navigation, visibility and timed refresh are sufficient.
 window.setInterval(()=>{if(homeVisible())update()},5*60*1000);
 window.setInterval(checkIdle,3500);
 // Watch only the prerequisite flags, not the live text DOM. This also
 // recovers a cold start when the first R162 frame has no arrival event.
 const greetingObserver=new MutationObserver(startGreeting);
 greetingObserver.observe(root,{attributes:true,attributeFilter:['class']});
 window.addEventListener('seyveo:home-sayvi-arrived',startGreeting);
 window.addEventListener('seyveo:route-changed',startGreeting);
 document.addEventListener('visibilitychange',startGreeting);
 window.addEventListener('seyveo:home-idle-prompt',()=>{if(greetingStarted)finishGreeting()});
 window.addEventListener('seyveo:home-forecast-shown',()=>{if(greetingStarted)finishGreeting()});
 window.setTimeout(()=>{ready=true;startGreeting();update()},HELLO_MS);
 startGreeting();
 // The existing voice recognizer can ask to display a short answer without
 // forcing a full conversation screen. No independent microphone or TTS.
 window.SEYVEO_HOME_PRESENCE=Object.freeze({canDisplayReply});
})();
