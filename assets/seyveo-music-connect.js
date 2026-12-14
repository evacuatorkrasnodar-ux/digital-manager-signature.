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
 const controller=new AbortController();
 const deadline=setTimeout(()=>controller.abort(),action==='connect-publish'?8000:5000);
 try{
  const r=await fetch('/api/seyveo-shared-profile',{method:'POST',credentials:'same-origin',cache:'no-store',keepalive,signal:controller.signal,headers:{'content-type':'application/json'},body:JSON.stringify({action,...payload})});
  if(!r.ok)throw Error('Нет связи с SEYVEO Connect.');
  const result=await r.json();
  if(controller.signal.aborted)throw Error('Время ожидания SEYVEO Connect истекло.');
  return result;
 }finally{clearTimeout(deadline)}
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
 if(!m||(!s.loaded&&c.kind!=='select'))return false;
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
 case 'select':case 'queue-select':{
  const row=m.recognitionLibrary?.().find(x=>x.id===c.trackId);
  if(!row)return false;
  const ok=c.kind==='select'?m.studioSelect?.(row.file,true):m.queueSelect?.(row.file,true);
  if(ok!==true)return false;
  for(let i=0;i<25;i++){const state=snapshot();if(state.trackId===c.trackId&&state.playing)return true;await new Promise(resolve=>setTimeout(resolve,100))}
  return false;
 }
 case 'queue-next':case 'queue-last':case 'queue-remove':{
  const row=m.recognitionLibrary?.().find(x=>x.id===c.trackId);
  return !!row&&m.queueFileAction?.(row.file,c.kind.slice(6))===true;
 }
 case 'queue-clear':return m.queueFileAction?.(null,'clear')===true;
 default:return false;
 }
}
let catalogSignature='',catalogCheckAt=0,catalogBusy=false,lastBeatOk=0;
function stopLocal(){catalogSignature='';catalogCheckAt=0;lastBeatOk=0;token=null;ack=null;clearInterval(beatTimer);beatTimer=null}
async function publishCatalog(activeToken){
 if(catalogBusy||Date.now()-catalogCheckAt<1800)return;
 catalogBusy=true;
 try{
 catalogCheckAt=Date.now();
 const m=music();if(!m)return;
 const rows=(m.browseTracks?.()||[]).slice(0,1000).map(x=>({id:x.artKey,title:x.title,artist:x.artist,album:x.album,favorite:x.favorite}));
 const q=m.queueSnapshot?.(),items=q?[q.current,...q.upcoming].filter(Boolean).slice(0,1000):[];
 const signature=JSON.stringify([rows,items]);
 if(signature===catalogSignature)return;
 const response=await request('connect-publish',{token:activeToken,catalog:rows,queue:items});
 if(response.online&&token===activeToken)catalogSignature=signature;
 }catch(error){console.warn('[SEYVEO Connect] Каталог:',error)}finally{catalogBusy=false}
}
async function heartbeat(){
 if(!token||beatBusy)return;
 beatBusy=true;const activeToken=token,oldAck=ack;
 try{
  const r=await request('connect-heartbeat',{token:activeToken,state:snapshot(),ack:oldAck});
  if(token!==activeToken)return;
  if(!r.online||r.invalid){stopLocal();paintPC();if(view)view.status.textContent=consent?'Восстанавливаем подключение…':'Управление отключено.';return}
  lastBeatOk=Date.now();ack=null;
  if(r.command){let ok=false;try{ok=await execute(r.command)}catch{}if(token===activeToken)ack={id:r.command.id,ok}}
  if(token===activeToken&&!ack)void publishCatalog(activeToken);
 }catch(error){console.warn('[SEYVEO Connect] Связь ПК:',error);if(token===activeToken&&Date.now()-lastBeatOk>12000){stopLocal();paintPC()}}finally{beatBusy=false;if(token===activeToken&&ack&&ack!==oldAck)void heartbeat()}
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
  token=r.token;lastBeatOk=Date.now();beatTimer=setInterval(()=>void heartbeat(),800);void heartbeat();
  if(view)view.status.textContent='Управление через SEYVEO Connect доступно.';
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
// Voice and typed commands use the same authenticated receiver and acknowledgements.
// Read actual receiver state, independent of whether the remote dialog is open.
async function deviceState(){
 const data=await request('connect-read');
 return {...data,online:data.online===true,state:data.state||null};
}
let voiceBusy=false;
async function voiceCommand(kind,value,explicitTrackId,expectedSession=null){
 if(voiceBusy)return {status:'error',message:'Предыдущая команда ещё выполняется.'};
 voiceBusy=true;
 try{
  const read=await request('connect-read'),s=read.state||{};
  if(kind==='status')return {status:'answer',message:read.online?'Компьютер подключён к SEYVEO.':'Компьютер сейчас не подключён к SEYVEO.'};
  if(!read.online)return {status:'error',message:'Компьютер сейчас недоступен. Проверь, что SEYVEO запущен и управление разрешено.'};
  if(typeof read.session!=='string'||!read.session||(expectedSession!==null&&read.session!==expectedSession))return {status:'error',message:'Подключение изменилось. Дождись обновления состояния плеера и повтори команду.'};
  if(!s.loaded&&kind!=='select')return {status:'error',message:'На компьютере ещё не выбрана музыка.'};
  if(kind==='volume-status')return {status:'answer',message:'Громкость на компьютере — '+Math.round(s.volume*100)+' процентов.'};
  if(read.pending)return {status:'error',message:'Предыдущая команда ещё выполняется. Попробуй ещё раз.'};
  if(kind==='quieter'||kind==='louder'){value=Math.max(0,Math.min(1,s.volume+(kind==='quieter'?-.1:.1)));kind='volume'}
  const sent=await request('connect-command',{kind,value,trackId:explicitTrackId||s.trackId||'',session:read.session});
  if(!sent.commandId)return {status:'error',message:sent.error||'Не удалось отправить команду.'};
  for(let i=0;i<18;i++){
   await new Promise(resolve=>setTimeout(resolve,550));
   const state=await request('connect-read');
   if(!state.online||state.session!==read.session)break;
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
// One remote target for every existing music surface. No second playback UI.
let selected='local',current=null,library=[],remoteQueue=[],catalogVersion=null,refreshBusy=false,refreshTimer=0,actionBusy=false,sliderTimer=0,sliderJob=null,epoch=0,readFailures=0,nextPollAt=0;
const pollDelay=failures=>Math.min(12000,1200*2**Math.min(4,Math.max(0,failures)));
function clearRemoteCache(){clearTimeout(sliderTimer);sliderJob=null;library=[];remoteQueue=[];catalogVersion=null;}
const notify=()=>{try{music()?.refreshDevice?.()}catch(error){console.error('[SEYVEO Connect] Интерфейс:',error)}document.dispatchEvent(new CustomEvent('seyveo:connect-state'));};
async function readRows(isQueue,version){
 const rows=[];
 for(let offset=0;offset<1000;offset+=100){
  const page=await request('connect-catalog',{offset,queue:isQueue});
  if(!page.online||page.version!==version)throw Error('Каталог обновился.');
  rows.push(...page.items);if(rows.length>=page.total||page.items.length===0)break;
 }
 return rows;
}
async function refreshTarget(force=false){
 if(selected!=='pc'||refreshBusy||voiceBusy||document.hidden||(!force&&Date.now()<nextPollAt))return;
 refreshBusy=true;const generation=epoch;
 try{
  const data=await request('connect-read');if(generation!==epoch)return;
  if(!data.online||current?.session!==data.session)clearRemoteCache();
  readFailures=data.online?0:Math.min(4,readFailures+1);
  nextPollAt=Date.now()+pollDelay(readFailures);
  current=data;notify();
  const version=data.catalogVersion;
  if(data.online&&version!==catalogVersion){
   try{const rows=await readRows(false,version),next=await readRows(true,version);if(generation!==epoch)return;
    library=rows.map((r,i)=>({...r,artKey:r.id,index:i,saved:false,addedAt:0,playedAt:0,genreTags:[]}));remoteQueue=next;catalogVersion=version;
   }catch{}
  }
  if(generation!==epoch)return;
  current=data;notify();
 }catch(error){console.warn('[SEYVEO Connect] Запрос состояния:',error);if(generation===epoch){readFailures=Math.min(4,readFailures+1);nextPollAt=Date.now()+pollDelay(readFailures);clearRemoteCache();current={online:false,state:current?.state||null};notify()}}
 finally{refreshBusy=false}
}
function selectDevice(target,initialState){
 if(pc||!['local','pc'].includes(target))return false;
 if(target===selected){if(target==='pc')void refreshTarget(true);return true}
 ++epoch;clearTimeout(sliderTimer);sliderJob=null;
 if(target==='pc'&&!audio.paused)audio.pause();
 selected=target;current=target==='pc'&&initialState?.online?initialState:null;readFailures=0;nextPollAt=0;library=[];remoteQueue=[];catalogVersion=null;
 clearInterval(refreshTimer);refreshTimer=0;
 if(target==='pc'){refreshTimer=setInterval(()=>void refreshTarget(),1200);void refreshTarget()}
 notify();return true;
}
function targetState(){return selected==='pc'?{online:current?.online===true,state:current?.state||null,library,queue:remoteQueue,loading:!current||!!current.online&&catalogVersion!==current.catalogVersion}:null}
async function dispatch(kind,value,id,session=current?.session){
 if(selected!=='pc'||actionBusy||!current?.online||!session||current.session!==session)return false;
 actionBusy=true;const generation=epoch;
 try{const result=await voiceCommand(kind,value,id,session);if(generation===epoch&&result.status!=='saved'&&result.status!=='answer')music()?.deviceMessage?.(result.message);return result.status==='saved'}
 finally{actionBusy=false;if(generation===epoch)void refreshTarget()}
}
function control(kind,value,id){
 if(selected!=='pc')return false;
 if(!current?.online||!current.session){music()?.deviceMessage?.('Компьютер недоступен.');return false}
 if(kind==='seek'||kind==='volume'){
  sliderJob={kind,value,id:kind==='seek'?(current?.state?.trackId||''):id,session:current.session};clearTimeout(sliderTimer);
  const flush=()=>{if(!sliderJob||selected!=='pc')return;if(actionBusy){sliderTimer=setTimeout(flush,150);return}const job=sliderJob;sliderJob=null;if(!current?.online||job.session!==current.session||(job.kind==='seek'&&job.id!==(current?.state?.trackId||'')))return;void dispatch(job.kind,job.value,job.id,job.session)};
  sliderTimer=setTimeout(flush,180);return true;
 }
 if(actionBusy){music()?.deviceMessage?.('Предыдущая команда ещё выполняется.');return false}
 void dispatch(kind,value,id);return true;
}
function el(tag,txt='',cls=''){const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e}
function action(txt,fn){const b=el('button',txt);b.type='button';b.onclick=fn;return b}
function open(options={}){
 if(!pc){selectDevice('pc');return true}
 if(d?.open)return;
 const opener=options.opener;
 const dialog=el('dialog','','sv-mconnect-dialog');d=dialog;
 const body=el('div','','sv-mconnect-body'),head=el('header'),grip=action('',()=>dialog.close());
 grip.className='sv-mconnect-grip';grip.setAttribute('aria-label','Закрыть меню');grip.append(el('span'));
 head.append(grip,el('strong','SEYVEO Connect'));body.append(head);
 view={detail:el('p','','sv-mconnect-detail'),status:el('p','','sv-mconnect-status')};
 view.enable=action('',toggleReceiver);view.enable.className='sv-mconnect-primary';body.append(view.detail,view.enable,view.status);paintPC();
 dialog.append(body);document.body.append(dialog);
 dialog.addEventListener('close',()=>{view=null;d=null;dialog.remove();opener?.focus?.({preventScroll:true})},{once:true});
 try{dialog.showModal()}catch{dialog.remove();d=null;view=null}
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
window.SEYVEO_MUSIC_CONNECT=Object.freeze({open,voiceCommand,deviceState,isLocalReceiver:()=>pc,receiverActive:()=>!!token,selectDevice,selectedDevice:()=>selected,selectionVersion:()=>epoch,targetState,control});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(pc){void startReceiver();void heartbeat()}else void refreshTarget(true)}});
window.addEventListener('online',()=>{if(pc){void startReceiver();void heartbeat()}else void refreshTarget(true)});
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
