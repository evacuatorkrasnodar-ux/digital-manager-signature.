/* SEYVEO Music — presentation only. The existing transport owns the audio,
   file picker, play queue, Tailscale device, waveform cache and history. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const page=$('sayviMusicPage'), home=$('svMusicHome'), audio=$('sayviMusicAudio');
 if(!page||!home||!audio||$('svVinyl'))return;
 const music=()=>window.SEYVEO_MUSIC, dock=()=>window.SEYVEO_MUSIC_DOCK;
 const sleeves=()=>window.SEYVEO_MUSIC_SLEEVES,chosen=()=>sleeves()?.selection?.();
 // Active sleeve gestures switch the native playing track, so the strip
 // always follows actual audio. Paused gestures only preview metadata;
 // the next explicit Play selects that sleeve.
 const previewSelection=(state=music()?.state?.())=>state?.playing?null:chosen();
 const icons={
  back:'M15.5 4 7.5 12l8 8', next:'m9 5 7 7-7 7', add:'M12 3v18M3 12h18',
  library:'M5 5v14M9 5v14M13 5v14M16.5 5.5l4 13', sources:'M8 16 16 8m-9 5-2 2a4 4 0 0 0 6 6l4-4a4 4 0 0 0 0-6m2 0 2-2a4 4 0 0 0-6-6L9 7a4 4 0 0 0 0 6',
  list:'M3 5h11M3 11h8m-8 6h6m6-8 7 5-7 5z',
  queue:'M3.5 5.5a.52.52 0 1 0 1.04 0a.52.52 0 1 0-1.04 0M7.5 5.5H21M3.5 12a.52.52 0 1 0 1.04 0a.52.52 0 1 0-1.04 0M7.5 12H21M3.5 18.5a.52.52 0 1 0 1.04 0a.52.52 0 1 0-1.04 0M7.5 18.5H21',
  star:'M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z',
  play:'M7 4.5v15L20 12Z', pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2.2 5.3L22 22',
  musicMore:'M9.3 17.1V4.5q2.1 3.9 5.9 4.8M9.3 17.1c0 1.6-1.6 2.8-3.5 2.8S2.3 18.8 2.3 17.2s1.6-2.8 3.5-2.8 3.5 1.1 3.5 2.7ZM13.1 17.1a.62.62 0 1 0 1.24 0a.62.62 0 1 0-1.24 0M16.8 17.1a.62.62 0 1 0 1.24 0a.62.62 0 1 0-1.24 0M20.5 17.1a.62.62 0 1 0 1.24 0a.62.62 0 1 0-1.24 0',
  tune:'M3 7h9m5 0h4M3 17h4m5 0h9M17 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Zm-5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Z',
  prevTrack:'M5 5v14m14-14L8 12l11 7z', nextTrack:'M19 5v14M5 5l11 7-11 7z',
  radio:'M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  connect:'M3 9V4h18v14h-7M3 13a8 8 0 0 1 8 8M3 17a4 4 0 0 1 4 4M3 21h.01',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2',
  podcast:'M9 15h6l-1 6h-4zM12 5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM6.5 16a8 8 0 1 1 11 0',
  stats:'M4 20v-6m5 6V9m5 11V4m5 16V11'
 };
 // Only static strings and icon paths enter the templates. Library metadata
 // is written through textContent, never parsed as markup.
 const recognitionGlyph='<svg class="sv-recognition-glyph" viewBox="0 0 200 200" fill="none" stroke="currentColor" aria-hidden="true" focusable="false"><circle cx="100" cy="100" r="95" stroke-width="4.3" opacity=".22"/><circle cx="100" cy="100" r="81" stroke-width="4.3" opacity=".34"/><circle cx="100" cy="100" r="66" stroke-width="4.3" opacity=".50"/><circle cx="100" cy="100" r="51" stroke-width="4.5" opacity=".68"/><circle cx="100" cy="100" r="44" stroke-width="3" stroke-opacity=".27" fill="currentColor" fill-opacity=".08"/><path d="M69 89v22M79 78v44M89 69v62M100 60v80M111 74v52M121 84v32M131 92v16" stroke-width="6.8" stroke-linecap="round"/></svg>';
 const studioVolumeGlyph='<svg class="sv-studio-volume-glyph" viewBox="0 0 48 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"><path stroke-width="2.7" d="M7.5 2.5a21 21 0 0 0 0 27M40.5 2.5a21 21 0 0 1 0 27M12.5 6.5a15 15 0 0 0 0 19M35.5 6.5a15 15 0 0 1 0 19M17.5 11a8 8 0 0 0 0 10M30.5 11a8 8 0 0 1 0 10"/><circle cx="24" cy="16" r="2.55" fill="currentColor" stroke="none"/></svg>';
 const icon=k=>k==='recognize'?recognitionGlyph:k==='studio'?studioVolumeGlyph:'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 const key=(action,label,glyph)=>'<button type="button" data-vkey="'+action+'" aria-label="'+label+'">'+icon(glyph)+'</button>';
 const row=(action,label,glyph)=>'<button type="button" class="vin-row" data-vkey="'+action+'">'+icon(glyph)+'<span>'+label+'</span>'+icon('next')+'</button>';
 const homeView=document.createElement('section');
 homeView.id='svVinyl';
 homeView.innerHTML=`
  <div class="vin-head">${key('back','Назад','back')}<h1>Музыка</h1>${key('add','Добавить в медиатеку','add')}</div>
  <div class="vin-tabs" role="group" aria-label="Разделы музыки">
   <button type="button" data-vkey="home" aria-current="page">Моя музыка</button>
   <button type="button" data-vkey="new">Новинки</button>
   <button type="button" data-vkey="radio">Радио</button>
  </div>
  <button type="button" class="vin-covers" data-vkey="player" aria-label="Открыть плеер"></button>
  <div class="vin-panel">
   <div class="vin-track">
    <button type="button" data-vkey="player"><strong>Моя музыка</strong><small>Выберите композицию</small></button>
    ${key('queue','Очередь воспроизведения','queue')}
    ${key('star','В избранное','star')}
   </div>
   <div class="vin-strip">
    ${key('toggle','Воспроизвести','play')}
    <div class="vin-line">
     <span class="vin-signal" aria-hidden="true">${[0,1].map(()=>'<svg viewBox="0 0 240 24" preserveAspectRatio="none"><path/></svg>').join('')}</span>
     <input type="range" min="0" max="1000" step="1" value="0" disabled aria-label="Перемотка">
    </div>
    <span class="vin-time">0:00</span>
   </div>
   ${row('library','Медиатека','library')}${row('lists','Плейлисты','list')}${row('podcasts','Подкасты','podcast')}${row('studio','Студия звука','studio')}
  </div>`;
 home.prepend(homeView);
 const navigation=document.createElement('nav');
 navigation.id='svVinylNav';
 navigation.setAttribute('aria-label','Быстрый доступ к музыке');
 navigation.innerHTML=key('sections','Дополнительные разделы музыки','musicMore')+
  '<button type="button" data-vkey="sayvi" aria-label="Говорить с Сэйви"></button>'+key('podcast-player','Открыть плеер подкаста','podcast')+key('search','Поиск','search');
 const sections=document.createElement('dialog');
 sections.id='svVinylSections';
 sections.setAttribute('aria-label','Разделы музыки');
 // Primary destinations live in My Music; the dock is for extra features.
 const sphereConcepts={
  charge:{image:'assets/seyveo-2030/sphere-concept-charge.webp',alt:'SEYVEO Sphere и обычная зарядная площадка — концепт',description:'Обычная компактная зарядная площадка.'},
  smart:{image:'assets/seyveo-2030/sphere-concept-dock.webp',alt:'SEYVEO Sphere на поворотной зарядной станции — концепт',description:'Поворотная станция ориентирует Сэйви на положение человека.'}
 };
 const sectionMenu='<div class="vin-head"><h2>Разделы</h2>'+key('dismiss','Закрыть','add')+'</div>'+
  row('history','Недавно слушали','clock')+row('moods','Подборки по настроению','list')+
  row('replay','Статистика прослушивания','stats')+
  row('recognize','Распознать музыку','recognize')+row('connect','SEYVEO Connect','connect')+
  '<figure class="vin-sphere-concept" aria-label="SEYVEO Sphere — концепт">'+
   '<img src="'+sphereConcepts.smart.image+'" width="1200" height="675" alt="'+sphereConcepts.smart.alt+'" loading="lazy" decoding="async">'+
   '<figcaption><div class="vin-sphere-title"><strong>SEYVEO Sphere</strong><span>Концепт</span></div>'+
   '<div class="vin-sphere-variants" role="group" aria-label="Варианты зарядной станции">'+
   '<button type="button" data-sphere-variant="charge" aria-pressed="false">Зарядка</button>'+
   '<button type="button" data-sphere-variant="smart" aria-pressed="true">Smart Dock</button></div>'+
   '<small aria-live="polite">'+sphereConcepts.smart.description+'</small></figcaption>'+
  '</figure>';
 const addMenu='<div class="vin-head"><h2>Добавить музыку</h2>'+key('dismiss','Закрыть','add')+'</div>'+
  row('import','Загрузить с устройства','add')+row('sources','Источники музыки','sources')+
  (location.protocol==='http:'&&['127.0.0.1:8790','localhost:8790'].includes(location.host)?row('catalog-demo','Тестовый каталог SEYVEO','library'):'');
 function showMenu(add){
  sections.setAttribute('aria-label',add?'Добавить в медиатеку':'Разделы музыки');
  sections.innerHTML=add?addMenu:sectionMenu;
  sections.showModal();
 }
 document.body.append(navigation,sections);
 // The left note always opens the sections menu. A separate transient
 // transport key occupies the same relative slot used on the Home dock.
 const podcastKey=navigation.querySelector('[data-vkey="podcast-player"]');
 function syncPodcastKey(){
  const pod=window.SEYVEO_PODCAST_DOCK,active=!!pod?.active();
  podcastKey.hidden=!active;
  navigation.toggleAttribute('data-podcast-active',active);
  podcastKey.toggleAttribute('data-playing',!!(active&&pod.playing()));
 }
 document.addEventListener('seyveo:podcast-dock',syncPodcastKey);
 syncPodcastKey();
 const libraryAdd=document.createElement('button');
 libraryAdd.id='svVinylLibraryAdd';libraryAdd.type='button';
 libraryAdd.setAttribute('aria-label','Добавить в медиатеку');
 libraryAdd.setAttribute('aria-haspopup','dialog');
 libraryAdd.innerHTML=icon('add');
 libraryAdd.addEventListener('click',()=>showMenu(true));
 page.querySelector('.sv-music-head')?.append(libraryAdd);

 const station=document.createElement('section');
 station.id='svVinylRadio';
 station.hidden=true;
 station.innerHTML='<div class="vin-stadium" aria-hidden="true"><span class="vin-radio-beacon"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="16" r="3" fill="currentColor" stroke="none"/><path d="M10 9a10 10 0 0 0 0 14m12-14a10 10 0 0 1 0 14M6 5a16 16 0 0 0 0 22M26 5a16 16 0 0 1 0 22"/></svg></span></div><strong></strong><small></small><div class="vin-radio-transport">'+
  key('prev','Предыдущая станция','prevTrack')+key('air','Слушать радио','play')+key('next','Следующая станция','nextTrack')+'</div>';
 station.insertAdjacentHTML('beforeend',row('archive','История эфира','clock'));
 $('svMusicRadioStations')?.before(station);
 const seek=homeView.querySelector('input'),signal=homeView.querySelector('.vin-signal');
 const play=homeView.querySelector('[data-vkey="toggle"]'),star=homeView.querySelector('[data-vkey="star"]');
 const queue=homeView.querySelector('[data-vkey="queue"]');
 queue.title='Очередь';
 queue.setAttribute('aria-controls','sayviMusicCollection');
 const label=homeView.querySelector('strong'),artist=homeView.querySelector('small'),time=homeView.querySelector('.vin-time');
 const air=station.querySelector('[data-vkey="air"]');
 let preview=null,source=null,featured=null,remoteTimer=0,lastProgress=null;
 const set=(el,value)=>{if(el.textContent!==value)el.textContent=value};
 const fmt=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0');
 const visible=view=>!document.hidden&&!page.hidden&&page.dataset.musicView===view&&location.hash==='#sayvi-music';
 function timeline(position,duration,radio){
  const total=!radio&&Number.isFinite(duration)&&duration>0?duration:0;
  const now=total?Math.min(total,Math.max(0,Number(position)||0)):0;
  return {total,now,value:total?Math.round(now/total*1000):0};
 }
 function setTransport(button,playing,title){
  if(button.dataset.playing!==String(playing)){
   button.dataset.playing=String(playing);
   button.innerHTML=icon(playing?'pause':'play');
  }
  button.setAttribute('aria-label',playing?'Пауза':title);
 }
 function position(){
  if(previewSelection())return timeline(0,0,false);
  const p=music()?.playbackPosition?.()||{};
  return timeline(p.position,p.duration,homeView.dataset.radio==='true');
 }
 function paintClock(smooth=false){
  if(!visible('home'))return;
  const p=position(),value=preview??p.value,now=preview===null?p.now:value*p.total/1000;
  if(preview===null)seek.value=String(value);
  seek.disabled=!p.total||play.disabled;
  signal.dataset.progressMoving=String(smooth===true&&preview===null&&lastProgress!==null&&value>=lastProgress&&value-lastProgress<=25);
  signal.style.setProperty('--played',value/10+'%');lastProgress=value;
  const readout=fmt(now)+' из '+fmt(p.total);
  if(seek.getAttribute('aria-valuetext')!==readout)seek.setAttribute('aria-valuetext',readout);
  set(time,homeView.dataset.radio==='true'?'Эфир':fmt(preview===null&&!now?p.total:now));
 }
 function radioState(){
  const radio=window.SEYVEO_RADIO,current=radio?.currentStation?.();
  const choices=radio?.catalogue?.()||[];
  featured=current||choices.find(s=>s.id==='krd107')||choices[0];
  station.hidden=!featured;
  if(!featured)return;
  // Stadium artwork is local to Krasnodar; other stations have their own
  // editorial imagery instead of inheriting the last city's photograph.
  const art=featured.id==='rp2050'?'future':featured.id?.startsWith('krd')?'krasnodar':
   /jazz/i.test(featured.id||'')?'jazz':'neutral';
  if(station.dataset.radioArt!==art)station.dataset.radioArt=art;
  set(station.querySelector('strong'),featured.name);
  set(station.querySelector('small'),featured.quality||featured.location||'Радио');
  setTransport(air,!!current&&!!music()?.state?.().playing,'Слушать радио');
  for(const button of station.querySelectorAll('[data-vkey=prev],[data-vkey=next]'))button.disabled=choices.length<2;
 }
 function sync(){
  if(visible('radio'))radioState();
  if(!visible('home')||!music()){
   clearInterval(remoteTimer);remoteTimer=0;preview=null;lastProgress=null;return;
  }
  const state=music().state(),selected=previewSelection(state),track=selected||music().ambientTrack?.(),radio=!selected&&(state.source==='radio'||!!track?.radio);
  const remote=state.source==='remote-pc'||page.dataset.connectTarget==='pc';
  const offline=remote&&!state.connectedServices;
  const id=state.source+':'+(state.trackId||state.stationId||track?.title||'');
  if(source!==id||offline||radio||selected){preview=null;lastProgress=null;source=id}
  homeView.dataset.radio=String(radio);
  set(label,track?.title||(state.libraryCount||remote||state.libraryLoading?'Моя музыка':'Добавить музыку'));
  set(artist,offline?'Нет связи с ПК':track?.artist||(state.libraryLoading?'Загрузка…':state.libraryCount?'Выберите композицию':'Выберите аудиофайлы'));
  setTransport(play,!!state.playing,track?'Воспроизвести':state.libraryCount?'Открыть медиатеку':'Добавить музыку');
  play.disabled=!!offline||!!(state.libraryLoading&&!track);
  queue.disabled=!!offline||!!(state.libraryLoading&&!state.loaded);
  star.disabled=!track||radio||!!offline;
  star.setAttribute('aria-pressed',String(!!track?.favorite));
  star.setAttribute('aria-label',track?.favorite?'Убрать из избранного':'В избранное');
  if(remote&&!remoteTimer&&!offline)remoteTimer=setInterval(()=>paintClock(true),800);
  if(!remote||offline){clearInterval(remoteTimer);remoteTimer=0}
  paintClock();
  // Only reuse the local file and its bounded, idle-time analyser.
  window.SEYVEO_HOME_MUSIC_WHEEL?.syncWave?.(signal,selected||radio||remote?null:music().rhythmFile?.(),position().total,'mini');
 }
 function fallbackWave(){
  // Static preview when the current source has no decoded waveform.
  const count=48, step=240/count;
  return Array.from({length:count},(_,i)=>{
   const x=(i+.5)/count;
   const body=Math.exp(-((x-.43)**2)/.027), tail=.48*Math.exp(-((x-.86)**2)/.006);
   const detail=.3+.7*Math.abs(Math.sin(.76*i)*Math.cos(.34*i));
   const h=.95+(1.6+9.3*(body+tail))*detail;
   return 'M'+(step*(i+.5)).toFixed(2)+' '+(12-h).toFixed(2)+'V'+(12+h).toFixed(2);
  }).join(' ');
 }
 const still=fallbackWave();
 for(const svg of signal.children){
  const fallback=document.createElementNS('http://www.w3.org/2000/svg','g');
  const line=document.createElementNS('http://www.w3.org/2000/svg','path');
  line.dataset.placeholder='';line.setAttribute('d',still);fallback.append(line);svg.append(fallback);
 }
 seek.addEventListener('input',()=>{preview=Number(seek.value);paintClock()});
 seek.addEventListener('change',()=>{
  const target=Number(seek.value)/1000;
  preview=null;
  if(visible('home')&&!seek.disabled&&position().total)music().studioSeek(target);
  paintClock();
 });
 for(const evt of ['pointercancel','blur'])seek.addEventListener(evt,()=>{preview=null;paintClock()});
 function radioAction(action){
  const radio=window.SEYVEO_RADIO;
  if(!radio||!featured)return;
  if(action==='air'&&radio.currentStation())return music().studioToggle();
  const choices=radio.catalogue();
  if(!choices.length)return;
  const i=Math.max(0,choices.findIndex(s=>s.id===featured.id));
  const step=action==='air'?0:action==='prev'?-1:1;
  radio.play(choices[(i+step+choices.length)%choices.length].id);
 }
 function handle(event){
  const button=event.target.closest('button[data-vkey]');
  if(!button||button.disabled)return;
  const action=button.dataset.vkey;
  if(sections.open)sections.close();
  const player=music(),views=dock();
  if(!player||!views)return;
  switch(action){
   case 'back':return player.minimize();
   case 'player':return views.openPlayer();
   case 'add':return showMenu(true);
   case 'import':return $('sayviMusicImport').click();
   case 'sources':return $('sayviMusicSourcesToggle').click();
   case 'catalog-demo':return window.SEYVEO_CATALOG_DEMO?.open?.();
   case 'toggle':
    if(player.state().playing)return player.studioToggle();
    if(previewSelection(player.state())){sleeves().playSelection();return sync()}
    if(!player.ambientTrack?.()&&(player.state().libraryCount||page.dataset.connectTarget==='pc'))return views.openLibrary();
    return player.studioToggle();
   case 'star':{const selected=previewSelection(player.state());if(selected)player.queueFileAction?.(selected.file,'favorite');else player.toggleCurrentFavorite();return sync()}
   case 'library':return views.openLibrary();
   case 'lists':return views.openPlaylists();
   case 'likes':return $('sayviMusicFavoritesToggle').click();
   case 'studio':return window.SEYVEO_STUDIO_VOICE_DRAFT?.open?.();
   case 'recognize':return $('svMusicRecognizeHome')?.click();
   case 'connect':{
    const options={title:'SEYVEO Connect',opener:navigation.querySelector('[data-vkey=sections]')};
    return window.SEYVEO_AUDIO_OUTPUT?.open?.(options)||window.SEYVEO_MUSIC_CONNECT?.open?.(options);
   }
   case 'queue':return player.state().loaded?player.openQueue():views.openLibrary();
   case 'archive':return views.show('radio-archive');
   case 'home':case 'history':case 'moods':case 'replay':case 'new':case 'radio':case 'podcasts':return views.show(action);
   case 'sayvi':return window.SEYVEO_CONVERSATION_TOGGLE_VOICE?window.SEYVEO_CONVERSATION_TOGGLE_VOICE():$('assistantButton')?.click();
   case 'search':return window.SEYVEO_GLOBAL_SEARCH?window.SEYVEO_GLOBAL_SEARCH.open({source:button}):$('navManage')?.click();
   case 'sections':return showMenu(false);
   case 'podcast-player':return window.SEYVEO_PODCAST_DOCK?.open?.();
   case 'prev':case 'air':case 'next':return radioAction(action);
  }
 }
 for(const el of [homeView,navigation,sections,station])el.addEventListener('click',handle);
 sections.addEventListener('click',e=>{
  if(e.target===sections){sections.close();return;}
  const option=e.target.closest?.('[data-sphere-variant]');
  if(!option)return;
  const variant=sphereConcepts[option.dataset.sphereVariant],card=option.closest('.vin-sphere-concept');
  if(!variant||!card)return;
  const image=card.querySelector('img');image.src=variant.image;image.alt=variant.alt;
  card.querySelector('small').textContent=variant.description;
  for(const button of card.querySelectorAll('[data-sphere-variant]'))button.setAttribute('aria-pressed',String(button===option));
 });
 // A previously shown engine message must never extend the Music canvas.
 // Only new feedback on this screen gets a transient, non-scrolling notice.
 const notice=$('sayviMusicStatus');let noticeTimer=0;
 function clearNotice(){
  if(noticeTimer){clearTimeout(noticeTimer);noticeTimer=0}
  notice?.removeAttribute('data-vin-notice');
 }
 if(notice)new MutationObserver(()=>{
  clearNotice();
  const libraryNotice=visible('library')&&$('svMusicLibrary')&&!$('svMusicLibrary').classList.contains('sv-library-playlists-active');
  if((!visible('home')&&!libraryNotice)||notice.hidden||!notice.textContent.trim())return;
  notice.setAttribute('data-vin-notice','');
  noticeTimer=setTimeout(clearNotice,4500);
 }).observe(notice,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});
 document.addEventListener('seyveo:music-view',()=>{if(sections.open)sections.close();clearNotice();const view=$('svMusicHome');if(view)view.scrollTop=0;sync()});
 for(const type of ['seyveo:music-state','seyveo:vinyl-selection','seyveo:wave-ready','seyveo:connect-state','visibilitychange'])document.addEventListener(type,sync);
 for(const type of ['durationchange','loadedmetadata','play','pause','ended','emptied'])audio.addEventListener(type,sync);
 audio.addEventListener('timeupdate',()=>paintClock(true));
 audio.addEventListener('seeked',()=>paintClock());
 if($('sayviMusicFavorite'))new MutationObserver(sync).observe($('sayviMusicFavorite'),{attributes:true,attributeFilter:['aria-pressed','disabled']});
 page.classList.add('sv-vinyl-ready');
 document.documentElement.classList.add('sv-vinyl');
 sync();

 // Sound Lab is mounted on demand inside its own shadow tree. Enhance the
 // quick view once, retaining the native controls, DSP and advanced console.
 function studioWave(){
  // Two ruled surfaces: porcelain winds behind a jade ribbon. Both are
  // vector paths (not a picture of the controls), with separate reflected light.
  const jade=[
   [50,114,106,237,164,230, 219,223,246,61,319,37, 376,17,424,82,466,132],
   [63,104,108,151,166,153, 223,154,239,107,306,100, 368,88,431,119,466,132]
  ];
  const pearl=[
   [62,121,96,23,152,45, 202,65,226,164,304,205, 379,247,421,150,466,132],
   [66,139,112,82,161,107, 206,131,243,156,306,156, 367,159,418,126,466,132]
  ];
  const draw=p=>'M14 146 C'+p.slice(0,6).join(' ')+' C'+p.slice(6,12).join(' ')+' C'+p.slice(12).join(' ');
  function outline(pair){
   const b=pair[1];
   const reverse=[...b.slice(14,16),...b.slice(12,14),...b.slice(10,12),...b.slice(8,10),...b.slice(6,8),...b.slice(4,6),...b.slice(2,4),...b.slice(0,2),14,146];
   return draw(pair[0])+' C'+reverse.slice(0,6).join(' ')+' C'+reverse.slice(6,12).join(' ')+' C'+reverse.slice(12).join(' ')+' Z';
  }
  function strands(pair,count,base,glint){
   return Array.from({length:count},(_,i)=>{
    const u=i/(count-1),t=u+.035*Math.sin(u*Math.PI*2);
    const points=pair[0].map((v,n)=>(v+(pair[1][n]-v)*t).toFixed(2));
    const opacity=(.37+.53*Math.sin(Math.PI*(.17+.77*t))+.06*Math.cos(i*.79)).toFixed(2);
    return '<path stroke="url(#'+(i%8===0?glint:base)+')" opacity="'+opacity+'" d="'+draw(points)+'"/>';
   }).join('');
  }
  return `<defs>
   <linearGradient id="svPearlBack" x1="0%" y1="0%" x2="95%" y2="90%"><stop stop-color="#fffaf0"/><stop offset=".24" stop-color="#d6d3c8"/><stop offset=".54" stop-color="#fffdf8"/><stop offset=".83" stop-color="#fff2dc"/><stop offset="1" stop-color="#d8ba85"/></linearGradient>
   <linearGradient id="svPearlThread"><stop stop-color="#8f876e"/><stop offset=".27" stop-color="#858f86"/><stop offset=".5" stop-color="#e5d7ac"/><stop offset=".73" stop-color="#bd945c"/><stop offset="1" stop-color="#cba366"/></linearGradient>
   <linearGradient id="svJadeBody" x1="4%" y1="80%" x2="97%" y2="10%"><stop stop-color="#195846"/><stop offset=".19" stop-color="#12a575"/><stop offset=".37" stop-color="#036747"/><stop offset=".51" stop-color="#003a31"/><stop offset=".65" stop-color="#008765"/><stop offset=".79" stop-color="#0e8a63"/><stop offset="1" stop-color="#4f7154"/></linearGradient>
   <linearGradient id="svJadeThread" x1="0%" y1="15%" x2="100%" y2="90%"><stop stop-color="#07372d"/><stop offset=".20" stop-color="#96edc7"/><stop offset=".35" stop-color="#034738"/><stop offset=".48" stop-color="#137e60"/><stop offset=".63" stop-color="#adffe2"/><stop offset=".79" stop-color="#1b6d54"/><stop offset="1" stop-color="#dfd5a5"/></linearGradient>
   <linearGradient id="svJadeGlint" x1="0%" y1="20%" x2="100%" y2="75%"><stop stop-color="#b1d5ac"/><stop offset=".21" stop-color="#d7ffec"/><stop offset=".45" stop-color="#266a53"/><stop offset=".63" stop-color="#d7fff1"/><stop offset=".94" stop-color="#e5e3bc"/></linearGradient>
   <radialGradient id="svJadeLight"><stop stop-color="#bbffe0" stop-opacity=".85"/><stop offset=".44" stop-color="#29ecb0" stop-opacity=".50"/><stop offset="1" stop-color="#1edca0" stop-opacity="0"/></radialGradient>
   <radialGradient id="svSilkBead" cx=".35" cy=".28" r=".7"><stop stop-color="white"/><stop offset=".32" stop-color="#fff1b8"/><stop offset=".65" stop-color="#c88e3e"/><stop offset=".87" stop-color="#945417"/><stop offset="1" stop-color="#f3d996"/></radialGradient>
   <radialGradient id="svSilkShade"><stop stop-color="#155641" stop-opacity=".28"/><stop offset=".55" stop-color="#386b59" stop-opacity=".18"/><stop offset="1" stop-color="#087e59" stop-opacity="0"/></radialGradient>
   <clipPath id="svJadeClip"><path d="${outline(jade)}"/></clipPath>
  </defs>
  <ellipse cx="227" cy="241" rx="211" ry="15" fill="url(#svSilkShade)"/>
  <ellipse cx="136" cy="244" rx="114" ry="9" fill="url(#svSilkShade)" opacity=".7"/>
  <path class="sv-silk-face" d="${outline(pearl)}" fill="url(#svPearlBack)" opacity=".76"/>
  <g class="sv-silk-thread">${strands(pearl,39,'svPearlThread','svPearlBack')}</g>
  <path class="sv-silk-face" d="${outline(jade)}" fill="url(#svJadeBody)"/>
  <g clip-path="url(#svJadeClip)"><ellipse cx="131" cy="189" rx="73" ry="31" fill="url(#svJadeLight)" transform="rotate(-37 131 189)"/><ellipse cx="296" cy="88" rx="75" ry="30" fill="url(#svJadeLight)" transform="rotate(-40 296 88)"/></g>
  <g class="sv-silk-thread">${strands(jade,47,'svJadeThread','svJadeGlint')}</g>
  <g fill="url(#svSilkBead)"><circle cx="14" cy="146" r="7"/><circle cx="466" cy="132" r="7"/></g>`;
 }
 function tuneStudio(root){
  const panel=root.querySelector('.sv-quick-studio');
  if(!panel||panel.dataset.silk)return;
  const wave=panel.querySelector('.sv-quick-studio-wave'),modes=panel.querySelector('nav');
  if(!wave||!modes)return;
  panel.dataset.silk='true';
  const modeNames={headphones:'Headphones',car:'Car',hifi:'Hi-Fi'};
  for(const button of modes.querySelectorAll('[data-studio-env]')){
   const title=modeNames[button.dataset.studioEnv];
   if(title)button.textContent=title;
  }
  const link=document.createElement('link');
  link.rel='stylesheet';link.href='assets/seyveo-2030/music-studio.css?v=20261224-studio-one-screen-v1-dock-size-v19-mail-glass-v1-studio-shared-v1';
  root.append(link);
  const dockStyle=document.createElement('link');
  dockStyle.rel='stylesheet';dockStyle.href='assets/seyveo-live-sayvi-docks.css?v=20261225-shared-ground-v27-all-docks-mail-v1-satin-edge-v1';
  root.append(dockStyle);
  wave.setAttribute('viewBox','0 0 480 255');
  wave.setAttribute('preserveAspectRatio','xMidYMid meet');
  wave.innerHTML='<g class="sv-studio-vector">'+studioWave()+'</g>';
  // Keep the vector art as a fallback until the transparent studio render loads.
  const svgNS='http://www.w3.org/2000/svg';
  const fallback=wave.querySelector('.sv-studio-vector');
  const ribbon=document.createElementNS(svgNS,'image');
  ribbon.setAttribute('x','-30');
  ribbon.setAttribute('y','-7.5');
  ribbon.setAttribute('width','540');
  ribbon.setAttribute('height','270');
  ribbon.setAttribute('preserveAspectRatio','xMidYMid meet');
  ribbon.addEventListener('load',()=>fallback.remove(),{once:true});
  ribbon.addEventListener('error',()=>ribbon.remove(),{once:true});
  ribbon.setAttribute('href','assets/seyveo-2030/studio-emerald-ribbon.webp?v=1');
  wave.append(ribbon);
  const heading=document.createElement('h2');
  heading.innerHTML='<svg viewBox="0 0 48 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"><path d="M7.5 2.5a21 21 0 0 0 0 27M40.5 2.5a21 21 0 0 1 0 27M12.5 6.5a15 15 0 0 0 0 19M35.5 6.5a15 15 0 0 1 0 19M17.5 11a8 8 0 0 0 0 10M30.5 11a8 8 0 0 1 0 10"/><circle cx="24" cy="16" r="2.55" fill="currentColor" stroke="none"/></svg>Объёмный звук';
  modes.before(heading);
  const footer=document.createElement('nav');
  footer.className='vin-studio-dock';footer.setAttribute('aria-label','Разделы Студии звука');
  footer.innerHTML=key('sections','Дополнительные разделы музыки','musicMore')+
   '<button type="button" class="vin-studio-sayvi" data-vkey="sayvi" data-sv-mini-dock="1" aria-label="Говорить с Сэйви"><span class="sv-dock-floor" aria-hidden="true"></span><span class="sv-mini-dock-porcelain" aria-hidden="true"></span></button>'+key('search','Поиск','search');
  footer.addEventListener('click',event=>{
   const action=event.target.closest('button[data-vkey]')?.dataset.vkey;
   const dialog=root.host?.closest('dialog');
   if(!action||!dialog?.open)return;
   dialog.addEventListener('close',()=>{
    if(action==='sections'){
     const open=()=>navigation.querySelector('[data-vkey=sections]')?.click();
     if(location.hash==='#sayvi-music')return open();
     const arrived=event=>{if(event.detail?.view==='home'){document.removeEventListener('seyveo:music-view',arrived);open()}};
     document.addEventListener('seyveo:music-view',arrived);
     location.hash='#sayvi-music';
     setTimeout(()=>document.removeEventListener('seyveo:music-view',arrived),1800);
    }else if(action==='sayvi'){
     if(window.SEYVEO_CONVERSATION_TOGGLE_VOICE)window.SEYVEO_CONVERSATION_TOGGLE_VOICE();
     else $('assistantButton')?.click();
    }else if(action==='search'){
     const source=location.hash==='#sayvi-music'?navigation.querySelector('[data-vkey=search]'):document.activeElement;
     if(!window.SEYVEO_GLOBAL_SEARCH?.open({source}))$('navManage')?.click();
    }
   },{once:true});
   dialog.close();
  });
  panel.append(footer);
  const fields=Array.from(panel.querySelectorAll('input[data-studio-control]'));
  function update(field){
   const value=Number(field.value);
   const output=field.parentElement.querySelector('.vin-level');
   set(output,field.dataset.studioControl==='scene'?value+'%':(value>0?'+':'')+String(value).replace('.',','));
  }
  const changes=new MutationObserver(records=>{for(const r of records)update(r.target)});
  for(const field of fields){
   const number=document.createElement('span');
   number.className='vin-level';number.setAttribute('aria-hidden','true');
   field.before(number);update(field);
   changes.observe(field,{attributes:true,attributeFilter:['aria-valuetext']});
  }
 }
 document.addEventListener('seyveo:studio-ready',event=>tuneStudio(event.detail));
})();
