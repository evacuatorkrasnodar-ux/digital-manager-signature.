/* SEYVEO Connect Music — opt-in private remote, not streaming. */
(()=>{
'use strict';
if(window.top!==window.self||!window.SEYVEO_PRIVATE_HOME||window.SEYVEO_MUSIC_CONNECT)return;
const $=id=>document.getElementById(id),audio=$('sayviMusicAudio'),home=$('svMusicHome');
if(!audio||!home)return;
const music=()=>window.SEYVEO_MUSIC,pc=['127.0.0.1','localhost'].includes(location.hostname);
let token=null,ack=null,beatBusy=false,beatTimer=null,d=null,view=null,pollTimer=null,busy=false,remote=null,commandId=null,message='',queuedSlider=null;
// The PC remembers its explicit opt-in on this private local browser only.
const consentKey='seyveo-connect-owner-consent-v1';
let consent=false,starting=false,suspended=false;
function readConsent(){try{return localStorage.getItem(consentKey)==='yes'}catch{return false}}
function saveConsent(value){try{if(value)localStorage.setItem(consentKey,'yes');else localStorage.removeItem(consentKey)}catch{return false}return true}
async function request(action,payload={},keepalive=false){
 const r=await fetch('/api/seyveo-shared-profile',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive,headers:{'content-type':'application/json'},body:JSON.stringify({action,...payload})});
 if(!r.ok)throw Error('Нет связи с SEYVEO Connect.');
 return await r.json();
}
// Use the same user gain as the local music slider, not the DSP-processed audio.volume.
function readVolume(){
 if(audio.muted)return 0;
 const base=window.SEYVEO_ADAPTIVE_SOUND?.baseVolume?.();
 return Number.isFinite(base)?base:audio.volume;
}
function writeVolume(value){
 if(!Number.isFinite(value)||value<0||value>1)return false;
 const engine=window.SEYVEO_ADAPTIVE_SOUND;
 try{
  if(engine?.state?.().gainAvailable===false)return false;
  if(value>0&&audio.muted)audio.muted=false;
  if(typeof engine?.setBaseVolume==='function'){
   if(!engine.setBaseVolume(value))return false;
  }else{audio.volume=value}
  return Math.abs(readVolume()-value)<.01;
 }catch{return false}
}
function snapshot(){
 const m=music(),s=m?.state?.(),a=m?.ambientTrack?.();
 return {title:a?.title||'',artist:a?.artist||'',trackId:s?.trackId||'',playing:!!s?.playing,loaded:!!s?.loaded&&!s?.libraryLoading,radio:s?.source==='radio',favorite:!!a?.favorite,canNavigate:!!a?.canNavigate,position:Number.isFinite(audio.currentTime)?audio.currentTime:0,duration:Number.isFinite(audio.duration)?audio.duration:0,volume:readVolume()};
}
async function execute(c){
 const m=music(),s=snapshot();
 if(!m||!s.loaded)return false;
 if((c.kind==='seek'||c.kind==='favorite')&&(s.radio||s.trackId!==c.trackId))return false;
 switch(c.kind){
 case 'play':case 'pause':{
  const wanted=c.kind==='play';if(s.playing!==wanted)m.studioToggle();
  // Confirm actual playback, allowing the existing smooth transport to finish.
  for(let i=0;i<15;i++){if(snapshot().playing===wanted)return true;await new Promise(resolve=>setTimeout(resolve,100))}
  return snapshot().playing===wanted;
 }
 case 'next':return m.studioNavigate(1)===true;
 case 'previous':return m.studioNavigate(-1)===true;
 case 'seek':return m.studioSeek(c.value)===true;
 case 'favorite':return m.setCurrentFavorite(c.value)===true;
 case 'volume':return writeVolume(c.value);
 default:return false;
 }
}
function stopLocal(){token=null;ack=null;clearInterval(beatTimer);beatTimer=null}
async function heartbeat(){
 if(!token||beatBusy)return;
 beatBusy=true;const activeToken=token,oldAck=ack;
 try{
  const r=await request('connect-heartbeat',{token:activeToken,state:snapshot(),ack:oldAck});
  if(token!==activeToken)return;
  if(!r.online||r.invalid){stopLocal();paintPC();if(view)view.status.textContent=consent?'Восстанавливаем подключение…':'Управление отключено.';return}
  ack=null;
  if(r.command){let ok=false;try{ok=await execute(r.command)}catch{}if(token===activeToken)ack={id:r.command.id,ok}}
 }catch{}finally{beatBusy=false;if(token===activeToken&&ack&&ack!==oldAck)void heartbeat()}
}
function paintPC(){
 if(!pc)return;
 for(const b of document.querySelectorAll('[data-sv-music-connect]'))b.setAttribute('aria-pressed',String(!!token));
 if(!view)return;
 view.enable.textContent=consent?'Отозвать разрешение':'Разрешить управление';
 view.detail.textContent=token?'Компьютер подключён. Управляй с iPhone.':consent?'Разрешение сохранено. Восстанавливаем подключение…':'Разреши управление один раз. SEYVEO запомнит этот выбор.';
}
async function startReceiver(){
 if(!pc||!consent||token||starting||suspended)return;
 starting=true;
 try{
  const r=await request('connect-enable',{state:snapshot()});
  if(!r.token)return; // A previous tab may still hold its short lease; retry.
  if(!consent||suspended){await request('connect-disable',{token:r.token});return}
  token=r.token;beatTimer=setInterval(()=>void heartbeat(),800);void heartbeat();
  if(view)view.status.textContent='Пульт подключён.';
 }catch{}finally{starting=false;paintPC()}
}
function releaseReceiver(keepalive=false){
 const old=token;stopLocal();
 return old?request('connect-disable',{token:old},keepalive).catch(()=>{}):Promise.resolve();
}
async function toggleReceiver(){
 if(!view||view.enable.disabled)return;
 const v=view;v.enable.disabled=true;
 try{
  const next=!consent;
  if(!saveConsent(next)){v.status.textContent='Не удалось сохранить разрешение в браузере.';return}
  consent=next;
  if(consent){v.status.textContent='Разрешение сохранено.';await startReceiver()}
  else{await releaseReceiver();v.status.textContent='Разрешение отозвано.'}
 }finally{v.enable.disabled=false;paintPC()}
}
function clock(s){const n=Math.max(0,Math.floor(s||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')}
function disableRemote(){
 if(!view||pc)return;
 for(const b of [view.play,view.prev,view.next,view.favorite,view.seek,view.volume])b.disabled=true;
}
function paintRemote(r){
 if(!view||pc)return;
 remote=r;const s=r.state||{};
 view.detail.textContent=r.online?'Компьютер · подключён':'Компьютер не подключён';
 view.track.textContent=s.title||'Нет выбранной песни';view.artist.textContent=s.artist||'';
 view.play.textContent=s.playing?'Пауза':'Играть';view.favorite.textContent=s.favorite?'★':'☆';view.favorite.setAttribute('aria-label',s.favorite?'Убрать из избранного':'В избранное');
 view.time.textContent=clock(s.position)+' / '+clock(s.duration);
 if(!r.pending&&!commandId&&queuedSlider?.kind!=='seek'&&!view.seek.matches(':active'))view.seek.value=s.duration?Math.min(1,s.position/s.duration):0;
 if(!r.pending&&!commandId&&queuedSlider?.kind!=='volume'&&!view.volume.matches(':active'))view.volume.value=s.volume??0;
 if(commandId&&r.last?.id===commandId){message=r.last.status==='applied'?'Команда выполнена.':r.last.status==='failed'?'Компьютер не выполнил команду.':'Команда истекла.';commandId=null}
 if(!r.online){commandId=null;queuedSlider=null;message='Компьютер недоступен. Проверь, что SEYVEO запущен и управление разрешено.'}
 else if(!s.loaded)message='Открой или добавь музыку на ПК.';
 else if(r.pending)message='Команда выполняется…';
 else if(!commandId&&message==='Компьютер недоступен. Проверь, что SEYVEO запущен и управление разрешено.')message='';
 view.status.textContent=message;
 const disabled=!r.online||!s.loaded;
 view.play.disabled=disabled;view.prev.disabled=view.next.disabled=disabled||!s.canNavigate;
 view.seek.disabled=disabled||s.radio||!s.duration;view.favorite.disabled=disabled||s.radio||!s.trackId;view.volume.disabled=disabled;
 view.status.setAttribute('aria-busy',String(!!r.pending));
}
async function readRemote(){
 if(!d?.open||pc||busy||document.hidden)return;
 busy=true;const current=d;
 try{const r=await request('connect-read');if(d===current)paintRemote(r)}
 catch{if(d===current&&view){view.status.textContent='Нет связи с сервером.';disableRemote()}}
 finally{busy=false;flushSlider()}
}
function flushSlider(){
 if(!d?.open||busy||!remote?.online||remote.pending||!queuedSlider)return;
 const q=queuedSlider;queuedSlider=null;
 if(q.kind==='seek'&&q.trackId!==remote.state?.trackId)return;
 void send(q.kind,q.value);
}
async function send(kind,value){
 if(!remote?.online||!remote.state?.loaded)return;
 if(busy||remote.pending){
  if(kind==='volume'||kind==='seek')queuedSlider={kind,value,trackId:remote.state.trackId};
  return;
 }
 busy=true;const current=d,s=remote.state||{};
 view.status.textContent='Команда выполняется…';
 try{
  const r=await request('connect-command',{kind,value,trackId:s.trackId||''});
  if(d!==current)return;
  commandId=r.commandId||null;message=r.error||'Команда отправлена…';paintRemote(r);
 }catch(e){if(d===current&&view){view.status.textContent=e.message;queuedSlider=null}}
 finally{busy=false;flushSlider();if(d===current)void readRemote()}
}
function el(tag,txt='',cls=''){const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e}
function action(txt,fn){const b=el('button',txt);b.type='button';b.onclick=fn;return b}
function range(label,fn){
 const wrap=el('label',label,'sv-mconnect-range'),input=el('input');input.type='range';input.min='0';input.max='1';input.step='.01';input.disabled=true;input.addEventListener('change',()=>fn(Number(input.value)));wrap.append(input);return {wrap,input};
}
function open(options={}){
 if(d?.open)return;
 const opener=options.opener;
 const dialog=el('dialog','','sv-mconnect-dialog');d=dialog;
 const body=el('div','','sv-mconnect-body'),head=el('header'),grip=action('',()=>{if(dialog.open)dialog.close()});
 grip.className='sv-mconnect-grip';grip.setAttribute('aria-label','Закрыть меню');
 const gripLine=el('span');gripLine.setAttribute('aria-hidden','true');grip.append(gripLine);
 let drag=null;
 grip.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};try{grip.setPointerCapture(e.pointerId)}catch{}});
 grip.addEventListener('pointerup',e=>{if(!drag||drag.id!==e.pointerId)return;const down=e.clientY-drag.y,side=Math.abs(e.clientX-drag.x);drag=null;if(down>32&&down>side&&dialog.open)dialog.close()});
 grip.addEventListener('pointercancel',()=>{drag=null});
 head.append(grip,el('strong','SEYVEO Connect'));body.append(head);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}});
 view={detail:el('p','','sv-mconnect-detail'),status:el('p','','sv-mconnect-status')};view.status.setAttribute('role','status');body.append(view.detail);
 if(pc){
  view.enable=action('',toggleReceiver);view.enable.className='sv-mconnect-primary';body.append(view.enable,el('p','Звук остаётся на компьютере. Браузер должен быть открыт.','sv-mconnect-detail'));paintPC();
 }else{
  view.track=el('h2','Нет выбранной песни');view.artist=el('p','','sv-mconnect-detail');body.append(view.track,view.artist);
  const seek=range('Позиция',v=>send('seek',v));view.seek=seek.input;view.time=el('small','0:00 / 0:00');body.append(seek.wrap,view.time);
  const row=el('div','','sv-mconnect-controls');
  view.prev=action('◀◀',()=>send('previous'));view.play=action('Играть',()=>send(remote?.state?.playing?'pause':'play'));view.next=action('▶▶',()=>send('next'));view.favorite=action('☆',()=>send('favorite',!remote?.state?.favorite));
  view.prev.setAttribute('aria-label','Предыдущий трек');view.next.setAttribute('aria-label','Следующий трек');
  row.append(view.prev,view.play,view.next,view.favorite);body.append(row);
  const volume=range('Громкость плеера ПК',v=>send('volume',v));view.volume=volume.input;body.append(volume.wrap);
  disableRemote();view.detail.textContent='Поиск компьютера…';
 }
 body.append(view.status);dialog.append(body);document.body.append(dialog);
 dialog.addEventListener('close',()=>{clearInterval(pollTimer);pollTimer=null;view=null;d=null;remote=null;queuedSlider=null;commandId=null;message='';dialog.remove();opener?.focus?.({preventScroll:true})},{once:true});
 try{dialog.showModal()}catch{dialog.remove();d=null;view=null;return}
 if(!pc){void readRemote();pollTimer=setInterval(()=>void readRemote(),900)}
}
const css=el('style');css.textContent='.sv-mconnect-dialog{width:min(420px,calc(100vw - 28px));max-height:85vh;overflow:auto;box-sizing:border-box;border:0;border-radius:26px;padding:0;background:#fff;color:#202728;box-shadow:0 12px 60px #0002;font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.sv-mconnect-dialog::backdrop{background:#0003;backdrop-filter:blur(4px)}.sv-mconnect-body{padding:22px;display:grid;gap:12px}.sv-mconnect-body header{position:relative;display:flex;align-items:center;min-height:44px;padding:14px 0 0}.sv-mconnect-body header .sv-mconnect-grip{position:absolute;top:-22px;left:calc(50% - 44px);width:88px;height:36px;min-height:36px;padding:0;display:grid;place-items:center;touch-action:none}.sv-mconnect-grip>span{display:block;width:32px;height:4px;border-radius:9px;background:#a5afb4;pointer-events:none}.sv-mconnect-body header strong{font-size:20px}.sv-mconnect-body button{border:0;background:transparent;color:inherit;min-height:44px;border-radius:14px;padding:8px 12px;font:inherit;cursor:pointer}.sv-mconnect-body button:disabled{opacity:.35}.sv-mconnect-body button,.sv-mconnect-range input{-webkit-tap-highlight-color:transparent}.sv-mconnect-status{min-height:1.4em}.sv-mconnect-body .sv-mconnect-primary{background:#216d68;color:white}.sv-mconnect-body p,.sv-mconnect-body h2{margin:0}.sv-mconnect-detail,.sv-mconnect-status{font-size:14px;color:#586663}.sv-mconnect-controls{display:flex;align-items:center;justify-content:space-around;gap:4px}.sv-mconnect-controls button{min-width:44px}.sv-mconnect-controls button:nth-child(2){font-weight:600}.sv-mconnect-range{display:grid;gap:5px;font-size:13px;color:#586663}.sv-mconnect-range input{width:100%;accent-color:#216d68;box-sizing:border-box}.sv-mconnect-entry{display:flex;align-items:center;justify-content:flex-end;gap:8px;border:0;background:transparent;color:inherit;min-height:44px;padding:6px 12px;margin:0 0 6px auto;font:inherit;cursor:pointer}.sv-mconnect-entry[aria-pressed=true]{color:#216d68}#sayviMusicPage[data-music-view="player"] .sv-now-tools>#svNowDeviceConnect{display:grid!important;place-items:center;flex:0 0 44px;width:44px;height:44px;padding:0;border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0;cursor:pointer}#sayviMusicPage[data-music-view="player"] #svNowDeviceConnect>svg{width:21px!important;height:21px!important;flex-basis:21px;stroke-width:1.55!important}#sayviMusicPage[data-music-view="player"] #svNowDeviceConnect[aria-pressed="true"]{color:#216d68!important}';document.head.append(css);
function entry(compact=false){
 const b=el('button','',compact?'sv-mconnect-player-tool':'sv-mconnect-entry');
 b.type='button';b.dataset.svMusicConnect='1';
 b.innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9V4h18v14h-7M3 13a8 8 0 0 1 8 8M3 17a4 4 0 0 1 4 4M3 21h.01"/></svg>';
 if(!compact)b.append(el('span','SEYVEO Connect'));
 b.setAttribute('aria-label','SEYVEO Connect — управление устройствами');
 b.title='SEYVEO Connect';b.onclick=()=>{
  const output=window.SEYVEO_AUDIO_OUTPUT;
  if(!output?.open?.({title:'SEYVEO Connect',opener:b}))open({opener:b});
 };return b;
}
home.insertBefore(entry(),home.querySelector('#svMusicWelcome')||home.firstChild);
// A remote controller is not a music source. Keep a direct player shortcut.
const queue=$('svNowQueue'),tools=queue?.parentElement;
if(tools){const shortcut=entry(true);shortcut.id='svNowDeviceConnect';tools.insertBefore(shortcut,queue)}
window.SEYVEO_MUSIC_CONNECT=Object.freeze({open,receiverActive:()=>!!token});
if(pc){
 consent=readConsent();
 window.addEventListener('storage',e=>{
  if(e.key!==consentKey&&e.key!==null)return;
  consent=readConsent();
  if(consent)void startReceiver();else void releaseReceiver();
  paintPC();
 });
 window.addEventListener('pagehide',()=>{suspended=true;void releaseReceiver(true)});
 window.addEventListener('pageshow',()=>{suspended=false;consent=readConsent();void startReceiver()});
 window.addEventListener('focus',()=>void startReceiver());
 setInterval(()=>void startReceiver(),3000);
 void startReceiver();paintPC();
}
})();
