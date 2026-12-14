import {createLivingDialogue} from '../server/living-dialogue.mjs';
import {buildVoiceHistory} from '../server/voice-dialogue-session.mjs';
import {createNavigationTopicSupport} from '../server/navigation-topic-support.mjs';
import {createVoiceRecovery} from '../server/voice-recovery.mjs';
import {createSpokenLanguageExtension} from '../server/spoken-language-extension.mjs';
import {createReadyVoiceInventory} from './ready-voice-inventory.mjs';
const inventory=createReadyVoiceInventory();
const recovery=createVoiceRecovery();
let inventoryPending=null;
function refreshInventory(){
 if(inventoryPending)return inventoryPending;
 inventory.clear();
 const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),8000);
 inventoryPending=(async()=>{try{
  const res=await fetch('/api/seyveo-dialogue-voice-inventory',{method:'POST',credentials:'same-origin',cache:'no-store',signal:abort.signal});
  if(!res.ok)throw Error('inventory');
  inventory.update(await res.json());
 }catch{inventory.clear()}finally{clearTimeout(timer);inventoryPending=null}})();
 return inventoryPending;
}
const $=id=>document.getElementById(id);
const voice=window.SEYVEO_PRIVATE_VOICE,cmd=window.SEYVEO_COMMAND,scope='living-dialogue-lab';
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const privateHost=loopback||location.hostname.endsWith('.ts.net');
let recognition=null,ending=null,active=false,epoch=0,mode='closed',idleTimer=0,retryTimer=0,dialogue;
const note=text=>{$('log').textContent=($('log').textContent+text+'\n').slice(-12000);$('log').scrollTop=$('log').scrollHeight};
const status=text=>{$('status').textContent=text};
const audioType=type=>{try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}};
const abortError=()=>new DOMException('Cancelled','AbortError');
function releaseMic(){
 if(!recognition)return Promise.resolve();
 if(ending)return ending.promise;
 let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});
 const waiter={promise,resolve,reject,timer:0};ending=waiter;
 // Never assume capture has stopped: only onend releases the microphone.
 waiter.timer=setTimeout(()=>{if(ending===waiter){ending=null;reject(Error('microphone-release-timeout'))}},4000);
 try{recognition.abort()}catch(e){clearTimeout(waiter.timer);ending=null;reject(e)}
 return promise;
}
async function askIntelligence({text,context,voiceStyle},{signal}){
 const history=buildVoiceHistory(context);
 const res=await fetch('/api/seyveo-stream',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:text,history,...(voiceStyle?{voiceStyle}:{})}),signal});
 if(!res.ok||!res.body)throw Error('Сервер интеллекта недоступен: '+res.status);
 const reader=res.body.getReader(),decoder=new TextDecoder();let buffer='',answer='',done=false;
 function consume(line){if(!line.trim())return;const p=JSON.parse(line);if(p.type==='delta'&&typeof p.text==='string')answer+=p.text;else if(p.type==='done'){if(p.truncated===true)throw Error('Незавершённый ответ');done=true}else if(p.type==='error')throw Error(p.text||'Ошибка интеллекта');if(answer.length>2000)throw Error('Ответ длиннее тестового лимита. Задайте короткий вопрос.')}
 try{while(!done){if(signal.aborted)throw abortError();const c=await reader.read();if(c.done)break;buffer+=decoder.decode(c.value,{stream:true});let i;while((i=buffer.indexOf('\n'))!==-1){consume(buffer.slice(0,i));buffer=buffer.slice(i+1);if(done)break}if(buffer.length>100000)throw Error('Некорректный поток')}
 if(!done){buffer+=decoder.decode();consume(buffer)}if(signal.aborted)throw abortError();if(!done||!answer.trim())throw Error('Незавершённый ответ');
 if(/<\/?(?:tool_call|think)>/i.test(answer))throw Error('Служебные теги в ответе: озвучивание отменено');
 return {text:answer.trim()};
 }finally{try{await reader.cancel()}catch{}finally{reader.releaseLock()}}
}
function play(text,{signal}){
 if(signal.aborted)return Promise.reject(abortError());
 return new Promise((resolve,reject)=>{
  let settled=false;let timer;
  const finish=err=>{if(settled)return;settled=true;clearTimeout(timer);document.removeEventListener('seyveo:voice-status',event);signal.removeEventListener('abort',cancel);err?reject(err):resolve()};
  const cancel=()=>{finish(abortError());voice.stopOwned(scope)};
  const event=e=>{if(e.detail?.owner!==scope)return;if(e.detail.stage==='idle')finish();else if(e.detail.stage==='error')finish(Error(e.detail.message||'Голос недоступен'))};
  document.addEventListener('seyveo:voice-status',event);signal.addEventListener('abort',cancel,{once:true});
  timer=setTimeout(()=>{finish(Error('Голосовой ответ не завершился'));voice.stopOwned(scope)},95000);
  audioType('playback');note('Сэйви: '+text);
  try{if(!voice.readOwned(text,scope))finish(Error('Голосовой канал занят'))}catch(e){finish(e)}
 });
}
async function listen(){
 const id=epoch;
 try{await releaseMic()}catch{if(active&&id===epoch){stop();status(recovery.message('microphone'))}return}
 if(!active||id!==epoch||mode!=='listening'||!Rec||document.hidden)return;
 if(recognition)return;
 const r=new Rec();recognition=r;r.lang='ru-RU';r.continuous=false;r.interimResults=false;let phrase='',failed=false;
 r.onresult=e=>{for(let i=e.resultIndex||0;i<e.results.length;i++){if(e.results[i].isFinal!==false)phrase+=(phrase?' ':'')+(e.results[i][0]?.transcript||'')}};
 r.onerror=e=>{if(e.error!=='aborted'&&e.error!=='no-speech'){failed=true;note('Микрофон: '+e.error)}};
 r.onend=()=>{if(recognition!==r)return;recognition=null;const waiter=ending;ending=null;if(waiter){clearTimeout(waiter.timer);waiter.resolve()}if(waiter||!active||id!==epoch||mode!=='listening')return;audioType('playback');if(failed){stop();status(recovery.message('microphone'));return}if(phrase.trim())void accept(phrase);else{status(recovery.message('silence'));clearTimeout(retryTimer);retryTimer=setTimeout(()=>{if(active&&id===epoch&&mode==='listening'&&!document.hidden)void listen()},350)}};
 try{audioType('play-and-record');r.start()}catch(e){recognition=null;note('Не удалось начать запись: '+e.message);stop();status(recovery.message('microphone'))}
}
function phase(p){
 mode=p;clearTimeout(idleTimer);clearTimeout(retryTimer);
 const labels={closed:'Разговор завершён',listening:'Сэйви слушает',thinking:'Сэйви думает',speaking:'Сэйви говорит','releasing-mic':'Завершение записи'};
 status(labels[p]||p);
 if(p==='listening'&&active){idleTimer=setTimeout(()=>stop(),20000);void listen()}
 if(p==='closed'&&active){active=false;++epoch;void releaseMic().catch(()=>{});controls()}
}
function controls(){$('start').disabled=active||!privateHost;$('interrupt').disabled=!active;$('stop').disabled=!active;$('send').disabled=!active}
function stop(){active=false;++epoch;clearTimeout(idleTimer);clearTimeout(retryTimer);dialogue?.close();voice?.stopOwned(scope);void releaseMic().catch(()=>{});controls();status('Разговор завершён')}
async function accept(text){
 if(!active||mode!=='listening')return;
 const id=epoch;note('Ты: '+text);const result=await dialogue.accept(text);
 // Closing a failed current turn advances epoch once in phase('closed').
 // A later restart or explicit interruption still invalidates its result.
 if(id!==epoch&&!(result.kind==='error'&&!active&&mode==='closed'&&epoch===id+1))return;
 if(result.kind==='error'){const message=recovery.message(result.stage==='voice'?'voice':result.stage==='microphone'?'microphone':'general');note(message);stop();status(message)}
}
if(!privateHost||!voice||!cmd||!window.SEYVEO_INTENT_NAV){status('Нужен личный сервер SEYVEO');$('start').disabled=true}
else{
 const support=createNavigationTopicSupport({understandCommand:cmd.understand,understandNavigation:window.SEYVEO_INTENT_NAV.understand});
 const spokenExtension=createSpokenLanguageExtension({understand:cmd.understand,understandQuick:cmd.understandQuick});
 dialogue=createLivingDialogue({understand:support.understand,topics:support.topics,spokenExtension,confirmTopics:true,characterEnabled:true,initiativeEnabled:true,expressionEnabled:true,recoveryEnabled:true,personality:inventory.personality,isReady:inventory.isReady,releaseMic,play,askIntelligence,
 // Only server-verified cached phrases are marked ready.
 existingReply:async({intent})=>{const safe={hello:'Привет!',presence:'Я здесь.',thanks:'Пожалуйста.',identity:'Я Сэйви.'};return {text:safe[intent]||'Давай поговорим.'}},
 executeCommand:async({intent})=>{note('Распознана команда: '+intent+' (не выполнена)');return {text:'Команда распознана. Это испытательный режим.'}},
 clarify:async()=>({text:'Не совсем поняла. Можешь повторить?'}),onPhase:phase});
 $('start').onclick=()=>{voice.prepare();void refreshInventory();$('log').textContent='';dialogue.open();active=true;++epoch;controls();phase('listening')};
 $('interrupt').onclick=()=>{voice.prepare();++epoch;dialogue.interrupt()};
 $('stop').onclick=stop;
 $('form').onsubmit=e=>{e.preventDefault();const text=$('text').value.trim();if(text&&active&&mode==='listening'){$('text').value='';void accept(text)}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
 controls();void refreshInventory();
}
