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
  agendaCalendar:calendarOutline+'<g stroke="none" fill="currentColor"><circle cx="7.8" cy="12.8" r="1.05"/><circle cx="12" cy="12.8" r="1.05"/><circle cx="16.2" cy="12.8" r="1.05"/><circle cx="7.8" cy="17" r="1.05"/><circle cx="12" cy="17" r="1.05"/><circle cx="16.2" cy="17" r="1.05"/></g>',
  calendar:calendarOutline+'<text x="12" y="18.2" stroke="none" fill="currentColor" font-weight="570" font-size="8" text-anchor="middle" data-day=""></text>',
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
  cloud:'<path d="M6 17.8h12a4 4 0 1 0-.2-8A6 6 0 0 0 6.2 9a4.4 4.4 0 0 0-.2 8.8Z"/>',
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
  button.insertAdjacentHTML('afterbegin',svg(key));
  const label=button.querySelector('span');
  if(label&&key==='smart-home')label.textContent='Дом';
  if(label&&key==='tasks')label.textContent='Дела';
 }
 const worldBrand=make(world,'button','s30-brand','SEYVEO');
 worldBrand.setAttribute('aria-label','SEYVEO · Главная');
 worldBrand.onclick=()=> $('lifeBack').click();
 const heading=make(stage,'div','s30-top','<button id="s30-clock" type="button"></button><button type="button" class="s30-weather" aria-label="Прогноз погоды"><span class="s30-sky"></span><span class="s30-forecast"><span></span><span></span></span></button>');
 const clock=$('s30-clock'), weather=heading.lastElementChild;
 const compactWeather=make(stage,'button','s30-quick-weather','<span class="s30-sky"></span><span></span><strong></strong>');
 const back=make(stage,'button','s30-weather-back','<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M15.5 4 7.5 12l8 8"/></svg>');
 back.setAttribute('aria-label','Закрыть погоду');
 back.onclick=()=>closeWeather();
 const message=make(stage,'div','s30-headline');
 const morePlayer=make(stage,'button','s30-player-more','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="2" fill="currentColor" stroke="none"/><circle cx="18.5" cy="12" r="2" fill="currentColor" stroke="none"/></svg>');
 morePlayer.hidden=true;
 morePlayer.setAttribute('aria-label','Другие действия плеера');
 morePlayer.setAttribute('aria-expanded','false');
 morePlayer.setAttribute('aria-controls','s30PlayerMenu');
 const playerMenu=make(stage,'div','s30-player-menu');
 playerMenu.id='s30PlayerMenu';playerMenu.hidden=true;
 playerMenu.setAttribute('role','group');playerMenu.setAttribute('aria-label','Действия плеера');
 function closePlayerMenu(focus=false){
  if(playerMenu.hidden)return;
  playerMenu.hidden=true;morePlayer.setAttribute('aria-expanded','false');
  if(focus)morePlayer.focus({preventScroll:true});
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
 for(const [caption,id] of [['Очередь','svNowQueue'],['Текст песни и караоке','svNowKaraoke'],['Все настройки плеера','svNowMore']]){
  const button=make(playerMenu,'button','');
  button.textContent=caption;button.onclick=()=>openFullPlayerAction(id);
 }
 const adaptiveMenu=make(playerMenu,'button','','Звучание');
 adaptiveMenu.onclick=()=>{closePlayerMenu(true);window.SEYVEO_MUSIC_SMART?.openHomeSound?.()};
 morePlayer.onclick=()=>{
  if(!playerMenu.hidden){closePlayerMenu(true);return;}
  playerMenu.hidden=false;morePlayer.setAttribute('aria-expanded','true');
  playerMenu.querySelector('button')?.focus({preventScroll:true});
 };
 document.addEventListener('pointerdown',event=>{
  if(!playerMenu.hidden&&!playerMenu.contains(event.target)&&!morePlayer.contains(event.target))closePlayerMenu();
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
 const reliefLight=make(home,'span','s30-relief-light');
 reliefLight.setAttribute('aria-hidden','true');
 const reduceReliefMotion=matchMedia('(prefers-reduced-motion: reduce)');
 // Opt-in preview only: the regular home still responds solely to speech.
 let reliefPreview=new URLSearchParams(location.search).get('reliefPreview')==='1';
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
 function syncWrittenRelief(){
  const key=reliefLine?.matches(':not([hidden]):is([data-sv-presence=idle],[data-sv-presence=reply])')
   ?reliefKey(reliefLine.getAttribute('aria-label')):'';
  if(key===visibleReliefKey)return;
  visibleReliefKey=key;
  if(!key||!root.matches('.s30-home[data-s30-scene=hello]:not(.sv-cinema-boot):not([data-s30-voice=speaking])'))return;
  const now=performance.now();
  if(lastWrittenRelief?.key===key&&now-lastWrittenRelief.at<reliefHandoffMs)return;
  if(playReliefLight())lastWrittenRelief={key,at:now};
 }
 function replyAlreadyLit(){
  if(!reliefReply)return false;
  const {key,at}=reliefReply;
  return !!lastWrittenRelief&&lastWrittenRelief.key===key&&
   Math.abs(lastWrittenRelief.at-at)<reliefHandoffMs;
 }
 const art=make(cluster,'span','s30-art','<i class="s30-day"></i><i class="s30-night"></i><i class="s30-hello"></i><i class="s30-song"></i><span class="s30-song-cover"></span>');
 art.setAttribute('aria-hidden','true');
 const songCover=art.querySelector('.s30-song-cover'),approvedCover=$('sayviMusicArtwork');
 function syncSongCover(){
  const image=approvedCover&&!approvedCover.hidden?approvedCover.style.backgroundImage:'';
  art.toggleAttribute('data-song-cover',!!image);
  if(songCover.style.backgroundImage!==image)songCover.style.backgroundImage=image;
 }
 if(approvedCover){
  new MutationObserver(syncSongCover).observe(approvedCover,{attributes:true,attributeFilter:['hidden','style']});
  syncSongCover();
 }
 const cityButton=make(cluster,'button','s30-city-target');
 cityButton.setAttribute('aria-label','Подробный прогноз погоды');
 const glow=make(cluster,'span','s30-glow','<i></i><i></i><i></i>');
 glow.setAttribute('aria-hidden','true');
 const line=make(stage,'button','s30-agenda',svg('agendaCalendar')+'<strong></strong><span></span>'+svg('next'));
 const wave='<span class="s30-speech" aria-hidden="true">'+Array.from({length:15},(_,i)=>
  '<i style="--delay:-'+((i*143)%760)+'ms;--amplitude:'+(.17+.82*Math.pow(Math.sin(i*Math.PI/14),2))+ '"></i>').join('')+'</span>';
 const nav=make(document.body,'nav','s30-nav','<div><button type="button">'+svg('grid')+'</button><button type="button" aria-label="Управление">'+svg('settings')+'</button></div><button type="button" aria-label="Свернуть" class="s30-fold">'+svg('close')+'</button><button type="button" class="s30-nav-search" aria-label="Поиск">'+svg('search')+'</button>');
 nav.setAttribute('aria-label','Навигация SEYVEO');
 const [grid,settings,fold,search]=nav.querySelectorAll('button');
 const playerBack=make(stage,'button','s30-player-back',svg('back'));
 stage.insertBefore(playerBack,morePlayer);
 playerBack.hidden=true;
 playerBack.setAttribute('aria-label','Назад');
 playerBack.onclick=()=>window.SEYVEO_HOME_MUSIC_WHEEL?.back?.();
 window.addEventListener('seyveo:home-player-lyrics',()=>openFullPlayerAction('svNowKaraoke'));
 const mini=make(nav,'button','s30-mini','<img src="assets/seyveo-watch/signature.webp" alt="">');
 nav.insertBefore(mini,search);
 mini.setAttribute('aria-label','Говорить с Сэйви');
 mini.onclick=()=>window.SEYVEO_CONVERSATION_TOGGLE_VOICE?.();
 const navNote=make(nav,'button','s30-nav-note',svg('music'));
 nav.insertBefore(navNote,search);navNote.hidden=true;
 navNote.setAttribute('aria-label','Открыть музыкальный плеер');
 navNote.title='Открыть музыкальный плеер';
 navNote.onclick=()=>{if(weatherOpen)closeWeather(false);window.SEYVEO_HOME_MUSIC_WHEEL?.open?.();};
 const playerShortcut=make(document.body,'button','s30-shared-player-note',svg('music'));
 playerShortcut.hidden=true;
 playerShortcut.setAttribute('aria-label','Открыть музыкальный плеер');
 playerShortcut.title='Открыть музыкальный плеер';
 playerShortcut.onclick=()=>window.SEYVEO_HOME_MUSIC_WHEEL?.open?.();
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
 function endWeather(){
  weatherOpen=false;
  if(root.classList.contains('sv-home-weather-preview'))window.SEYVEO_WEATHER_PEEK?.close();
 }
 const pad=n=>String(n).padStart(2,'0');
 const iso=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
 const words=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'});
 const weekday=new Intl.DateTimeFormat('ru-RU',{weekday:'long'});
 const moscow=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function isNight(){
  const hour=new Date().getHours();
  return timeOverride??(hour>=22||hour<6);
 }
 const displayTemp=n=>String(Math.round(n)).replace('-','−')+'°';
 function forecast(now){
  const source=window.SAYVI_WEATHER;
  const parts=Object.fromEntries(moscow.formatToParts(now).map(p=>[p.type,p.value]));
  stationDay=[parts.year,parts.month,parts.day].join('-');
  const day=source?.getForecast?.(stationDay), hours=source?.getStationData?.()?.hourly;
  const i=hours?.time?.indexOf(stationDay+'T'+parts.hour+':00')??-1;
  const temp=i>=0?hours?.temperature_2m?.[i]:null;
  const code=(i>=0?hours?.weather_code?.[i]:null)??day?.code;
  const description=code===0?'Ясно':code<=3?'Облачно':code<=48?'Туман':code<=67?'Дождь':code<=77?'Снег':code<=82?'Ливень':code<=86?'Снег':code>=95?'Гроза':'';
  const text=Number.isFinite(temp)?displayTemp(temp)+' '+description:day?displayTemp(day.max)+' / '+displayTemp(day.min):'Прогноз';
  const city=source?.getLocation?.()?.name||'Погода';
  const sky=weather.firstElementChild, label=weather.lastElementChild;
  const detailed=code>3&&window.SEYVEO_WEATHER_BRIEF?.weatherGlyph;
  const kind=detailed?String(code):code===0?(isNight()?'moon':'sun'):'cloud';
  if(sky.dataset.icon!==kind){sky.innerHTML=detailed?detailed(code):svg(kind);sky.dataset.icon=kind}
  label.firstChild.textContent=city;label.lastChild.textContent=text;
  weather.dataset.hourTemp=Number.isFinite(temp)?String(temp):'';
  weather.dataset.hourCode=Number.isFinite(code)?String(code):'';
  weather.setAttribute('aria-label',city+', '+text+'. Открыть прогноз');
  const smallSky=compactWeather.firstElementChild;
  if(smallSky.dataset.icon!==kind){smallSky.replaceChildren(sky.firstElementChild.cloneNode(true));smallSky.dataset.icon=kind}
  compactWeather.children[1].textContent=city;
  compactWeather.lastElementChild.textContent=Number.isFinite(temp)?displayTemp(temp):day?displayTemp(day.max)+' / '+displayTemp(day.min):'';
  compactWeather.setAttribute('aria-label','Открыть погоду · '+city+', '+text);
 }
 compactWeather.onclick=()=>{
  const keyboard=compactWeather.matches(':focus-visible');
  weatherOpen=true;
  window.dispatchEvent(new Event('seyveo:home-forecast-shown'));
  refresh();
  if(!window.SAYVI_WEATHER?.getForecast?.(stationDay))window.SAYVI_WEATHER?.refresh?.();
  if(keyboard)back.focus({preventScroll:true});
 };
 weather.onclick=cityButton.onclick=()=>window.SEYVEO_WEATHER_PEEK?.open({anchor:weather,date:stationDay,origin:'home'});
 function agenda(now){
  const enabled=read(visibility)!=='0';
  if(setting)setting.checked=enabled;
  const time=pad(now.getHours())+':'+pad(now.getMinutes());
  const rows=enabled&&!discreet()?window.SEYVEO_CALENDAR_PICKER_DATA?.voiceSchedule?.():[];
  let later={};try{later=JSON.parse(read('seyveo-home-task-later-v1'))||{}}catch{}
  upcoming=(rows||[]).filter(e=>e.date===date&&!e.privateBusy&&(!e.time||e.time>=time)&&!(later[e.id]>now.getTime())&&!(later['task:'+e.id]>now.getTime()))
    .sort((a,b)=>(a.time||'24:00').localeCompare(b.time||'24:00'));
  renderAgenda(now);
 }
 let showingEvent=false,askedAgenda=null,askedAgendaTimer=0;
 function clearAskedAgenda(){
  clearTimeout(askedAgendaTimer);askedAgendaTimer=0;askedAgenda=null;
 }
 window.addEventListener('seyveo:home-today-brief',event=>{
  const plan=event.detail;
  if(discreet()||document.hidden||home.hidden||!plan||plan.date!==iso(new Date())||
     typeof plan.short!=='string'||typeof plan.description!=='string')return;
  clearAskedAgenda();
  askedAgenda={short:plan.short.slice(0,40),description:plan.description.slice(0,150)};
  askedAgendaTimer=setTimeout(()=>{clearAskedAgenda();renderAgenda(new Date());},10000);
  renderAgenda(new Date());
 });
 window.addEventListener('hashchange',()=>{if(location.hash&&location.hash!=='#home')clearAskedAgenda();});
 function renderAgenda(now){
  const visible=['hello','day','night'].includes(mode)&&root.classList.contains('s30-home')&&!document.hidden;
  if(!visible||!upcoming.length||discreet()){
   clearTimeout(agendaTimer);agendaTimer=0;entryIndex=-1;showingEvent=false;
  }
  const item=showingEvent?upcoming[entryIndex]:null;
  const asked=visible&&!discreet()?askedAgenda:null;
  line.toggleAttribute('data-event',!!item||!!asked);
  line.toggleAttribute('data-asked-agenda',!!asked);
  const time=asked?asked.short:item?(item.time||'Сегодня'):words.format(now);
  const title=asked?asked.description:item?item.title:weekday.format(now);
  const label=asked||item?time+' · '+title:'Открыть календарь';
  if(line.title!==label||line.querySelector('strong').textContent!==time){
   line.querySelector('strong').textContent=time;
   line.querySelector('span').textContent=title;
   line.title=label;
   line.setAttribute('aria-label',label);
   if(visible&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    line.animate?.([{opacity:.18,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:380,easing:'ease-out'});
  }
  if(visible&&upcoming.length&&!agendaTimer&&!discreet()){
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
  link('calendar');
  requestAnimationFrame(()=>window.dispatchEvent(new CustomEvent('seyveo:calendar-focus-date',{detail:{date}})));
 };
 function refresh(){
  const now=new Date();
  const stamp=iso(now);
  if(date&&stamp!==date){timeOverride=null;delete root.dataset.s30WeatherTheme}
  if(stamp!==date){
   date=stamp;
   for(const node of document.querySelectorAll('.s30-glyph [data-day]'))node.textContent=now.getDate();
  }
  clock.textContent=pad(now.getHours())+':'+pad(now.getMinutes());
  clock.setAttribute('aria-label',clock.textContent+' · '+(isNight()?'Включить дневной вид':'Включить ночной вид'));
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
  timeOverride=!isNight();
  root.dataset.s30WeatherTheme=timeOverride?'dark':'light';
  refresh();
 };
 const status=home.querySelector('.sv-sayvi-home-online');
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
   !stage.classList.contains('has-inline-reply')&&!document.querySelector('dialog[open]:not(#svSharedAudioOutput,#svSmartMusicSheet[data-home-adaptive],#svSoundLabDialog[data-home-studio])');
  const inWorld=!world.hidden&&location.hash==='#life'&&!root.matches('.seyveo-conversation,.sv-review-open');
  root.classList.toggle('s30-home',active);
  root.classList.toggle('s30-world',inWorld);
  const state=window.SEYVEO_HOME_STATUS_LIGHT?.getState?.();
  const song=root.classList.contains('sv-home-music-wheel')&&cluster.hasAttribute('data-home-music-wheel')&&cluster.dataset.homeMusicWheel!=='folding';
  const speaking=playingVoice||state==='speaking';
  const music=window.SEYVEO_MUSIC?.state?.();
  const playing=music?.playing||!!(audio?.currentSrc&&!audio.paused&&!audio.ended&&!audio.error);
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
   clearTimeout(reliefPreviewTimer);reliefPreviewTimer=0;
  }else{
   if(speechStarted&&!replyAlreadyLit())playReliefLight();
   if(reliefPreview&&!reliefPreviewTimer&&!document.hidden&&!root.classList.contains('sv-cinema-boot')){
    reliefPreviewTimer=setTimeout(()=>{
     reliefPreviewTimer=0;
     if(document.hidden||!root.matches('.s30-home[data-s30-scene=hello]:not(.sv-cinema-boot)'))return;
     reliefPreview=false;
     playReliefLight();
    },1800);
   }
  }
  navNote.toggleAttribute('data-playing',!!playing);
  root.toggleAttribute('data-s30-dock-playing',!!playing);
  playerShortcut.toggleAttribute('data-playing',!!playing);
  const musicPage=$('sayviMusicPage'), musicBrowse=location.hash==='#sayvi-music'&&!musicPage?.hidden&&musicPage.dataset.musicView&&musicPage.dataset.musicView!=='player';
  setAction(!active?'':speaking?'stop':phase==='listening'?'listen':'');
  navNote.hidden=(!active&&!inWorld)||song||!playing;
  mini.hidden=!active||(!weatherOpen&&!song)||!!phase;
  playerShortcut.hidden=active||inWorld||(!musicBrowse&&!playing)||root.matches('.sv-music-player-open,.seyveo-conversation,.sv-global-search-open,.sv-video-screen,.sv-listening-ambient')||!!document.querySelector('dialog[open]');
  const changed=mode!==next;
  if(changed){
   mode=next;
   root.dataset.s30Scene=mode;
   queueLivingCenter();
   window.SEYVEO_SIGNATURE?.wake?.();
  }
  if(changed||(!agendaTimer&&upcoming.length&&active)||(!active&&agendaTimer))renderAgenda(new Date());
  library.hidden=morePlayer.hidden=playerBack.hidden=!active||mode!=='song';
  if(morePlayer.hidden)closePlayerMenu();
  const title=mode==='hello'?greeting():'';
  if(message.textContent!==title)message.textContent=title;
  const label=inWorld?'Главная':'Мой мир';
  if(grid.getAttribute('aria-label')!==label)grid.setAttribute('aria-label',label);
 }
 const observe=(node,attrs,update=sync)=>{
  if(node)new MutationObserver(update).observe(node,{attributes:true,attributeFilter:attrs});
 };
 observe(root,['class']);observe(document.body,['class']);observe(home,['hidden']);observe(world,['hidden']);
 observe(stage,['class']);observe(cluster,['data-home-music-wheel']);observe(status,['data-sv-sayvi-state']);
 observe(reliefLine,['aria-label','hidden','data-sv-presence'],syncWrittenRelief);
 for(const dialog of document.querySelectorAll('dialog'))observe(dialog,['open']);
 for(const key of ['hashchange','pageshow','focus','storage','seyveo:calendar-changed','seyveo:tasks-changed','seyveo:personal-tasks-changed','seyveo:weather-updated','seyveo:route-changed','seyveo:home-sayvi-arrived'])window.addEventListener(key,refresh);
 document.addEventListener('seyveo:music-state',sync);
 document.addEventListener('seyveo:music-view',sync);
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
  if(document.hidden){renderAgenda(new Date());return}
  refresh();
 });
 function minute(){setTimeout(()=>{if(!document.hidden&&(!home.hidden||!world.hidden))refresh();minute()},60020-Date.now()%60000)}
 root.classList.add('s30');
 refresh();minute();
})();
