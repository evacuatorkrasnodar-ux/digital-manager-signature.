/* SEYVEO Ambient: automatic idle Home listening, independent player appearance. */
(()=>{
'use strict';
const root=document.documentElement,$=id=>document.getElementById(id);
const KEY='seyveo-ambient-v1',palette={sapphire:'#080f23',emerald:'#041613',amethyst:'#160e23',graphite:'#111316',titanium:'#14191f',onyx:'#000000'};
const colors=Object.keys(palette),themes=['ambient','light','dark'];
let prefs={enabled:true,delay:90,theme:'ambient',motion:true};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p&&themes.includes(p.theme))prefs.theme=p.theme}catch{}
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
function init(){
 const home=$('homePage'),audio=$('sayviMusicAudio'),wakeRow=document.querySelector('#svNowMenu .sv-now-wake-row');if(!home||!audio||$('svAmbientListening'))return;
 const style=document.createElement('style');style.textContent=`
 #svAmbientListening{position:fixed!important;inset:0!important;z-index:2147482000!important;display:grid!important;place-items:center!important;box-sizing:border-box!important;background:var(--sv-ambient-bg,#080f23)!important;color:#a6b3b8!important;opacity:0;visibility:hidden;pointer-events:none!important;transition:opacity .55s ease,background-color 3s ease,visibility .55s!important;overflow:hidden!important;isolation:isolate;touch-action:manipulation;user-select:none}
 #svAmbientListening.is-active{opacity:1;visibility:visible;pointer-events:auto!important}
 #svAmbientListening .sv-ambient-content{display:grid;justify-items:center;gap:14px;width:min(78vw,360px);text-align:center;transform:translate(var(--sv-ambient-x,0px),var(--sv-ambient-y,0px));transition:transform 1s ease}
 #svAmbientListening .sv-ambient-brand{font:500 10px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;letter-spacing:.24em;color:#84969b}
 #svAmbientListening .sv-ambient-orb{width:clamp(100px,31vw,168px);height:auto;aspect-ratio:1;display:grid;place-items:center;position:relative;margin:12px 0}
 #svAmbientListening .sv-ambient-orb canvas,#svAmbientListening .sv-ambient-orb svg{width:100%;height:100%;display:block;position:absolute;inset:0}
 #svAmbientListening .sv-ambient-orb canvas{filter:brightness(.46) saturate(.83);object-fit:contain}
 #svAmbientListening .sv-ambient-orb canvas[hidden],#svAmbientListening .sv-ambient-orb svg[hidden]{display:none!important}
 #svAmbientListening strong{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:500 clamp(17px,4vw,23px)/1.3 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#c1cdce}
 #svAmbientListening small{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:400 12px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#84969b}
 #svAmbientListening .sv-ambient-hint{margin-top:24px;font:400 11px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;color:#84969b}
 #svAmbientListening:focus-visible{outline:2px solid #84969b!important;outline-offset:-4px}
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
 @media(prefers-reduced-motion:reduce){#svAmbientListening,#svAmbientListening .sv-ambient-content{transition:none!important}}
 `;document.head.append(style);
 const overlay=document.createElement('div');overlay.id='svAmbientListening';overlay.setAttribute('role','button');overlay.setAttribute('aria-label','Вернуться к обычному экрану');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;
 overlay.innerHTML='<div class="sv-ambient-content"><span class="sv-ambient-brand">SEYVEO · AMBIENT</span><div class="sv-ambient-orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="#263d40"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94C67 66 32 67 18 47C13 30 30 11 56 7Z" fill="#216d68"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94" fill="none" stroke="#719c92" stroke-width="4" opacity=".65"/></svg><canvas hidden aria-hidden="true"></canvas></div><strong></strong><small></small><span class="sv-ambient-hint">Коснитесь экрана</span></div>';
 document.body.append(overlay);
 const title=overlay.querySelector('strong'),sub=overlay.querySelector('small'),canvas=overlay.querySelector('canvas'),fallback=overlay.querySelector('svg');
 let active=false,armedAt=0,timer=0,grace=0,rotateTimer=0,shiftTimer=0,colorIndex=0,previousFocus=null,motionReady=false,gravity=null,motionSamples=0,activeAt=0;
 const onHome=()=>!home.hidden&&(!location.hash||location.hash==='#home')&&!root.classList.contains('seyveo-conversation')&&!root.classList.contains('sv-global-search-open')&&!document.querySelector('dialog[open]')&&!$('orbCluster')?.hasAttribute('data-home-care')&&!home.querySelector('#svHomeFavorites.is-editing');
 const listening=()=>window.SEYVEO_MUSIC?.state?.()?.playing===true&&!audio.ended&&!audio.error;
 const canRun=()=>!document.hidden&&onHome();
 function updateMeta(){const state=window.SEYVEO_MUSIC?.state?.(),radio=state?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;const t=radio?(station?.name||'Радио'):($('sayviMusicTrack')?.textContent||'Музыка');const a=radio?['Радио',station?.quality].filter(Boolean).join(' · '):($('sayviMusicArtist')?.textContent||'');if(title.textContent!==t)title.textContent=t;if(sub.textContent!==a)sub.textContent=a}
 function paintColor(){const color=prefs.theme==='ambient'?colors[colorIndex%colors.length]:'graphite';overlay.style.setProperty('--sv-ambient-bg',palette[color]||palette.graphite)}
 function capture(){canvas.hidden=true;fallback.hidden=false;const source=$('orb')?.querySelector('canvas[data-seyveo-signature]');if(!source?.width||!source.height||source.width<4)return;try{const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;const ratio=Math.min(1,256/Math.max(source.width,source.height));canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));ctx.drawImage(source,0,0,canvas.width,canvas.height);if(!ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0))return;canvas.hidden=false;fallback.hidden=true}catch{}}
 function notify(){document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active}}))}
 function exit(rearm=true){clearTimeout(timer);timer=0;clearTimeout(grace);grace=0;clearInterval(rotateTimer);clearInterval(shiftTimer);armedAt=0;if(active){active=false;root.classList.remove('sv-listening-ambient');overlay.classList.remove('is-active');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;if(document.activeElement===overlay&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});else if(document.activeElement===overlay)overlay.blur();previousFocus=null;gravity=null;motionSamples=0;notify()}if(rearm)sync()}
 function enter(){timer=0;if(!canRun()||!listening()){armedAt=0;return}if(active)return;active=true;activeAt=performance.now();gravity=null;motionSamples=0;colorIndex=0;capture();updateMeta();paintColor();previousFocus=document.activeElement;overlay.setAttribute('aria-hidden','false');overlay.tabIndex=0;overlay.classList.add('is-active');root.classList.add('sv-listening-ambient');notify();overlay.focus({preventScroll:true});if(prefs.theme==='ambient')rotateTimer=setInterval(()=>{colorIndex++;paintColor()},300000);let step=0;shiftTimer=setInterval(()=>{step++;overlay.style.setProperty('--sv-ambient-x',[-6,6,0][step%3]+'px');overlay.style.setProperty('--sv-ambient-y',[4,-5,0][step%3]+'px')},180000)}
 function sync(){if(!canRun()||!listening()){exit(false);return}clearTimeout(grace);grace=0;if(active){updateMeta();return}if(!armedAt)armedAt=Date.now();if(!timer)timer=setTimeout(enter,Math.max(0,prefs.delay*1000-(Date.now()-armedAt)))}
 function activity(e){if(e&&!e.isTrusted)return;if(active){if(e?.type==='pointerdown'){e.preventDefault();e.stopPropagation()}exit(true)}else if(armedAt){clearTimeout(timer);timer=0;armedAt=0;sync()}}
 overlay.addEventListener('pointerdown',activity);overlay.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(active)exit(true)});
 overlay.addEventListener('keydown',e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();exit(true)}});
 for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,e=>{if(!active&&!overlay.contains(e.target))activity(e)},{capture:true,passive:true});
 document.addEventListener('pointermove',e=>{if(!active&&e.pointerType==='mouse'&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))activity(e)},{passive:true});
 function motion(e){if(!active||!prefs.motion||!motionReady||performance.now()-activeAt<1200)return;const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;const v=[a.x,a.y,a.z],n=Math.hypot(...v);if(n<5||n>16)return;if(!gravity){gravity=v;return}const delta=Math.hypot(...v.map((x,i)=>x-gravity[i]));const dynamic=e.acceleration;const shake=dynamic&&[dynamic.x,dynamic.y,dynamic.z].every(Number.isFinite)?Math.hypot(dynamic.x,dynamic.y,dynamic.z):0;if(delta>3.5||shake>3.5){if(++motionSamples>=2)exit(true)}else motionSamples=0}
 if('DeviceMotionEvent'in window&&typeof window.DeviceMotionEvent.requestPermission!=='function')motionReady=true;
 window.addEventListener('devicemotion',motion,{passive:true});
 const musicPage=$('sayviMusicPage');
 const themeLabels={ambient:'Ambient',light:'Светлая',dark:'Тёмная'};
 function applyTheme(){if(musicPage)musicPage.dataset.playerAppearance=prefs.theme;paintColor()}
 applyTheme();
 let motionAsked=false;
 async function requestMotion(){if(motionAsked||motionReady||!('DeviceMotionEvent'in window))return;motionAsked=true;try{motionReady=typeof window.DeviceMotionEvent.requestPermission==='function'?await window.DeviceMotionEvent.requestPermission()==='granted':true}catch{motionReady=false}}
 // iOS requires a real user gesture; request only on a relevant interaction.
 document.addEventListener('click',e=>{if(e.isTrusted&&!motionReady&&!motionAsked&&((onHome()&&listening())||e.target.closest?.('#svAmbientOpen')))void requestMotion()},{capture:true,passive:true});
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
 if(themes.includes(btn.dataset.appearance)){prefs.theme=btn.dataset.appearance;save();applyTheme();setPage('settings')}
 });
 new MutationObserver(()=>{if(menu.hidden)setPage('main',false)}).observe(menu,{attributes:true,attributeFilter:['hidden']});
 syncOpener();
 }
 for(const name of ['playing','play','pause','ended','error','emptied'])audio.addEventListener(name,sync);
 document.addEventListener('seyveo:music-state',sync);document.addEventListener('visibilitychange',()=>{if(document.hidden)exit(false);else sync()});
 for(const name of ['hashchange','seyveo:route-changed','seyveo:screen-awake-state','pageshow'])window.addEventListener(name,sync);
 window.addEventListener('pagehide',()=>exit(false));window.addEventListener('resize',()=>{if(active)exit(true)});
 new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
 new MutationObserver(records=>{if(records.some(r=>r.target.tagName==='DIALOG'))sync()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
 window.SEYVEO_AMBIENT=Object.freeze({active:()=>active,settings:()=>({...prefs}),exit:()=>exit(true)});sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();