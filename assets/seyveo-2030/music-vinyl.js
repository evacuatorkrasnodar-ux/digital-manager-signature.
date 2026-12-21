/* SEYVEO Music — presentation only. The existing transport owns the audio,
   file picker, play queue, Tailscale device, waveform cache and history. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const page=$('sayviMusicPage'), home=$('svMusicHome'), audio=$('sayviMusicAudio');
 if(!page||!home||!audio||$('svVinyl'))return;
 const music=()=>window.SEYVEO_MUSIC, dock=()=>window.SEYVEO_MUSIC_DOCK;
 const icons={
  back:'M15.5 4 7.5 12l8 8', next:'m9 5 7 7-7 7', add:'M12 3v18M3 12h18',
  library:'m2 8 10-5 10 5-10 5zM2 14l10 5 10-5',
  list:'M3 5h11M3 11h8m-8 6h6m6-8 7 5-7 5z',
  star:'m12 2.4 3.06 6.24 6.9.98-5 4.86 1.18 6.86L12 18.1l-6.14 3.24 1.18-6.86-5-4.86 6.9-.98Z',
  lab:'M2 11v2m4-6v10m4-13v16m4-13v10m4-8v6m4-4v2',
  play:'M7 4.5v15L20 12Z', pause:'M7 5h3v14H7zM14 5h3v14h-3z',
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0Zm-2.2 5.3L22 22',
  grid:'M5 3h4q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V5q0-2 2-2ZM15 3h4q2 0 2 2v4q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1ZM4 14h5q1 0 1 1v5q0 1-1 1H5q-2 0-2-2v-4q0-1 1-1Zm11 0h5q1 0 1 1v4q0 2-2 2h-4q-1 0-1-1v-5q0-1 1-1Z',
  tune:'M3 7h9m5 0h4M3 17h4m5 0h9M17 7a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Zm-5 10a2.5 2.5 0 1 0-5 0 2.5 2.5 0 1 0 5 0Z',
  prevTrack:'M5 5v14m14-14L8 12l11 7z', nextTrack:'M19 5v14M5 5l11 7-11 7z',
  radio:'M12 11a1 1 0 1 0 0 2 1 1 0 1 0 0-2M8 8a6 6 0 0 0 0 8m8-8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  connect:'M3 9V4h18v14h-7M3 13a8 8 0 0 1 8 8M3 17a4 4 0 0 1 4 4M3 21h.01',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 6v6l4 2'
 };
 // Only static strings and icon paths enter the templates. Library metadata
 // is written through textContent, never parsed as markup.
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>';
 const key=(action,label,glyph)=>'<button type="button" data-vkey="'+action+'" aria-label="'+label+'">'+icon(glyph)+'</button>';
 const row=(action,label,glyph)=>'<button type="button" class="vin-row" data-vkey="'+action+'">'+icon(glyph)+'<span>'+label+'</span>'+icon('next')+'</button>';
 const homeView=document.createElement('section');
 homeView.id='svVinyl';
 homeView.innerHTML=`
  <div class="vin-head">${key('back','Назад','back')}<h1>Музыка</h1>${key('add','Добавить музыку','add')}</div>
  <div class="vin-tabs" role="group" aria-label="Разделы музыки">
   <button type="button" data-vkey="home" aria-current="page">Моя музыка</button>
   <button type="button" data-vkey="new">Новинки</button>
   <button type="button" data-vkey="radio">Радио</button>
  </div>
  <button type="button" class="vin-covers" data-vkey="player" aria-label="Открыть плеер"></button>
  <div class="vin-panel">
   <div class="vin-track"><button type="button" data-vkey="player"><strong>Моя музыка</strong><small>Выберите композицию</small></button>${key('star','В избранное','star')}</div>
   <div class="vin-strip">
    ${key('toggle','Воспроизвести','play')}
    <div class="vin-line">
     <span class="vin-signal" aria-hidden="true">${[0,1].map(()=>'<svg viewBox="0 0 240 24" preserveAspectRatio="none"><path/></svg>').join('')}</span>
     <input type="range" min="0" max="1000" step="1" value="0" disabled aria-label="Перемотка">
    </div>
    <span class="vin-time">0:00</span>
   </div>
   ${row('library','Медиатека','library')}${row('lists','Плейлисты','list')}${row('likes','Избранное','star')}${row('studio','Студия звука','lab')}
  </div>`;
 home.prepend(homeView);
 const navigation=document.createElement('nav');
 navigation.id='svVinylNav';
 navigation.setAttribute('aria-label','Быстрый доступ к музыке');
 navigation.innerHTML=key('sections','Разделы музыки','grid')+
  '<button type="button" data-vkey="sayvi" aria-label="Говорить с Сэйви"></button>'+key('search','Поиск','search');
 const sections=document.createElement('dialog');
 sections.id='svVinylSections';
 sections.setAttribute('aria-label','Разделы музыки');
 sections.innerHTML='<div class="vin-head"><h2>Музыка</h2>'+key('dismiss','Закрыть','add')+'</div>'+
  row('home','Моя музыка','grid')+row('player','Плеер','play')+row('queue','Очередь','list')+
  row('library','Медиатека','library')+row('new','Новинки','star')+row('radio','Радио','radio')+
  row('history','Недавно слушали','clock')+row('moods','Подборки по настроению','list')+
  row('replay','Мой музыкальный мир','grid')+row('recognize','Распознать музыку','lab')+
  row('studio','Студия звука','lab')+row('adaptive','Адаптивный звук','tune')+row('connect','SEYVEO Connect','connect');
 document.body.append(navigation,sections);

 const station=document.createElement('section');
 station.id='svVinylRadio';
 station.hidden=true;
 station.innerHTML='<div class="vin-stadium" aria-hidden="true"></div><strong></strong><small></small><div>'+
  key('prev','Предыдущая станция','prevTrack')+key('air','Слушать радио','play')+key('next','Следующая станция','nextTrack')+'</div>';
 station.insertAdjacentHTML('beforeend',row('archive','История эфира · Радио 107','clock'));
 $('svMusicRadioStations')?.before(station);
 const seek=homeView.querySelector('input'),signal=homeView.querySelector('.vin-signal');
 const play=homeView.querySelector('[data-vkey="toggle"]'),star=homeView.querySelector('[data-vkey="star"]');
 const label=homeView.querySelector('strong'),artist=homeView.querySelector('small'),time=homeView.querySelector('.vin-time');
 const air=station.querySelector('[data-vkey="air"]');
 let preview=null,source=null,featured=null,remoteTimer=0;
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
  const p=music()?.playbackPosition?.()||{};
  return timeline(p.position,p.duration,homeView.dataset.radio==='true');
 }
 function paintClock(){
  if(!visible('home'))return;
  const p=position(),value=preview??p.value,now=preview===null?p.now:value*p.total/1000;
  if(preview===null)seek.value=String(value);
  seek.disabled=!p.total||play.disabled;
  signal.style.setProperty('--played',value/10+'%');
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
  set(station.querySelector('strong'),featured.name);
  set(station.querySelector('small'),featured.quality||featured.location||'Радио');
  setTransport(air,!!current&&!!music()?.state?.().playing,'Слушать радио');
  for(const button of station.querySelectorAll('button:not([data-vkey="air"])'))button.disabled=choices.length<2;
 }
 function sync(){
  if(visible('radio'))radioState();
  if(!visible('home')||!music()){
   clearInterval(remoteTimer);remoteTimer=0;preview=null;return;
  }
  const state=music().state(),track=music().ambientTrack?.(),radio=state.source==='radio'||!!track?.radio;
  const remote=state.source==='remote-pc'||page.dataset.connectTarget==='pc';
  const offline=remote&&!state.connectedServices;
  const id=state.source+':'+(state.trackId||state.stationId||track?.title||'');
  if(source!==id||offline||radio){preview=null;source=id}
  homeView.dataset.radio=String(radio);
  set(label,track?.title||(state.libraryCount||remote||state.libraryLoading?'Моя музыка':'Добавить музыку'));
  set(artist,offline?'Нет связи с ПК':track?.artist||(state.libraryLoading?'Загрузка…':state.libraryCount?'Выберите композицию':'Выберите аудиофайлы'));
  setTransport(play,!!state.playing,track?'Воспроизвести':state.libraryCount?'Открыть медиатеку':'Добавить музыку');
  play.disabled=!!offline||!!(state.libraryLoading&&!track);
  star.disabled=!track||radio||!!offline;
  star.setAttribute('aria-pressed',String(!!track?.favorite));
  star.setAttribute('aria-label',track?.favorite?'Убрать из избранного':'В избранное');
  if(remote&&!remoteTimer&&!offline)remoteTimer=setInterval(paintClock,800);
  if(!remote||offline){clearInterval(remoteTimer);remoteTimer=0}
  paintClock();
  // Only reuse the local file and its bounded, idle-time analyser.
  window.SEYVEO_HOME_MUSIC_WHEEL?.syncWave?.(signal,radio||remote?null:music().rhythmFile?.(),position().total,'mini');
 }
 function fallbackWave(){
  // Static preview when the current source has no decoded waveform.
  const count=52, step=240/count;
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
   case 'add':return $('sayviMusicImport').click();
   case 'toggle':
    if(!player.ambientTrack?.()&&(player.state().libraryCount||page.dataset.connectTarget==='pc'))return views.openLibrary();
    return player.studioToggle();
   case 'star':player.toggleCurrentFavorite();return sync();
   case 'library':return views.openLibrary();
   case 'lists':return views.openPlaylists();
   case 'likes':return $('sayviMusicFavoritesToggle').click();
   case 'studio':return window.SEYVEO_STUDIO_VOICE_DRAFT?.open?.();
   case 'adaptive':return $('svAdaptiveSoundOpen')?.click();
   case 'recognize':return $('svMusicRecognizeHome')?.click();
   case 'connect':{
    const options={title:'SEYVEO Connect',opener:navigation.querySelector('[data-vkey=sections]')};
    return window.SEYVEO_AUDIO_OUTPUT?.open?.(options)||window.SEYVEO_MUSIC_CONNECT?.open?.(options);
   }
   case 'queue':return player.state().loaded?player.openQueue():views.openLibrary();
   case 'archive':return views.show('radio-archive');
   case 'home':case 'history':case 'moods':case 'replay':case 'new':case 'radio':return views.show(action);
   case 'sayvi':return window.SEYVEO_CONVERSATION_TOGGLE_VOICE?window.SEYVEO_CONVERSATION_TOGGLE_VOICE():$('assistantButton')?.click();
   case 'search':return window.SEYVEO_GLOBAL_SEARCH?window.SEYVEO_GLOBAL_SEARCH.open({source:button}):$('navManage')?.click();
   case 'sections':return sections.showModal();
   case 'prev':case 'air':case 'next':return radioAction(action);
  }
 }
 for(const el of [homeView,navigation,sections,station])el.addEventListener('click',handle);
 sections.addEventListener('click',e=>{if(e.target===sections)sections.close()});
 document.addEventListener('seyveo:music-view',()=>{if(sections.open)sections.close();sync()});
 for(const type of ['seyveo:music-state','seyveo:wave-ready','seyveo:connect-state','visibilitychange'])document.addEventListener(type,sync);
 for(const type of ['durationchange','loadedmetadata','play','pause','ended','emptied'])audio.addEventListener(type,sync);
 for(const type of ['timeupdate','seeked'])audio.addEventListener(type,paintClock);
 if($('sayviMusicFavorite'))new MutationObserver(sync).observe($('sayviMusicFavorite'),{attributes:true,attributeFilter:['aria-pressed','disabled']});
 page.classList.add('sv-vinyl-ready');
 document.documentElement.classList.add('sv-vinyl');
 sync();

 // Sound Lab is mounted on demand inside its own shadow tree. Enhance the
 // quick view once, retaining the native controls, DSP and advanced console.
 function studioWave(){
  let lines='';
  for(let i=0;i<65;i++){
   const t=i/64;
   const stroke=t<.30?'url(#svSilkGold)':'url(#svSilkJade)';
   const d='M15 139 C78 '+(14+193*t)+' 151 '+(234+45*t)+' 246 '+(113+38*t)+
    ' S385 '+(-62+255*t)+' 465 123';
   lines+='<path stroke="'+stroke+'" d="'+d+'"/>';
  }
  return `<defs>
   <linearGradient id="svSilkGold"><stop stop-color="#958669"/><stop offset=".5" stop-color="#f8d9a1"/><stop offset="1" stop-color="#bc9452"/></linearGradient>
   <linearGradient id="svSilkJade"><stop stop-color="#17775e"/><stop offset=".17" stop-color="#4fbe99"/><stop offset=".42" stop-color="#004133"/><stop offset=".58" stop-color="#008765"/><stop offset=".78" stop-color="#38b386"/><stop offset="1" stop-color="#004b35"/></linearGradient>
   <radialGradient id="svSilkBead" cx=".35" cy=".28" r=".7"><stop stop-color="white"/><stop offset=".32" stop-color="#fff1b8"/><stop offset=".65" stop-color="#c88e3e"/><stop offset=".87" stop-color="#945417"/><stop offset="1" stop-color="#f3d996"/></radialGradient>
   <radialGradient id="svSilkShade"><stop stop-color="#086a54" stop-opacity=".28"/><stop offset="1" stop-color="#087e59" stop-opacity="0"/></radialGradient>
  </defs><ellipse cx="225" cy="254" rx="211" ry="12" fill="url(#svSilkShade)"/>
  ${lines}<g fill="url(#svSilkBead)"><circle cx="15" cy="139" r="8"/><circle cx="465" cy="123" r="8"/></g>`;
 }
 function tuneStudio(root){
  const panel=root.querySelector('.sv-quick-studio');
  if(!panel||panel.dataset.silk)return;
  const wave=panel.querySelector('.sv-quick-studio-wave'),modes=panel.querySelector('nav');
  if(!wave||!modes)return;
  panel.dataset.silk='true';
  const link=document.createElement('link');
  link.rel='stylesheet';link.href='assets/seyveo-2030/music-studio.css?v=20261221-vinyl-1';
  root.append(link);
  wave.setAttribute('viewBox','0 0 480 270');
  wave.setAttribute('preserveAspectRatio','xMidYMid meet');
  wave.innerHTML=studioWave();
  const heading=document.createElement('h2');
  heading.innerHTML=icon('radio')+'Объёмный звук';
  modes.before(heading);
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
