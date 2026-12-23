/* A karaoke view of the existing seek control, not a second audio player. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),seek=d.getElementById('sayviMusicSeek');
 if(!page||!seek)return;
 const get=id=>d.getElementById(id);
 const audio=get('sayviMusicAudio'),header=page.querySelector('.sv-music-head');
 const menu=get('svNowMenu'),lyricTools=get('svInlineKaraokeTools'),lyricToolsHome=lyricTools?.parentElement;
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
 // The original lyric settings button moves into the top bar. Preserve
 // its native click handler and aria-expanded state; no extra popover.
 if(lyricTools)lyricTools.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 19 8 5l5 14M5 14h6m3 5 3.5-9 3.5 9m-6-3h5"/></svg>';
 const wave=d.createElement('div');wave.id='svKaraokeWave';
 const svg='<svg aria-hidden="true" focusable="false" viewBox="0 0 240 24" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke"/></svg>';
 wave.innerHTML=svg+svg;
 let active=false;
 const update=()=>{
  if(!active)return;
  wave.style.setProperty('--karaoke-progress',(Number(seek.value)/10)+'%');
  const music=window.SEYVEO_MUSIC,position=music?.playbackPosition?.();
  window.SEYVEO_HOME_MUSIC_WHEEL?.syncWave?.(wave,music?.rhythmFile?.(),position?.duration||0);
 };
 const sync=()=>{
  const visible=page.dataset.musicView==='player'&&page.classList.contains('sv-karaoke-active');
  if(visible!==active){
   active=visible;
   if(active){
    seek.before(wave);wave.append(seek);
    if(menu&&!menu.hidden)get('svNowMenuClose')?.click();
    header?.append(title);
    if(lyricTools)header?.append(lyricTools);
   }else{
    if(wave.contains(seek))wave.replaceWith(seek);
    if(lyricTools&&header?.contains(lyricTools))lyricToolsHome?.append(lyricTools);
    title.remove();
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
 sync();
})();
