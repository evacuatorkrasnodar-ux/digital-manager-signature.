/* SEYVEO · Energy Saver controller. One idle timer, one native watch dialog. */
(()=>{
'use strict';
const KEY='seyveo-power-saver-v1',root=document.documentElement;
const watch=()=>window.SEYVEO_WATCH,active=()=>!!watch()?.powerSaverActive?.();
const DEFAULT_DELAY=120,DELAYS=[15,30,60,120,300],MIGRATION=KEY+'-delay120-v3';
let prefs={enabled:true,delay:DEFAULT_DELAY,motion:true};
try{const p=JSON.parse(localStorage.getItem(KEY)||'null');if(p){prefs.enabled=p.enabled!==false;prefs.motion=p.motion!==false;if(DELAYS.includes(p.delay))prefs.delay=p.delay;}
 // Upgrade the old short defaults once; future explicit choices are preserved.
 if(localStorage.getItem(MIGRATION)!=='1'){if(prefs.delay===15||prefs.delay===30){prefs.delay=DEFAULT_DELAY;localStorage.setItem(KEY,JSON.stringify(prefs));}localStorage.setItem(MIGRATION,'1');}
}catch{}
let timer=0,settings=null,entered=0,gravity=null,motionSamples=0,orientationBase=null,orientationSamples=0,lastMotionAt=0,lastOrientationAt=0,lastWakeReason='',permission='unknown',lastTouchAt=0;
const motionSupported=()=>typeof window.DeviceMotionEvent!=='undefined'||typeof window.DeviceOrientationEvent!=='undefined';
function save(){try{localStorage.setItem(KEY,JSON.stringify(prefs))}catch{}}
let voicePhase='',voiceStage='',wakeTurn=false;
const voiceBusy=()=>Boolean(window.SEYVEO_LOCAL_PENDING||wakeTurn||['listening','thinking','ack','speaking'].includes(voicePhase)||['preparing','playing'].includes(voiceStage));
function eligible(){
 if(voiceBusy())return false;
 if(!prefs.enabled||document.hidden||active()||document.querySelector('dialog[open]'))return false;
 if(!['','#home','#sayvi-music'].includes(location.hash))return false;
 const el=document.activeElement;if(el?.matches('input:not([type="range"]),textarea,select,[contenteditable="true"]'))return false;
 if(root.classList.contains('seyveo-conversation')||root.classList.contains('sv-home-care-active'))return false;
 const menu=document.getElementById('svNowMenu');if(menu&&!menu.hidden&&menu.getClientRects().length)return false;
 return true;
}
function arm(){clearTimeout(timer);timer=0;if(!prefs.enabled||document.hidden||active()||voiceBusy())return;timer=setTimeout(()=>{timer=0;if(eligible())enter();else arm();},prefs.delay*1000);}
function enter(force=false){
 if(!force&&!eligible())return false;
 clearTimeout(timer);timer=0;
 if(!watch()?.openPowerSaver?.()){arm();return false;}
 return true;
}
function exit(reason='manual'){if(active())lastWakeReason=reason;watch()?.closePowerSaver?.();}
function onAmbient(e){
 const on=!!e.detail?.active;
 if(on){clearTimeout(timer);timer=0;entered=performance.now();gravity=null;motionSamples=0;orientationBase=null;orientationSamples=0;window.SEYVEO_SCREEN_AWAKE?.setAmbient?.(false);}
 else{gravity=null;motionSamples=0;orientationBase=null;orientationSamples=0;arm();}
}
document.addEventListener('seyveo:ambient-state',onAmbient);
function voiceActivity(){if(voiceBusy()&&active())exit('voice');arm();}
document.addEventListener('seyveo:assistant-presence',e=>{voicePhase=e.detail?.phase||'';voiceActivity()});
document.addEventListener('seyveo:voice-status',e=>{
 voiceStage=e.detail?.stage||'';
 if(['idle','error'].includes(voiceStage)&&['ack','speaking'].includes(voicePhase))voicePhase='';
 voiceActivity();
});
document.addEventListener('seyveo:wake-state',e=>{const w=e.detail||{};const next=!!(w.active&&(w.armed||w.replying));if(next===wakeTurn)return;wakeTurn=next;voiceActivity()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){voicePhase='';voiceStage='';wakeTurn=false;}});

function activity(e){if(e?.isTrusted===false)return;if(active()&&['pointerdown','touchstart'].includes(e?.type)){lastTouchAt=performance.now();return;}if(!active())arm();}
for(const event of ['pointerdown','pointerup','keydown','touchstart','touchend','wheel','scroll','input','change','focusin'])document.addEventListener(event,activity,{capture:true,passive:true});
// Mouse movement counts as activity on desktop, with throttling to avoid timer churn.
let lastMouseActivity=0;
document.addEventListener('pointermove',e=>{if(active()||e.pointerType!=='mouse'||e.isTrusted===false)return;const now=performance.now();if(now-lastMouseActivity>=500){lastMouseActivity=now;activity(e);}}, {capture:true,passive:true});
window.addEventListener('hashchange',()=>{if(active())exit();arm();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);timer=0;if(active())exit();}else arm();});
window.addEventListener('pagehide',()=>{clearTimeout(timer);timer=0;if(active())exit();});
window.addEventListener('pageshow',arm);
function canWakeMotion(now){return active()&&prefs.motion&&!watch()?.powerSaverInteractive?.()&&now-entered>=650&&(!lastTouchAt||now-lastTouchAt>=900);}
function motion(e){
 const a=e.accelerationIncludingGravity;if(!a||![a.x,a.y,a.z].every(Number.isFinite))return;
 const v=[a.x,a.y,a.z],n=Math.hypot(...v),now=performance.now();if(n<3||n>25)return;
 lastMotionAt=Date.now();if(!active()||!prefs.motion)return;
 if(!gravity||!canWakeMotion(now)){gravity=v;motionSamples=0;return;}
 const delta=Math.hypot(...v.map((x,j)=>x-gravity[j]));
 if(delta>2.1){if(++motionSamples>=2)exit('lift-motion');}else{motionSamples=0;gravity=gravity.map((x,j)=>x*.97+v[j]*.03);}
}
function orientation(e){
 if(!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
 const now=performance.now(),p=[e.beta,e.gamma];lastOrientationAt=Date.now();
 if(!active()||!prefs.motion)return;
 if(!orientationBase||!canWakeMotion(now)){orientationBase=p;orientationSamples=0;return;}
 const diff=(a,b)=>Math.abs((a-b+540)%360-180);
 const angle=Math.hypot(diff(p[0],orientationBase[0]),diff(p[1],orientationBase[1]));
 if(angle>=15){if(++orientationSamples>=2)exit('lift-orientation');}else orientationSamples=0;
}
window.addEventListener('devicemotion',motion,{passive:true});
window.addEventListener('deviceorientation',orientation,{passive:true});
function sensorStatus(){
 if(!prefs.motion)return 'Пробуждение при поднятии выключено.';
 if(!motionSupported())return 'Датчики движения недоступны на этом устройстве.';
 if(permission==='denied')return 'Доступ к датчикам запрещён браузером.';
 if(Date.now()-Math.max(lastMotionAt,lastOrientationAt)<4000)return 'Датчики движения получают данные.';
 if(permission==='granted')return 'Доступ разрешён. Пока нет данных от датчиков.';
 return 'Для проверки датчиков разреши доступ к движению.';
}
function paintSensorStatus(){if(settings?.open){const note=settings.querySelector('.ps-motion-note');note.hidden=false;note.textContent=sensorStatus();}}
async function permitMotion(){
 if(!motionSupported()){permission='unsupported';paintSensorStatus();return false;}
 try{const C=window.DeviceMotionEvent,O=window.DeviceOrientationEvent;
  const calls=[];if(typeof C?.requestPermission==='function')calls.push(C.requestPermission());if(typeof O?.requestPermission==='function')calls.push(O.requestPermission());
  const results=await Promise.allSettled(calls);permission=!calls.length||results.some(r=>r.status==='fulfilled'&&r.value==='granted')?'granted':'denied';
 }catch{permission='denied';}
 paintSensorStatus();return permission==='granted';
}
function buildSettings(){
 const d=document.createElement('dialog');d.id='svPowerSaverDialog';d.setAttribute('aria-labelledby','svPowerSaverTitle');
 d.innerHTML='<header><button type="button" data-ps-close aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg></button><strong id="svPowerSaverTitle">Заставка</strong><span></span></header><div class="ps-row"><label for="psEnabled">Автоматически</label><input id="psEnabled" type="checkbox" role="switch"></div><div class="ps-row"><label for="psDelay">Через</label><select id="psDelay"><option value="15">15 секунд</option><option value="30">30 секунд</option><option value="60">1 минуту</option><option value="120">2 минуты</option><option value="300">5 минут</option></select></div><div class="ps-row"><label for="psMotion">Пробуждение при поднятии</label><input id="psMotion" type="checkbox" role="switch"></div><small class="ps-motion-note" role="status"></small><button type="button" class="ps-action" data-ps-sensors>Проверить датчики движения</button><button type="button" class="ps-action" data-ps-watch>Циферблаты и цвета</button><button type="button" class="ps-action" data-ps-preview>Включить сейчас</button><p>Заставка не мешает музыке и не изменяет системную яркость. Экран может погаснуть по настройкам устройства.</p>';
 const style=document.createElement('style');style.textContent='#svPowerSaverDialog{box-sizing:border-box;width:min(92vw,400px);max-height:90vh;margin:auto;padding:16px;border:0;border-radius:26px;background:var(--card,#fff);color:var(--text,#203c36);box-shadow:0 12px 50px #173a3020;overflow:auto}#svPowerSaverDialog::backdrop{background:#12252155}#svPowerSaverDialog header{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;text-align:center;margin-bottom:8px}#svPowerSaverDialog header button{width:44px;height:44px;background:transparent!important;border:0!important;box-shadow:none!important;color:#216d68}#svPowerSaverDialog header svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}#svPowerSaverDialog .ps-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;font:500 13px system-ui}#svPowerSaverDialog input[type=checkbox]{accent-color:#216d68;width:22px;height:22px;flex:none}#svPowerSaverDialog select{max-width:136px;padding:7px;border:1px solid #78958e44;border-radius:10px;background:var(--card2,#f4f7f6);color:inherit;font:inherit}#svPowerSaverDialog .ps-action{display:block;width:100%;min-height:44px;margin-top:8px;border:0!important;border-radius:999px;background:var(--sv-volume-card-face,#edf4f1);color:inherit;font:500 13px system-ui}#svPowerSaverDialog p,#svPowerSaverDialog small{font:400 11px/1.4 system-ui;color:var(--secondary,#52736a);text-align:center}#svPowerSaverDialog [hidden]{display:none!important}';
 document.head.append(style);document.body.append(d);
 d.querySelector('[data-ps-close]').addEventListener('click',()=>d.close());
 d.querySelector('#psEnabled').addEventListener('change',e=>{prefs.enabled=e.target.checked;d.querySelector('#psDelay').disabled=!prefs.enabled;save();arm();});
 d.querySelector('#psDelay').addEventListener('change',e=>{prefs.delay=Number(e.target.value);save();arm();});
 d.querySelector('#psMotion').addEventListener('change',e=>{prefs.motion=e.target.checked;save();paintSensorStatus();if(prefs.motion)void permitMotion();});
 d.querySelector('[data-ps-sensors]').addEventListener('click',()=>{if(!prefs.motion){prefs.motion=true;d.querySelector('#psMotion').checked=true;save();}void permitMotion();});
 d.querySelector('[data-ps-watch]').addEventListener('click',()=>{d.close();watch()?.open?.();});
 d.querySelector('[data-ps-preview]').addEventListener('click',()=>{d.close();if(prefs.motion)void permitMotion();enter(true);});
 let statusTimer=0;d.addEventListener('close',()=>{clearInterval(statusTimer);statusTimer=0;arm();});d.addEventListener('ps-open',()=>{clearInterval(statusTimer);statusTimer=setInterval(paintSensorStatus,1000);});return d;
}
function openSettings(){
 if(!settings)settings=buildSettings();if(settings.open)return;
 settings.querySelector('#psEnabled').checked=prefs.enabled;settings.querySelector('#psDelay').disabled=!prefs.enabled;settings.querySelector('#psDelay').value=String(prefs.delay);settings.querySelector('#psMotion').checked=prefs.motion;settings.showModal();paintSensorStatus();settings.dispatchEvent(new Event('ps-open'));
}
document.addEventListener('click',e=>{if(e.target.closest?.('#svPowerSaverSettings,#svPowerSaverMusic'))openSettings();});
function init(){
 const row=document.querySelector('#svNowMenu .sv-now-wake-row');
 if(row&&!document.getElementById('svPowerSaverMusic')){
  const b=document.createElement('button');b.type='button';b.id='svPowerSaverMusic';b.className='sv-now-menu-row';b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="6" width="16" height="12" rx="3"/><path d="M12 9v3l2 1"/></svg><span>Заставка</span>';row.after(b);
 }
 arm();
}
window.SEYVEO_POWER_SAVER=Object.freeze({open:()=>enter(true),close:exit,settings:openSettings,state:()=>({...prefs,active:active()}),diagnostics:()=>({motionSupported:motionSupported(),permission,lastMotionAt,lastOrientationAt,lastWakeReason,gazeSupported:false,status:sensorStatus()})});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();