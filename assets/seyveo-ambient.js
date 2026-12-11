/* SEYVEO Ambient: opt-in via screen awake; only the idle Home listening surface. */
(()=>{
'use strict';
const root=document.documentElement,$=id=>document.getElementById(id);
const KEY='seyveo-ambient-v1',palette={sapphire:'#080f23',emerald:'#041613',amethyst:'#160e23',graphite:'#111316',titanium:'#14191f',onyx:'#000000'};
const colors=Object.keys(palette),delays=[180,300,600,900];
let prefs={enabled:true,delay:180,color:'sapphire',motion:false};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p){prefs.enabled=p.enabled!==false;if(delays.includes(p.delay))prefs.delay=p.delay;if(colors.includes(p.color)||p.color==='auto')prefs.color=p.color;prefs.motion=p.motion===true}}catch{}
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
 #svAmbientSettings{color:inherit;font:inherit;padding:5px 8px;flex-shrink:0;box-sizing:border-box}
 #svAmbientSettings summary{cursor:pointer;min-height:40px;display:flex;align-items:center;font-size:12px;color:inherit}
 #svAmbientSettings .sv-ambient-field{display:flex;flex-direction:column;gap:4px;padding:5px 0;font:400 11px/1.4 -apple-system,BlinkMacSystemFont,system-ui,sans-serif}
 #svAmbientSettings select,#svAmbientSettings button{width:100%;box-sizing:border-box;min-height:36px;border:1px solid currentColor;border-radius:12px;background:transparent;color:inherit;font:inherit;padding:5px 8px}
 #svAmbientSettings select option{color:#222;background:#fff}
 #svAmbientSettings label.sv-ambient-check{display:flex;align-items:center;gap:7px;min-height:36px;font-size:12px}
 #svAmbientSettings input{accent-color:#216d68}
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
 if(wakeRow){const settings=document.createElement('details');settings.id='svAmbientSettings';settings.innerHTML='<summary>SEYVEO Ambient</summary><label class="sv-ambient-check"><input type="checkbox" data-ambient-enabled> Энергосбережение</label><label class="sv-ambient-field">Включать через<select data-ambient-delay><option value="180">3 минуты</option><option value="300">5 минут</option><option value="600">10 минут</option><option value="900">15 минут</option></select></label><label class="sv-ambient-field">Цвет<select data-ambient-color><option value="sapphire">Сапфир</option><option value="emerald">Изумруд</option><option value="amethyst">Аметист</option><option value="graphite">Графит</option><option value="titanium">Титан</option><option value="onyx">Оникс</option><option value="auto">Смена цветов</option></select></label><button type="button" data-ambient-motion>Пробуждение при поднятии</button><small data-ambient-motion-status></small>';wakeRow.after(settings);
 const enabled=settings.querySelector('[data-ambient-enabled]'),delay=settings.querySelector('[data-ambient-delay]'),color=settings.querySelector('[data-ambient-color]'),motionBtn=settings.querySelector('[data-ambient-motion]'),status=settings.querySelector('[data-ambient-motion-status]');enabled.checked=prefs.enabled;delay.value=String(prefs.delay);color.value=prefs.color;function motionUI(){motionBtn.setAttribute('aria-pressed',String(prefs.motion&&motionReady));status.textContent=!('DeviceMotionEvent'in window)?'Датчик недоступен.':prefs.motion&&motionReady?'Включено.':'Касание работает всегда.'}motionUI();
 settings.addEventListener('change',()=>{prefs.enabled=enabled.checked;prefs.delay=Number(delay.value);prefs.color=color.value;save();exit(true)});
 motionBtn.addEventListener('click',async e=>{e.stopPropagation();if(prefs.motion&&motionReady){prefs.motion=false;save();motionUI();return}if(!('DeviceMotionEvent'in window)){motionUI();return}try{motionReady=typeof window.DeviceMotionEvent.requestPermission==='function'?await window.DeviceMotionEvent.requestPermission()==='granted':true}catch{motionReady=false}prefs.motion=motionReady;save();motionUI()});}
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