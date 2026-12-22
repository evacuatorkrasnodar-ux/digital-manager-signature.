/* A karaoke view of the existing seek control, not a second audio player. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),seek=d.getElementById('sayviMusicSeek');
 if(!page||!seek)return;
 const audio=d.getElementById('sayviMusicAudio'),tools=page.querySelector('.sv-now-tools');
 let originalOrder=[];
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
    originalOrder=tools?Array.from(tools.children):[];
    for(const id of ['svNowQueue','svNowOutput','svMusicRecognizeQuick','svNowKaraoke']){
     const button=d.getElementById(id);if(button?.parentElement===tools)tools.append(button);
    }
   }else{
    if(wave.contains(seek))wave.replaceWith(seek);
    if(tools)originalOrder.forEach(button=>tools.append(button));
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
