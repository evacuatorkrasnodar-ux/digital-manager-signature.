/* SEYVEO wake-by-name preview. Requires a user gesture and explicit consent.
   Web Speech can transmit audio to a browser speech service. Nothing heard
   before the wake phrase is stored by this application. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const Speech=()=>window.SpeechRecognition||window.webkitSpeechRecognition;
let active=false,armed=false,engine=null,started=0,shortEnds=0,readyMic=false;
let retryTimer=null,questionTimer=null,hintTimer=null,replyTimer=null;
const musicRoute=()=>location.hash==='#sayvi-music';
const allowedRoute=()=>!location.hash||location.hash==='#home'||musicRoute();
const root=document.documentElement;
const musicEntry=$('svMusicWakeToggle');
let replyUntil=0;
const button=$('assistantButton'),status=$('wakeVoiceStatus');
function hint(message){
 const view=$('voiceHint');
 view.textContent=message;view.classList.add('active');
 clearTimeout(hintTimer);
 hintTimer=setTimeout(()=>view.classList.remove('active'),3600);
}
function notify(){document.dispatchEvent(new CustomEvent('seyveo:wake-state',{detail:{active,armed,ready:readyMic}}))}
function state(message){status.hidden=false;$('wakeVoiceLabel').textContent=message;root.classList.toggle('sv-music-wake-active',musicRoute()&&active);root.classList.toggle('sv-music-wake-listening',musicRoute()&&armed);if(musicEntry){musicEntry.setAttribute('aria-pressed',String(active));musicEntry.querySelector('span').textContent=active?'Выключить вызов Сэйви':'Вызов Сэйви голосом'}notify()}
function duck(value){window.SEYVEO_ADAPTIVE_SOUND?.setVoiceDuck?.(value?0.24:1)}
function stop(message=''){
 active=false;armed=false;readyMic=false;
 clearTimeout(retryTimer);clearTimeout(questionTimer);clearTimeout(replyTimer);replyUntil=0;duck(false);
 root.classList.remove('sv-music-wake-active','sv-music-wake-listening');if(musicEntry){musicEntry.setAttribute('aria-pressed','false');musicEntry.querySelector('span').textContent='Вызов Сэйви голосом'}
 const old=engine;engine=null;
 if(old){try{old.abort()}catch{try{old.stop()}catch{}}}
 status.hidden=true;
 button.classList.remove('wake-ready','wake-awake');
 notify();
 if(message)hint(message);
}
function ready(){
 if(!active)return;
 armed=false;clearTimeout(questionTimer);duck(false);
 button.classList.remove('wake-awake');
 button.classList.add('wake-ready');
 state(wakeLabel());
}
function normalize(text){
 return String(text||'').toLowerCase().replace(/ё/g,'е')
  .replace(/[^a-zа-я\s-]/g,' ').replace(/\s+/g,' ').trim();
}
// Read the name at the moment of activation. Never turn microphone on just
// because a saved preference changed. No audio or transcripts are persisted.
const PROFILE='seyveo-first-acquaintance-v1';
const BRAND_WAKE=Object.freeze(['сэйви','сейви','сэйва','сейва','сэй','сей','сейвео','сэйвео','сейвио','сейвеу','сей вео','сей-вео','сейв ео','сейв-ео','seyveo']);
function assistantNames(){
 let preferred='',aliases=[];
 try{
  const profile=JSON.parse(localStorage.getItem(PROFILE)||'null');
  if(typeof profile?.assistantName==='string')preferred=profile.assistantName.trim().slice(0,40);
  if(Array.isArray(profile?.assistantAliases))
   aliases=profile.assistantAliases.filter(name=>typeof name==='string').slice(0,5).map(name=>name.trim().slice(0,40));
 }catch{}
 // Compatibility with the name shown in early preview builds.
 if(preferred==='Мелисса'){preferred='Милисса';aliases=['Мелисса','Мили',...aliases]}
 if(preferred==='Феликс')aliases=['Филя',...aliases];
 if(preferred==='Милисса')aliases=['Мили','Мелисса',...aliases];
 return [...new Set([preferred,...aliases].filter(name=>normalize(name).length>=2))];
}
function wakeLabel(){
 const names=assistantNames().slice(0,2);
 return names.length?'Ожидаю «'+[...new Set(['Сэйви','Сэй',...names])].slice(0,3).join('» или «')+'»':'Ожидаю «Сэйви» или «Сэй»';
}
function wakeTail(text){
 // Word-boundary search without a dynamic regular expression: custom names
 // cannot inject pattern syntax or wake on a substring of another word.
 const phrase=' '+normalize(text).replace(/^(?:эй|привет|слушай)\s+/,'')+' ';
 let match=null;
 const phrases=[...assistantNames(),...BRAND_WAKE];
 for(const item of phrases){
  const name=normalize(item);
  if(name.length<2)continue;
  const found=phrase.indexOf(' '+name+' ');
  if(found===0 && (!match || found<match.start || (found===match.start && name.length>match.length)))
   match={start:found,length:name.length,end:found+name.length+2};
 }
 return match?phrase.slice(match.end).trim():null;
}
function deliver(text){
 const phrase=String(text||'').trim();
 if(!phrase)return;
 if(/^(?:отдыхай|не слушай|выключи (?:голосовой вызов|ожидание имени))$/u.test(normalize(phrase))){stop('Ожидание имени выключено');return}
 if(musicRoute()||window.SEYVEO_MUSIC?.state?.()?.playing===true){
  // Music commands use the same local player. No synthetic second assistant.
  armed=false;clearTimeout(questionTimer);duck(false);button.classList.remove('wake-awake');button.classList.add('wake-ready');
  let action=null;try{action=window.SEYVEO_MUSIC_ACTIONS?.handle?.(phrase)}catch{}
  if(action){
   if(action.status==='recognition-request'){stop();action.open?.();return}
   replyUntil=Date.now()+2200;state(action.message||'Готово');clearTimeout(replyTimer);replyTimer=setTimeout(ready,2200);return;
  }
 }
 stop();
 // The wake phrase is a voice conversation, not an instruction to open
 // the text composer. The shared interpreter opens only requested previews.
 if(typeof window.SEYVEO_VOICE_EXECUTE==='function')window.SEYVEO_VOICE_EXECUTE(phrase);
 else hint('Помощник ещё загружается. Попробуйте снова.');
}
function handleSpeech(text){
 if(!active||document.hidden||!allowedRoute()||Date.now()<replyUntil)return;
 const tail=wakeTail(text);
 if(tail!==null){
  armed=true;button.classList.remove('wake-ready');
  button.classList.add('wake-awake');
  window.SEYVEO_AMBIENT?.exit?.();
  state('Слушаю. Что нужно?');duck(true);
  clearTimeout(questionTimer);
  questionTimer=setTimeout(ready,12000);
  if(tail)deliver(tail);
 }else if(armed)deliver(text);
}
function begin(){
 if(!active||document.hidden||!allowedRoute())return;
 const Ctor=Speech();
 if(!Ctor){stop('Браузер не поддерживает обращение по имени.');return}
 try{
  const sr=new Ctor();
  engine=sr;readyMic=false;sr.lang='ru-RU';sr.continuous=true;sr.interimResults=false;
  sr.maxAlternatives=1;started=Date.now();
  sr.onstart=()=>{
   if(!active||engine!==sr)return;
   readyMic=true;
   if(armed)state('Слушаю. Что нужно?');
   else ready();
  };
  sr.onresult=e=>{
   if(!active||engine!==sr)return;
   for(let i=e.resultIndex||0;i<e.results.length;i++){
    const result=e.results[i];
    if(result.isFinal===false)continue;
    const phrase=result[0]?.transcript;
    if(phrase)handleSpeech(phrase);
   }
  };
  sr.onerror=e=>{
   if(!active||engine!==sr||e.error==='no-speech')return;
   if(['not-allowed','service-not-allowed','audio-capture'].includes(e.error))
    stop('Микрофон недоступен. Проверьте разрешения.');
   else stop('Браузер прервал прослушивание. Включите снова вручную.');
  };
  sr.onend=()=>{
   if(engine!==sr)return;
   engine=null;readyMic=false;
   if(!active)return;
   if(document.hidden||!allowedRoute()){stop();return}
   shortEnds=Date.now()-started<7000?shortEnds+1:0;
   if(shortEnds>1){stop('Браузер завершил ожидание. Включите снова вручную.');return}
   state('Восстанавливаю прослушивание…');
   retryTimer=setTimeout(begin,650);
  };
  state('Включаю микрофон…');sr.start();
 }catch{stop('Браузер не разрешил продолжить прослушивание.')}
}
function start(){
 if(!allowedRoute()){hint('Откройте главную или музыку.');return}
 if(active){stop('Ожидание имени выключено');return}
 if(!Speech()){hint('Обращение по имени не поддерживается этим браузером.');return}
 active=true;armed=false;shortEnds=0;
 const hide=$('hideInput');
 if(hide&&$('ask')&&!$('ask').hidden)hide.click();
 begin();
}
function offer(){
 if(active){stop('Ожидание имени выключено');return}
 if(!Speech()){hint('Ожидание имени недоступно в этом браузере.');return}
 try{
  if(localStorage.getItem('seyveo-wake-consent-v1')==='yes'){start();return}
 }catch{}
 $('wakeVoiceConsent').showModal();
}
$('wakeVoiceMore').addEventListener('click',offer);
musicEntry?.addEventListener('click',()=>{$('svNowMenuClose')?.click();offer()});
// Move the existing indicator out of the home-only container so it also appears over music.
if(status)document.body.append(status);
$('wakeVoiceStop').addEventListener('click',()=>stop('Ожидание имени выключено'));
$('wakeVoiceCancel').addEventListener('click',()=>$('wakeVoiceConsent').close());
$('wakeVoiceConfirm').addEventListener('click',()=>{
 $('wakeVoiceConsent').close();
 try{localStorage.setItem('seyveo-wake-consent-v1','yes')}catch{}
 start();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()});
window.addEventListener('hashchange',()=>{if(!allowedRoute())stop();else if(active){duck(armed);state(armed?'Слушаю. Что нужно?':wakeLabel())}});
window.addEventListener('seyveo:manual-voice',()=>stop());
window.addEventListener('seyveo:profile-changed',()=>{if(active&&!armed)state(wakeLabel())});
window.addEventListener('storage',event=>{if(event.key===PROFILE&&active&&!armed)state(wakeLabel())});
window.addEventListener('pagehide',()=>stop());
window.SEYVEO_WAKE=Object.freeze({offer,stop:()=>stop('Ожидание имени выключено'),state:()=>({active,armed,ready:readyMic,supported:!!Speech()})});
})();
