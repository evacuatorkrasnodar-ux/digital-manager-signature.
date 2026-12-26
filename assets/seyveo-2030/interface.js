/* SEYVEO 2030. Presentation only. The existing controllers own navigation,
   speech, shortcuts, playback, calendars, and every record they display. */
(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const root = document.documentElement, stage = $('stage'), home = $('homePage');
 const world = $('lifePage'), cluster = $('orbCluster');
 if (!home || !stage || !cluster || !world || $('s30-clock')) return;
 const calendarOutline = '<rect x="3" y="4.6" width="18" height="16.5" rx="3"/><path d="M7.4 2.4v4m9.2-4v4M3 9h18"/>';
 const glyph = {
  back:'<path d="m15.5 4-7.5 8 7.5 8"/>',
  agendaCalendar:calendarOutline+'<text x="12" y="18.7" stroke="none" fill="currentColor" font-weight="620" font-size="10" text-anchor="middle" data-day=""></text>',
  calendar:calendarOutline+'<text x="12" y="18.7" stroke="none" fill="currentColor" font-weight="620" font-size="10" text-anchor="middle" data-day=""></text>',
  notes:'<path d="M11 21H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v2M7 8h7M7 12h3m2 8.6.8-3.1 7.4-7.4c1.4-1.4 3.6.8 2.2 2.2L15 19.7z"/>',
  tasks:'<path d="m1.7 6.8 2.4 2.4L8 4.7m3.3 2.2h10.8M1.7 16l2.4 2.4L8 14m3.3 2.2h10.8"/>',
  music:'<path d="M8.2 17.5V6L20 3v12"/><ellipse cx="5.6" cy="17.8" rx="2.7" ry="2.5"/><ellipse cx="17.4" cy="15.3" rx="2.7" ry="2.5"/>',
  musicLibrary:'<path d="M3 6h9M3 11h7m6 5.3V5.8l5-1.6v3.3L16 9"/><ellipse cx="13.6" cy="17.1" rx="2.6" ry="2.1" transform="rotate(-16 13.6 17.1)"/>',
  browser:'<circle cx="12" cy="12" r="9.8"/><ellipse cx="12" cy="12" rx="4.5" ry="9.8"/><path d="M3.3 7.5Q12 10 20.7 7.5M3.3 16.5Q12 14 20.7 16.5"/>',
  mail:'<rect x="1.8" y="4.5" width="20.4" height="15" rx="2.5"/><path d="m2.8 6.1 8 6.1q1.2 1 2.4 0l8-6.1"/>',
  health:'<path d="M12 21.3C5.7 16.5 1 12.6 1 7.9 1 1.7 8.9.9 12 6c3.1-5.1 11-4.3 11 1.9 0 4.7-4.7 8.6-11 13.4Z"/><path d="M5.2 12.2H9l1.5-4 2.3 8.1 1.7-4.1h4.2"/>',
  care:Array.from({length:6},(_,n)=>'<path transform="rotate('+n*60+' 12 12)" d="M12 12Q5.5 5.2 12 1.3Q18.5 5.2 12 12Z"/>').join(''),
  watch:'<path d="m7.6 5.3 1-4h6.8l1 4M7.6 18.7l1 4h6.8l1-4m-7-8.2L12 13l3.6-3.1M21 11v2"/><circle cx="12" cy="12" r="8"/>',
  family:'<circle cx="7.5" cy="8" r="3.1"/><circle cx="17.3" cy="8.6" r="2.7"/><path d="M1 19c0-7.4 13-7.4 13 0m-1.8-4.4c3-2.7 10.8-1.7 10.8 4.4"/>',
  'smart-home':'<path d="m3 11 9-8.5 9 8.5v9a1 1 0 0 1-1 1h-5V15H9v6H4a1 1 0 0 1-1-1Z"/>',
  contacts:'<circle cx="12" cy="7" r="4.4"/><path d="M3.2 21c0-10 17.6-10 17.6 0"/>',
  business:'<rect x="1.5" y="6" width="21" height="15" rx="2.5"/><path d="M8 6V4q0-2 2-2h4q2 0 2 2v2M2 11q0 2 2 2h16q2 0 2-2m-11.5 2v1.6h3V13"/>',
  wallet:'<rect x="1.6" y="4" width="20.8" height="16" rx="3"/><circle cx="17.5" cy="12" r="1.7"/>',
  documents:'<path d="M1.6 18.5V5.8a2 2 0 0 1 2-2H9l2.3 3.4h9a2 2 0 0 1 2 2v9.3a2 2 0 0 1-2 2H3.6a2 2 0 0 1-2-2Z"/>',
  grid:'<rect x="2.3" y="2.3" width="7.5" height="7.5" rx="1.7"/><rect x="14.2" y="2.3" width="7.5" height="7.5" rx="1.7"/><rect x="2.3" y="14.2" width="7.5" height="7.5" rx="1.7"/><rect x="14.2" y="14.2" width="7.5" height="7.5" rx="1.7"/>',
  settings:'<circle cx="16" cy="6.8" r="2.7"/><circle cx="8" cy="17.2" r="2.7"/><path d="M1.8 6.8h11.5m5.4 0h3.5M1.8 17.2h3.5m5.4 0h11.5"/>',
  search:'<circle cx="10.6" cy="10.6" r="7.7"/><path d="m16.5 16.5 5 5"/>',
  moon:'<path d="M20.9 14.7A9.3 9.3 0 0 1 9.3 3.1a9.3 9.3 0 1 0 11.6 11.6Z"/>',
  sun:'<circle cx="12" cy="12" r="5.3"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4.2 4.2l2.2 2.2m11.2 11.2 2.2 2.2m0-15.6-2.2 2.2M6.4 17.6l-2.2 2.2"/>',
  cloud:'<path d="'+(window.SEYVEO_NAV_GLYPHS?.spec.cloud?.d||'M6 17.8h12a4 4 0 1 0-.2-8A6 6 0 0 0 6.2 9a4.4 4.4 0 0 0-.2 8.8Z')+'"/>',
  next:'<path d="m9 5 7 7-7 7"/>', close:'<path d="m5 5 14 14m0-14L5 19"/>',
  stop:'<rect x="4" y="4" width="16" height="16" rx="3.5" fill="currentColor" stroke="none"/>'
 };
 const svg = name => '<svg class="s30-glyph" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'+glyph[name]+'</svg>';
 function make(parent,tag,cls,markup) {
  const node=document.createElement(tag);
  node.className=cls;
  if(tag==='button')node.type='button';
  if(markup)node.innerHTML=markup;
  parent.append(node);return node;
 }
 const worldOrder=['tasks','calendar','notes','music','browser','mail','health','care','watch','family','smart-home','contacts','business','wallet','documents'];
 for(const [i,key] of worldOrder.entries()){
  const button=world.querySelector('[data-calendar-space="'+key+'"]');
  if(!button)continue;
  button.style.setProperty('--s30-order',i);
  // Keep the eleven original World symbols. Only these four adopt Home art.
  const sourceKey=({'smart-home':'smart-home',contacts:'contacts',notes:'notebook',music:'music'})[key];
  const lib=window.SEYVEO_APP_ICONS;
  const icon=lib?.launcherSvg?.(key)||(sourceKey&&lib?.has(sourceKey)?lib.svg(sourceKey):null);
  for(const node of button.querySelectorAll(':scope > svg'))node.remove();
  if(icon){
   icon.classList.add('s30-world-glyph');
   if(key==='music')for(const note of icon.querySelectorAll('[data-ink="accent"]'))note.setAttribute('fill','none');
   button.prepend(icon);
  }else button.insertAdjacentHTML('afterbegin',svg(key));
  const label=button.querySelector('span');
  if(label&&key==='smart-home')label.textContent='Дом';
  if(label&&key==='tasks')label.textContent='Дела';
 }
 // The original page title and Back are the only header controls.
 const heading=make(stage,'div','s30-top','<button id="s30-clock" type="button"></button><button type="button" class="s30-weather" aria-label="Прогноз погоды"><span class="s30-sky"></span><span class="s30-forecast"><span></span><span></span></span></button>');
 const clock=$('s30-clock'), weather=heading.lastElementChild;
 const compactWeather=make(stage,'button','s30-quick-weather','<span class="s30-sky"></span><span></span><strong></strong>');
 const back=make(stage,'button','s30-weather-back',window.SEYVEO_NAV_GLYPHS?.svg('weatherBack')||'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4 7.5 12l8 8"/></svg>');
 back.setAttribute('aria-label','Закрыть погоду');
 const arrow=back.querySelector('svg');if(arrow){arrow.setAttribute('fill','none');arrow.setAttribute('stroke','currentColor');}
 back.onclick=()=>closeWeather();
 const message=make(stage,'div','s30-headline');
 const playerMenu=make(stage,'div','s30-player-menu');
 playerMenu.id='s30PlayerMenu';playerMenu.hidden=true;
 playerMenu.setAttribute('role','group');playerMenu.setAttribute('aria-label','Действия плеера');
 let playerMenuAnchor=null;
 function closePlayerMenu(focus=false){
  if(playerMenu.hidden)return;
  playerMenu.hidden=true;playerMenuAnchor?.setAttribute('aria-expanded','false');
  if(focus&&playerMenuAnchor?.isConnected)playerMenuAnchor.focus({preventScroll:true});
 }
 function openFullPlayerAction(id){
  closePlayerMenu();
  const ready=()=>location.hash==='#sayvi-music'&&document.getElementById('sayviMusicPage')?.dataset.musicView==='player';
  let timer=0,done=false;
  const cleanup=()=>{clearTimeout(timer);document.removeEventListener('seyveo:music-view',openAction)};
  function openAction(){
   if(done||!ready())return;
   done=true;cleanup();
   const action=document.getElementById(id);
   if(action&&!action.disabled)action.click();
  }
  document.addEventListener('seyveo:music-view',openAction);
  timer=setTimeout(cleanup,2500);
  window.SEYVEO_HOME_MUSIC_WHEEL?.close?.();
  if(!window.SEYVEO_MUSIC_DOCK?.openPlayerDetails?.(id==='svNowKaraoke'?'lyrics':id==='svNowQueue'?'queue':'settings'))window.SEYVEO_MUSIC?.open?.();
  openAction();
 }
 // The compact player menu owns only player-wide preferences. Queue and
 // karaoke already have dedicated controls in the actual Signature deck.
 const playerMenuGlyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
 function playerMenuRow(key,label,path,action){
  const button=make(playerMenu,'button','s30-player-option',playerMenuGlyph(path)+'<span></span><small></small>');
  button.dataset.playerOption=key;button.querySelector('span').textContent=label;button.onclick=action;return button;
 }
 const adaptiveMenu=playerMenuRow('sound','Звучание','<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>',()=>{
  closePlayerMenu(true);window.SEYVEO_MUSIC_SMART?.openHomeSound?.();
 });
 // This is a player skin. Keep library artwork, app colours and audio preferences intact.
 const oceanKey='seyveo-music-ocean-v1';
 const oceanSwitch=playerMenuRow('appearance','Оформление','<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',()=>{
  const enabled=!root.hasAttribute('data-s30-ocean');oceanAppearance(enabled);
  try{localStorage.setItem(oceanKey,enabled?'on':'off')}catch{}
  closePlayerMenu(true);
 });
 oceanSwitch.classList.add('s30-ocean-toggle');
 function oceanAppearance(enabled){
  root.toggleAttribute('data-s30-ocean',enabled);
  oceanSwitch.querySelector('small').textContent=enabled?'Океан':'Обложки';
  oceanSwitch.setAttribute('aria-label','Оформление: '+(enabled?'Океан. Переключить на обложки':'Обложки. Переключить на Океан'));
 }
 let oceanEnabled=true;
 try{oceanEnabled=localStorage.getItem(oceanKey)!=='off'}catch{}
 oceanAppearance(oceanEnabled);
 const sleepMenu=playerMenuRow('sleep','Таймер сна','<path d="M20.5 15.5A9 9 0 0 1 8.5 3.5a9.1 9.1 0 1 0 12 12Z"/><path d="M16 3v4m-2-2h4"/>',()=>{
  closePlayerMenu(true);window.SEYVEO_MUSIC_SMART?.sleepSheet?.();
 });
 const awakeMenu=playerMenuRow('awake','Не гасить экран',glyph.sun,()=>{
  // The existing Wake Lock controller owns opt-in, system permissions and state.
  void window.SEYVEO_SCREEN_AWAKE?.toggle?.();syncPlayerMenu();
 });
 function syncPlayerMenu(){
  const raw=$('svSmartSleepLabel')?.textContent||'';
  sleepMenu.querySelector('small').textContent=raw.includes(' · ')?raw.split(' · ').pop():'';
  const engine=window.SEYVEO_SCREEN_AWAKE,enabled=!!engine?.enabled?.(),active=!!engine?.active?.(),supported=!!engine?.supported?.();
  awakeMenu.disabled=!supported;awakeMenu.setAttribute('aria-pressed',String(enabled));
  awakeMenu.querySelector('small').textContent=!supported?'Недоступно':active?'Вкл.':enabled?'Ожидание':'Выкл.';
 }
 window.addEventListener('seyveo:screen-awake-state',syncPlayerMenu);
 window.addEventListener('seyveo:home-player-options',event=>{
  const anchor=event.detail?.anchor;
  if(!anchor?.isConnected)return;
  event.preventDefault();openSongActions(anchor);
 });
 // One ellipsis by the track, not a second one in the masthead.
 function openPlayerPreferences(anchor){
  closePlayerMenu();playerMenuAnchor=anchor;
  syncPlayerMenu();playerMenu.hidden=false;anchor.setAttribute('aria-expanded','true');
  const a=anchor.getBoundingClientRect(),s=stage.getBoundingClientRect();
  const w=playerMenu.offsetWidth,h=playerMenu.offsetHeight;
  const vw=window.innerWidth,vh=window.innerHeight;
  const left=Math.max(12,Math.min(a.right-w,vw-w-12));
  const below=a.bottom+5,above=a.top-h-5;
  const top=Math.max(12,Math.min(below+h<=vh-12?below:above,vh-h-12));
  playerMenu.style.left=(left-s.left)+'px';playerMenu.style.top=(top-s.top)+'px';
  playerMenu.querySelector('button')?.focus({preventScroll:true});
 }
 // The track menu and player preferences share one compact anchored menu.
 // Source preference buttons own all behaviour and current state, even
 // when the settings-only fallback is hidden.
 let songActionAnchor=null;
 function unifiedPreferenceSources(){return [adaptiveMenu,oceanSwitch,sleepMenu,awakeMenu]}
 function decorateUnifiedSongMenu(menu){
  if(!menu||menu.dataset.s30Unified==='true')return;
  const sources=unifiedPreferenceSources();
  const buttons=[...menu.children].filter(node=>node.classList.contains('sv-track-popover-action'));
  const pairs=sources.map(source=>[source,buttons.find(button=>button.querySelector('span')?.textContent===source.querySelector('span').textContent)]);
  if(pairs.some(([,button])=>!button))return;
  menu.classList.add('s30-song-actions');menu.dataset.s30Unified='true';
  syncPlayerMenu();
  for(const [source,button] of pairs){
   button.dataset.playerOption=source.dataset.playerOption;
   button.querySelector('svg').innerHTML=source.querySelector('svg').innerHTML;
   const value=document.createElement('small');value.textContent=source.querySelector('small').textContent;button.append(value);
   button.disabled=source.disabled;
   const label=source.getAttribute('aria-label')||source.querySelector('span').textContent;
   button.setAttribute('aria-label',label+(value.textContent&&!label.includes(value.textContent)?': '+value.textContent:''));
  }
  // All quick actions now use matching outline strokes.
  const download=menu.querySelector('svg:has(>path[stroke*="sv-track-popover-icon-cut"])');
  if(download)download.innerHTML='<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>';
  // The native menu has already been measured once. Re-clamp after
  // inserting the status values, including short landscape viewports.
  const anchor=songActionAnchor;
  if(anchor?.isConnected){
   const rect=anchor.getBoundingClientRect(),vp=window.visualViewport;
   const vw=vp?.width||window.innerWidth,vh=vp?.height||window.innerHeight,vx=vp?.offsetLeft||0,vy=vp?.offsetTop||0;
   const w=menu.offsetWidth,h=menu.offsetHeight,below=rect.bottom+6,above=rect.top-h-6;
   menu.style.left=Math.round(Math.max(vx+12,Math.min(rect.right-w,vx+vw-w-12)))+'px';
   menu.style.top=Math.round(Math.max(vy+12,Math.min(below+h<=vy+vh-12?below:above,vy+vh-h-12)))+'px';
  }
 }
 function openSongActions(anchor){
  if(!playerMenu.hidden){closePlayerMenu(true);return true;}
  const engine=window.SEYVEO_MUSIC,id=engine?.state?.()?.trackId;
  songActionAnchor=anchor;syncPlayerMenu();
  const extras=unifiedPreferenceSources().map(source=>({key:'playlist',label:source.querySelector('span').textContent,action:()=>source.click()}));
  if(id&&engine?.openTrackContextById?.(id,anchor,extras)){
   decorateUnifiedSongMenu(document.querySelector('body>.sv-track-popover:not(.sv-track-popover-embedded)'));
   return true;
  }
  openPlayerPreferences(anchor);return true;
 }
 // Native playlist selection can rebuild the original menu on Back.
 // Decorate that replacement too, without touching unrelated song menus.
 const unifiedSongObserver=new MutationObserver(records=>{
  if(!root.matches('.s30-home[data-s30-scene=song]'))return;
  for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('.sv-track-popover:not(.sv-track-popover-embedded)'))decorateUnifiedSongMenu(node);
 });
 unifiedSongObserver.observe(document.body,{childList:true});
 document.addEventListener('click',event=>{
  const anchor=event.target.closest?.('#orbCluster[data-home-queue] #sayviMusicCollection[data-vqi=inline] .sv-queue-current-more');
  if(!anchor||!root.matches('.s30-home[data-s30-scene=song]'))return;
  event.preventDefault();event.stopImmediatePropagation();openSongActions(anchor);
 },true);
 window.addEventListener('resize',()=>closePlayerMenu());
 document.addEventListener('pointerdown',event=>{
  if(!playerMenu.hidden&&!playerMenu.contains(event.target)&&!playerMenuAnchor?.contains(event.target))closePlayerMenu();
 });
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!playerMenu.hidden){
   event.preventDefault();event.stopPropagation();closePlayerMenu(true);
  }
 },true);
 // Keep the landscape separate so a real album cover can replace only the sphere.
 for(const page of [home,$('sayviMusicPage')]){
  if(!page)continue;
  const sunset=make(page,'div','s30-player-sunset','<i></i><i></i>');
  sunset.setAttribute('aria-hidden','true');
 }
 const nightWash=make(home,'span','s30-weather-night-wash');nightWash.setAttribute('aria-hidden','true');
 const reliefLight=make(home,'span','s30-relief-light');
 reliefLight.setAttribute('aria-hidden','true');
 const reduceReliefMotion=matchMedia('(prefers-reduced-motion: reduce)');
 // Opt-in preview only: the regular home still responds solely to speech.
 const previews=new URLSearchParams(location.search);
 const floorPreview=previews.get('floorPreview')==='1';
 let reliefPreview=previews.get('reliefPreview')==='1'||floorPreview;
 let reliefPass,reliefPreviewTimer=0;
 function playReliefLight(){
  if(reduceReliefMotion.matches||document.hidden||typeof reliefLight.animate!=='function')return;
  reliefPass?.cancel();
  reliefPass=reliefLight.animate([
   {backgroundPosition:'center -14%',opacity:0},
   {backgroundPosition:'center 11%',opacity:1,offset:.24},
   {backgroundPosition:'center 72%',opacity:1,offset:.81},
   {backgroundPosition:'center 91%',opacity:0}
  ],{id:'s30-relief-light',duration:2500,easing:'ease-in-out',iterations:1});
  return reliefPass;
 }
 // Home Presence already exposes the full line before it types the first
 // character. Observe the line identity, not its per-letter text mutations.
 const reliefLine=$('svHomeLivingLine');
 const reliefKey=text=>String(text||'').toLocaleLowerCase('ru').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 const reliefHandoffMs=12000;
 let visibleReliefKey='',lastWrittenRelief=null,reliefReply=null;
 let writtenWaveTimer=0;
 function clearWrittenWave(){
  if(!writtenWaveTimer)return;
  clearTimeout(writtenWaveTimer);
  writtenWaveTimer=0;
  delete root.dataset.s30WrittenWave;
 }
 function playWrittenWave(){
  if(reduceReliefMotion.matches||document.hidden||writtenWaveTimer)return;
  root.dataset.s30WrittenWave='';
  writtenWaveTimer=setTimeout(clearWrittenWave,1750);
 }

 function syncWrittenRelief(){
  const key=reliefLine?.matches(':not([hidden]):is([data-sv-presence=idle],[data-sv-presence=reply])')
   ?reliefKey(reliefLine.getAttribute('aria-label')):'';
  if(key===visibleReliefKey)return;
  visibleReliefKey=key;
  if(!key||!root.matches('.s30-home[data-s30-scene=hello]:not(.sv-cinema-boot):not([data-s30-voice=speaking])'))return;
  const now=performance.now();
  if(lastWrittenRelief?.key===key&&now-lastWrittenRelief.at<reliefHandoffMs)return;
  playWrittenWave();
  if(playReliefLight())lastWrittenRelief={key,at:now};
 }
 function replyAlreadyLit(){
  if(!reliefReply)return false;
  const {key,at}=reliefReply;
  return !!lastWrittenRelief&&lastWrittenRelief.key===key&&
   Math.abs(lastWrittenRelief.at-at)<reliefHandoffMs;
 }
 const art=make(cluster,'span','s30-art','<span class="s30-weather-shell"><i class="s30-day"></i><i class="s30-night"></i></span><i class="s30-hello"></i><i class="s30-song"></i><span class="s30-song-record" aria-hidden="true"></span><span class="s30-song-cover"></span>');
 art.setAttribute('aria-hidden','true');
 // The two clip paths were registered to the existing optical square.
 // Weather is a separate, non-interactive optical layer: never replace
 // the approved city, porcelain, emerald band, shadow, or golden orbit.
 const cityWeather=make(art.querySelector('.s30-weather-shell'),'span','s30-city-weather',`<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
 <defs>
  <clipPath id="s30-city-weather-day"><path d="M22 21.5 C28 25.5 36 28.5 46 29.5 C57 30.6 65 30.2 73 33 C83 36 93.4 41.7 97.2 47.6 C98.4 54 96.2 61 91 70.1 L80.0 67.8 C77.6 61.6 71.3 56.9 61.4 52.3 C50.1 46.7 35.1 40.9 25.7 34.0 C20.5 30.2 19.5 27.4 19.8 25.5 Q19.8 23.2 22 21.5Z M8.5 44.1 Q10 41.8 12.7 44.7 C18.3 49.5 29 52.3 40.4 55 C55.5 59 67.1 64 75.4 71.1 Q78.2 74.1 79.1 75 C82.1 73.5 86.5 71 90.8 70.8 C86.6 76.8 79.0 84.0 69.1 89.5 C63.2 93.0 58.5 94.9 55.8 95.1 C61.2 90.4 61.2 85.4 54.8 79.9 C44.2 74.4 31.2 69.7 20.8 63.7 C12.3 58.2 7.5 51.8 8.5 44.1Z"/></clipPath>
  <clipPath id="s30-city-weather-night"><path d="M24 21.5 C30 25.7 41 28.4 56 29.8 C69.2 31.2 83 35 93 42.7 Q97 46.4 98 50.5 C97.8 57.4 94.6 64.8 90.4 71 L80.8 68.7 C78.0 62.3 71.2 57.9 61.3 52.7 C47.2 46.1 31.7 39.9 24.2 33.3 Q18.7 27.8 24 21.5Z M8.6 44 C10.2 42.2 12.8 43.8 16.3 47 C22.6 51.7 35.5 55.3 48.4 58.1 C62.5 61.7 73 68.3 78.9 74.6 C82 72.1 86.8 70.7 90.4 71.6 C85.9 77.5 78.6 84.3 69.3 89.7 C63.7 92.9 59.0 94.8 56.2 95.1 C61.7 90.5 62.3 85.4 55.8 79.9 C44.2 74.0 27.1 68.5 17.9 62.1 C11.2 57.1 7.7 51.6 8.6 44Z"/></clipPath>
  <pattern id="s30-city-rain-far" patternUnits="userSpaceOnUse" width="12" height="18">
   <path d="M3 1l-1.9 5.2 M10 9l-1.5 4.1 M6 14l-1.1 3" fill="none" stroke="var(--city-rain-ink)" stroke-width=".31" stroke-linecap="round" opacity=".76"/>
  </pattern>
  <pattern id="s30-city-rain-near" patternUnits="userSpaceOnUse" width="18" height="24">
   <path d="M6 3l-2.5 6.6 M15 14l-2.1 5.5 M9 20l-1.2 3.4" fill="none" stroke="var(--city-rain-light)" stroke-width=".39" stroke-linecap="round" opacity=".89"/>
  </pattern>
  <radialGradient id="s30-city-flake"><stop stop-color="#fff" stop-opacity=".96"/><stop offset=".58" stop-color="#f8ffff" stop-opacity=".78"/><stop offset="1" stop-color="#fff" stop-opacity=".08"/></radialGradient>
  <pattern id="s30-city-snow-far" patternUnits="userSpaceOnUse" width="16" height="20">
   <g fill="#eaffff"><circle cx="2.8" cy="3.6" r=".4"/><circle cx="11" cy="10" r=".49"/><circle cx="5.6" cy="16.9" r=".34"/><circle cx="14.6" cy="17" r=".27"/></g>
  </pattern>
  <pattern id="s30-city-snow-near" patternUnits="userSpaceOnUse" width="22" height="24">
   <g fill="url(#s30-city-flake)"><circle cx="5" cy="4" r=".85"/><circle cx="16" cy="13" r="1.03"/><circle cx="9" cy="20" r=".63"/></g>
  </pattern>
  <radialGradient id="s30-city-haze">
   <stop stop-color="var(--city-haze)" stop-opacity=".69"/><stop offset=".48" stop-color="var(--city-haze)" stop-opacity=".38"/><stop offset="1" stop-color="var(--city-haze)" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="s30-city-cloud">
   <stop stop-color="var(--city-cloud)" stop-opacity=".56"/><stop offset=".48" stop-color="var(--city-cloud)" stop-opacity=".3"/><stop offset="1" stop-color="var(--city-cloud)" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="s30-city-sun"><stop stop-color="#fff3ba" stop-opacity=".75"/><stop offset=".42" stop-color="#f6ce83" stop-opacity=".28"/><stop offset="1" stop-color="#ffc16b" stop-opacity="0"/></radialGradient>
  <radialGradient id="s30-city-night-light"><stop stop-color="#b9e7ff" stop-opacity=".25"/><stop offset="1" stop-color="#9ad0ed" stop-opacity="0"/></radialGradient>
  <radialGradient id="s30-city-rain-glint"><stop stop-color="#c1eef0" stop-opacity=".42"/><stop offset=".55" stop-color="#73c9c4" stop-opacity=".15"/><stop offset="1" stop-color="#73c9c4" stop-opacity="0"/></radialGradient>
 </defs>
 <g class="s30-city-weather-window">
  <g class="s30-city-layer s30-city-clouds"><ellipse class="s30-city-cloud-a" cx="47" cy="31" rx="33" ry="7" fill="url(#s30-city-cloud)"/><ellipse class="s30-city-cloud-b" cx="82" cy="40" rx="27" ry="6" fill="url(#s30-city-cloud)"/></g>
  <g class="s30-city-layer s30-city-rain"><rect class="s30-city-rain-far" x="-26" y="-25" width="152" height="150" fill="url(#s30-city-rain-far)"/><rect class="s30-city-rain-near" x="-36" y="-35" width="172" height="170" fill="url(#s30-city-rain-near)"/><ellipse class="s30-city-rain-shimmer" cx="67" cy="77" rx="18" ry="11" fill="url(#s30-city-rain-glint)"/></g>
  <g class="s30-city-layer s30-city-snow"><rect class="s30-city-snow-far" x="-25" y="-25" width="150" height="150" fill="url(#s30-city-snow-far)"/><rect class="s30-city-snow-near" x="-32" y="-34" width="164" height="168" fill="url(#s30-city-snow-near)"/></g>
  <g class="s30-city-layer s30-city-fog"><ellipse class="s30-city-fog-a" cx="56" cy="43" rx="52" ry="10" fill="url(#s30-city-haze)"/><ellipse class="s30-city-fog-b" cx="60" cy="65" rx="51" ry="9" fill="url(#s30-city-haze)"/><ellipse class="s30-city-fog-c" cx="30" cy="53" rx="30" ry="6" fill="url(#s30-city-haze)"/></g>
  <g class="s30-city-layer s30-city-sunshine"><ellipse class="s30-city-sun-glow" cx="90" cy="38" rx="38" ry="36" fill="url(#s30-city-sun)"/></g>
  <g class="s30-city-layer s30-city-clear-night"><ellipse cx="46" cy="30" rx="25" ry="11" fill="url(#s30-city-night-light)"/></g>
  <g class="s30-city-layer s30-city-storm-glow"><ellipse cx="74" cy="33" rx="34" ry="16" fill="url(#s30-city-night-light)"/></g>
 </g>
</svg>`);
 cityWeather.setAttribute('aria-hidden','true');
 cityWeather.toggleAttribute('data-paused',document.hidden);
 document.addEventListener('visibilitychange',()=>cityWeather.toggleAttribute('data-paused',document.hidden));

 // Match the porcelain rim of the 1122 by 1402 artwork. The original
 // orb and range input remain the only interactive surfaces here.
 const ocean=make(cluster,'span','s30-ocean',
  '<svg viewBox="0 0 1122 1402" focusable="false" aria-hidden="true">'+
   '<defs><linearGradient id="sv-ocean-gold" x1="0" x2="0" y1="0" y2="1">'+
   '<stop stop-color="#fff5c9"/><stop offset=".47" stop-color="#ffd285"/><stop offset="1" stop-color="#ffda91" stop-opacity=".26"/>'+
   '</linearGradient>'+
   '<linearGradient id="sv-ocean-pearl" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#ffffff"/><stop offset=".38" stop-color="#f8faf5"/><stop offset=".72" stop-color="#dfeae3"/><stop offset="1" stop-color="#b5cec6"/></linearGradient>'+
   '<linearGradient id="sv-ocean-muted-pearl" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#dcebe6"/><stop offset=".45" stop-color="#b9d4cd"/><stop offset="1" stop-color="#91b5aa"/></linearGradient>'+
   '<linearGradient id="sv-ocean-active-jade" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#c5ffe9"/><stop offset=".42" stop-color="#8ef0cd"/><stop offset="1" stop-color="#57c7a6"/></linearGradient></defs>'+
   '<path d="M216 1008 A445 445 0 1 1 884 1008" stroke="#382414" opacity=".23" stroke-width="4" fill="none"/>'+
   '<path d="M216 1008 A445 445 0 1 1 884 1008" stroke="url(#sv-ocean-gold)" stroke-width="2.1" fill="none"/>'+
   '<path class="s30-ocean-seek-arc" d="M216 1008 A445 445 0 1 1 884 1008" stroke="transparent" stroke-width="44" vector-effect="non-scaling-stroke" fill="none"/>'+
  '</svg><i class="s30-ocean-orbit"><button type="button" class="s30-ocean-seek-handle" role="slider" aria-label="Положение воспроизведения по орбите" aria-valuemin="0" aria-valuemax="1000" aria-valuenow="0" aria-disabled="true" tabindex="-1"></button></i>');
 const songCover=art.querySelector('.s30-song-cover'),approvedCover=$('sayviMusicArtwork');
 function syncSongCover(){
  const gallery=window.SEYVEO_MUSIC_GALLERY,music=window.SEYVEO_MUSIC;
  // The actual sleeve (not the browsed selection) is shared by Ocean,
  // the music landing, queue and the ordinary player.
  const actual=ocean.querySelector('.vin-landscape .vin-print[data-current]');
  const native=approvedCover&&!approvedCover.hidden?approvedCover.style.backgroundImage:'';
  const real=native&&native!=='none'?native:actual?.style.getPropertyValue('--sleeve-image')||'';
  const name=actual?.dataset.svGallery||window.SEYVEO_MUSIC_SLEEVES?.artFor?.(music?.rhythmFile?.())||gallery?.at(music?.state?.()?.trackIndex)||'coast';
  const print=gallery?.has(name)?name:'coast';
  if(songCover.style.backgroundImage!==real)songCover.style.backgroundImage=real;
  if(real){if(songCover.hasAttribute('data-sv-gallery'))delete songCover.dataset.svGallery;}
  else if(songCover.dataset.svGallery!==print)songCover.dataset.svGallery=print;
  art.toggleAttribute('data-song-cover',true);
 }
 if(approvedCover)new MutationObserver(syncSongCover).observe(approvedCover,{attributes:true,attributeFilter:['hidden','style']});
 // The sleeves controller is deferred and builds its paint layers after
 // us. Observe only its actual artwork, never the rotating seek hand.
 const watchActualCover=()=>{
  const landscape=ocean.querySelector('.vin-landscape');
  if(!landscape)return false;
  new MutationObserver(syncSongCover).observe(landscape,{childList:true,subtree:true,attributes:true,attributeFilter:['style','data-current','data-sv-gallery','data-print']});
  syncSongCover();return true;
 };
 if(!watchActualCover()){
  const coverMount=new MutationObserver(()=>{if(watchActualCover())coverMount.disconnect()});
  coverMount.observe(ocean,{childList:true});
 }
 document.addEventListener('seyveo:music-state',syncSongCover);
 document.addEventListener('seyveo:connect-state',syncSongCover);
 syncSongCover();
 const cityButton=make(cluster,'button','s30-city-target');
 cityButton.setAttribute('aria-label','Подробный прогноз погоды');
 // "Now" sits on the upper right. Keep all 24 hours on the same clockwise arc.
 const arcStart=-44,arcSweep=270;
 // An inclined orbit, projected into the screen. The bead itself stays
 // round. Use the inverse projection for hit testing, not screen angle.
 const orbitTilt=-28,orbitMajor=1.018,orbitMinor=.901;
 const orbitAngle=orbitTilt*Math.PI/180;
 const orbitCos=Math.cos(orbitAngle),orbitSin=Math.sin(orbitAngle);
 const rotateOrbit=(x,y)=>[x*orbitCos-y*orbitSin,x*orbitSin+y*orbitCos];
 const unrotateOrbit=(x,y)=>[x*orbitCos+y*orbitSin,-x*orbitSin+y*orbitCos];
 const arcPoint=(fraction,radius=41)=>{
  const angle=(arcStart+arcSweep*fraction)*Math.PI/180;
  const [u,v]=unrotateOrbit(radius*Math.cos(angle),radius*Math.sin(angle));
  return rotateOrbit(u*orbitMajor,v*orbitMinor).map(n=>n+50);
 };
 const xy=(fraction,radius)=>arcPoint(fraction,radius).map(n=>n.toFixed(3)).join(' ');
 const sweepArc=(from,to)=>'M'+xy(from)+' A'+41*orbitMajor+' '+41*orbitMinor+' '+orbitTilt+' '+(arcSweep*(to-from)>180?1:0)+' 1 '+xy(to);
 const arcPath=sweepArc(0,1);
 const rimPath=sweepArc((-94-arcStart)/arcSweep,1);
 const tick=(fraction,inner,outer)=>'M'+xy(fraction,inner)+' L'+xy(fraction,outer);
 const hourMarks=Array.from({length:25},(_,i)=>tick(i/24,41.45,i%6===0?43.4:42.4)).join(' ');
 const timeDial=make(cluster,'div','s30-time-dial',
  '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">'+
  '<defs>'+
   '<linearGradient id="sv-weather-time-gold-rim" gradientUnits="userSpaceOnUse" x1="13" y1="27" x2="95" y2="68">'+
    '<stop stop-color="#846c50" stop-opacity=".32"/><stop offset=".23" stop-color="#aa865b" stop-opacity=".63"/>'+
    '<stop offset=".46" stop-color="#d8ae75"/><stop offset=".66" stop-color="#e4bd85"/>'+
    '<stop offset=".81" stop-color="#a16f37"/><stop offset=".94" stop-color="#ffdaa3"/>'+
    '<stop offset="1" stop-color="#b88749"/>'+
   '</linearGradient>'+
   '<linearGradient id="sv-weather-time-gold-polish" gradientUnits="userSpaceOnUse" x1="16" y1="32" x2="87" y2="53">'+
    '<stop stop-color="#edc48b" stop-opacity="0"/><stop offset=".40" stop-color="#ffdfaa" stop-opacity=".18"/>'+
    '<stop offset=".65" stop-color="#fff0cb" stop-opacity=".85"/><stop offset=".82" stop-color="#ffdfa1" stop-opacity=".20"/>'+
    '<stop offset="1" stop-color="#fff0cb" stop-opacity=".82"/>'+
   '</linearGradient>'+
   '<linearGradient id="sv-weather-time-gold-day" gradientUnits="userSpaceOnUse" x1="5" y1="31" x2="91" y2="63">'+
    '<stop stop-color="#987852" stop-opacity=".58"/><stop offset=".31" stop-color="#ac885a"/>'+
    '<stop offset=".59" stop-color="#8f631f"/><stop offset=".83" stop-color="#a97932"/>'+
    '<stop offset="1" stop-color="#946620"/>'+
   '</linearGradient>'+
   '<radialGradient id="sv-weather-time-gold" cx="33%" cy="28%" r="77%">'+
    '<stop stop-color="#fffceb"/><stop offset=".18" stop-color="#f9dda0"/>'+
    '<stop offset=".38" stop-color="#dca752"/><stop offset=".59" stop-color="#6b3d18"/>'+
    '<stop offset=".78" stop-color="#a46a25"/><stop offset=".91" stop-color="#edc176"/>'+
    '<stop offset="1" stop-color="#9c672d"/>'+
   '</radialGradient>'+
  '</defs>'+
  '<path class="s30-time-contrast" d="'+rimPath+'"/><path class="s30-time-track" d="'+rimPath+'"/>'+
  '<path class="s30-time-polish" d="'+rimPath+'"/>'+
  '<path class="s30-time-hours" d="'+hourMarks+'"/><g class="s30-time-solar" pointer-events="none"></g>'+
  '<g class="s30-time-bead"><circle class="s30-time-knob" r="1.32" fill="url(#sv-weather-time-gold) #efc775"/>'+
   '<ellipse cx="-.38" cy="-.48" rx=".36" ry=".19" transform="rotate(-28 -.38 -.48)" fill="#fffdf3" opacity=".91"/>'+
   '<ellipse cx=".27" cy=".88" rx=".31" ry=".10" transform="rotate(-13 .27 .88)" fill="#ffdb8d" opacity=".56"/>'+
  '</g><path class="s30-time-hit" d="'+arcPath+'"/></svg>');

 timeDial.hidden=true;
 timeDial.tabIndex=0;
 timeDial.setAttribute('role','slider');
 timeDial.setAttribute('aria-label','Шкала времени, погода и дела на ближайшие сутки');
 timeDial.setAttribute('aria-valuemin','0');
 const timeFace=timeDial.firstElementChild,timeKnob=timeFace.querySelector('.s30-time-bead'),timeSolar=timeFace.querySelector('.s30-time-solar'),timeHit=timeFace.lastElementChild;
 const glow=make(cluster,'span','s30-glow','<i></i>');
 glow.setAttribute('aria-hidden','true');
 const line=make(stage,'button','s30-agenda',svg('agendaCalendar')+'<strong></strong><span></span>'+svg('next'));
 const outlook=make(stage,'section','s30-outlook','<div class="s30-outlook-heading"><h2>Прогноз на 7 дней</h2><span class="s30-outlook-range" aria-hidden="true">1–3 из 7</span></div><div class="s30-outlook-days" aria-label="Листайте, чтобы увидеть остальные дни"></div>');
 outlook.hidden=true;
 outlook.setAttribute('aria-label','Прогноз на 7 дней');
 const outlookDays=outlook.querySelector('.s30-outlook-days'),outlookTitle=outlook.querySelector('h2');
 const outlookButtons=Array.from({length:7},()=>{
  const button=make(outlookDays,'button','s30-outlook-day','<span class="s30-outlook-date"></span><span class="s30-outlook-icon" aria-hidden="true"></span><strong title="Максимальная температура за день"></strong><span class="s30-outlook-low" title="Минимальная температура за день"></span><span class="s30-outlook-detail s30-outlook-rain"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3C10 6 6 10 6 14a6 6 0 0 0 12 0c0-4-4-8-6-11Z"/></svg><span></span></span><span class="s30-outlook-detail s30-outlook-wind"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h12a2.5 2.5 0 1 0-2.5-2.5M3 12h16a2 2 0 1 1-2 2M3 16h9a2.5 2.5 0 1 1-2.5 2.5"/></svg><span></span></span>');
  button.onclick=()=>window.SEYVEO_WEATHER_PEEK?.open({anchor:button,date:button.dataset.date,origin:'home'});
  return button;
 });

 // Seven dates occupy three equal columns in one native horizontal rail.
 // Touch uses browser scrolling/snap. Mouse dragging is only an equivalent
 // gesture: a drag must never activate the day underneath it.
 const outlookRange=outlook.querySelector('.s30-outlook-range');
 let outlookFrame=0,outlookDrag=null,outlookBlockClick=0;
 function outlookCardStep(){
  const a=outlookButtons[0]?.getBoundingClientRect(),b=outlookButtons[1]?.getBoundingClientRect();
  return a&&b?Math.abs(b.left-a.left):0;
 }
 function queueOutlookRange(){
  if(outlookFrame)return;
  outlookFrame=requestAnimationFrame(()=>{
   outlookFrame=0;const step=outlookCardStep();
   if(step<=0)return;
   const start=Math.max(0,Math.min(outlookButtons.length-3,Math.round(outlookDays.scrollLeft/step)));
   outlookRange.textContent=(start+1)+'–'+Math.min(start+3,outlookButtons.length)+' из '+outlookButtons.length;
  });
 }
 outlookDays.addEventListener('scroll',queueOutlookRange,{passive:true});
 window.addEventListener('resize',queueOutlookRange,{passive:true});
 outlookDays.addEventListener('pointerdown',event=>{
  if(event.isPrimary&&!outlookDrag)outlookBlockClick=0;
  if(event.pointerType!=='mouse'||!event.isPrimary||event.button!==0||outlookDrag)return;
  outlookDrag={id:event.pointerId,x:event.clientX,y:event.clientY,left:outlookDays.scrollLeft,moved:false};
 });
 outlookDays.addEventListener('pointermove',event=>{
  if(outlookDrag?.id!==event.pointerId)return;
  const delta=event.clientX-outlookDrag.x;
  if(!outlookDrag.moved){
   if(Math.abs(delta)<7||Math.abs(delta)<Math.abs(event.clientY-outlookDrag.y))return;
   outlookDrag.moved=true;outlookDays.setAttribute('data-dragging','');
   outlookDays.setPointerCapture?.(event.pointerId);
  }
  event.preventDefault();outlookDays.scrollLeft=outlookDrag.left-delta;
 });
 function finishOutlookDrag(event){
  if(outlookDrag?.id!==event.pointerId)return;
  if(event.type==='lostpointercapture'&&event.target!==outlookDays)return;
  const moved=outlookDrag.moved;outlookDrag=null;
  outlookDays.removeAttribute('data-dragging');
  if(moved){
   outlookBlockClick=performance.now()+400;
   const step=outlookCardStep();
   if(step>0)outlookDays.scrollTo({left:Math.max(0,Math.min(outlookDays.scrollWidth-outlookDays.clientWidth,Math.round(outlookDays.scrollLeft/step)*step)),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
  queueOutlookRange();
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])outlookDays.addEventListener(type,finishOutlookDrag);
 outlookDays.addEventListener('pointerleave',event=>{if(outlookDrag&&!outlookDrag.moved)finishOutlookDrag(event);});
 outlookDays.addEventListener('click',event=>{if(performance.now()<outlookBlockClick){event.preventDefault();event.stopImmediatePropagation();outlookBlockClick=0;}},true);
 // Maintain access for keyboards and assistive input, without adding visual
 // arrows. The swipe rail is the only visible paging affordance.
 outlookDays.addEventListener('keydown',event=>{
  const direction=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0;
  if(!direction)return;
  const index=outlookButtons.indexOf(document.activeElement);
  if(index<0)return;
  const step=outlookCardStep();
  let next=index+direction;
  while(next>=0&&next<outlookButtons.length&&outlookButtons[next].disabled)next+=direction;
  if(next<0||next>=outlookButtons.length)return;
  event.preventDefault();outlookButtons[next].focus({preventScroll:true});
  if(step>0){
   const start=Math.round(outlookDays.scrollLeft/step);
   const target=next<start?next:next>start+2?next-2:start;
   outlookDays.scrollTo({left:Math.max(0,target*step),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
  }
 });
 const wave='<span class="s30-speech" aria-hidden="true">'+Array.from({length:15},(_,i)=>
  '<i style="--delay:-'+((i*143)%760)+'ms;--amplitude:'+(.17+.82*Math.pow(Math.sin(i*Math.PI/14),2))+ '"></i>').join('')+'</span>';
 const nav=make(document.body,'nav','s30-nav','<div><button type="button">'+svg('grid')+'</button><button type="button" aria-label="Управление">'+svg('settings')+'</button></div><button type="button" aria-label="Свернуть" class="s30-fold">'+svg('close')+'</button><button type="button" class="s30-nav-search" aria-label="Поиск">'+svg('search')+'</button>');
 nav.setAttribute('aria-label','Навигация SEYVEO');
 const [grid,settings,fold,search]=nav.querySelectorAll('button');
 grid.classList.add('s30-nav-grid');settings.classList.add('s30-nav-settings');
 const playerBack=make(stage,'button','s30-player-back',svg('back'));
 stage.insertBefore(playerBack,playerMenu);
 playerBack.hidden=true;
 playerBack.setAttribute('aria-label','Назад');
 playerBack.onclick=()=>window.SEYVEO_HOME_MUSIC_WHEEL?.back?.();
 window.addEventListener('seyveo:home-player-lyrics',()=>openFullPlayerAction('svNowKaraoke'));
 // Reuse the studio porcelain cover on the existing dock button; no second 3D canvas.
 const mini=make(nav,'button','s30-mini','<img src="assets/seyveo-2030/sayvi-porcelain.webp?v=balanced-light-v6" alt="" decoding="async">');
 nav.insertBefore(mini,search);
 mini.setAttribute('aria-label','Говорить с Сэйви');
 mini.onclick=()=>window.SEYVEO_CONVERSATION_TOGGLE_VOICE?.();
 const navNote=make(nav,'button','s30-nav-note',svg('music'));
 nav.insertBefore(navNote,search);navNote.hidden=true;
 navNote.setAttribute('aria-label','Открыть музыкальный плеер');
 navNote.title='Открыть музыкальный плеер';
 navNote.onclick=()=>{if(weatherOpen)closeWeather(false);if(window.SEYVEO_PODCAST_DOCK?.active())return window.SEYVEO_PODCAST_DOCK.open();window.SEYVEO_HOME_MUSIC_WHEEL?.open?.();};
 const playerShortcut=make(document.body,'button','s30-shared-player-note',svg('music'));
 playerShortcut.hidden=true;
 playerShortcut.setAttribute('aria-label','Открыть музыкальный плеер');
 playerShortcut.title='Открыть музыкальный плеер';
 playerShortcut.onclick=()=>window.SEYVEO_PODCAST_DOCK?.active()?window.SEYVEO_PODCAST_DOCK.open():window.SEYVEO_HOME_MUSIC_WHEEL?.open?.();
 const library=make(nav,'button','s30-player-library',svg('musicLibrary'));
 nav.insertBefore(library,mini);
 library.hidden=true;
 library.setAttribute('aria-label','Моя музыка');
 library.title='Моя музыка';
 library.onclick=()=>window.SEYVEO_MUSIC_DOCK?.openLibrary?.();
 const audio=$('sayviMusicAudio');
 const link = name => {location.hash=name};
 grid.onclick=()=>world.hidden?$('navPicture').click():$('lifeBack').click();
 settings.onclick=()=>$('navControl').click();
 search.onclick=()=>{if(!window.SEYVEO_GLOBAL_SEARCH?.open({source:search}))$('navManage').click()};
 function read(key){try{return localStorage.getItem(key)}catch{return null}}
 function write(key,v){try{localStorage.setItem(key,v)}catch{}}
 const discreet=()=>window.SEYVEO_DISCREET_MODE===true||read('seyveo-discreet-mode-v1')==='on';
 const visibility='seyveo-home-agenda-visible-v1', setting=$('svHomeAgendaSwitch');
 let weatherOpen=false, mode='', date='', stationDay='', upcoming=[],entryIndex=-1,agendaTimer=0, timeOverride=null;
 let playingVoice=false;
 let hourSlots=[],selectedHour=null,weatherPlan=[],dragTime=null,solarMarks=[],solarSignature='',liveWeatherNight=null;
 const hourPreview=()=>weatherOpen&&selectedHour?hourSlots.find(slot=>slot.key===selectedHour)||null:null;
 function endWeather(){
  weatherOpen=false;
  selectedHour=null;dragTime=null;liveWeatherNight=null;delete cityWeather.dataset.weatherEffect;timeDial.hidden=true;outlookDays.scrollLeft=0;outlook.hidden=true;
  timeDial.toggleAttribute('data-dragging',false);
  delete clock.dataset.timePreview;
  if(root.classList.contains('sv-home-weather-preview'))window.SEYVEO_WEATHER_PEEK?.close();
 }
 const pad=n=>String(n).padStart(2,'0');
 const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 const words=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'});
 const weekday=new Intl.DateTimeFormat('ru-RU',{weekday:'long'});
 const moscow=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function isNight(){
  const preview=hourPreview();
  if(preview)return preview.night;
  const hour=new Date().getHours();
  return timeOverride??(weatherOpen&&liveWeatherNight!==null?liveWeatherNight:hour>=22||hour<6);
 }
 const hourLabel=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long'});
 const stationTime=key=>typeof key==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(key)?Date.parse(key+'+03:00'):NaN;
 const currentHourKey=parts=>[parts.year,parts.month,parts.day].join('-')+'T'+parts.hour+':00';

 // The first arc interval runs from the actual current minute to the next
 // whole-hour forecast, then each interval is exactly one hour.
 // Map each solar event onto that same timeline. Never invent sunrise/set
 // or attach an event outside the forecast displayed on this dial.
 function getSolarMarks(daily,nowMs,slots){
  const marks=[];
  if(!Number.isFinite(nowMs)||!slots.length)return marks;
  const last=slots[slots.length-1].ms;
  for(let dayIndex=0;dayIndex<(daily?.time?.length||0);dayIndex++){
   const dateKey=daily.time[dayIndex];
   const sunrise=daily.sunrise?.[dayIndex],sunset=daily.sunset?.[dayIndex];
   const rise=stationTime(sunrise),set=stationTime(sunset);
   if(Number.isFinite(rise)&&Number.isFinite(set)&&set<=rise)continue;
   for(const [kind,key] of [['sunrise',sunrise],['sunset',sunset]]){
    const ms=stationTime(key);
    if(!Number.isFinite(ms)||key.slice(0,10)!==dateKey||ms<nowMs||ms>last)continue;
    const index=slots.findIndex(slot=>slot.ms>=ms);
    if(index<0)continue;
    const prior=index===0?nowMs:slots[index-1].ms,duration=slots[index].ms-prior;
    if(duration<=0)continue;
    const fraction=(index+(ms-prior)/duration)/slots.length;
    marks.push({kind,key,ms,fraction,time:key.slice(11,16)});
   }
  }
  return marks.sort((a,b)=>a.ms-b.ms);
 }
 function solarMarkup(marks){
  const point=(fraction,radius)=>arcPoint(fraction,radius).map(n=>n.toFixed(3)).join(' ');
  const stroke=(f,inner,outer)=>'M'+point(f,inner)+' L'+point(f,outer);
  return marks.map(mark=>{
   const f=mark.fraction;
   const mini=[f-.0065,f+.0065].filter(n=>n>=0&&n<=1).map(n=>stroke(n,41.05,42.85)).join(' ');
   const [labelX,labelY]=arcPoint(f,46.6);
   const x=Math.max(7.5,Math.min(92.5,labelX)),y=Math.max(4,Math.min(97,labelY+1));
   const prefix=mark.kind==='sunrise'?'↑':'↓',title=mark.kind==='sunrise'?'Восход':'Закат';
   return '<g data-solar="'+mark.kind+'" data-solar-time="'+mark.time+'" data-solar-fraction="'+f.toFixed(6)+'"><title>'+title+' '+mark.time+'</title><path class="s30-time-solar-tick" d="'+stroke(f,39.75,44.1)+' '+mini+'"/><text class="s30-time-solar-label" x="'+x.toFixed(3)+'" y="'+y.toFixed(3)+'" text-anchor="middle">'+prefix+' '+mark.time+'</text></g>';
  }).join('');
 }
 function syncSolarMarks(daily,now,slots){
  solarMarks=getSolarMarks(daily,now.getTime(),slots);
  // Positions change at the actual minute and when the feed changes.
  const signature=solarMarks.map(m=>m.kind+'|'+m.key+'|'+m.fraction.toFixed(5)).join(';');
  if(signature!==solarSignature){
   timeSolar.innerHTML=solarMarkup(solarMarks);solarSignature=signature;
  }
  const stationKey=slots[0]?.key?new Date(now.getTime()+3*3600000).toISOString().slice(0,10):'';
  const index=daily?.time?.indexOf(stationKey)??-1,rise=index>=0?stationTime(daily.sunrise?.[index]):NaN,set=index>=0?stationTime(daily.sunset?.[index]):NaN;
  liveWeatherNight=Number.isFinite(rise)&&Number.isFinite(set)&&rise<set?(now.getTime()<rise||now.getTime()>=set):null;
 }
 function updateHourSlots(station,parts,now){
  const hourly=station?.hourly,daily=station?.daily;
  // The dial is a clock first. Keep each tick fixed, including gaps in the feed.
  // Advance station wall-clock labels independently of the phone's time zone.
  const start=Date.parse(currentHourKey(parts)+'Z');
  const byTime=new Map((hourly?.time||[]).map((key,i)=>[key,i]));
  hourSlots=Array.from({length:24},(_,step)=>{
   const key=new Date(start+(step+1)*3600000).toISOString().slice(0,16);
   const ms=stationTime(key),i=byTime.get(key);
   const temp=hourly?.temperature_2m?.[i],code=hourly?.weather_code?.[i];
   const available=Number.isFinite(temp)&&Number.isFinite(code);
   const day=key.slice(0,10),time=key.slice(11,16),d=daily?.time?.indexOf(day)??-1;
   const rise=d>=0?stationTime(daily.sunrise?.[d]):NaN,set=d>=0?stationTime(daily.sunset?.[d]):NaN;
   const hour=Number(time.slice(0,2));
   const night=Number.isFinite(rise)&&Number.isFinite(set)?ms<rise||ms>=set:hour<6||hour>=22;
   return {key,ms,day,time,night,temp:available?temp:null,code:available?code:null};
  });
  if(selectedHour&&!hourSlots.some(slot=>slot.key===selectedHour))selectedHour=null;
  syncSolarMarks(daily,now,hourSlots);
  timeDial.hidden=!weatherOpen;
 }
 function syncTimeDial(){
  const item=hourPreview(),index=item?hourSlots.indexOf(item)+1:0,max=hourSlots.length;
  const [x,y]=arcPoint(max?index/max:0);
  timeKnob.setAttribute('transform','translate('+x.toFixed(3)+' '+y.toFixed(3)+')');
  timeDial.setAttribute('aria-label','Шкала времени, погода и дела на ближайшие сутки'+solarMarks.map(m=>', '+(m.kind==='sunrise'?'восход':'закат')+' '+hourLabel.format(m.ms)+', '+m.time).join(''));
  timeDial.setAttribute('aria-valuemax',String(max));
  timeDial.setAttribute('aria-valuenow',String(index));
  timeDial.setAttribute('aria-valuetext',item?hourLabel.format(item.ms)+', '+item.time+', '+(item.temp===null?'Нет прогноза':displayTemp(item.temp)):'Сейчас');
 }
 function selectTime(index){
  if(!weatherOpen||timeDial.hidden)return;
  const slot=hourSlots[Math.max(0,Math.min(hourSlots.length,index))-1];
  const next=slot?.key||null;
  if(next===selectedHour)return;
  selectedHour=next;
  refresh();
 }
 function dragHour(event){
  const box=timeFace.getBoundingClientRect();
  if(!(box.width>0))return;
  const x=(event.clientX-box.left)/box.width-.5,y=(event.clientY-box.top)/box.height-.5;
  if(Math.hypot(x,y)<.13)return;
  const [u,v]=unrotateOrbit(x,y);
  const [p,q]=rotateOrbit(u/orbitMajor,v/orbitMinor);
  let degrees=(Math.atan2(q,p)*180/Math.PI-arcStart+360)%360;
  if(degrees>arcSweep)degrees=degrees-arcSweep<=360-degrees?arcSweep:0;
  selectTime(Math.round(degrees/arcSweep*hourSlots.length));
 }
 timeHit.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||dragTime!==null||timeDial.hidden)return;
  event.preventDefault();
  dragTime=event.pointerId;timeHit.setPointerCapture(event.pointerId);
  timeDial.toggleAttribute('data-dragging',true);
  timeDial.focus({preventScroll:true});dragHour(event);
 });
 timeHit.addEventListener('pointermove',event=>{if(event.pointerId===dragTime)dragHour(event)});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])timeHit.addEventListener(type,event=>{
  if(event.pointerId!==dragTime)return;
  if(type==='pointerup')dragHour(event);
  dragTime=null;
  timeDial.toggleAttribute('data-dragging',false);
 });
 timeDial.addEventListener('keydown',event=>{
  const current=Number(timeDial.getAttribute('aria-valuenow'));
  const commands={ArrowRight:current+1,ArrowUp:current+1,ArrowLeft:current-1,ArrowDown:current-1,PageUp:current+3,PageDown:current-3,Home:0,End:hourSlots.length};
  if(!Object.hasOwn(commands,event.key))return;
  event.preventDefault();selectTime(commands[event.key]);
 });
 // WMO codes are the same ones already shown beside the clock.
 // No decorative rain or snow if the selected forecast is unavailable.
 function cityWeatherEffect(code,night){
  if(!Number.isFinite(code))return '';
  if(code===0)return night?'clear-night':'sun';
  if(code>=1&&code<=3)return 'cloud';
  if(code===45||code===48)return 'fog';
  if(code>=51&&code<=57)return 'drizzle';
  if(code>=61&&code<=67||code>=80&&code<=82)return 'rain';
  if(code>=71&&code<=77||code===85||code===86)return 'snow';
  if(code>=95&&code<=99)return 'storm';
  return '';
 }
 function syncCityWeather(code,night){
  const next=weatherOpen?cityWeatherEffect(code,night):'';
  if(next){if(cityWeather.dataset.weatherEffect!==next)cityWeather.dataset.weatherEffect=next}
  else delete cityWeather.dataset.weatherEffect;
 }
 const displayTemp=n=>String(Math.round(n)).replace('-','−')+'°';
 const shortWeekday=new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'UTC'});
 const weatherNumber=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1});
 const windDirections=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'];
 const windNames=['северный','северо-восточный','восточный','юго-восточный','южный','юго-западный','западный','северо-западный'];
 const fullWeekDate=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
 function renderOutlook(source,today,describe){
  const base=Date.parse(today+'T12:00:00Z');
  if(!Number.isFinite(base))return;
  let available=0;
  outlookButtons.forEach((button,index)=>{
   const dayDate=new Date(base+index*86400000),key=dayDate.toISOString().slice(0,10),day=source?.getForecast?.(key);
   const valid=!!day&&Number.isFinite(day.max)&&Number.isFinite(day.min)&&Number.isFinite(day.code);
   if(valid)available++;
   const label=index===0?'Сегодня':shortWeekday.format(dayDate).replace('.','')+', '+dayDate.getUTCDate();
   const details=source?.getDailyDetails?.(key)||{},rain=valid&&Number.isFinite(details.rain)?Math.round(details.rain):null,wind=valid&&Number.isFinite(details.wind)?weatherNumber.format(details.wind):null,direction=Number.isInteger(details.direction)&&details.direction>=0&&details.direction<8?details.direction:null;
   const full=fullWeekDate.format(dayDate),signature=[key,valid?day.code:'',valid?day.max:'',valid?day.min:'',rain,wind,direction].join('|');
   if(button.dataset.signature===signature)return;
   button.dataset.signature=signature;button.dataset.date=key;button.dataset.dayLabel=full;
   button.toggleAttribute('data-today',index===0);button.disabled=!valid;
   if(index>=3)button.title='Предварительный прогноз · '+full;else button.removeAttribute?.('title');
   button.children[0].textContent=label;
   button.children[1].innerHTML=valid?(day.code>=95?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 15h12.3a3.5 3.5 0 0 0 .2-7 5.8 5.8 0 0 0-11.2-.7A3.9 3.9 0 0 0 5.4 15Z"/><path d="m13 14-4 5h4l-2 4"/></svg>':window.SEYVEO_WEATHER_BRIEF?.weatherGlyph?.(day.code)||svg(day.code===0?'sun':'cloud')):'';
   button.children[2].textContent=valid?displayTemp(day.max):'—';
   button.children[3].textContent=valid?displayTemp(day.min):'—';
   const rainText=rain===null?'—':'до '+rain+'%';
   const windText=wind===null?'—':'до '+wind+' м/с'+(direction===null?'':' · '+windDirections[direction]);
   button.children[4].lastElementChild.textContent=rainText;button.children[4].title='Вероятность осадков за день: '+rainText;
   button.children[5].lastElementChild.textContent=windText;button.children[5].title='Максимальная скорость ветра: '+windText+(direction===null?'':' ('+windNames[direction]+')');
   button.setAttribute('aria-label',full+(index>=3?', предварительный прогноз':'')+(valid?', '+describe(day.code)+', максимум '+displayTemp(day.max)+', минимум '+displayTemp(day.min)+', вероятность осадков '+rainText+', ветер '+(wind===null?'нет данных':'до '+wind+' м/с'+(direction===null?'':', '+windNames[direction]))+'. Подробный прогноз':', прогноз недоступен'));
  });
  outlookTitle.textContent=available?'Прогноз на 7 дней':'Прогноз пока недоступен';outlook.hidden=!weatherOpen;queueOutlookRange();
 }
 function forecast(now){
  const source=window.SAYVI_WEATHER;
  const parts=Object.fromEntries(moscow.formatToParts(now).map(p=>[p.type,p.value]));
  stationDay=[parts.year,parts.month,parts.day].join('-');
  const day=source?.getForecast?.(stationDay),station=source?.getStationData?.(),hours=station?.hourly;
  if(weatherOpen)updateHourSlots(station,parts,now);
  const i=hours?.time?.indexOf(currentHourKey(parts))??-1;
  const nowTemp=i>=0?hours?.temperature_2m?.[i]:null;
  const nowCode=(i>=0?hours?.weather_code?.[i]:null)??day?.code;
  const preview=hourPreview(),temp=preview?preview.temp:nowTemp,code=preview?preview.code:nowCode;
  const description=value=>!Number.isFinite(value)?'':value===0?'Ясно':value<=3?'Облачно':value<=48?'Туман':value<=67?'Дождь':value<=77?'Снег':value<=82?'Ливень':value<=86?'Снег':value>=95?'Гроза':'';
  const weatherText=(value,condition)=>Number.isFinite(value)?(displayTemp(value)+' '+description(condition)).trim():day?displayTemp(day.max)+' / '+displayTemp(day.min):'Прогноз';
  const missing=preview&&temp===null;
  syncCityWeather(missing?null:code,isNight());
  const text=missing?'Нет прогноза':weatherText(temp,code);
  const city=source?.getLocation?.()?.name||'Погода';
  const sky=weather.firstElementChild, label=weather.lastElementChild;
  const detailed=code>3&&window.SEYVEO_WEATHER_BRIEF?.weatherGlyph;
  const kind=missing?'unavailable':detailed?String(code):code===0?(isNight()?'moon':'sun'):'cloud';
  if(sky.dataset.icon!==kind){sky.innerHTML=missing?'':detailed?detailed(code):svg(kind);sky.dataset.icon=kind}
  label.firstChild.textContent=city;label.lastChild.textContent=text;
  weather.dataset.hourTemp=Number.isFinite(temp)?String(temp):'';
  weather.dataset.hourCode=Number.isFinite(code)?String(code):'';
  weather.setAttribute('aria-label',city+', '+text+'. Открыть прогноз');
  const smallSky=compactWeather.firstElementChild;
  const smallKind=nowCode>3&&window.SEYVEO_WEATHER_BRIEF?.weatherGlyph?String(nowCode):nowCode===0?((timeOverride??(now.getHours()>=22||now.getHours()<6))?'moon':'sun'):'cloud';
  if(smallSky.dataset.icon!==smallKind){
   smallSky.innerHTML=Number.isFinite(Number(smallKind))?window.SEYVEO_WEATHER_BRIEF.weatherGlyph(nowCode):svg(smallKind);
   smallSky.dataset.icon=smallKind;
  }
  compactWeather.children[1].textContent=city;
  compactWeather.lastElementChild.textContent=Number.isFinite(nowTemp)?displayTemp(nowTemp):day?displayTemp(day.max)+' / '+displayTemp(day.min):'';
  compactWeather.setAttribute('aria-label','Открыть погоду · '+city+', '+weatherText(nowTemp,nowCode));
  clock.textContent=preview?.time||(pad(now.getHours())+':'+pad(now.getMinutes()));
  if(preview)clock.dataset.timePreview=preview.day===stationDay?'Сегодня':hourLabel.format(preview.ms);
  else delete clock.dataset.timePreview;
  clock.setAttribute('aria-label',preview?clock.dataset.timePreview+', '+preview.time+' · Вернуться к текущей погоде':clock.textContent+' · '+(isNight()?'Включить дневной вид':'Включить ночной вид'));
  if(weatherOpen){syncTimeDial();renderOutlook(source,stationDay,description);}
 }
 compactWeather.onclick=()=>{
  const keyboard=compactWeather.matches(':focus-visible');
  weatherOpen=true;
  window.dispatchEvent(new Event('seyveo:home-forecast-shown'));
  refresh();
  if(hourSlots.every(slot=>slot.temp===null))window.SAYVI_WEATHER?.refresh?.();
  if(keyboard)back.focus({preventScroll:true});
 };
 weather.onclick=cityButton.onclick=()=>window.SEYVEO_WEATHER_PEEK?.open({anchor:weather,date:hourPreview()?.day||stationDay,origin:'home'});
 function agenda(now){
  const enabled=read(visibility)!=='0';
  if(setting)setting.checked=enabled;
  const time=pad(now.getHours())+':'+pad(now.getMinutes());
  const rows=enabled&&!discreet()?window.SEYVEO_CALENDAR_PICKER_DATA?.voiceSchedule?.():[];
  let later={};try{later=JSON.parse(read('seyveo-home-task-later-v1'))||{}}catch{}
  weatherPlan=(rows||[]).filter(e=>!e.privateBusy&&!(later[e.id]>now.getTime())&&!(later['task:'+e.id]>now.getTime()))
   .sort((a,b)=>(a.date+'T'+(a.time||'24:00')).localeCompare(b.date+'T'+(b.time||'24:00')));
  upcoming=weatherPlan.filter(e=>e.date===date&&(!e.time||e.time>=time));
  renderAgenda(now);
 }
 let showingEvent=false,askedAgenda=null,askedAgendaTimer=0,activeReminder=null;
 const homeAgendaScene=()=>mode==='hello'&&!home.hidden&&!document.hidden&&root.classList.contains('s30-home')&&(!location.hash||location.hash==='#home');
 function dismissHomeReminder(key,notify=true){
  if(!activeReminder||key&&activeReminder.key!==key)return false;
  const previous=activeReminder;activeReminder=null;showingEvent=false;entryIndex=-1;
  clearTimeout(agendaTimer);agendaTimer=0;
  renderAgenda(new Date());
  if(notify)window.dispatchEvent(new CustomEvent('seyveo:home-reminder-dismissed',{detail:{key:previous.key}}));
  return true;
 }
 // The real calendar strip is the only Home notification surface.
 window.SEYVEO_HOME_AGENDA_REMINDER=Object.freeze({
  isHome:homeAgendaScene,
  active:key=>activeReminder?.key===key,
  show(next){
   if(!homeAgendaScene()||askedAgenda||root.matches('.seyveo-conversation,.sv-global-search-open,.sv-listening-ambient')||document.querySelector('dialog[open],#ask:not([hidden])'))return false;
   if(!next?.key||!next.item||!Number.isFinite(next.when))return false;
   if(activeReminder&&activeReminder.key!==next.key)return false;
   activeReminder={key:next.key,date:next.item.date,time:next.item.time,title:String(next.item.title||'').trim().slice(0,140),when:next.when};
   clearTimeout(agendaTimer);agendaTimer=0;showingEvent=false;entryIndex=-1;
   renderAgenda(new Date());return true;
  },
  update(next){
   if(activeReminder?.key!==next?.key)return false;
   activeReminder.title=String(next.item.title||'').trim().slice(0,140);
   activeReminder.time=next.item.time;activeReminder.date=next.item.date;activeReminder.when=next.when;
   renderAgenda(new Date());return true;
  },
  clear:key=>dismissHomeReminder(key,false)
 });
 function clearAskedAgenda(){
  clearTimeout(askedAgendaTimer);askedAgendaTimer=0;askedAgenda=null;
 }
 window.addEventListener('seyveo:home-today-brief',event=>{
  const plan=event.detail;
  if(discreet()||document.hidden||home.hidden||!plan||plan.date!==iso(new Date())||
     typeof plan.short!=='string'||typeof plan.description!=='string')return;
  if(activeReminder)dismissHomeReminder(activeReminder.key);
  clearAskedAgenda();clearTimeout(agendaTimer);agendaTimer=0;showingEvent=false;entryIndex=-1;
  askedAgenda={short:plan.short.slice(0,40),description:plan.description.slice(0,150)};
  askedAgendaTimer=setTimeout(()=>{clearAskedAgenda();renderAgenda(new Date());},10000);
  renderAgenda(new Date());
 });
 window.addEventListener('seyveo:home-today-brief-clear',()=>{if(askedAgenda){clearAskedAgenda();renderAgenda(new Date());}});
 window.addEventListener('hashchange',()=>{if(location.hash&&location.hash!=='#home'){clearAskedAgenda();if(activeReminder)dismissHomeReminder(activeReminder.key);}});
 function renderAgenda(now){
  const visible=['hello','day','night'].includes(mode)&&root.classList.contains('s30-home')&&!document.hidden;
  const preview=hourPreview(),selected=preview?new Date(preview.ms):null;
  const agendaTime=selected?pad(selected.getHours())+':'+pad(selected.getMinutes()):'';
  const agendaDay=selected?iso(selected):date;
  if(!visible||!upcoming.length||discreet()||preview){
   clearTimeout(agendaTimer);agendaTimer=0;entryIndex=-1;showingEvent=false;
  }
  const item=preview&&!discreet()?weatherPlan.find(e=>e.date===agendaDay&&e.time&&e.time>=agendaTime):showingEvent?upcoming[entryIndex]:null;
  const reminder=homeAgendaScene()&&!preview?activeReminder:null;
  const asked=visible&&!preview&&!discreet()&&!reminder?askedAgenda:null;
  line.toggleAttribute('data-event',!!item||!!asked||!!reminder);
  line.toggleAttribute('data-asked-agenda',!!asked);
  line.toggleAttribute('data-reminder',!!reminder);
  const displayed=selected||now,day=line.querySelector('[data-day]');
  if(day&&day.textContent!==String(displayed.getDate()))day.textContent=String(displayed.getDate());
  const reminderTime=reminder?(discreet()?'Напоминание':(reminder.when<=now.getTime()?'Сейчас · ':'В ')+(reminder.time||'')):'';
  const time=reminder?reminderTime:asked?asked.short:item?(item.time||'Сегодня'):words.format(displayed);
  const title=reminder?(discreet()?'Запланированное дело':reminder.title):asked?asked.description:item?item.title:weekday.format(displayed);
  const label=asked||item||reminder?time+' · '+title:'Открыть календарь, '+words.format(displayed)+', '+title;
  if(line.title!==label||line.querySelector('strong').textContent!==time){
   line.querySelector('strong').textContent=time;
   line.querySelector('span').textContent=title;
   line.title=label;
   line.setAttribute('aria-label',label);
   if(visible&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    line.animate?.([{opacity:.18,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:380,easing:'ease-out'});
  }
  if(visible&&!preview&&upcoming.length&&!agendaTimer&&!discreet()&&!reminder&&!asked){
   agendaTimer=setTimeout(()=>{
    agendaTimer=0;
    showingEvent=!showingEvent;
    if(showingEvent)entryIndex=(entryIndex+1)%upcoming.length;
    agenda(new Date());
   },item?6000:16000);
  }
 }
 if(setting)setting.addEventListener('change',()=>{write(visibility,setting.checked?'1':'0');agenda(new Date())});
 line.onclick=()=>{
  const selected=hourPreview(),calendarDate=activeReminder?.date||(selected?iso(new Date(selected.ms)):date);
  if(activeReminder)dismissHomeReminder(activeReminder.key);
  if(window.SEYVEO_WORK_SHELL?.openAgenda)window.SEYVEO_WORK_SHELL.openAgenda(calendarDate);
  else link('agenda');
 };
 function refresh(){
  const now=new Date();
  const stamp=iso(now);
  if(date&&stamp!==date){timeOverride=null;delete root.dataset.s30WeatherTheme}
  if(stamp!==date){
   date=stamp;
   for(const node of document.querySelectorAll('.s30-glyph [data-day]'))node.textContent=now.getDate();
  }
  forecast(now);agenda(now);sync();
 }
 const greeting=()=>{
  if(root.classList.contains('sv-home-greeting-expired'))return '';
  const h=new Date().getHours();
  return h<6?'Доброй ночи':h<12?'Доброе утро':h<18?'Добрый день':'Добрый вечер';
 };
 function closeWeather(returnFocus=true){
  if(!weatherOpen)return;
  endWeather();
  refresh();
  if(returnFocus)compactWeather.focus({preventScroll:true});
 }
 window.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&weatherOpen&&!e.defaultPrevented&&root.classList.contains('s30-home')&&
     !root.matches('.sv-home-weather-preview,.sv-global-search-open')&&!document.querySelector('dialog[open]'))closeWeather();
 },true);
 function setAction(action){
  if(fold.dataset.action===action)return;
  fold.dataset.action=action;
  fold.hidden=!action;
  fold.innerHTML=action==='listen'?wave:action?svg(action==='stop'?'stop':action==='music'?'music':'close'):'';
  const label={stop:'Остановить речь Сэйви',listen:'Завершить голосовой ввод',music:'Показать плеер',song:'Свернуть плеер'}[action]||'';
  fold.setAttribute('aria-label',label);
  fold.title=label;
 }
 fold.onclick=()=>{
  if(fold.dataset.action==='stop'){
   window.SEYVEO_PRIVATE_VOICE?.stop?.();
   window.SEYVEO_CONVERSATION_STOP_SPEECH?.();
  }else if(fold.dataset.action==='listen'){
   window.SEYVEO_CONVERSATION_STOP_VOICE?.();
  }else if(fold.dataset.action==='music'){
   if(weatherOpen)closeWeather(false);
   window.SEYVEO_HOME_MUSIC_WHEEL?.open?.();
  }
  sync();
 };
 clock.onclick=()=>{
  if(hourPreview()){selectTime(0);return}
  timeOverride=!isNight();
  root.dataset.s30WeatherTheme=timeOverride?'dark':'light';
  refresh();
 };
 const status=home.querySelector('.sv-sayvi-home-online');
 // A music-only title; voice lifecycle and home/weather status are still owned by the status module.
 if(status)make(status,'span','s30-player-signature','SOUND SIGNATURE');
 let livingFrame=0;
 function queueLivingCenter(){
  if(livingFrame)return;
  livingFrame=requestAnimationFrame(()=>{
   livingFrame=0;
   if(!status||!root.classList.contains('s30-home')||!['hello','day','night'].includes(mode))return;
   const anchor=mode==='hello'?compactWeather:heading;
   const statusRect=status.getBoundingClientRect();
   const weatherRect=anchor.getBoundingClientRect();
   if(!statusRect.height||!weatherRect.height)return;
   // Use the visible weather row rather than its padded touch target.
   const weatherTop=Math.min(...Array.from(anchor.children,node=>node.getBoundingClientRect())
    .filter(rect=>rect.height>0).map(rect=>rect.top));
   const gap=weatherTop-statusRect.bottom;
   if(!Number.isFinite(gap)||gap<=16){
    stage.removeAttribute('data-s30-living-centered');return;
   }
   const center=(statusRect.bottom+weatherTop)/2-stage.getBoundingClientRect().top;
   stage.style.setProperty('--s30-living-y',center+'px');
   stage.style.setProperty('--s30-living-limit',(gap-16)+'px');
   stage.setAttribute('data-s30-living-centered','');
  });
 }
 if(typeof ResizeObserver==='function'){
  const livingLayout=new ResizeObserver(queueLivingCenter);
  for(const node of [stage,compactWeather,heading,status])if(node)livingLayout.observe(node);
 }
 window.addEventListener('resize',queueLivingCenter);
 function sync(){
  const active=!home.hidden&&!document.body.classList.contains('seyveo-browser-open')&&(!location.hash||location.hash==='#home')&&
   !root.matches('.seyveo-conversation,.sv-broadcast-onboarding,.sv-broadcast-sheet-open,.sv-broadcast-active,.sv-home-care-active,.sv-review-open,.sv-smart-start-home-active,.sv-home-empty-route-exit')&&
   !stage.classList.contains('has-inline-reply')&&!document.querySelector('dialog[open]:not(#svHomeFavoritesEditor,#svSharedAudioOutput,#svSmartMusicSheet[data-home-adaptive],#svSmartMusicSheet[data-music-sheet=sleep],#svSoundLabDialog[data-home-studio])');
  const inWorld=!world.hidden&&location.hash==='#life'&&!root.matches('.seyveo-conversation,.sv-review-open');
  root.classList.toggle('s30-home',active);
  root.classList.toggle('s30-world',inWorld);
  const state=window.SEYVEO_HOME_STATUS_LIGHT?.getState?.();
  const song=root.classList.contains('sv-home-music-wheel')&&cluster.hasAttribute('data-home-music-wheel')&&cluster.dataset.homeMusicWheel!=='folding';
  const speaking=playingVoice||state==='speaking';
  const music=window.SEYVEO_MUSIC?.state?.();
  const playing=music?.playing||!!(audio?.currentSrc&&!audio.paused&&!audio.ended&&!audio.error);
  art.toggleAttribute('data-song-playing',!!playing&&music?.source!=='radio');
  const phase=speaking?'speaking':state==='listening'?'listening':state==='thinking'?'thinking':'';
  if(weatherOpen&&(!active||song))endWeather();
  const speechStarted=phase==='speaking'&&root.dataset.s30Voice!=='speaking';
  if((root.dataset.s30Voice||'')!==phase){
   if(phase)root.dataset.s30Voice=phase;
   else delete root.dataset.s30Voice;
  }
  const next=song?'song':!weatherOpen?'hello':isNight()?'night':'day';
  if(!active||next!=='hello'){
   reliefPass?.cancel();
   clearWrittenWave();
   clearTimeout(reliefPreviewTimer);reliefPreviewTimer=0;
  }else{
   if(speechStarted&&!replyAlreadyLit())playReliefLight();
   if(reliefPreview&&!reliefPreviewTimer&&!document.hidden&&!root.classList.contains('sv-cinema-boot')){
    reliefPreviewTimer=setTimeout(()=>{
     reliefPreviewTimer=0;
     if(document.hidden||!root.matches('.s30-home[data-s30-scene=hello]:not(.sv-cinema-boot)'))return;
     reliefPreview=false;
     if(floorPreview)playWrittenWave();
     else playReliefLight();
    },1800);
   }
  }
  const podcastDock=window.SEYVEO_PODCAST_DOCK,podcastActive=!!podcastDock?.active();
  const transportActive=!!playing||podcastActive,transportPlaying=podcastActive?podcastDock.playing():!!playing;
  for(const button of [navNote,playerShortcut]){
   if(button.hasAttribute('data-podcast')!==podcastActive){
    button.toggleAttribute('data-podcast',podcastActive);
    button.innerHTML=podcastActive?podcastDock.glyph:svg('music');
    const label=podcastActive?'Открыть плеер подкаста':'Открыть музыкальный плеер';
    button.setAttribute('aria-label',label);button.title=label;
   }
   button.toggleAttribute('data-playing',transportPlaying);
  }
  root.toggleAttribute('data-s30-dock-playing',transportActive);
  const musicPage=$('sayviMusicPage'), musicBrowse=location.hash==='#sayvi-music'&&!musicPage?.hidden&&musicPage.dataset.musicView&&musicPage.dataset.musicView!=='player';
  setAction(!active?'':speaking?'stop':phase==='listening'?'listen':'');
  navNote.hidden=(!active&&!inWorld)||song||!transportActive;
  mini.hidden=(!active&&!inWorld)||(!weatherOpen&&!song&&!inWorld)||!!phase;
  playerShortcut.hidden=active||inWorld||(!musicBrowse&&!transportActive)||root.matches('.sv-music-player-open,.sv-podcast-full-open,.seyveo-conversation,.sv-global-search-open,.sv-video-screen,.sv-listening-ambient')||!!document.querySelector('dialog[open]');
  const changed=mode!==next;
  if(changed){
   mode=next;
   root.dataset.s30Scene=mode;
   queueLivingCenter();
   window.SEYVEO_SIGNATURE?.wake?.();
  }
  if(changed||(!agendaTimer&&upcoming.length&&active)||(!active&&agendaTimer))renderAgenda(new Date());
  library.hidden=playerBack.hidden=!active||mode!=='song';
  if(!active||mode!=='song'||(!playerMenu.hidden&&(!playerMenuAnchor?.isConnected||!playerMenuAnchor.getClientRects().length)))closePlayerMenu();
  const title=mode==='hello'?greeting():'';
  if(message.textContent!==title)message.textContent=title;
  const label=inWorld?'Главная':'Мой мир';
  if(grid.getAttribute('aria-label')!==label)grid.setAttribute('aria-label',label);
 }
 const observe=(node,attrs,update=sync)=>{
  if(node)new MutationObserver(update).observe(node,{attributes:true,attributeFilter:attrs});
 };
 observe(root,['class']);observe(document.body,['class']);observe(home,['hidden']);observe(world,['hidden']);
 observe(stage,['class']);observe(cluster,['data-home-music-wheel','data-home-queue']);observe(status,['data-sv-sayvi-state']);
 observe(reliefLine,['aria-label','hidden','data-sv-presence'],syncWrittenRelief);
 for(const dialog of document.querySelectorAll('dialog'))observe(dialog,['open']);
 for(const key of ['hashchange','pageshow','focus','storage','seyveo:calendar-changed','seyveo:tasks-changed','seyveo:personal-tasks-changed','seyveo:weather-updated','seyveo:route-changed','seyveo:home-sayvi-arrived'])window.addEventListener(key,refresh);
 document.addEventListener('seyveo:music-state',sync);
 document.addEventListener('seyveo:podcast-dock',sync);
 document.addEventListener('seyveo:music-view',sync);
 document.addEventListener('seyveo:shared-player-ready',sync);
 for(const type of ['playing','pause','ended','emptied','error'])audio?.addEventListener(type,sync);
 document.addEventListener('seyveo:assistant-presence',event=>{
  const {phase,reply}=event.detail||{};
  if(phase==='ack'){
   const key=reliefKey(reply);
   reliefReply=key?{key,at:performance.now(),preparing:false}:null;
  }else if(['listening','stop','end','text'].includes(phase))reliefReply=null;
 });
 document.addEventListener('seyveo:voice-status',event=>{
  const voiceStage=event.detail?.stage;
  if(reliefReply){
   if(voiceStage==='preparing'||voiceStage==='playing')reliefReply.preparing=true;
   // Home stops any old audio just after the acknowledgement and before
   // preparing its new reply. That initial idle must not clear the match.
   else if(voiceStage==='error'||(voiceStage==='idle'&&reliefReply.preparing))reliefReply=null;
  }
  playingVoice=voiceStage==='playing';
  sync();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearWrittenWave();renderAgenda(new Date());return}
  refresh();
 });
 function minute(){setTimeout(()=>{if(!document.hidden&&(!home.hidden||!world.hidden))refresh();minute()},60020-Date.now()%60000)}
 root.classList.add('s30');
 refresh();minute();
})();
