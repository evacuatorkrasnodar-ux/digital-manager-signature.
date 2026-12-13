/* SEYVEO · Screen Awake · explicit opt-in, no battery/charging inference.
 * Uses the platform Screen Wake Lock API while this document is visible.
 * Not an iOS background execution or a persistent system-setting override. */
(()=>{
'use strict';
const KEY='seyveo-screen-awake-opt-in-v1';
const $=id=>document.getElementById(id);
let preference='auto',ambient=false,lock=null,inFlight=null,revision=0,lastState='off';
try{const p=localStorage.getItem(KEY);if(p==='on'||p==='off')preference=p}catch{}
let voicePhase='',voiceStage='',wakeTurn=false,voiceGrace=false,voiceTimer=0;
const voiceBusy=()=>Boolean(window.SEYVEO_LOCAL_PENDING||wakeTurn||['listening','thinking','ack','speaking'].includes(voicePhase)||['preparing','playing'].includes(voiceStage));
const desired=()=>preference==='on'||(preference==='auto'&&(ambient||voiceBusy()||voiceGrace));
const supported=()=>Boolean(window.isSecureContext&&navigator.wakeLock?.request);
const send=(state,message)=>{
 lastState=state;
 window.dispatchEvent(new CustomEvent('seyveo:screen-awake-state',{detail:{
  wanted:desired(),automatic:preference==='auto',ambient,active:!!lock&&!lock.released,supported:supported(),state,message
 }}));
 syncUI();
};
function syncUI(){
 for(const button of document.querySelectorAll('[data-seyveo-screen-awake]')){
  button.setAttribute('aria-pressed',String(desired()));
  if(button.closest('.sv-now-wake-row'))button.dataset.svAwakeActive=String(!!lock&&!lock.released);
  button.textContent=desired()?(lock&&!lock.released?'Экран включён':'Пробую удержать'):'Не гасить экран';
  button.title=desired()?'Выключить удержание экрана':'Оставить экран включённым, пока SEYVEO открыт';
 }
 for(const node of document.querySelectorAll('[data-seyveo-screen-awake-status]')){
  if(node.closest('.sv-now-wake-row')){
   node.textContent=!supported()?'Недоступно в этом браузере.':
    lock&&!lock.released?'Пока приложение открыто.':
    desired()?(lastState==='denied'?'Система не разрешила удержание.':'Ожидает разрешения системы.'):
    'Пока приложение открыто.';
   continue;
  }
  node.textContent=!supported()?'В этом браузере удержание экрана недоступно.':
   lock&&!lock.released?'Экран не будет автоматически гаснуть, пока SEYVEO открыт.':
   desired()?(lastState==='denied'?'iOS не разрешила удерживать экран. Попробуй ещё раз касанием кнопки.':'Ожидаю разрешения iOS. Проверь экран или нажми кнопку ещё раз.'):
   'Работает только при открытом SEYVEO. Не заменяет зарядку и не запускает фоновые действия.';
 }
}
async function request(){
 if(!desired())return false;
 if(document.visibilityState!=='visible'){send('paused','Страница скрыта');return false}
 if(!supported()){send('unsupported','Браузер не поддерживает удержание экрана');return false}
 if(lock&&!lock.released)return true;
 if(inFlight)return inFlight;
 const ticket=revision;
 inFlight=(async()=>{
  try{
   const sentinel=await navigator.wakeLock.request('screen');
   if(!desired()||ticket!==revision||document.visibilityState!=='visible'){
    await sentinel.release();
    return false;
   }
   lock=sentinel;
   sentinel.addEventListener('release',()=>{
    if(lock!==sentinel)return;lock=null;
    send('released','Система могла снять удержание экрана');
   });
   send('active','Экран включён, пока приложение видно');
   return true;
  }catch(error){
   send('denied',String(error?.name||'Отклонено системой'));
   return false;
  }
 })().finally(()=>{inFlight=null;if(ticket!==revision&&desired()&&document.visibilityState==='visible')void request()});
 return inFlight;
}
async function release(){
 revision++;
 const old=lock;lock=null;
 if(old&&!old.released){try{await old.release()}catch{}}
 send('off','Удержание экрана выключено');
}
function setEnabled(on){
 preference=on?'on':'off';
 try{localStorage.setItem(KEY,preference)}catch{}
 if(desired())return request();
 void release();return Promise.resolve(false);
}
function toggle(){return setEnabled(!desired())}
function setAmbient(on){on=Boolean(on);if(on===ambient)return;const before=desired();ambient=on;if(before===desired()){syncUI();return}if(desired())void request();else void release()}
function retry(){if(desired()&&document.visibilityState==='visible'&&!(lock&&!lock.released)&&!inFlight)void request()}
function handle(raw){
 if(typeof raw!=='string'||raw.length>250)return null;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е')
  .replace(/^(?:сэйви|сэйва|сейви|сейва|сэй|сей)[,:!.\s]+/,'').trim();
 if(/^(?:не гаси экран|оставь экран включенным|держи экран включенным|включи удержание экрана|не выключай экран)(?:\s+пожалуйста)?[.!?]*$/.test(q)){
  void setEnabled(true);
  return {status:'requested',message:'Пробую удерживать экран включённым, пока SEYVEO открыт. iPhone может отклонить запрос или отключить его при блокировке.'};
 }
 if(/^(?:гаси экран|отключи удержание экрана|выключи удержание экрана|разреши экрану гаснуть)(?:\s+пожалуйста)?[.!?]*$/.test(q)){
  void setEnabled(false);
  return {status:'off',message:'Отключила удержание экрана.'};
 }
 return null;
}
document.addEventListener('click',event=>{
 const btn=event.target.closest?.('[data-seyveo-screen-awake]');
 if(!btn){if(event.isTrusted&&desired()&&lastState!=='unsupported')retry();return;}
 event.preventDefault();void toggle();
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='visible'){if(desired())void request()}
 else if(lock){const held=lock;lock=null;void held.release().catch(()=>{});send('paused','SEYVEO свернут')}
});
window.addEventListener('pagehide',()=>{if(lock){const held=lock;lock=null;void held.release().catch(()=>{})}});
window.addEventListener('pageshow',()=>{if(desired())void request()});
// Hold the foreground screen during a real voice turn and for two minutes
// after it. Never override an explicit Off preference or system restrictions.
function voiceActivity(){
 clearTimeout(voiceTimer);
 if(voiceBusy()){
  voiceGrace=true;
  if(desired())void request();
 }else if(voiceGrace){
  voiceTimer=setTimeout(()=>{voiceGrace=false;if(!desired())void release();},120000);
 }
 syncUI();
}
document.addEventListener('seyveo:assistant-presence',e=>{voicePhase=e.detail?.phase||'';voiceActivity()});
document.addEventListener('seyveo:voice-status',e=>{
 voiceStage=e.detail?.stage||'';
 if(['idle','error'].includes(voiceStage)&&['ack','speaking'].includes(voicePhase))voicePhase='';
 voiceActivity();
});
document.addEventListener('seyveo:wake-state',e=>{
 const w=e.detail||{};const next=!!(w.active&&(w.armed||w.replying));
 if(next===wakeTurn)return;
 wakeTurn=next;voiceActivity();
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){clearTimeout(voiceTimer);voiceGrace=false;voicePhase='';voiceStage='';wakeTurn=false;}
});
window.SEYVEO_SCREEN_AWAKE=Object.freeze({
 enabled:()=>desired(),active:()=>!!lock&&!lock.released,
 supported,setEnabled,setAmbient,toggle,handle,preference:()=>preference
});
syncUI();
if(desired()&&document.visibilityState==='visible')void request();
})();