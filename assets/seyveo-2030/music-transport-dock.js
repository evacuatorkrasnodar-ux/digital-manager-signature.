/* Active transport shortcut for Music's shared browse/queue dock and Studio.
   Home and ordinary app pages retain their existing shared-player shortcut. */
(()=>{
 'use strict';
 const d=document,audio=d.getElementById('sayviMusicAudio'),entries=new Map();
 const glyph='<svg class="s30-glyph" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 17.5V6L20 3v12"/><ellipse cx="5.6" cy="17.8" rx="2.7" ry="2.5"/><ellipse cx="17.4" cy="15.3" rx="2.7" ry="2.5"/></svg>';
 function playing(){
  const state=window.SEYVEO_MUSIC?.state?.();
  return !!(state?.playing||(!state&&audio?.currentSrc&&!audio.paused&&!audio.ended&&!audio.error));
 }
 function sync(){
  const pod=!!window.SEYVEO_PODCAST_DOCK?.active(),active=playing()&&!pod;
  for(const [button] of entries){
   if(!button.isConnected){entries.delete(button);continue}
   button.hidden=!active;button.toggleAttribute('data-playing',active);
  }
 }
 function openPlayer(){
  return window.SEYVEO_HOME_MUSIC_WHEEL?.open?.()||window.SEYVEO_MUSIC_DOCK?.openPlayer?.();
 }
 function register(dock,dialog=null){
  if(!dock||dock.querySelector('[data-active-music-player]'))return;
  const button=d.createElement('button');button.type='button';button.hidden=true;
  button.setAttribute('data-active-music-player','');button.setAttribute('aria-label','Открыть музыкальный плеер');button.title='Открыть музыкальный плеер';
  button.innerHTML=glyph;
  button.addEventListener('click',()=>{
   // A modal Studio is above the app. Close it via its native lifecycle,
   // then open the shared player without pausing or starting another track.
   if(dialog?.open){dialog.addEventListener('close',openPlayer,{once:true});dialog.close();return;}
   openPlayer();
  });
  const search=dock.querySelector('[data-vkey=search]');
  dock.insertBefore(button,search||null);entries.set(button,dock);sync();
 }
 register(d.getElementById('svVinylNav'));
 d.addEventListener('seyveo:studio-ready',event=>{
  const root=event.detail,dock=root?.querySelector?.('.vin-studio-dock');
  if(!dock)return;
  register(dock,root.host?.closest('dialog'));
  if(!root.querySelector('[data-active-transport-style]')){
   const style=d.createElement('style');style.setAttribute('data-active-transport-style','');
   style.textContent=`@layer svQuickSilk {
    .vin-studio-dock>[data-active-music-player][hidden]{display:none!important}
    .vin-studio-dock>[data-active-music-player]:not([hidden]){
     position:absolute!important;left:calc(50% + min(calc(16vw - 2px),100px))!important;
     top:calc((100% - env(safe-area-inset-bottom,0px))/2)!important;transform:translate(-50%,-50%)!important;
     display:grid!important;place-items:center!important;width:44px!important;height:44px!important;
     min-width:44px!important;min-height:44px!important;border-radius:50%!important;padding:0!important;
     background:radial-gradient(circle closest-side,#216d68 96%,transparent 100%) center/72% 72% no-repeat!important;
     color:#fff!important;box-shadow:none!important;
    }
    .vin-studio-dock>[data-active-music-player]>svg,.vin-studio-dock>[data-active-music-player]>svg :is(path,ellipse){color:#fff!important;stroke:#fff!important;fill:none!important}
    .vin-studio-dock>[data-active-music-player]>svg{width:24px!important;height:24px!important}
    .vin-studio-dock>[data-vkey=search]{justify-self:end!important}
    .vin-studio-dock>[data-vkey=sections]{justify-self:start!important}
   }`;
   root.append(style);
  }
 });
 for(const type of ['seyveo:music-state','seyveo:podcast-dock','seyveo:music-view','seyveo:mix-state','visibilitychange'])d.addEventListener(type,sync);
 for(const type of ['play','playing','pause','ended','emptied','error'])audio?.addEventListener(type,sync);
 for(const type of ['pageshow','hashchange','seyveo:route-changed'])window.addEventListener(type,sync);
 sync();
})();
