/* SEYVEO · Energy Saver controller. One idle timer, one native watch dialog. */
(()=>{
'use strict';
const KEY='seyveo-power-saver-v1',root=document.documentElement;
const watch=()=>window.SEYVEO_WATCH,active=()=>!!watch()?.powerSaverActive?.();
let prefs={enabled:true,delay:30,motion:true};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p){prefs.enabled=p.enabled!==false;prefs.motion=p.motion!==false;if([15,30,60,120,300].includes(p.delay))prefs.delay=p.delay;}}catch{}
let timer=0,settings=null,entered=0,gravity=null,motionSamples=0;
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
function eligible(){
 if(!prefs.enabled||document.hidden||active()||document.querySelector('dialog[open]'))return false;
 if(!['','#home','#sayvi-music'].includes(location.hash))return false;
 const el=document.activeElement;if(el?.matches('input:not([type="range"]),textarea,select,[contenteditable="true"]'))return false;
 if(root.classList.contains('seyveo-conversation'))return false;
 const menu=document.getElementById('svNowMenu');if(menu&&!menu.hidden&&menu.getClientRects().length)return false;
 return true;
}
function arm(){clearTimeout(timer);timer=0;if(!prefs.enabled||document.hidden||active())return;timer=setTimeout(()=>{timer=0;if(eligible())enter();else arm();},prefs.delay*1000);}
function enter(force=false){
 if(!force&&!eligible())return false;
 clearTimeout(timer);timer=0;
 if(!watch()?.openPowerSaver?.()){arm();return false;}
 return true;
}
function exit(){watch()?.closePowerSaver?.();}
function onAmbient(e){
 const on=!!e.detail?.active;
 if(on){clearTimeout(timer);timer=0;entered=performance.now();gravity=null;motionSamples=0;window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);}
 else{gravity=null;motionSamples=0;arm();}
}
document.addEventListener('seyveo:ambient-state',onAmbient);
function activity(e){if(!active()&&e?.isTrusted!==false)arm();}
for(const event of ['pointerdown','keydown','touchstart','wheel','input'])document.addEventListener(event,activity,{capture:true,passive:true});
window.addEventListener('hashchange',()=>{if(active())exit();arm();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);timer=0;if(active())exit();}else arm();});
window.addEventListener('pagehide',()=>{clearTimeout(timer);timer=0;if(active())exit();});
window.addEventListener('pageshow',arm);
function motion(e){
 if(!active()||!prefs.motion||watch()?.powerSaverInteractive?.()||performance.now()-entered<1800)return;
 const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
 const v=[a.x,a.y,a.z],n=Math.hypot(...v);if(n<5||n>16)return;
 if(!gravity){gravity=v;return;}
 const delta=Math.hypot(...v.map((x,j)=>x-gravity[j]));
 if(delta>2.6){if(++motionSamples>=2)exit();}else{motionSamples=0;gravity=gravity.map((x,j)=>x*.92+v[j]*.08);}
}
window.addEventListener('devicemotion',motion,{passive:true});
async function permitMotion(){try{if(typeof window.DeviceMotionEvent?.requestPermission==='function')return await window.DeviceMotionEvent.requestPermission()==='granted';return true;}catch{return false;}}
function buildSettings(){
 const d=document.createElement('dialog');d.id='svPowerSaverDialog';d.setAttribute('aria-labelledby','svPowerSaverTitle');
 d.innerHTML='<header><button type="button" data-ps-close aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg></button><strong id="svPowerSaverTitle">Заставка</strong><span></span></header><div class="ps-row"><label for="psEnabled">Автоматически</label><input id="psEnabled" type="checkbox" role="switch"></div><div class="ps-row"><label for="psDelay">Через</label><select id="psDelay"><option value="15">15 секунд</option><option value="30">30 секунд</option><option value="60">1 минуту</option><option value="120">2 минуты</option><option value="300">5 минут</option></select></div><div class="ps-row"><label for="psMotion">Пробуждение при поднятии</label><input id="psMotion" type="checkbox" role="switch"></div><small class="ps-motion-note" hidden>Разреши доступ к движению в браузере.</small><button type="button" class="ps-action" data-ps-watch>Циферблаты и цвета</button><button type="button" class="ps-action" data-ps-preview>Включить сейчас</button><p>Заставка не мешает музыке и не изменяет системную яркость. Экран может погаснуть по настройкам устройства.</p>';
 const style=document.createElement('style');style.textContent='#svPowerSaverDialog{box-sizing:border-box;width:min(92vw,400px);max-height:90vh;margin:auto;padding:16px;border:0;border-radius:26px;background:var(--card,#fff);color:var(--text,#203c36);box-shadow:0 12px 50px #173a3020;overflow:auto}#svPowerSaverDialog::backdrop{background:#12252155}#svPowerSaverDialog header{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;text-align:center;margin-bottom:8px}#svPowerSaverDialog header button{width:44px;height:44px;background:transparent!important;border:0!important;box-shadow:none!important;color:#216d68}#svPowerSaverDialog header svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#svPowerSaverDialog .ps-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;font:500 13px system-ui}#svPowerSaverDialog input[type=checkbox]{accent-color:#216d68;width:22px;height:22px;flex:none}#svPowerSaverDialog select{max-width:136px;padding:7px;border:1px solid #78958e44;border-radius:10px;background:var(--card2,#f4f7f6);color:inherit;font:inherit}#svPowerSaverDialog .ps-action{display:block;width:100%;min-height:44px;margin-top:8px;border:0!important;border-radius:999px;background:var(--sv-volume-card-face,#edf4f1);color:inherit;font:500 13px system-ui}#svPowerSaverDialog p,#svPowerSaverDialog small{font:400 11px/1.4 system-ui;color:var(--secondary,#52736a);text-align:center}#svPowerSaverDialog [hidden]{display:none!important}';
 document.head.append(style);document.body.append(d);
 d.querySelector('[data-ps-close]').addEventListener('click',()=>d.close());
 d.querySelector('#psEnabled').addEventListener('change',e=>{prefs.enabled=e.target.checked;save();arm();});
 d.querySelector('#psDelay').addEventListener('change',e=>{prefs.delay=Number(e.target.value);save();arm();});
 d.querySelector('#psMotion').addEventListener('change',async e=>{prefs.motion=e.target.checked;save();if(prefs.motion){d.querySelector('.ps-motion-note').hidden=await permitMotion();}else d.querySelector('.ps-motion-note').hidden=true;});
 d.querySelector('[data-ps-watch]').addEventListener('click',()=>{d.close();watch()?.open?.();});
 d.querySelector('[data-ps-preview]').addEventListener('click',()=>{d.close();if(prefs.motion)void permitMotion();enter(true);});
 d.addEventListener('close',arm);return d;
}
function openSettings(){
 if(!settings)settings=buildSettings();if(settings.open)return;
 settings.querySelector('#psEnabled').checked=prefs.enabled;settings.querySelector('#psDelay').value=String(prefs.delay);settings.querySelector('#psMotion').checked=prefs.motion;settings.showModal();
}
document.addEventListener('click',e=>{if(e.target.closest?.('#svPowerSaverSettings,#svPowerSaverMusic'))openSettings();});
function init(){
 const row=document.querySelector('#svNowMenu .sv-now-wake-row');
 if(row&&!document.getElementById('svPowerSaverMusic')){
  const b=document.createElement('button');b.type='button';b.id='svPowerSaverMusic';b.className='sv-now-menu-row';b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="3"/><path d="M12 9v3l2 1"/></svg><span>Заставка</span>';row.after(b);
 }
 arm();
}
window.SEYVEO_POWER_SAVER=Object.freeze({open:()=>enter(true),close:exit,settings:openSettings,state:()=>({...prefs,active:active()})});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();