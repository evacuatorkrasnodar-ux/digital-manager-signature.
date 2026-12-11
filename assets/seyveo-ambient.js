/* SEYVEO Ambient: opt-in via screen awake; only the idle Home listening surface. */
(()=>{
'use strict';
const root=document.documentElement,$=id=>document.getElementById(id);
const KEY='seyveo-ambient-v1',palette={sapphire:'#080f23',emerald:'#041613',amethyst:'#160e23',graphite:'#111316',titanium:'#14191f',onyx:'#000000'};
const colors=Object.keys(palette),delays=[30,60,180,300,600,900];
let prefs={enabled:true,delay:180,color:'sapphire',motion:true};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p){prefs.enabled=p.enabled!==false;if(delays.includes(p.delay))prefs.delay=p.delay;if(colors.includes(p.color)||p.color==='auto')prefs.color=p.color;prefs.motion=p.motionChoice==='off'?false:true;prefs.motionChoice=p.motionChoice}}catch{}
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
 #svAmbientSettings .sv-ambient-setting-row{display:flex;align-items:center;justify-content:space-between;gap:5px;width:100%;text-align:left}
 #svAmbientSettings .sv-ambient-setting-row small{font-size:11px!important;color:#aabfbd;white-space:nowrap}
 #svAmbientSettings .sv-ambient-switch{width:35px;height:21px;border-radius:20px;flex:0 0 35px;background:#546263;position:relative}
 #svAmbientSettings .sv-ambient-switch i{position:absolute;top:3px;left:3px;width:15px;height:15px;background:#fff;border-radius:50%}
 #svAmbientSettings button[aria-pressed=true] .sv-ambient-switch{background:#216d68}
 #svAmbientSettings button[aria-pressed=true] .sv-ambient-switch i{transform:translateX(14px)}
 #svAmbientSettings .sv-ambient-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px;padding:4px 0}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings .sv-ambient-grid>button{display:grid;place-items:center;min-height:56px;border-radius:8px!important;border:1px solid rgba(195,218,216,.18)!important;background:rgba(195,218,216,.06)!important;font-size:12px!important}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings .sv-ambient-grid>button[aria-pressed=true]{background:#216d68!important;border-color:#4c9990!important;color:#fff!important}
 #svNowMenu[data-ambient-page=delay] #svAmbientSettings .sv-ambient-grid{grid-template-columns:repeat(3,minmax(0,1fr))}
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page=delay] #svAmbientSettings .sv-ambient-grid>button{aspect-ratio:1;min-height:44px;padding:2px!important}
 /* Ambient palettes: clear ink and quiet matte surface, without translucent glare. */
 html:root.sv-music-player-open body #sayviMusicPage#sayviMusicPage #svNowMenu[data-ambient-page]:not([data-ambient-page=main]):not([hidden]){background:#172326!important;background-image:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;color:#f0f4f3!important}
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page=color] #svAmbientSettings .sv-ambient-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:4px;padding:4px 0}
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page=color] #svAmbientSettings .sv-ambient-grid>button{display:flex!important;flex-direction:column;justify-content:center;align-items:center;gap:6px;min-height:78px;border:0!important;background:transparent!important;background-image:none!important;box-shadow:none!important;color:#edf3f1!important;filter:none!important;opacity:1!important}
 #svAmbientSettings .sv-ambient-color-dot{display:block;width:34px;height:34px;flex:none;border-radius:50%;border:1px solid #879a9b;box-sizing:border-box;margin:0}
 html:root body #sayviMusicPage #svNowMenu[data-ambient-page=color] #svAmbientSettings .sv-ambient-grid>button[aria-pressed=true]{background:transparent!important;color:#b5e8df!important;font-weight:600!important}
 #svAmbientSettings [data-ambient-color][aria-pressed=true] .sv-ambient-color-dot{outline:2px solid #55b0a4;outline-offset:3px}
 #svAmbientSettings [data-ambient-color=auto]{grid-column:1/-1}
 html:root body #sayviMusicPage #svNowMenu #svAmbientSettings .sv-ambient-done{display:block;width:100%;text-align:center;min-height:36px;color:#c7d9d6!important;font-weight:500!important;border-top:1px solid rgba(195,218,216,.14)!important;border-radius:0!important}

 #svAmbientSettings .sv-ambient-notice{display:block;font-size:10px!important;color:#aabfbd;padding:2px 6px}
 #svAmbientSettings .sv-ambient-notice[hidden]{display:none!important}
 @media(prefers-reduced-motion:reduce){#svAmbientListening,#svAmbientListening .sv-ambient-content{transition:none!important}}
 `;document.head.append(style);
 const overlay=document.createElement('div');overlay.id='svAmbientListening';overlay.setAttribute('role','button');overlay.setAttribute('aria-label','Вернуться к обычному экрану');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;
 overlay.innerHTML='<div class="sv-ambient-content"><span class="sv-ambient-brand">SEYVEO · AMBIENT</span><div class="sv-ambient-orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44" fill="#263d40"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94C67 66 32 67 18 47C13 30 30 11 56 7Z" fill="#216d68"/><path d="M56 7C15 29 24 46 58 58S77 80 46 94" fill="none" stroke="#719c92" stroke-width="4" opacity=".65"/></svg><canvas hidden aria-hidden="true"></canvas></div><strong></strong><small></small><span class="sv-ambient-hint">Коснитесь экрана</span></div>';
 document.body.append(overlay);
 const title=overlay.querySelector('strong'),sub=overlay.querySelector('small'),canvas=overlay.querySelector('canvas'),fallback=overlay.querySelector('svg');
 let active=false,armedAt=0,timer=0,grace=0,rotateTimer=0,shiftTimer=0,colorIndex=0,previousFocus=null,motionReady=false,gravity=null,motionSamples=0,activeAt=0;
 const onHome=()=>!home.hidden&&(!location.hash||location.hash==='#home')&&!root.classList.contains('seyveo-conversation')&&!root.classList.contains('sv-global-search-open')&&!document.querySelector('dialog[open]')&&!$('orbCluster')?.hasAttribute('data-home-care')&&!home.querySelector('#svHomeFavorites.is-editing');
 const awake=()=>window.SEYVEO_SCREEN_AWAKE?.active?.()===true;
 const listening=()=>window.SEYVEO_MUSIC?.state?.()?.playing===true&&!audio.ended&&!audio.error;
 const canRun=()=>prefs.enabled&&!document.hidden&&onHome()&&awake();
 function updateMeta(){const state=window.SEYVEO_MUSIC?.state?.(),radio=state?.source==='radio',station=radio?window.SEYVEO_RADIO?.currentStation?.():null;const t=radio?(station?.name||'Радио'):($('sayviMusicTrack')?.textContent||'Музыка');const a=radio?['Радио',station?.quality].filter(Boolean).join(' · '):($('sayviMusicArtist')?.textContent||'');if(title.textContent!==t)title.textContent=t;if(sub.textContent!==a)sub.textContent=a}
 function paintColor(){const color=prefs.color==='auto'?colors[colorIndex%colors.length]:prefs.color;overlay.style.setProperty('--sv-ambient-bg',palette[color]||palette.sapphire)}
 function capture(){canvas.hidden=true;fallback.hidden=false;const source=$('orb')?.querySelector('canvas[data-seyveo-signature]');if(!source?.width||!source.height||source.width<4)return;try{const ctx=canvas.getContext('2d');if(!ctx)return;const ratio=Math.min(1,256/Math.max(source.width,source.height));canvas.width=Math.max(1,Math.round(source.width*ratio));canvas.height=Math.max(1,Math.round(source.height*ratio));ctx.drawImage(source,0,0,canvas.width,canvas.height);if(!ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i)=>i%4===3&&v>0))return;canvas.hidden=false;fallback.hidden=true}catch{}}
 function notify(){document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active}}))}
 function exit(rearm=true){clearTimeout(timer);timer=0;clearTimeout(grace);grace=0;clearInterval(rotateTimer);clearInterval(shiftTimer);armedAt=0;if(active){active=false;root.classList.remove('sv-listening-ambient');overlay.classList.remove('is-active');overlay.setAttribute('aria-hidden','true');overlay.tabIndex=-1;if(document.activeElement===overlay&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true});else if(document.activeElement===overlay)overlay.blur();previousFocus=null;gravity=null;motionSamples=0;notify()}if(rearm)sync()}
 function enter(){timer=0;if(!canRun()||!listening()){armedAt=0;return}if(active)return;active=true;activeAt=performance.now();gravity=null;motionSamples=0;colorIndex=0;capture();updateMeta();paintColor();previousFocus=document.activeElement;overlay.setAttribute('aria-hidden','false');overlay.tabIndex=0;overlay.classList.add('is-active');root.classList.add('sv-listening-ambient');notify();overlay.focus({preventScroll:true});if(prefs.color==='auto')rotateTimer=setInterval(()=>{colorIndex++;paintColor()},300000);let step=0;shiftTimer=setInterval(()=>{step++;overlay.style.setProperty('--sv-ambient-x',[-6,6,0][step%3]+'px');overlay.style.setProperty('--sv-ambient-y',[4,-5,0][step%3]+'px')},180000)}
 function sync(){if(!canRun()){exit(false);return}if(!listening()){if(active||armedAt){if(!grace)grace=setTimeout(()=>{grace=0;if(!listening())exit(false);else sync()},4000)}return}clearTimeout(grace);grace=0;if(active){updateMeta();return}if(!armedAt)armedAt=Date.now();if(!timer)timer=setTimeout(enter,Math.max(0,prefs.delay*1000-(Date.now()-armedAt)))}
 function activity(e){if(e&&!e.isTrusted)return;if(active){if(e?.type==='pointerdown'){e.preventDefault();e.stopPropagation()}exit(true)}else if(armedAt){clearTimeout(timer);timer=0;armedAt=0;sync()}}
 overlay.addEventListener('pointerdown',activity);overlay.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(active)exit(true)});
 overlay.addEventListener('keydown',e=>{if(['Enter',' ','Escape'].includes(e.key)){e.preventDefault();e.stopPropagation();exit(true)}});
 for(const name of ['pointerdown','keydown','wheel','touchstart'])document.addEventListener(name,e=>{if(!active&&!overlay.contains(e.target))activity(e)},{capture:true,passive:true});
 document.addEventListener('pointermove',e=>{if(!active&&e.pointerType==='mouse'&&(Math.abs(e.movementX)+Math.abs(e.movementY)>2))activity(e)},{passive:true});
 function motion(e){if(!active||!prefs.motion||!motionReady||performance.now()-activeAt<1200)return;const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;const v=[a.x,a.y,a.z],n=Math.hypot(...v);if(n<5||n>16)return;if(!gravity){gravity=v;return}const delta=Math.hypot(...v.map((x,i)=>x-gravity[i]));const dynamic=e.acceleration;const shake=dynamic&&[dynamic.x,dynamic.y,dynamic.z].every(Number.isFinite)?Math.hypot(dynamic.x,dynamic.y,dynamic.z):0;if(delta>3.5||shake>3.5){if(++motionSamples>=2)exit(true)}else motionSamples=0}
 if('DeviceMotionEvent'in window&&typeof window.DeviceMotionEvent.requestPermission!=='function')motionReady=true;
 window.addEventListener('devicemotion',motion,{passive:true});
 if(wakeRow){
 const menu=$('svNowMenu'),opener=document.createElement('button'),settings=document.createElement('div');
 opener.type='button';opener.id='svAmbientOpen';opener.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.5A9 9 0 0 1 8.5 4a9 9 0 1 0 11.5 11.5z"/></svg><span>SEYVEO Ambient</span><small></small>';wakeRow.after(opener);
 settings.id='svAmbientSettings';settings.hidden=true;menu.append(settings);
 const timeLabels={30:'30 сек',60:'1 мин',180:'3 мин',300:'5 мин',600:'10 мин',900:'15 мин'};
 const colorPreview={sapphire:"#355582",emerald:"#216d68",amethyst:"#775b96",graphite:"#656b75",titanium:"#8194a8",onyx:"#222426"};
 const colorLabels={sapphire:'Сапфир',emerald:'Изумруд',amethyst:'Аметист',graphite:'Графит',titanium:'Титан',onyx:'Оникс',auto:'Смена цветов'};
 let page='main',motionDenied=false;
 const switchArt='<span class="sv-ambient-switch" aria-hidden="true"><i></i></span>';
 function syncOpener(){opener.querySelector('small').textContent=prefs.enabled?timeLabels[prefs.delay]:'Выкл.'}
 function setPage(next,focus=true){
  page=next;menu.dataset.ambientPage=next;settings.hidden=next==='main';syncOpener();
  if(next==='main'){if(focus)opener.focus({preventScroll:true});return}
  const head='<div class="sv-ambient-head"><strong>'+(next==='settings'?'Ambient':next==='delay'?'Время':'Цвет')+'</strong></div>';
  if(next==='settings')settings.innerHTML=head+'<button type="button" class="sv-ambient-setting-row" data-ambient-action="enabled" aria-pressed="'+prefs.enabled+'"><span>Энергосбережение</span>'+switchArt+'</button><button type="button" class="sv-ambient-setting-row" data-ambient-action="delay"><span>Включать через</span><small>'+timeLabels[prefs.delay]+'</small></button><button type="button" class="sv-ambient-setting-row" data-ambient-action="color"><span>Цвет</span><small>'+colorLabels[prefs.color]+'</small></button><button type="button" class="sv-ambient-setting-row" data-ambient-action="motion" aria-pressed="'+prefs.motion+'"><span>При поднятии</span>'+switchArt+'</button><span class="sv-ambient-notice" '+(prefs.motion&&(!motionReady||motionDenied)?'':'hidden')+'>'+(motionDenied?'Доступ к датчику не разрешён.':!('DeviceMotionEvent'in window)?'Датчик недоступен.':'Требуется разрешение датчика.')+'</span>';
  else if(next==='delay')settings.innerHTML=head+'<div class="sv-ambient-grid">'+delays.map(v=>'<button type="button" data-ambient-delay="'+v+'" aria-pressed="'+(prefs.delay===v)+'">'+timeLabels[v]+'</button>').join('')+'</div>';
  else settings.innerHTML=head+'<div class="sv-ambient-grid">'+Object.keys(colorLabels).map(v=>'<button type="button" data-ambient-color="'+v+'" aria-pressed="'+(prefs.color===v)+'"><span class="sv-ambient-color-dot" style="background:'+(palette[v]?'linear-gradient(145deg,'+colorPreview[v]+' 0%,'+palette[v]+' 78%)':'conic-gradient(#355582,#216d68,#775b96,#8194a8,#355582)')+'"></span>'+colorLabels[v]+'</button>').join('')+'</div>';
  const done=document.createElement('button');done.type='button';done.className='sv-ambient-done';done.dataset.ambientAction='back';done.textContent=next==='settings'?'Готово':'Отмена';settings.append(done);
  menu.scrollTop=0;if(focus)settings.querySelector('button')?.focus({preventScroll:true});
 }
 function changed(){save();syncOpener();exit(true)}
 async function requestMotion(){if(!('DeviceMotionEvent'in window))return;try{motionReady=typeof window.DeviceMotionEvent.requestPermission==='function'?await window.DeviceMotionEvent.requestPermission()==='granted':true}catch{motionReady=false}motionDenied=!motionReady;if(page==='settings')setPage('settings',false)}
 opener.addEventListener('click',e=>{e.stopPropagation();setPage('settings')});
 settings.addEventListener('click',e=>{const btn=e.target.closest('button');if(!btn)return;e.stopPropagation();const action=btn.dataset.ambientAction;
 if(action==='back'){setPage(page==='settings'?'main':'settings');return}
 if(action==='delay'||action==='color'){setPage(action);return}
 if(btn.dataset.ambientDelay){prefs.delay=Number(btn.dataset.ambientDelay);changed();setPage('settings');return}
 if(btn.dataset.ambientColor){prefs.color=btn.dataset.ambientColor;changed();setPage('settings');return}
 if(action==='enabled'){prefs.enabled=!prefs.enabled;changed();setPage('settings',false);return}
 if(action==='motion'){if(prefs.motion&&!motionReady&&!motionDenied){void requestMotion();return}prefs.motion=!prefs.motion;prefs.motionChoice=prefs.motion?'on':'off';changed();setPage('settings',false);if(prefs.motion&&!motionReady)void requestMotion()}
 });
 // iOS requires a real user gesture; use the explicit screen-awake activation.
 wakeRow.addEventListener('click',e=>{if(e.isTrusted&&e.target.closest('[data-seyveo-screen-awake]')&&prefs.motion&&!motionReady&&!motionDenied&&!window.SEYVEO_SCREEN_AWAKE?.enabled?.())void requestMotion()});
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