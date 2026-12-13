import {createLivingDialogue} from '../server/living-dialogue.mjs';
import {createNavigationTopicSupport} from '../server/navigation-topic-support.mjs';
import {createVoiceRecovery} from '../server/voice-recovery.mjs';
import {createVoicePreferences} from '../server/voice-preferences.mjs';
const recovery=createVoiceRecovery();
let storage;try{storage=window.localStorage}catch{}
const preferences=createVoicePreferences(storage);
const $=id=>document.getElementById(id);
const voice=window.SEYVEO_PRIVATE_VOICE,cmd=window.SEYVEO_COMMAND,scope='living-dialogue-lab';
const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
const loopback=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
const privateHost=loopback||location.hostname.endsWith('.ts.net');
let recognition=null,ending=null,active=false,epoch=0,mode='closed',idleTimer=0,dialogue;
const note=text=>{$('log').textContent=($('log').textContent+text+'\n').slice(-12000);$('log').scrollTop=$('log').scrollHeight};
const status=text=>{$('status').textContent=text};
const audioType=type=>{try{if(navigator.audioSession)navigator.audioSession.type=type}catch{}};
const abortError=()=>new DOMException('Cancelled','AbortError');
function releaseMic(){
 if(!recognition)return Promise.resolve();
 if(ending)return ending.promise;
 let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});
 ending={promise,resolve,reject};
 try{recognition.abort()}catch(e){ending=null;reject(e)}
 return promise;
}
async function askIntelligence({text,context},{signal}){
 const history=context.flatMap(t=>[{role:'user',content:t.question.slice(0,250)},{role:'assistant',content:t.answer.slice(0,450)}]);
 const res=await fetch('/api/seyveo-stream',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({message:text,history}),signal});
 if(!res.ok||!res.body)throw Error('Сервер интеллекта недоступен: '+res.status);
 const reader=res.body.getReader(),decoder=new TextDecoder();let buffer='',answer='',done=false;
 function consume(line){if(!line.trim())return;const p=JSON.parse(line);if(p.type==='delta'&&typeof p.text==='string')answer+=p.text;else if(p.type==='done')done=true;else if(p.type==='error')throw Error(p.text||'Ошибка интеллекта');if(answer.length>2000)throw Error('Ответ длиннее тестового лимита. Задайте короткий вопрос.')}
 try{for(;;){const c=await reader.read();if(c.done)break;buffer+=decoder.decode(c.value,{stream:true});let i;while((i=buffer.indexOf('\n'))!==-1){consume(buffer.slice(0,i));buffer=buffer.slice(i+1)}if(buffer.length>100000)throw Error('Некорректный поток')}
 buffer+=decoder.decode();consume(buffer);if(!done||!answer.trim())throw Error('Незавершённый ответ');
 if(/<\/?(?:tool_call|think)>/i.test(answer))throw Error('Служебные теги в ответе: озвучивание отменено');
 return {text:answer.trim()};
 }finally{try{await reader.cancel()}catch{}}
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
 try{await releaseMic()}catch{stop();return}
 if(!active||id!==epoch||mode!=='listening'||!Rec||document.hidden)return;
 if(recognition)return;
 const r=new Rec();recognition=r;r.lang='ru-RU';r.continuous=false;r.interimResults=false;let phrase='',failed=false;
 r.onresult=e=>{for(let i=e.resultIndex||0;i<e.results.length;i++){if(e.results[i].isFinal!==false)phrase+=(phrase?' ':'')+(e.results[i][0]?.transcript||'')}};
 r.onerror=e=>{if(e.error!=='aborted'&&e.error!=='no-speech'){failed=true;note('Микрофон: '+e.error)}};
 r.onend=()=>{if(recognition!==r)return;recognition=null;const waiter=ending;ending=null;waiter?.resolve();if(waiter||!active||id!==epoch||mode!=='listening')return;audioType('playback');if(failed){stop();status(recovery.message('microphone'));return}if(phrase.trim())void accept(phrase);else status(recovery.message('silence'))};
 try{audioType('play-and-record');r.start()}catch(e){recognition=null;note('Не удалось начать запись: '+e.message);status(recovery.message('microphone'))}
}
function phase(p){
 mode=p;clearTimeout(idleTimer);
 const labels={closed:'Разговор завершён',listening:'Сэйви слушает',thinking:'Сэйви думает',speaking:'Сэйви говорит','releasing-mic':'Завершение записи'};
 status(labels[p]||p);
 if(p==='listening'&&active){idleTimer=setTimeout(()=>stop(),20000);void listen()}
 if(p==='closed'&&active){active=false;++epoch;void releaseMic().catch(()=>{});controls()}
}
function controls(){for(const id of ['prefStyle','prefHumor','prefQuestions','prefConsent','prefApply','prefClear'])$(id).disabled=active;$('start').disabled=active||!privateHost;$('interrupt').disabled=!active;$('stop').disabled=!active;$('send').disabled=!active}
function stop(){active=false;++epoch;clearTimeout(idleTimer);dialogue?.close();voice?.stopOwned(scope);void releaseMic().catch(()=>{});controls();status('Разговор завершён')}
async function accept(text){
 if(!active||mode!=='listening')return;
 note('Ты: '+text);const result=await dialogue.accept(text);
 if(result.kind==='error'){const message=recovery.message(result.stage==='voice'?'voice':result.stage==='microphone'?'microphone':'general');note(message);stop();status(message)}
}
if(!privateHost||!voice||!cmd||!window.SEYVEO_INTENT_NAV){status('Нужен личный сервер SEYVEO');$('start').disabled=true}
else{
 const support=createNavigationTopicSupport({understandCommand:cmd.understand,understandNavigation:window.SEYVEO_INTENT_NAV.understand});
 const readPreferences=()=>({style:$('prefStyle').value,humor:$('prefHumor').checked,questions:$('prefQuestions').checked});
 const showPreferences=()=>{const p=preferences.snapshot();$('prefStyle').value=p.style;$('prefHumor').checked=p.humor;$('prefQuestions').checked=p.questions;$('prefConsent').checked=p.saved;};
 showPreferences();
 $('prefApply').onclick=()=>{if(active)return;const value=readPreferences();if($('prefConsent').checked){const r=preferences.save(value,true);$('prefStatus').textContent=r.ok?'Настройки сохранены на этом устройстве.':'Не удалось сохранить. Настройки действуют в этой вкладке.'}else{const r=preferences.clear();preferences.apply(value);$('prefStatus').textContent=r.ok?'Настройки действуют только в этой вкладке.':'Не удалось удалить прежние сохранённые настройки.'}};
 $('prefClear').onclick=()=>{if(active)return;const r=preferences.clear();showPreferences();$('prefStatus').textContent=r.ok?'Настройки сброшены.':'Не удалось удалить сохранённые настройки.'};
 dialogue=createLivingDialogue({understand:support.understand,topics:support.topics,confirmTopics:true,characterEnabled:true,initiativeEnabled:true,expressionEnabled:true,recoveryEnabled:true,isReady:()=>false,releaseMic,play,askIntelligence,
 // No cache inventory is available in this page. Never claim a clip is ready.
 existingReply:async({intent})=>{const safe={hello:'Привет!',presence:'Я здесь.',thanks:'Пожалуйста.',identity:'Я Сэйви.'};return {text:safe[intent]||'Давай поговорим.'}},
 executeCommand:async({intent})=>{note('Распознана команда: '+intent+' (не выполнена)');return {text:'Команда распознана. Это испытательный режим.'}},
 clarify:async()=>({text:'Не совсем поняла. Можешь повторить?'}),onPhase:phase});
 $('start').onclick=()=>{voice.prepare();$('log').textContent='';dialogue.open(preferences.snapshot());active=true;++epoch;controls();phase('listening')};
 $('interrupt').onclick=()=>{voice.prepare();++epoch;dialogue.interrupt()};
 $('stop').onclick=stop;
 $('form').onsubmit=e=>{e.preventDefault();const text=$('text').value.trim();if(text&&active&&mode==='listening'){$('text').value='';void accept(text)}};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
 window.addEventListener('pagehide',stop);
 controls();
}
