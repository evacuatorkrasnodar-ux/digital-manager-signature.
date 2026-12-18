/* SEYVEO Music — standalone appearance preferences. No screensaver or idle controller. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id);
 const KEY='seyveo-music-appearance-v2',oldKey='seyveo-music-appearance-v1',legacyKey='seyveo-ambient-v1';
 const themes=['system','ambient','light','dark'];
 const root=document.documentElement;
 let prefs={theme:'system'};
 try{
  const saved=localStorage.getItem(KEY);
  if(themes.includes(saved))prefs.theme=saved;
  else {
   const legacy=JSON.parse(localStorage.getItem(legacyKey)||'null');
   const previous=localStorage.getItem(oldKey)||legacy?.theme;
   if(previous==='light'||previous==='dark')prefs.theme=previous;
  }
  localStorage.setItem(KEY,prefs.theme);
  localStorage.removeItem(legacyKey);
 }catch{}
 function save(){try{localStorage.setItem(KEY,prefs.theme)}catch{}}
 function init(){
  const musicPage=$('sayviMusicPage'),wakeRow=document.querySelector('#svNowMenu .sv-now-wake-row');
  if(!musicPage||$('svAmbientOpen'))return;
  const style=document.createElement('style');style.textContent=`
 /* One compact contextual row; settings occupy the same surface, not extra height. */
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page]:not([data-ambient-page="main"]) > :not(#svAmbientSettings){display:none!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings[hidden]{display:none!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage #svNowMenu:not([hidden]){bottom:max(24px,env(safe-area-inset-bottom,0px))!important;max-height:calc(100dvh - max(24px,env(safe-area-inset-bottom,0px)) - max(12px,env(safe-area-inset-top,0px)))!important;overflow-y:auto!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage.sv-queue-inline #svNowMenu:not([hidden]){bottom:auto!important;top:12px!important;max-height:calc(100dvh - 36px)!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientOpen{display:flex!important;align-items:center;gap:8px;min-height:40px;width:100%;padding:2px 8px!important;box-sizing:border-box;border:0!important;background:transparent!important;box-shadow:none!important;color:inherit!important;text-align:left;font:400 12px/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;flex-shrink:0}
 #svAmbientOpen>svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}
 #svAmbientOpen>span{flex:1}
 #svAmbientOpen>small{font-size:10px;color:#aabfbd}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings{display:block;color:inherit;font:400 12px/1.35 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;padding:4px;box-sizing:border-box;flex-shrink:0}
 html:root body #sayviMusicPage #svAmbientSettings button{font:inherit!important;color:inherit!important;background:transparent!important;border:0!important;box-shadow:none!important;transform:none!important;margin:0!important;min-height:40px;box-sizing:border-box;padding:6px!important}
 #svAmbientSettings button::before,#svAmbientSettings button::after{content:none!important;display:none!important}
 #svAmbientSettings .sv-ambient-head{display:grid;place-items:center;min-height:36px;text-align:center}
 #svAmbientSettings .sv-ambient-head strong{font-size:13px!important;font-weight:600;color:#f4f7f6!important}
 #svAmbientSettings .sv-appearance-choice{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:48px!important}
 #svAmbientSettings .sv-appearance-choice>span:nth-child(2){flex:1}
 #svAmbientSettings .sv-appearance-choice[aria-pressed=true]{color:#a6e2d9!important}
 #svAmbientSettings .sv-appearance-check{width:16px;text-align:center;color:#a6e2d9;font-size:16px}
 #svAmbientSettings .sv-appearance-preview{width:34px;height:26px;border-radius:6px;border:1px solid rgba(195,218,216,.45);box-sizing:border-box;flex:none}
 #svAmbientSettings [data-appearance=system] .sv-appearance-preview{background:linear-gradient(90deg,#fff 50%,#15191b 50%)}
 #svAmbientSettings [data-appearance=ambient] .sv-appearance-preview{background:linear-gradient(145deg,#26394f,#216d68,#504264)}
 #svAmbientSettings [data-appearance=light] .sv-appearance-preview{background:#f6f7f7}
 #svAmbientSettings [data-appearance=dark] .sv-appearance-preview{background:#181c20}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage #svNowMenu[data-ambient-page=settings]:not([hidden]){background:#172326!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;color:#f0f4f3!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings .sv-ambient-done{display:block;width:100%;text-align:center;min-height:36px;color:#d9e7e4!important;font-weight:500!important;border-top:1px solid rgba(195,218,216,.14)!important;border-radius:0!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light]{background:#f4f6f6!important;background-image:none!important;color:#243b3d!important;--sv-now-secondary:#52696b;--sv-range-empty:rgba(38,63,65,.2);--sv-range-filled:#216d68}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=dark]{background:#15191b!important;background-image:none!important;color:#eef3f3!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player]:is([data-player-appearance=light],[data-player-appearance=dark]) > :is(.sv-now-ambient,.sv-now-backdrop){display:none!important;animation:none!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] :is(#sayviMusicTrack,#sayviMusicArtist,.sv-music-times,#sayviMusicElapsed,#sayviMusicDuration,#svNowMixing,#svNowVolumeRow,.sv-now-tools>button,.sv-music-head button,.sv-music-controls button,.sv-music-track-bar button){color:#314e50!important;opacity:1!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #sayviMusicSeek{--sv-range-empty:rgba(38,63,65,.22)!important;--sv-range-filled:#216d68!important}
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] .sv-player-close-handle{background:#738786!important}

 /* Light appearance: queue owns its own palette, including selected controls. */
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light]{--sv-now-secondary:#52696b!important;--secondary:#52696b!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]){--sv-collection-ink:#243b3d!important;--sv-collection-muted:#52696b!important;color:var(--sv-collection-ink)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) :is(.sv-music-row-title,.sv-queue-section-head>strong,.sv-queue-section-action,.sv-queue-footer-action,.sv-queue-current-more,.sv-queue-current-star,.sv-queue-mode){color:var(--sv-collection-ink)!important;-webkit-text-fill-color:currentColor!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) :is(.sv-collection-copy small,.sv-queue-handle,.sv-queue-empty){color:var(--sv-collection-muted)!important;-webkit-text-fill-color:currentColor!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-mode:not([hidden]){background:rgba(38,63,65,.09)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-mode[aria-pressed=true]{background:#216d68!important;color:#fff!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-queue-current-star[aria-pressed=true],html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] > .sv-music-track-bar > #sayviMusicFavorite[aria-pressed=true]{color:#216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) > .sv-collection-head > .sv-queue-grabber > span{background:#738786!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) #svNowQueue[aria-pressed=true]{background:#216d68!important;color:#fff!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #svNowKaraoke[aria-pressed=true]{color:#216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light] #svNowVolume .sv-volume-track{background:linear-gradient(to right,#216d68 0%,#216d68 var(--sv-volume-progress,100%),#c6cfce var(--sv-volume-progress,100%),#c6cfce 100%)!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-music-track-row.sv-queue-target{box-shadow:inset 0 -2px 0 #216d68!important}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view=player][data-player-appearance=light].sv-queue-inline:not(.sv-music-radio-player):not(.sv-karaoke-active):not(.sv-music-lyrics-mode) > #sayviMusicCollection#sayviMusicCollection[data-collection-mode=tracks]:not([hidden]) .sv-music-track-row.sv-queue-target.sv-queue-target-before{box-shadow:inset 0 2px 0 #216d68!important}
 /* SEYVEO Sound Lab player runners — full player only. Existing input handlers untouched. */
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek{--sv-lab-player-fill:var(--music-progress,0%);}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #svNowVolume#svNowVolume{--sv-lab-player-fill:var(--sv-volume-progress,100%);}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek::-webkit-slider-runnable-track,
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #svNowVolume#svNowVolume .sv-volume-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(231,239,237,.32) 0%,rgba(137,174,169,.18) 16%,transparent 40%,transparent 66%,rgba(8,28,26,.24) 100%),linear-gradient(90deg,#103a37 0%,#195a56 20%,#216d68 52%,#387e77 77%,#195a56 100%),linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;background-size:var(--sv-lab-player-fill) 100%,var(--sv-lab-player-fill) 100%,100% 100%!important;background-position:left center!important;background-repeat:no-repeat!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek::-webkit-slider-thumb{-webkit-appearance:none!important;appearance:none!important;margin-top:-6px!important;width:18px!important;height:18px!important;box-sizing:border-box!important;border:1px solid #969da5!important;border-radius:50%!important;background:url("assets/seyveo-chrome-slider-thumb.webp") center/100% 100% no-repeat!important;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 2px 3px rgba(20,37,49,.46),0 3px 5px rgba(32,43,53,.20)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek::-moz-range-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek::-moz-range-progress{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,#387e77,#216d68,#195a56)!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #sayviMusicSeek#sayviMusicSeek::-moz-range-thumb{width:18px!important;height:18px!important;box-sizing:border-box!important;border:1px solid #969da5!important;border-radius:50%!important;background:url("assets/seyveo-chrome-slider-thumb.webp") center/100% 100% no-repeat!important;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 2px 3px rgba(20,37,49,.46),0 3px 5px rgba(32,43,53,.20)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #svNowVolume#svNowVolume::after{content:""!important;display:block!important;position:absolute!important;top:50%!important;left:clamp(9px,var(--sv-lab-player-fill),calc(100% - 9px))!important;transform:translate(-50%,-50%)!important;pointer-events:none!important;margin:0!important;padding:0!important;width:18px!important;height:18px!important;box-sizing:border-box!important;border:1px solid #969da5!important;border-radius:50%!important;background:url("assets/seyveo-chrome-slider-thumb.webp") center/100% 100% no-repeat!important;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 2px 3px rgba(20,37,49,.46),0 3px 5px rgba(32,43,53,.20)!important;}
 html:root.sv-music-screen.sv-music-player-open body #sayviMusicPage#sayviMusicPage#sayviMusicPage[data-music-view="player"] #svNowVolume#svNowVolume[aria-disabled="true"]::after{opacity:.55!important;}

`;
  document.head.append(style);
  const themeLabels={system:'Как в приложении',ambient:'Ambient',light:'Светлая',dark:'Тёмная'};
  function applyTheme(){
   const effective=root.dataset.s30WeatherTheme||
    (prefs.theme==='system'?(root.dataset.theme==='dark'?'dark':'light'):prefs.theme);
   root.dataset.s30PlayerTheme=effective;
   musicPage.dataset.playerAppearance=effective;
  }
  new MutationObserver(applyTheme).observe(root,{attributes:true,attributeFilter:['data-theme','data-s30-weather-theme']});
  applyTheme();
 if(wakeRow){
 const menu=$('svNowMenu'),opener=document.createElement('button'),settings=document.createElement('div');
 opener.type='button';opener.id='svAmbientOpen';opener.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z"/></svg><span>Оформление</span><small></small>';wakeRow.after(opener);
 settings.id='svAmbientSettings';settings.hidden=true;menu.append(settings);
 function syncOpener(){opener.querySelector('small').textContent=themeLabels[prefs.theme]}
 function setPage(next,focus=true){
  menu.dataset.ambientPage=next;settings.hidden=next==='main';syncOpener();
  if(next==='main'){if(focus)opener.focus({preventScroll:true});return}
  settings.innerHTML='<div class="sv-ambient-head"><strong>Оформление</strong></div>'+themes.map(v=>'<button type="button" class="sv-appearance-choice" data-appearance="'+v+'" aria-pressed="'+(prefs.theme===v)+'"><span class="sv-appearance-preview" aria-hidden="true"></span><span>'+themeLabels[v]+'</span><span class="sv-appearance-check" aria-hidden="true">'+(prefs.theme===v?'✓':'')+'</span></button>').join('')+'<button type="button" class="sv-ambient-done" data-ambient-action="back">Готово</button>';
  menu.scrollTop=0;if(focus)settings.querySelector('button[aria-pressed=true]')?.focus({preventScroll:true});
 }
 opener.addEventListener('click',e=>{e.stopPropagation();setPage('settings')});
 settings.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn)return;e.stopPropagation();
 if(btn.dataset.ambientAction==='back'){setPage('main');return}
 if(themes.includes(btn.dataset.appearance)){prefs.theme=btn.dataset.appearance;delete root.dataset.s30WeatherTheme;save();applyTheme();setPage('settings')}
 });
 new MutationObserver(()=>{if(menu.hidden)setPage('main',false)}).observe(menu,{attributes:true,attributeFilter:['hidden']});
 syncOpener();
 }

 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
