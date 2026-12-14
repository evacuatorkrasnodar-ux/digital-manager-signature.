/* SEYVEO Voice Wake · explicitly enabled Web Speech preview.
 * Browser speech service may receive audio. No pre-wake transcript is stored.
 * Pause recognition during approved voice playback; no background microphone. */
(()=>{
'use strict';
const $=id=>document.getElementById(id),root=document.documentElement;
const Speech=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
const musicRoute=()=>location.hash==='#sayvi-music';
const allowedRoute=()=>!location.hash||location.hash==='#home'||musicRoute();
const status=$('wakeVoiceStatus'),button=$('assistantButton'),musicEntry=$('svMusicWakeToggle');
let active=false,armed=false,readyMic=false,replying=false,dialogue=false,followUp=false,engine=null;
let musicSession=false,musicUntil=0;
let lastHeard='',lastRoute='wake-handler',requestController=null;
const CONSENT='seyveo-wake-consent-v1',AUTO='seyveo-wake-auto-v1';
let autoBlocked=false,needsTap=false;
const pref=k=>{try{return localStorage.getItem(k)}catch{return null}};
const savePref=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let retryTimer=0,questionTimer=0,replyTimer=0,hintTimer=0,started=0,shortEnds=0,ticket=0;
const snapshot=()=>({active,armed,ready:readyMic,replying,dialogue,mode:dialogue?'dialogue':'commands',supported:!!Speech(),automatic:pref(AUTO)==='yes',needsTap});
function hint(message){const view=$('voiceHint');if(!view)return;view.textContent=message;view.classList.add('active');clearTimeout(hintTimer);hintTimer=setTimeout(()=>view.classList.remove('active'),3600)}
function notify(){document.dispatchEvent(new CustomEvent('seyveo:wake-state',{detail:snapshot()}))}
function state(message){
 if(status)status.hidden=!active&&!needsTap;const toggle=$('wakeVoiceStop');if(toggle)toggle.textContent=needsTap?'Включить':'Выключить';
 root.classList.toggle('sv-wake-mic-ready',active&&readyMic&&!replying);const label=$('wakeVoiceLabel');if(label)label.textContent=message;
 root.classList.toggle('sv-music-wake-active',musicRoute()&&active);
 root.classList.toggle('sv-music-wake-listening',musicRoute()&&(armed||replying));
 button?.classList.toggle('wake-ready',active&&readyMic&&!armed&&!replying);
 button?.classList.toggle('wake-awake',active&&(armed||replying));
 if(musicEntry){musicEntry.setAttribute('aria-pressed',String(active));const span=musicEntry.querySelector('span');if(span)span.textContent=active?'Выключить вызов Сэйви':'Вызов Сэйви голосом'}
 notify();
}
function duck(on){window.SEYVEO_ADAPTIVE_SOUND?.setVoiceDuck?.(on?.24:1)}
function suspend(){clearTimeout(retryTimer);const old=engine;engine=null;readyMic=false;if(old){try{old.abort()}catch{try{old.stop()}catch{}}}}
function stop(message=''){
 lastHeard='';lastRoute='wake-handler';
 window.SEYVEO_COMMAND?.clearConversation?.('voice');
 window.SEYVEO_LOCAL_ACTIONS?.clearPendingReminder?.();
 needsTap=false;musicSession=false;musicUntil=0;
 requestController?.abort();requestController=null;
 const wasReplying=replying;active=false;armed=false;replying=false;dialogue=false;followUp=false;++ticket;
 clearTimeout(questionTimer);clearTimeout(replyTimer);suspend();duck(false);
 if(wasReplying)window.SEYVEO_PRIVATE_VOICE?.stopOwned?.('wake-command');
 state('');if(message)hint(message);
}
function disable(){autoBlocked=true;savePref(AUTO,'no');stop('Голосовое ожидание выключено');}
function failed(message){stop(message);autoBlocked=true;if(pref(AUTO)==='yes'){needsTap=true;state('Микрофон не активен. Нажмите «Включить».')}}
function norm(text){return String(text||'').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[,.!?;:]+/g,' ').replace(/\s+/g,' ').trim()}
const PROFILE='seyveo-first-acquaintance-v1';
const BRAND=['сэйви','сейви','сэйва','сейва','сэй','сей','сейвео','сэйвео','сейвио','сейвеу','сей вео','сей-вео','сейв ео','сейв-ео','seyveo'];
function names(){let custom=[];try{const p=JSON.parse(localStorage.getItem(PROFILE)||'null');custom=[p?.assistantName,...(Array.isArray(p?.assistantAliases)?p.assistantAliases.slice(0,5):[])].filter(x=>typeof x==='string').map(x=>norm(x.slice(0,40))).filter(x=>x.length>=2&&!/^(?:феликс|филя)$/u.test(x))}catch{}return [...new Set([...BRAND,...custom])].sort((a,b)=>b.length-a.length)}
function wakeTail(text){
 const raw=String(text||'').trim(),lead=raw.match(/^(?:(?:эй|привет|слушай)[,!.:\s]+)?/iu)?.[0]||'',rest=raw.slice(lead.length);
 const clean=rest.toLocaleLowerCase('ru-RU').replace(/ё/g,'е');
 for(const name of names()){if(!clean.startsWith(name))continue;const next=clean[name.length];if(next&&!/[\s,!.?:—-]/u.test(next))continue;return rest.slice(name.length).replace(/^[\s,!.?:—-]+/u,'').trim()}
 return null;
}
// Explicitly enabled wake mode only; no background mic or generic wake word.
function musicContext(){const st=window.SEYVEO_MUSIC?.state?.();return musicSession&&(st?.playing||Date.now()<musicUntil);}
function renewMusic(){musicSession=true;musicUntil=Date.now()+45000;}
function showReady(){return !readyMic?'Подключаю микрофон…':musicContext()?'Сэйви · быстрые команды музыки':'Ожидаю «Сэйви» или «Сэй»';}
function finishAction(action){
 lastRoute=action.intent||'wake-handler';
 const ok=['requested','changed','unchanged','answer','paused'].includes(action.status);
 const media=/^(?:music\.|radio\.)/.test(action.intent||'');
 if(media&&ok){
  renewMusic();
  if(/^(?:music\.(?:play|pause|next|previous|quieter|louder|volume|restart|favorite|mute|unmute)|radio\.play)$/.test(action.intent)&&action.status!=='answer'){
   hint(action.message||'Готово');ready();return;
  }
 }
 if(action.status==='recognition-request'){stop();action.open?.();return}
 if(action.status==='clarify'||action.followUp===true)followUp=true;
 reply(action.message||'Не удалось получить результат.');
}
function ready(){if(!active)return;lastHeard='';lastRoute='wake-handler';window.SEYVEO_COMMAND?.clearConversation?.('voice');window.SEYVEO_LOCAL_ACTIONS?.clearPendingReminder?.();armed=false;dialogue=false;followUp=false;clearTimeout(questionTimer);duck(false);state(showReady())}
function arm(){armed=true;duck(true);state(dialogue?'Слушаю дальше…':'Слушаю. Что нужно?');clearTimeout(questionTimer);questionTimer=setTimeout(ready,12000)}
function listenAgain(){
 if(!active)return;
 if(document.hidden||!allowedRoute()||document.querySelector('dialog[open]')){stop();return}
 replying=false;shortEnds=0;
 if(dialogue||followUp){followUp=false;arm()}else ready();
 clearTimeout(retryTimer);retryTimer=setTimeout(begin,350);
}
function reply(message){
 if(!active)return;const text=String(message||'').trim();if(!text){listenAgain();return}
 const id=++ticket;replying=true;armed=false;clearTimeout(questionTimer);clearTimeout(replyTimer);suspend();duck(true);state(text);
 const finish=()=>{if(active&&replying&&id===ticket){clearTimeout(replyTimer);listenAgain()}};
 const voice=window.SEYVEO_PRIVATE_VOICE;
 if(!voice?.readOwned){hint(text);replyTimer=setTimeout(finish,1400);return}
 replyTimer=setTimeout(()=>{if(active&&replying&&id===ticket)stop('Голосовой ответ не завершился. Включите вызов снова.');},60000);
 const metadata={question:lastHeard,route:lastRoute};lastHeard='';lastRoute='wake-handler';
 try{if(!voice.readOwned(text,'wake-command',metadata)){hint(text);replyTimer=setTimeout(finish,1400)}}catch{finish()}
}
function deliver(text){
 const phrase=String(text||'').trim(),q=norm(phrase);if(!phrase)return;
 if(/^(?:не слушай|выключи (?:голосовой вызов|ожидание имени|микрофон))$/u.test(q)){disable();return}
 if(/^(?:отдыхай|до связи|закончим разговор|хватит разговаривать)$/u.test(q)){disable();return}
 if(/^(?:давай поговорим|давай пообщаемся|поговорим|режим разговора)$/u.test(q)){window.SEYVEO_COMMAND?.clearConversation?.('voice');dialogue=true;reply('Я рядом. Рассказывай.');return}
 let action=null;try{
 const cmd=window.SEYVEO_COMMAND;
 const device=cmd?.handleConnect?.(phrase,{scope:'voice'});
 if(device){
  replying=true;armed=false;clearTimeout(questionTimer);suspend();duck(true);state('Связываюсь с устройством…');
  const id=++ticket;
  Promise.resolve(device).then(out=>{if(active&&id===ticket)finishAction(out)}).catch(()=>{if(active&&id===ticket)reply('Нет связи с устройством.')});
  return;
 }
 // Explicit name or armed turn may start music, but ambiguous phrases need music context.
 const awaiting=cmd?.hasPendingConversation?.('voice');
 const pending=window.SEYVEO_LOCAL_ACTIONS?.followPendingLocal?.(phrase)||window.SEYVEO_LOCAL_ACTIONS?.beginCreation?.(phrase);
 if(pending){cmd?.clearConversation?.();finishAction(pending);return;}
 action=(!awaiting&&(musicContext()||(!dialogue&&window.SEYVEO_MUSIC?.state?.()?.playing))?cmd?.handleQuick?.(phrase,'voice'):null)||cmd?.handle?.(phrase,{scope:'voice'})||window.SEYVEO_MUSIC_ACTIONS?.handle?.(phrase);
 }catch{}
 if(action){finishAction(action);return}
 // Questions following an explicit invocation can continue within the existing timed dialogue.
 if(/^(?:(?:а )?(?:скажи|расскажи|объясни|ты знаешь|ты не знаешь|почему|зачем|кто|что|где|когда|как|сколько)(?:\s|$))/u.test(q))dialogue=true;
 if(typeof window.SEYVEO_VOICE_EXECUTE!=='function'){reply('Помощник ещё загружается. Попробуй снова.');return}
 replying=true;armed=false;clearTimeout(questionTimer);suspend();duck(true);state(dialogue?'Обрабатываю запрос…':'Выполняю команду…');
 const id=++ticket;let answered=false;
 const controller=new AbortController();requestController?.abort();requestController=controller;
 const finish=(text,options)=>{if(answered||!active||id!==ticket||controller.signal.aborted)return;answered=true;if(requestController===controller)requestController=null;if(options?.followUp===true)followUp=true;reply(text)};
 let pending;
 try{pending=window.SEYVEO_VOICE_EXECUTE(phrase,{reply:finish,hint:finish,progress:text=>{if(active&&id===ticket)state(text)},commandsOnly:!dialogue,signal:controller.signal})}catch{finish('Не удалось обработать запрос.')}
 if(pending&&typeof pending.then==='function')Promise.resolve(pending).catch(()=>finish('Не удалось обработать запрос.'));
 if(!answered&&active&&id===ticket)replyTimer=setTimeout(()=>{if(active&&replying&&id===ticket){controller.abort();if(requestController===controller)requestController=null;listenAgain()}},pending&&typeof pending.then==='function'?22000:2500);
}
function handleSpeech(text){
 if(!active||replying||document.hidden||!allowedRoute()||document.querySelector('dialog[open]'))return;
 const tail=wakeTail(text);
 if(tail!==null){lastHeard=String(text);lastRoute='wake-handler';window.SEYVEO_AMBIENT?.exit?.();arm();if(tail)deliver(tail);else{followUp=true;reply('Слушаю.')}}else if(armed){lastHeard=String(text);lastRoute='wake-handler';deliver(text);}else if(musicContext()){
 if(/^(?:отдыхай|не слушай|выключи микрофон|выключи голосовой вызов)$/u.test(norm(text))){disable();return}
 const cmd=window.SEYVEO_COMMAND;
 // Only exact known music commands, never arbitrary conversation or another app action.
 if(cmd?.understandQuick?.(text)){lastHeard=String(text);lastRoute='wake-handler';const action=cmd.handleQuick(text);if(action)finishAction(action)}
}
}
function begin(){
 if(!active||replying||engine||document.hidden||!allowedRoute())return;
 if(document.querySelector('dialog[open]')){stop();return}
 const Ctor=Speech();if(!Ctor){failed('Браузер не поддерживает обращение по имени.');return}
 try{
  const sr=new Ctor();engine=sr;readyMic=false;sr.lang='ru-RU';sr.continuous=true;sr.interimResults=false;sr.maxAlternatives=1;started=Date.now();
  sr.onstart=()=>{if(!active||engine!==sr)return;readyMic=true;if(armed)arm();else ready()};
  sr.onresult=e=>{if(!active||engine!==sr)return;for(let i=e.resultIndex||0;i<e.results.length;i++){if(engine!==sr||replying)break;const x=e.results[i];if(x.isFinal!==false&&x[0]?.transcript)handleSpeech(x[0].transcript)}};
  sr.onerror=e=>{if(!active||engine!==sr||e.error==='no-speech')return;failed(['not-allowed','service-not-allowed','audio-capture'].includes(e.error)?'Микрофон недоступен. Проверьте разрешения.':'Браузер прервал прослушивание. Включите снова вручную.')};
  sr.onend=()=>{if(engine!==sr)return;engine=null;readyMic=false;if(!active||replying)return;if(document.hidden||!allowedRoute()){stop();return}shortEnds=Date.now()-started<7000?shortEnds+1:0;if(shortEnds>1){failed('Браузер завершил ожидание. Включите снова вручную.');return}state('Восстанавливаю прослушивание…');retryTimer=setTimeout(begin,650)};
  state('Включаю микрофон…');sr.start();
 }catch{failed('Браузер не разрешил продолжить прослушивание.')}
}
function start(automatic=false){
 if(document.hidden||!allowedRoute()||document.querySelector('dialog[open]'))return;
 if(active)return;if(!Speech()){failed('Обращение по имени не поддерживается этим браузером.');return}
 if(!automatic){autoBlocked=false;window.SEYVEO_PRIVATE_VOICE?.prepare?.();}
 needsTap=false;active=true;shortEnds=0;
 if(!automatic&&$('ask')&&!$('ask').hidden)$('hideInput')?.click();begin();
}
function maybeAuto(){
 if(active||autoBlocked||document.hidden||!allowedRoute()||document.querySelector('dialog[open]')||pref(CONSENT)!=='yes'||pref(AUTO)!=='yes')return;
 start(true);
}
function offer(){
 if(active){disable();return}
 if(!Speech()){hint('Ожидание имени недоступно в этом браузере.');return}
 if(pref(CONSENT)==='yes'&&pref(AUTO)==='yes'){start();return}
 const check=$('wakeVoiceAuto');if(check)check.checked=pref(AUTO)==='yes';
 $('wakeVoiceConsent')?.showModal();
}
$('wakeVoiceMore')?.addEventListener('click',offer);
musicEntry?.addEventListener('click',()=>{$('svNowMenuClose')?.click();offer()});
if(status)document.body.append(status);
$('wakeVoiceStop')?.addEventListener('click',()=>needsTap?start():disable());
$('wakeVoiceCancel')?.addEventListener('click',()=>$('wakeVoiceConsent')?.close());
$('wakeVoiceConfirm')?.addEventListener('click',()=>{savePref(CONSENT,'yes');savePref(AUTO,$('wakeVoiceAuto')?.checked?'yes':'no');$('wakeVoiceConsent')?.close();start()});
document.addEventListener('seyveo:voice-status',e=>{if(!active||!replying||e.detail?.owner!=='wake-command')return;const stage=e.detail?.stage;if(stage==='idle'||stage==='error'){if(stage==='error')hint('Голос недоступен. Ответ показан текстом.');clearTimeout(replyTimer);listenAgain()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else{autoBlocked=false;maybeAuto()}});
window.addEventListener('hashchange',()=>{if(!allowedRoute())stop();else if(active&&!replying){duck(armed);state(armed?'Слушаю. Что нужно?':showReady())}else if(!active)maybeAuto()});
window.addEventListener('seyveo:manual-voice',()=>{autoBlocked=true;stop()});
window.addEventListener('pagehide',()=>stop());
window.addEventListener('pageshow',()=>maybeAuto());
new MutationObserver(records=>{if(active&&records.some(r=>r.target.tagName==='DIALOG'&&r.target.open))stop()}).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
window.SEYVEO_WAKE=Object.freeze({offer,stop:disable,state:snapshot});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',maybeAuto,{once:true});else maybeAuto();
})();