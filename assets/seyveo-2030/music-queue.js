/* SEYVEO queue and favorites. Keep the engine's rows, file references and gesture handlers.
   Queue rebuilds are synchronous. Mount once per new current row, before paint. */
(()=>{
 'use strict';
 const panel=document.getElementById('sayviMusicCollection'),audio=document.getElementById('sayviMusicAudio'),page=document.getElementById('sayviMusicPage');
 if(!panel||!audio||document.getElementById('svQueueOptions'))return;
 const player=()=>window.SEYVEO_MUSIC;
 const find=selector=>panel.querySelector(selector);
 const glyph=path=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 const button=label=>{
  const b=document.createElement('button');b.type='button';b.setAttribute('aria-label',label);return b;
 };
 const dialog=document.createElement('dialog');
 dialog.id='svQueueOptions';dialog.setAttribute('aria-label','Действия с очередью');
 document.body.append(dialog);
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
 function options(anchor){
  // Queue-wide commands only; each song owns its existing contextual menu.
  dialog.replaceChildren();
  const action=(text,path,run,source)=>{
   const b=button(text),label=document.createElement('span');
   b.className='vq-option';label.textContent=text;b.innerHTML=glyph(path);b.append(label);
   if(source){
    b.disabled=source.disabled;
    if(source.hasAttribute('aria-pressed'))b.setAttribute('aria-pressed',source.getAttribute('aria-pressed'));
   }
   b.onclick=()=>{dialog.close();run()};
   dialog.append(b);
  };
  const proxy=(selector,text,path)=>{
   const target=find(selector);
   if(target)action(text||target.title||target.getAttribute('aria-label'),path,()=>target.click(),target);
  };
  proxy('.sv-queue-footer-action:not(.sv-queue-history)','Добавить из медиатеки','M12 4v16M4 12h16');
  proxy('.sv-queue-history','Недавно слушали','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2');
  // Playback modes are visible native buttons above the upcoming songs.
  dialog.showModal();
  // Anchor the compact sheet to the header ellipsis and keep it within
  // the viewport, including short landscape screens.
  const rect=anchor?.getBoundingClientRect?.(),box=dialog.getBoundingClientRect?.();
  if(rect&&box){
   const vw=document.documentElement.clientWidth,vh=document.documentElement.clientHeight;
   const right=Math.max(12,Math.min(vw-box.width-12,vw-rect.right));
   const top=Math.max(12,Math.min(rect.bottom+5,vh-box.height-12));
   dialog.style.setProperty('--vq-menu-right',right+'px');
   dialog.style.setProperty('--vq-menu-top',top+'px');
  }
 }
 const fmt=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');
 let current=null,slider=null,preview=null,transport=null,inlineWave=null,inlineWaveFile=null,inlineWaveKey='';
 function paintTransport(){
  if(!transport||panel.hidden||document.hidden)return;
  const playing=!!player()?.state?.()?.playing;
  if(current&&current.dataset.vqPlaying!==String(playing))current.dataset.vqPlaying=String(playing);
  const mode=playing?'pause':'play';
  if(transport.dataset.mode===mode)return;
  transport.dataset.mode=mode;
  transport.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');
  transport.innerHTML='<span class="vq-transport-disc"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+(playing?'M7.5 5.5h3.5v13H7.5zm6.5 0h3.5v13H14z':'M8 5.5v13L19 12z')+'"/></svg></span>';
 }
 function mountRecord(row){
  const track=row.querySelector('.sv-music-track-row'),art=track?.querySelector('.sv-collection-art');
  if(!art||track.querySelector('.vq-record'))return;
  const record=document.createElement('span');record.className='vq-record';record.setAttribute('aria-hidden','true');
  art.before(record);
 }
 function mountTransport(row){
  // Separate button beside the native row: no nesting or track restart.
  transport=row.querySelector('.vq-transport');
  if(!transport){
   transport=button('Воспроизвести');transport.className='vq-transport';
   transport.addEventListener('click',e=>{e.stopPropagation();player()?.studioToggle?.();paintTransport()});
   row.append(transport);
  }
  paintTransport();
 }
 function clearInlineWave(){
  if(!inlineWave)return;
  inlineWave.remove();inlineWave=null;inlineWaveFile=null;inlineWaveKey='';
  const seek=document.getElementById('sayviMusicSeek');
  seek?.removeAttribute('data-vqi-wave');seek?.style.removeProperty('--vqi-wave-image');
 }
 function paintInlineWave(){
  if(homeHost||panel.dataset.vqi!=='inline'||!page)return;
  const seek=document.getElementById('sayviMusicSeek'),wheel=window.SEYVEO_HOME_MUSIC_WHEEL;
  const p=player(),file=p?.rhythmFile?.(),clock=p?.playbackPosition?.();
  if(!seek||!wheel?.syncWave||!file||!(clock?.duration>0)){clearInlineWave();return}
  if(!inlineWave){
   inlineWave=document.createElement('span');inlineWave.hidden=true;
   inlineWave.innerHTML='<svg viewBox="0 0 240 24"><path/></svg>';
   page.append(inlineWave);
  }
  if(inlineWaveFile!==file){inlineWaveFile=file;inlineWaveKey='';delete inlineWave.dataset.waveReady;seek.removeAttribute('data-vqi-wave');seek.style.removeProperty('--vqi-wave-image')}
  // Reuse the actual decoded waveform cache, not a synthetic equalizer.
  // The original native range input retains all of its seeking handlers.
  wheel.syncWave(inlineWave,file,clock.duration,'regular');
  const path=inlineWave.dataset.waveReady==='true'?inlineWave.querySelector('path')?.getAttribute('d'):null;
  if(!path){seek.removeAttribute('data-vqi-wave');return}
  const progress=Math.max(0,Math.min(1,clock.position/clock.duration));
  const width=Math.round(progress*240),light=page.dataset.playerAppearance==='light';
  const key=path+'|'+width+'|'+light;
  if(inlineWaveKey===key)return;inlineWaveKey=key;
  const full=light?'#075e49':'#eafbf8',rest=light?'#79aa9c':'#59817f';
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 24" preserveAspectRatio="none"><defs><clipPath id="p"><rect width="'+width+'" height="24"/></clipPath></defs><path d="'+path+'" stroke="'+rest+'" stroke-width="1.25" fill="none" stroke-linecap="round"/><path d="'+path+'" stroke="'+full+'" stroke-width="1.5" fill="none" stroke-linecap="round" clip-path="url(#p)"/></svg>';
  seek.style.setProperty('--vqi-wave-image','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  seek.setAttribute('data-vqi-wave','true');
 }
 function paint(){
  paintInlineWave();
  paintTransport();
  if(!slider||panel.hidden||document.hidden)return;
  const {position,duration}=player()?.playbackPosition?.()||{};
  const total=Number.isFinite(duration)&&duration>0?duration:0;
  const time=preview===null?Math.min(total,Math.max(0,Number(position)||0)):preview*total;
  const progress=total?time/total:0;
  const {elapsed,remain,input,mixing}=slider;
  const nativeMix=document.getElementById('svNowMixing'),source=player()?.state?.()?.source;
  if(mixing)mixing.hidden=!(nativeMix&&!nativeMix.hidden&&source!=='radio'&&source!=='remote-pc');
  input.disabled=!total;
  if(preview===null)input.value=String(Math.round(progress*1000));
  input.style.setProperty('--vq-filled',(progress*100)+'%');
  const a=fmt(time),b='−'+fmt(total-time);
  if(elapsed.textContent!==a)elapsed.textContent=a;
  if(remain.textContent!==b)remain.textContent=b;
  input.setAttribute('aria-valuetext',a+' из '+fmt(total));
 }
 function seekbar(){
  const line=document.createElement('div'),elapsed=document.createElement('span');
  const remain=document.createElement('span'),input=document.createElement('input'),mixing=document.createElement('span');
  mixing.className='vq-mixing';mixing.hidden=true;mixing.textContent='Mixing';mixing.setAttribute('role','status');
  line.className='vq-seek';input.type='range';input.min='0';input.max='1000';input.step='1';
  input.setAttribute('aria-label','Перемотка текущей песни');
  slider={elapsed,remain,input,mixing};preview=null;
  input.addEventListener('input',()=>{preview=Number(input.value)/1000;paint()});
  input.addEventListener('change',()=>{
   if(slider?.input!==input||input.disabled)return;
   preview=null;player()?.studioSeek?.(Number(input.value)/1000);paint();
  });
  const cancel=()=>{preview=null;paint()};
  input.addEventListener('pointercancel',cancel);input.addEventListener('blur',cancel);
  line.append(elapsed,input,remain,mixing);paint();return line;
 }
 // Native thumbnails replace .sv-track-fallback asynchronously. The CSS
 // only supplies a scene while that class is present, never over a real cover.
 const gallery=window.SEYVEO_MUSIC_GALLERY;
 const landscapes=gallery?.prints||['lake','moon','coast','peaks','aurora','forest','city','dunes','ocean'];
 const assigned=new WeakMap();
 let next=0;
 function pictures(){
  const order=player()?.studioQueue?.()||[];
  const front=document.querySelector('#svVinyl .vin-front .vin-print[data-current]')?.dataset.print;
  let previous='';
  for(const row of panel.querySelectorAll('[data-queue-index]')){
   const file=order[Number(row.dataset.queueIndex)];
   const art=row.querySelector('.sv-collection-art');
   if(!art)continue;
   const active=row.getAttribute('aria-current')==='true';
   let print=gallery?window.SEYVEO_MUSIC_SLEEVES?.artFor?.(file)||gallery.at(Number(row.dataset.queueIndex)):active&&landscapes.includes(front)?front:assigned.get(file);
   if(!print||print===previous)print=landscapes[next++%landscapes.length];
   if(print===previous)print=landscapes[next++%landscapes.length];
   if(file&&typeof file==='object')assigned.set(file,print);
   art.dataset.vqPrint=previous=print;gallery?.apply(art,print);
  }
 }
 // The native picker creates rows without a gallery key. Assign the
 // same stable library artwork as other music views, including after
 // searches and category changes; embedded covers always take priority.
 function paintPickerArtwork(results){
  const library=player()?.recognitionLibrary?.()||[],key=(title,artist)=>String(title||'').trim()+'\u001f'+String(artist||'').trim();
  const byTrack=new Map();
  for(const [i,t] of library.entries()){
   const k=key(t.title,t.artist);if(!byTrack.has(k))byTrack.set(k,i);
  }
  const prints=window.SEYVEO_MUSIC_GALLERY,scenes=prints?.prints||landscapes;
  let previous='';
  for(const [i,row] of Array.from(results.querySelectorAll('.sv-queue-picker-row')).entries()){
   const art=row.querySelector('.sv-collection-art');
   if(!art||!art.classList.contains('sv-track-fallback')){previous='';continue}
   const title=row.querySelector('strong')?.textContent,artist=(row.querySelector('small')?.textContent||'').replace(/ · (?:В очереди|В конец очереди|Текущий трек)$/,'');
   const ordinal=byTrack.get(key(title,artist))??i;
   let name=prints?.at(ordinal)||scenes[ordinal%scenes.length];
   if(name===previous)name=prints?.at(ordinal+1)||scenes[(ordinal+1)%scenes.length];
   art.dataset.vqPrint=previous=name;prints?.apply(art,name);
  }
 }
 function mountPickerArtwork(picker){
  if(picker.dataset.svSharedLibraryPicker==='1')return;
  const results=picker.querySelector('.sv-queue-picker-results');if(!results)return;
  paintPickerArtwork(results);
  watchList=new MutationObserver(()=>paintPickerArtwork(results));
  // Native search/group rendering replaces only direct result children.
  watchList.observe(results,{childList:true});
 }
 let searching=false,query='',watchList=null;
 const normalize=value=>value.toLocaleLowerCase('ru-RU').normalize('NFC').replace(/ё/g,'е').trim();
 function mountFavorites(list,head){
  const rows=Array.from(list.children).filter(el=>el.querySelector('.sv-music-favorites-row')||el.querySelector('.sv-music-library-track'));
  if(!rows.length){
   searching=false;query='';
   const note=list.querySelector('.sv-music-favorites-note');
   if(note&&!note.querySelector('button')){
    const browse=button('Открыть медиатеку');
    browse.textContent='Открыть медиатеку';
    browse.onclick=()=>window.SEYVEO_MUSIC_DOCK?.openLibrary();
    note.innerHTML=glyph('M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z');
    const text=document.createElement('span');
    text.textContent='Нажми на звёздочку рядом с песней, чтобы сохранить её здесь.';
    note.append(text,browse);
   }
   return;
  }
  const label=row=>{
   const title=row.querySelector('strong')?.textContent;
   return title?title+' '+(row.querySelector('small')?.textContent||''):row.querySelector('.sv-music-library-track')?.textContent||'';
  };
  for(const [coverIndex,entry] of rows.entries()){
   let art=entry.querySelector('.sv-collection-art');
   if(!art){
    // Connect's remote buttons already select the correct device track.
    const remote=entry.querySelector('.sv-music-library-track');
    if(!remote)continue;
    art=document.createElement('span');art.className='sv-collection-art sv-track-fallback';
    art.setAttribute('aria-hidden','true');remote.before(art);
   }
   let hash=2166136261;
   for(const c of label(entry))hash=Math.imul(hash^c.charCodeAt(0),16777619);
   const print=gallery?gallery.at(coverIndex):landscapes[(hash>>>0)%landscapes.length];
   art.dataset.vqPrint=print;gallery?.apply(art,print);
  }
  if(head.querySelector('.vf-search'))return;
  const toggle=button('Поиск в избранном'),box=document.createElement('div');
  const input=document.createElement('input'),empty=document.createElement('span');
  toggle.className='vf-search';toggle.innerHTML=glyph('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6');
  box.className='vf-filter';box.id='svFavoritesFilter';toggle.setAttribute('aria-controls',box.id);
  input.type='search';input.autocomplete='off';input.placeholder='Песня или исполнитель';
  input.setAttribute('aria-label','Песня или исполнитель');input.value=query;
  empty.setAttribute('role','status');empty.textContent='Ничего не найдено';
  box.append(input,empty);head.append(toggle);head.after(box);
  function filter(){
   const parts=normalize(query).split(/\s+/);
   let count=0;
   for(const entry of rows){
    const key=normalize(label(entry));
    entry.hidden=!parts.every(part=>key.includes(part));
    if(!entry.hidden)count++;
   }
   empty.hidden=count>0;
  }
  function display(open,focus){
   searching=open;box.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
   toggle.setAttribute('aria-label',open?'Закрыть поиск':'Поиск в избранном');
   if(!open)input.value=query='';
   filter();
   if(focus)(open?input:toggle).focus({preventScroll:true});
  }
  toggle.onclick=()=>display(!searching,true);
  input.addEventListener('input',()=>{query=input.value;list.scrollTop=0;filter()});
  input.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();display(false,true)}
  });
  display(searching,false);
  // Metadata may arrive after the initial filename was rendered.
  watchList=new MutationObserver(()=>{if(searching)filter()});
  watchList.observe(list,{subtree:true,childList:true,characterData:true});
 }
 // The Signature player lives on Home, not on the old Music detail page.
 // Move the real collection element, with its native event handlers, into
 // the artwork slot only while the player queue is expanded.
 let homeHost=null,homeNext=null,homePicker=false,homeInert=null;
 // Only the queue itself belongs in the artwork slot. The picker is a
 // separate fullscreen destination. A transformed/clipped artwork host
 // otherwise redefines position:fixed and exposes the old transport below.
 function placeHomePicker(active){
  if(active===homePicker)return;
  homePicker=active;
  document.documentElement.classList.toggle('sv-home-queue-picker',active);
  if(active){
   const home=homeHost?.closest?.('#homePage');
   if(home){homeInert={node:home,was:home.inert};home.inert=true}
   document.body.append(panel);
  }else{
   if(homeInert){homeInert.node.inert=homeInert.was;homeInert=null}
   if(homeHost&&panel.parentNode!==homeHost)homeHost.append(panel);
  }
 }
 function restoreHome(){
  if(!homeHost)return;
  placeHomePicker(false);
  const host=homeHost;homeHost=null;host.removeAttribute('data-home-queue');
  host.querySelector('[data-mw="queue"]')?.setAttribute('aria-pressed','false');
  page.insertBefore(panel,homeNext?.parentNode===page?homeNext:null);
  homeNext=null;delete panel.dataset.vqi;delete panel.dataset.vq;current=null;
 }
 function closeHome(){
  if(!homeHost)return false;
  player()?.closePanels?.();restoreHome();return true;
 }
 function toggleHome(host){
  if(homeHost)return closeHome();
  if(!host||!page||!player()?.openQueue)return false;
  homeNext=panel.nextSibling;homeHost=host;host.setAttribute('data-home-queue','');
  host.append(panel);
  if(!player().openQueue()||panel.hidden){restoreHome();return false}
  host.querySelector('[data-mw="queue"]')?.setAttribute('aria-pressed','true');
  update();return true;
 }
 window.SEYVEO_QUEUE_EMBED=Object.freeze({toggle:toggleHome,close:closeHome,active:()=>!!homeHost});
 function update(){
  if(homeHost&&(panel.hidden||panel.dataset.collectionMode!=='tracks'))restoreHome();
  const home=!!homeHost;
  const favorites=!panel.hidden&&panel.dataset.collectionMode==='favorites';
  const picker=!panel.hidden&&panel.dataset.collectionMode==='tracks'&&find('.sv-queue-picker-panel');
  placeHomePicker(!!(home&&picker));
  const row=picker||(favorites?find('.sv-collection-list'):!panel.hidden&&panel.dataset.collectionMode==='tracks'&&find('.sv-queue-current-row'));
  const inline=!!(row&&!picker&&!favorites&&(home||(page?.dataset.musicView==='player'&&page.classList.contains('sv-queue-inline'))));
  if(row&&row===current&&inline===(panel.dataset.vqi==='inline'))return;
  watchList?.disconnect();watchList=null;
  if(!favorites){searching=false;query=''}
  if(dialog.open)dialog.close();
  current=slider=preview=transport=null;
  delete panel.dataset.vqi;clearInlineWave();
  // The native picker replaces the queue rows. It is still a full-screen
  // queue destination, not a reason to fall back to the legacy bottom sheet.
  if(picker){
   current=picker;panel.dataset.vq='picker';
   picker.setAttribute('aria-label','Добавить в очередь');
   const title=picker.querySelector('h3');if(title)title.textContent='Добавить в очередь';
   const cancel=picker.querySelector('.sv-queue-picker-action');
   if(cancel){
    cancel.innerHTML=glyph('M15.5 4 L7.5 12 L15.5 20');
    cancel.title='Назад в очередь';cancel.setAttribute('aria-label','Назад в очередь');
    if(homePicker)cancel.focus({preventScroll:true});
   }
   mountPickerArtwork(picker);
   return;
  }
  // A connected PC queue has no local current row or mode clones.
  if(home&&!row&&find('.sv-collection-list')){delete panel.dataset.vq;panel.dataset.vqi='inline';return}
  const head=row&&find('.sv-collection-head'),back=head&&head.querySelector('.sv-music-panel-close');
  if(favorites&&row&&back){
   current=row;panel.dataset.vq='favorites';
   back.innerHTML=glyph('M15.5 4 L7.5 12 L15.5 20');back.title='Назад';back.setAttribute('aria-label','Назад');
   mountFavorites(row,head);return;
  }
  const mix=row&&find('.sv-queue-mix');
  if(!row||!back||!mix){delete panel.dataset.vq;return}
  current=row;
  if(inline){delete panel.dataset.vq;panel.dataset.vqi='inline'}else panel.dataset.vq='page';
  mix.setAttribute('aria-label','Adaptive Mix');
  // The linked loops are the original podcast link glyph, repurposed as
  // the brand's seamless transition mark. Only presentation changes.
  const mixGlyph='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 13.5 4-4M8.5 15l-1.6 1.6a3.5 3.5 0 0 1-5-5L6 7.5a3.5 3.5 0 0 1 5 0M15.5 9l1.6-1.6a3.5 3.5 0 0 1 5 5L18 16.5a3.5 3.5 0 0 1-5 0" transform="rotate(-8 12 12)"/></svg>';
  const mixIcon=mix.querySelector('svg');
  if(mixIcon)mixIcon.outerHTML=mixGlyph;
  else mix.innerHTML=mix.innerHTML.replace(/<svg[\s\S]*?<\/svg>/,mixGlyph);
  const mixLabel=mix.querySelector('span');
  if(mixLabel)mixLabel.textContent='Adaptive Mix';
  else mix.innerHTML=mix.innerHTML.replace('<span>Автомикс</span>','<span>Adaptive Mix</span>');
  if(inline){
   // In the full player the native transport and seek stay visible below
   // the queue. Do not mount a second Play button, seek bar or big record.
   // Reuse the native close action as the standard back arrow, not the old sheet handle.
   back.classList.remove('sv-queue-grabber');back.innerHTML=glyph('M15.5 4 L7.5 12 L15.5 20');
   back.title='Назад к плееру';back.setAttribute('aria-label','Назад к плееру');
   row.querySelector('.vq-transport')?.remove();row.querySelector('.vq-record')?.remove();
   find('.vq-seek')?.remove();head.querySelector('.vq-more')?.remove();
   mix.querySelector('i')?.remove();
   for(const handle of panel.querySelectorAll('.sv-queue-handle svg path'))handle.setAttribute('d','M4 9h16M4 15h16');
   for(const remove of find('.sv-collection-list')?.querySelectorAll('.sv-queue-swipe-delete')||[])remove.textContent='Убрать';
   pictures();if(!home)paintInlineWave();return;
  }
  mountRecord(row);mountTransport(row);
  if(!head.querySelector('.vq-more')){
   back.innerHTML=glyph('M15.5 4 L7.5 12 L15.5 20');back.title='Назад';
   const more=button('Действия с очередью');more.className='vq-more';
   more.setAttribute('aria-haspopup','dialog');more.setAttribute('aria-controls',dialog.id);
   more.innerHTML=glyph('M4 12h.01M12 12h.01M20 12h.01');
   more.onclick=()=>options(more);head.append(more);
   const handlePath='M4 9h16M4 15h16';
   for(const handle of panel.querySelectorAll('.sv-queue-handle svg path'))handle.setAttribute('d',handlePath);
  }
  // Removing from the queue is not deleting a file. Keep the existing native action.
  for(const remove of find('.sv-collection-list')?.querySelectorAll('.sv-queue-swipe-delete')||[])remove.textContent='Убрать';
  find('.vq-seek')?.remove();
  row.after(seekbar());pictures();
 }
 new MutationObserver(update).observe(panel,{childList:true,attributes:true,attributeFilter:['hidden','data-collection-mode']});
 for(const type of ['timeupdate','durationchange','loadedmetadata','seeked','emptied','play','playing','pause','ended'])audio.addEventListener(type,paint);
 document.addEventListener('seyveo:music-state',paint);
 document.addEventListener('seyveo:mix-state',paint);
 document.addEventListener('seyveo:wave-ready',paintInlineWave);
 document.addEventListener('seyveo:music-player-mode',update);
 document.addEventListener('seyveo:music-view',update);
 document.addEventListener('visibilitychange',paint);
 update();
})();
