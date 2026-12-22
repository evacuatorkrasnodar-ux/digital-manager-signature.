/* A karaoke view of the existing seek control, not a second audio player. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),seek=d.getElementById('sayviMusicSeek');
 if(!page||!seek)return;
 const get=id=>d.getElementById(id);
 const audio=get('sayviMusicAudio'),header=page.querySelector('.sv-music-head'),track=page.querySelector('.sv-music-track-bar');
 const more=get('svNowMore'),menu=get('svNowMenu'),lyricTools=get('svInlineKaraokeTools');
 const title=d.createElement('span');title.id='svKaraokeHeaderTitle';title.textContent='КАРАОКЕ';
 // Keep the lyric engine's status intact, but show draft quality only in settings.
 const lyricLabel=get('svInlineKaraokeLabel'),quality=d.createElement('p');
 quality.id='svKaraokeTextQuality';quality.textContent='Черновой текст. Возможны ошибки.';quality.hidden=true;
 get('svInlineKaraokeSettings')?.insertBefore(quality,get('svInlineKaraokeOptions'));
 let draft=false;
 const readQuality=value=>{
  if(value==='ТЕКСТ · ЧЕРНОВИК')draft=true;
  else if(value==='ТЕКСТ ПЕСНИ')draft=false;
 };
 if(lyricLabel)new MutationObserver(records=>{
  // A timed gap may follow render in the same frame; keep the draft flag.
  for(const record of records)for(const node of record.removedNodes)readQuality(node.textContent);
  readQuality(lyricLabel.textContent);
  quality.hidden=!draft;
 }).observe(lyricLabel,{childList:true});
 const menuRows=d.createElement('div');menuRows.id='svKaraokeMenuRows';
 const menuAction=(label,path,action)=>{
  const button=d.createElement('button');button.type='button';button.className='sv-now-menu-row';
  button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg><span></span>';
  button.querySelector('span').textContent=label;
  button.addEventListener('click',()=>{if(!menu.hidden)more.click();action()});
  menuRows.append(button);return button;
 };
 const lyricSettings=menuAction('Настройки текста','<path d="M4 5h16M8 5v14M16 5v14M5 19h6m2 0h6"/>',()=>lyricTools?.click());
 const queue=menuAction('Очередь','<path d="M7 5h14M7 12h14M7 19h14M3 5h.2M3 12h.2M3 19h.2"/>',()=>{
  // Switch detail before closing lyrics, so the detail observer does not
  // interpret the new queue as a request to return to the Ocean screen.
  if(page.dataset.sharedPlayerDetail==='lyrics')page.dataset.sharedPlayerDetail='queue';
  window.SEYVEO_MUSIC?.openQueue?.();
 });
 const output=menuAction('Выход звука','<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3M7 17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1"/><path d="m12 13-7 8h14Z"/>',()=>window.SEYVEO_AUDIO_OUTPUT?.open?.({opener:more,title:'Sound Connect'}));
 const wave=d.createElement('div');wave.id='svKaraokeWave';
 const svg='<svg aria-hidden="true" focusable="false" viewBox="0 0 240 24" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke"/></svg>';
 wave.innerHTML=svg+svg;
 let active=false;
 const update=()=>{
  if(!active)return;
  wave.style.setProperty('--karaoke-progress',(Number(seek.value)/10)+'%');
  const music=window.SEYVEO_MUSIC,position=music?.playbackPosition?.();
  window.SEYVEO_HOME_MUSIC_WHEEL?.syncWave?.(wave,music?.rhythmFile?.(),position?.duration||0);
  lyricSettings.disabled=!!lyricTools?.disabled||!lyricTools;
  queue.disabled=!music?.state?.().loaded;
  output.disabled=typeof window.SEYVEO_AUDIO_OUTPUT?.open!=='function';
 };
 const sync=()=>{
  const visible=page.dataset.musicView==='player'&&page.classList.contains('sv-karaoke-active');
  if(visible!==active){
   active=visible;
   if(active){
    seek.before(wave);wave.append(seek);
    header?.append(title,more);
    menu?.insertBefore(menuRows,get('svNowSongActions'));
   }else{
    if(wave.contains(seek))wave.replaceWith(seek);
    if(header?.contains(more))track?.append(more);
    title.remove();menuRows.remove();
   }
  }
  update();
 };
 for(const name of ['input','change'])seek.addEventListener(name,update);
 for(const name of ['timeupdate','durationchange','loadedmetadata','seeked'])audio?.addEventListener(name,update);
 for(const name of ['seyveo:music-state','seyveo:wave-ready','seyveo:connect-state'])d.addEventListener(name,update);
 for(const name of ['seyveo:music-player-mode','seyveo:music-view'])d.addEventListener(name,sync);
 new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['class','data-music-view']});
 new MutationObserver(update).observe(seek,{attributes:true,attributeFilter:['style','disabled']});
 if(lyricTools)new MutationObserver(update).observe(lyricTools,{attributes:true,attributeFilter:['disabled']});
 sync();
})();
