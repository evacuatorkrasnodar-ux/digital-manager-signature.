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
 view.play.dataset.playing=String(!!s.playing);view.play.setAttribute('aria-label',s.playing?'Пауза':'Воспроизвести');view.favorite.setAttribute('aria-pressed',String(!!s.favorite));view.favorite.setAttribute('aria-label',s.favorite?'Убрать из избранного':'В избранное');view.detail.dataset.online=String(!!r.online);
 view.elapsed.textContent=clock(s.position);view.remaining.textContent='−'+clock(Math.max(0,(s.duration||0)-(s.position||0)));
 if(!r.pending&&!commandId&&queuedSlider?.kind!=='seek'&&!view.seek.matches(':active'))paintRange(view.seek,s.duration?Math.min(1,s.position/s.duration):0);
 if(!r.pending&&!commandId&&queuedSlider?.kind!=='volume'&&!view.volume.matches(':active'))paintRange(view.volume,s.volume??0);
 if(commandId&&r.last?.id===commandId){message=r.last.status==='applied'?'':r.last.status==='failed'?'Компьютер не выполнил команду.':'Команда истекла.';commandId=null}
 if(!r.online){commandId=null;queuedSlider=null;message='Компьютер недоступен. Проверь, что SEYVEO запущен и управление разрешено.'}
 else if(!s.loaded)message='Открой или добавь музыку на ПК.';
 else if(r.pending)message='';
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
 view.status.textContent='';
 try{
  const r=await request('connect-command',{kind,value,trackId:s.trackId||''});
  if(d!==current)return;
  commandId=r.commandId||null;message=r.error||'';paintRemote(r);
 }catch(e){if(d===current&&view){view.status.textContent=e.message;queuedSlider=null}}
 finally{busy=false;flushSlider();if(d===current)void readRemote()}
}
// Voice and typed commands use the same authenticated receiver and acknowledgements.
// Read actual receiver state, independent of whether the remote dialog is open.
async function deviceState(){
 const data=await request('connect-read');
 return {online:data.online===true,state:data.state||null};
}
let voiceBusy=false;
async function voiceCommand(kind,value){
 if(voiceBusy)return {status:'error',message:'Предыдущая команда ещё выполняется.'};
 voiceBusy=true;
 try{
  const read=await request('connect-read'),s=read.state||{};
  if(kind==='status')return {status:'answer',message:read.online?'Компьютер подключён к SEYVEO.':'Компьютер сейчас не подключён к SEYVEO.'};
  if(!read.online)return {status:'error',message:'Компьютер сейчас недоступен. Проверь, что SEYVEO запущен и управление разрешено.'};
  if(!s.loaded)return {status:'error',message:'На компьютере ещё не выбрана музыка.'};
  if(kind==='volume-status')return {status:'answer',message:'Громкость на компьютере — '+Math.round(s.volume*100)+' процентов.'};
  if(read.pending)return {status:'error',message:'Предыдущая команда ещё выполняется. Попробуй ещё раз.'};
  if(kind==='quieter'||kind==='louder'){value=Math.max(0,Math.min(1,s.volume+(kind==='quieter'?-.1:.1)));kind='volume'}
  const sent=await request('connect-command',{kind,value,trackId:s.trackId||''});
  if(!sent.commandId)return {status:'error',message:sent.error||'Не удалось отправить команду.'};
  for(let i=0;i<18;i++){
   await new Promise(resolve=>setTimeout(resolve,550));
   const state=await request('connect-read');
   if(state.last?.id===sent.commandId){
    if(state.last.status!=='applied')return {status:'error',message:'Компьютер не подтвердил выполнение команды.'};
    const messages={play:'Музыка на компьютере играет.',pause:'Поставила музыку на компьютере на паузу.',next:'Переключила на следующую песню на компьютере.',previous:'Вернула предыдущую песню на компьютере.',favorite:value?'Добавила песню в избранное на компьютере.':'Убрала песню из избранного на компьютере.',volume:'Громкость на компьютере — '+Math.round(value*100)+' процентов.'};
    return {status:'saved',message:messages[kind]||'Команда выполнена на компьютере.'};
   }
   if(!state.online)break;
  }
  return {status:'error',message:'Не получила подтверждение от компьютера. Проверь плеер.'};
 }catch{return {status:'error',message:'Нет связи с SEYVEO Connect.'}}
 finally{voiceBusy=false}
}
function el(tag,txt='',cls=''){const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e}
function action(txt,fn){const b=el('button',txt);b.type='button';b.onclick=fn;return b}
const shapes={
 previous:'<path d="M12 6.5 Q12 5.05 10.7 5.92 L2.95 11.08 Q1.57 12 2.95 12.92 L10.7 18.08 Q12 18.95 12 17.5 Z M22 6.5 Q22 5.05 20.7 5.92 L12.95 11.08 Q11.57 12 12.95 12.92 L20.7 18.08 Q22 18.95 22 17.5 Z"/>',
 next:'<path d="M2 6.5 Q2 5.05 3.3 5.92 L11.05 11.08 Q12.43 12 11.05 12.92 L3.3 18.08 Q2 18.95 2 17.5 Z M12 6.5 Q12 5.05 13.3 5.92 L21.05 11.08 Q22.43 12 21.05 12.92 L13.3 18.08 Q12 18.95 12 17.5 Z"/>',
 play:'<path class="sv-mconnect-play-icon" d="M7.5 6.1 Q7.5 4.5 8.95 5.4 L18.05 11 Q19.65 12 18.05 13 L8.95 18.6 Q7.5 19.5 7.5 17.9 Z"/><path class="sv-mconnect-pause-icon" d="M7.1 3.2h2.5a1 1 0 0 1 1 1v15.6a1 1 0 0 1-1 1H7.1a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1zM14.4 3.2h2.5a1 1 0 0 1 1 1v15.6a1 1 0 0 1-1 1h-2.5a1 1 0 0 1-1-1V4.2a1 1 0 0 1 1-1z"/>',
 favorite:'<path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2-4.6-4.4 6.3-.9Z" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round"/>',
 quiet:'<path d="M4 10h3l5-4v12l-5-4H4z"/>',
 loud:'<path d="M2 10h3l5-4v12l-5-4H2z"/><path d="M13 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" stroke="currentColor" fill="none" stroke-width="1.55" stroke-linecap="round"/>'
};
function glyph(kind){return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+shapes[kind]+'</svg>'}
function transport(kind,label,fn){const b=action('',fn);b.dataset.transport=kind;b.setAttribute('aria-label',label);b.innerHTML=glyph(kind);return b}
function paintRange(input,value){input.value=value;input.style.setProperty('--sv-progress',(Number(input.value)*100)+'%')}
function range(label,fn){
 const wrap=el('div','','sv-mconnect-range'),input=el('input');input.type='range';input.min='0';input.max='1';input.step='.01';input.disabled=true;input.setAttribute('aria-label',label);paintRange(input,0);
 input.addEventListener('input',()=>paintRange(input,Number(input.value)));input.addEventListener('change',()=>fn(Number(input.value)));wrap.append(input);return {wrap,input};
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
 const heading=el('strong','SEYVEO Connect');heading.id='svMConnectHeading';dialog.setAttribute('aria-labelledby',heading.id);head.append(grip,heading);body.append(head);
 dialog.addEventListener('click',e=>{if(e.target===dialog){const rect=dialog.getBoundingClientRect();if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)dialog.close()}});
 view={detail:el('p','','sv-mconnect-detail'),status:el('p','','sv-mconnect-status')};view.status.setAttribute('role','status');body.append(view.detail);
 if(pc){
  view.enable=action('',toggleReceiver);view.enable.className='sv-mconnect-primary';body.append(view.enable,el('p','Звук остаётся на компьютере. Браузер должен быть открыт.','sv-mconnect-detail'));paintPC();
 }else{
  dialog.classList.add('sv-mconnect-remote');view.track=el('h2','Нет выбранной песни');view.artist=el('p','','sv-mconnect-artist');const info=el('div','','sv-mconnect-track');info.append(view.track,view.artist);body.append(info);
  const seek=range('Позиция',v=>send('seek',v));view.seek=seek.input;const timeline=el('div','','sv-mconnect-timeline'),times=el('div','','sv-mconnect-times');view.elapsed=el('small','0:00');view.remaining=el('small','−0:00');times.append(view.elapsed,view.remaining);timeline.append(seek.wrap,times);body.append(timeline);
  const row=el('div','','sv-mconnect-controls');
  view.prev=transport('previous','Предыдущий трек',()=>send('previous'));view.play=transport('play','Воспроизвести',()=>send(remote?.state?.playing?'pause':'play'));view.next=transport('next','Следующий трек',()=>send('next'));view.favorite=transport('favorite','В избранное',()=>send('favorite',!remote?.state?.favorite));
  view.prev.setAttribute('aria-label','Предыдущий трек');view.next.setAttribute('aria-label','Следующий трек');
  row.append(view.prev,view.play,view.next);info.append(view.favorite);body.append(row);
  const volume=range('Громкость плеера ПК',v=>send('volume',v));view.volume=volume.input;const volumeRow=el('div','','sv-mconnect-volume');const quiet=el('span'),loud=el('span');quiet.innerHTML=glyph('quiet');loud.innerHTML=glyph('loud');volumeRow.append(quiet,volume.wrap,loud);body.append(volumeRow);
  disableRemote();view.detail.textContent='Поиск компьютера…';
 }
 body.append(view.status);dialog.append(body);document.body.append(dialog);
 dialog.addEventListener('close',()=>{clearInterval(pollTimer);pollTimer=null;view=null;d=null;remote=null;queuedSlider=null;commandId=null;message='';dialog.remove();opener?.focus?.({preventScroll:true})},{once:true});
 try{dialog.showModal()}catch{dialog.remove();d=null;view=null;return}
 if(!pc){void readRemote();pollTimer=setInterval(()=>void readRemote(),900)}
}
const css=el('style');css.textContent=`
html body .sv-mconnect-dialog{position:fixed;inset:auto 16px 16px auto;margin:0;width:min(410px,calc(100vw - 32px));max-width:none;max-height:calc(100% - 32px);overflow:auto;box-sizing:border-box;border:0;border-radius:26px;padding:0;background:#f8f9fa;color:#202728;box-shadow:0 12px 40px #172a3826;font:16px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
.sv-mconnect-dialog::backdrop{background:rgba(22,34,41,.16)}
.sv-mconnect-body{padding:9px 22px 18px;display:grid;gap:12px}
.sv-mconnect-body header{position:relative;display:flex;align-items:center;justify-content:center;min-height:44px;padding:23px 0 4px;box-sizing:border-box}
.sv-mconnect-body header .sv-mconnect-grip{position:absolute;top:-9px;left:calc(50% - 44px);width:88px;height:36px;min-height:36px;padding:0;display:grid;place-items:center;touch-action:none}
.sv-mconnect-grip>span{display:block;width:32px;height:4px;border-radius:9px;background:#a5afb4;pointer-events:none}
.sv-mconnect-body header strong{font-size:18px;font-weight:650;letter-spacing:-.025em}
.sv-mconnect-body button{border:0;background:transparent;color:inherit;min-height:44px;border-radius:14px;padding:8px 12px;font:inherit;cursor:pointer;box-shadow:none}
.sv-mconnect-body button:disabled{opacity:.35}
.sv-mconnect-body button,.sv-mconnect-range input{-webkit-tap-highlight-color:transparent}
.sv-mconnect-status{min-height:1.4em;font-size:12px;color:#586663;text-align:center}
.sv-mconnect-remote .sv-mconnect-status:empty{display:none}
.sv-mconnect-body .sv-mconnect-primary{background:#216d68;color:white}
.sv-mconnect-body p,.sv-mconnect-body h2{margin:0}
.sv-mconnect-detail{font-size:13px;color:#586663;text-align:center}
.sv-mconnect-remote .sv-mconnect-detail[data-online=true]::before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;vertical-align:2px;border-radius:50%;background:#216d68}
.sv-mconnect-track{position:relative;min-width:0;padding:12px 48px 0 0}
.sv-mconnect-track h2{font-size:23px;line-height:1.22;font-weight:650;letter-spacing:-.025em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sv-mconnect-track .sv-mconnect-artist{font-size:14px;color:#65737a;margin:5px 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sv-mconnect-track button{position:absolute;right:0;bottom:0;width:44px;height:44px;padding:0;display:grid;place-items:center}
.sv-mconnect-track button svg{width:22px;height:22px}
.sv-mconnect-track button[aria-pressed=true] path{fill:currentColor}
.sv-mconnect-timeline{display:grid;gap:0}
.sv-mconnect-times{display:flex;justify-content:space-between;font-size:12px;color:#65737a;font-variant-numeric:tabular-nums}
.sv-mconnect-times small{font-size:inherit}
.sv-mconnect-controls{display:flex;align-items:center;justify-content:center;gap:clamp(20px,8vw,36px);padding:4px 0}
.sv-mconnect-controls button{display:grid;place-items:center;width:52px;height:52px;padding:0;flex:0 0 52px}
.sv-mconnect-controls button svg{width:30px;height:30px}
.sv-mconnect-controls button[data-transport=play]{width:64px;height:64px;flex-basis:64px}
.sv-mconnect-controls button[data-transport=play] svg{width:40px;height:40px}
.sv-mconnect-pause-icon,.sv-mconnect-controls button[data-playing=true] .sv-mconnect-play-icon{display:none}
.sv-mconnect-controls button[data-playing=true] .sv-mconnect-pause-icon{display:inline}
.sv-mconnect-volume{display:flex;align-items:center;gap:10px;padding:6px 0}
.sv-mconnect-volume>span{display:grid;place-items:center;color:#586663;flex:0 0 18px}
.sv-mconnect-volume>span svg{width:18px;height:18px}
.sv-mconnect-range{min-width:0;flex:1}
.sv-mconnect-range input{display:block;appearance:none;-webkit-appearance:none;width:100%;height:28px;margin:0;padding:0;background:transparent;box-sizing:border-box;cursor:pointer;touch-action:none}
.sv-mconnect-range input::-webkit-slider-runnable-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(231,239,237,.32) 0%,rgba(137,174,169,.18) 16%,transparent 40%,transparent 66%,rgba(8,28,26,.24) 100%),linear-gradient(90deg,#103a37 0%,#195a56 20%,#216d68 52%,#387e77 77%,#195a56 100%),linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;background-size:var(--sv-progress,0%) 100%,var(--sv-progress,0%) 100%,100% 100%!important;background-position:left center!important;background-repeat:no-repeat!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important;}
.sv-mconnect-range input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;margin-top:-9px;border:0;border-radius:50%;background:#b4bdc0 url('/assets/seyveo-chrome-slider-thumb.webp') center/cover no-repeat;box-shadow:0 1px 3px #0003}
.sv-mconnect-range input::-moz-range-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(231,239,237,.32) 0%,rgba(137,174,169,.18) 16%,transparent 40%,transparent 66%,rgba(8,28,26,.24) 100%),linear-gradient(90deg,#103a37 0%,#195a56 20%,#216d68 52%,#387e77 77%,#195a56 100%),linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;background-size:var(--sv-progress,0%) 100%,var(--sv-progress,0%) 100%,100% 100%!important;background-position:left center!important;background-repeat:no-repeat!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important;}
.sv-mconnect-range input::-moz-range-thumb{width:24px;height:24px;border:0;border-radius:50%;background:#b4bdc0 url('/assets/seyveo-chrome-slider-thumb.webp') center/cover no-repeat}
.sv-mconnect-range input:disabled{opacity:.4}
@media(max-width:600px){html body .sv-mconnect-dialog{inset:auto 6px max(6px,env(safe-area-inset-bottom)) 6px;width:auto;max-height:calc(100% - 20px)}}
.sv-mconnect-entry{display:flex;align-items:center;justify-content:flex-end;gap:8px;border:0;background:transparent;color:inherit;min-height:44px;padding:6px 12px;margin:0 0 6px auto;font:inherit;cursor:pointer}.sv-mconnect-entry[aria-pressed=true]{color:#216d68}#sayviMusicPage[data-music-view="player"] .sv-now-tools>#svNowDeviceConnect{display:grid!important;place-items:center;flex:0 0 44px;width:44px;height:44px;padding:0;border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0;cursor:pointer}#sayviMusicPage[data-music-view="player"] #svNowDeviceConnect>svg{width:21px!important;height:21px!important;flex-basis:21px;stroke-width:1.55!important}#sayviMusicPage[data-music-view="player"] #svNowDeviceConnect[aria-pressed="true"]{color:#216d68!important}
`;document.head.append(css);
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
window.SEYVEO_MUSIC_CONNECT=Object.freeze({open,voiceCommand,deviceState,isLocalReceiver:()=>pc,receiverActive:()=>!!token});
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
