/* SEYVEO approved voice · one speaker button in Feather Chat.
 * Natural 1.0x pitch and tempo, long responses divided into bounded phrases.
 * Audio is played through WebAudio unlocked by the original user click.
 * The approved local source voice is never uploaded or overwritten.
 */
(()=>{
 'use strict';
 const explicitOnly=document.currentScript?.hasAttribute('data-sv-explicit-voice')===true;
 let context=null,source=null,request=null,revision=0,starting=false,owner=null;
 let pendingTrace=null,activeJournalId=null;
 // Diagnostic metadata only; never retain raw microphone audio in the browser.
 const setTrace=value=>{pendingTrace={value,at:Date.now()};};
 const deviceName=()=>/iPhone|iPod/i.test(navigator.userAgent||'')?'iPhone':/iPad/i.test(navigator.userAgent||'')?'iPad':/Android/i.test(navigator.userAgent||'')?'Android':/Windows/i.test(navigator.userAgent||'')?'Windows':'other';
 const journalId=()=>{try{return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}catch{return null}};
 const markJournal=(id,status)=>{if(!id)return;try{void fetch('/api/seyveo-private-tts',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({journalEvent:{id,status}})}).catch(()=>{})}catch{}};
 const announce=(stage,message='')=>{
  document.dispatchEvent(new CustomEvent('seyveo:voice-status',{detail:{stage,message,owner}}));
 };
 const splitPhrases=(value,scope)=>{
  // Short natural utterances synthesize much more reliably on local CPU.
  // Emoji and formatting never change the displayed reply, only spoken text.
  let left=String(value||'')
   // Keep the visible message untouched; only prepare the spoken copy.
   .replace(/\r\n?/g,'\n')
   .replace(/!\[([^\]]*)\]\((?:https?:\/\/[^\s)]+|[^\s)]+)\)/giu,'$1')
   .replace(/\[([^\]]+)\]\((?:https?:\/\/[^\s)]+|[^\s)]+)\)/giu,'$1')
   .replace(/https?:\/\/[^\s]+/giu,'')
   .replace(/^\s*>\s?/gm,'')
   .replace(/^\s*(?:[-*+•◦▪▫]|\d+[.)])\s+/gm,'')
   .replace(/[\u200b-\u200d\uFE0E\uFE0F\u20e3]/g,'')
   .replace(/\p{Extended_Pictographic}/gu,'')
   .replace(/[`*_#~|]/g,'')
   .replace(/\s+/g,' ').trim();
  if(scope!=='chat-reply')left=left.slice(0,3000);
  const parts=[];
  const MAX_PHRASE=170;
  // Prefer a complete opening sentence when a long answer needs synthesis.
  if(left.length>MAX_PHRASE){
   const opening=left.match(/^.{14,88}?[!?…](?=\s)|^.{14,86}?\p{L}{3}\.(?=\s+\p{Lu})/u);
   if(opening){parts.push(opening[0]);left=left.slice(opening[0].length).trim()}
  }
  while(left){
   if(left.length<=MAX_PHRASE){if(left.length>1)parts.push(left);break}
   const head=left.slice(0,MAX_PHRASE);
   let cut=Math.max(head.lastIndexOf('. '),head.lastIndexOf('! '),head.lastIndexOf('? '));
   if(cut<60)cut=head.lastIndexOf(' ');
   if(cut<2)cut=MAX_PHRASE;
   else if(/[.!?]/.test(left[cut]))cut++;
   const part=left.slice(0,cut).trim();
   if(part.length>1)parts.push(part);
   left=left.slice(cut).trim();
  }
  return parts;
 };
 let ahead=null;
 const stop=()=>{
  if(ahead){markJournal(ahead.id,'stopped');ahead=null;}
  ++revision;starting=false;
  markJournal(activeJournalId,'stopped');activeJournalId=null;
  const pending=request;request=null;
  if(pending)pending.abort();
  const current=source;source=null;
  if(current){
   current.onended=null;
   try{current.stop()}catch{}
   try{current.disconnect()}catch{}
  }
  announce('idle');owner=null;
 };
 const previousStop=window.SEYVEO_CONVERSATION_STOP_SPEECH;
 if(!explicitOnly)window.SEYVEO_CONVERSATION_STOP_SPEECH=()=>{
  stop();
  if(typeof previousStop==='function')previousStop();
 };
 // Only one pending fetch. Store failures until the current audio ends.
 const preparePart=async(parts,index,ticket,trace,id)=>{
  const abort=new AbortController();
  request=abort;
  const start=performance.now();
  try{
   window.SEYVEO_VOICE_DEBUG?.add('АУДИО запрос: '+parts[index]);
   const response=await fetch('/api/seyveo-private-tts',{
    method:'POST',credentials:'same-origin',signal:abort.signal,
    headers:{'content-type':'application/json'},
    body:JSON.stringify({text:parts[index],journal:trace.enabled,...(trace.enabled?{trace:{id,question:trace.question,route:trace.route,device:trace.device}}:{})})
   });
   window.SEYVEO_VOICE_DEBUG?.add('АУДИО HTTP '+response.status);
   if(!response.ok){
    const data=await response.json().catch(()=>({}));
    throw Error(data.error||'Ошибка голосового сервера: '+response.status);
   }
   if(!/audio\/wav/i.test(response.headers.get('content-type')||''))throw Error('Голос Сэйви недоступен.');
   const headersAt=performance.now();
   const audioData=await response.arrayBuffer();
   if(ticket!==revision)return {};
   const bodyAt=performance.now();
   const decoded=await context.decodeAudioData(audioData);
   if(ticket!==revision)return {};
   window.SEYVEO_VOICE_DEBUG?.add('АУДИО мс: до заголовков '+Math.round(headersAt-start)+', загрузка '+Math.round(bodyAt-headersAt)+', декодирование '+Math.round(performance.now()-bodyAt));
   return {decoded};
  }catch(error){return {error}}
 };
 const playPart=async(parts,index,ticket,trace)=>{
  if(ticket!==revision)return;
  starting=false;
  const ready=ahead; ahead=null;
  const id=ready?ready.id:(trace.enabled?journalId():null);
  activeJournalId=id;
  announce('preparing',parts.length>1?('Часть '+(index+1)+' из '+parts.length):'');
  if(ticket!==revision)return;
  try{
   const {decoded,error}=await (ready?ready.result:preparePart(parts,index,ticket,trace,id));
   if(ticket!==revision)return;
   if(error)throw error;
   if(context.state!=='running')await context.resume();
   if(ticket!==revision)return;
   if(context.state!=='running')throw Error('Браузер заблокировал звук. Нажми динамик ещё раз.');
   const node=context.createBufferSource();
   node.buffer=decoded;
   // Both chat and command replies use the same unmodified audio signal.
   node.playbackRate.value=1;node.detune.value=0;
   node.connect(context.destination);
   source=node;request=null;
   node.onended=()=>{
    if(source!==node)return;
    source=null;
    try{node.disconnect()}catch{}
    if(ticket!==revision)return;
    markJournal(id,'played');activeJournalId=null;
    if(index+1<parts.length)void playPart(parts,index+1,ticket,trace);
    else{announce('idle');owner=null;}
   };
   node.start(0);
   if(index+1<parts.length){
    const nextId=trace.enabled?journalId():null;
    ahead={id:nextId,result:preparePart(parts,index+1,ticket,trace,nextId)};
   }
   announce('playing',parts.length>1?('Часть '+(index+1)+' из '+parts.length):'');
  }catch(error){
   if(ticket!==revision)return;
   request=null;source=null;
   markJournal(id,'error');activeJournalId=null;
   announce('error',String(error?.message||'Не удалось создать звук.'));owner=null;
   console.error('[SEYVEO Voice]',error);
  }
 };
 const read=async (text,scope=null,metadata=null)=>{
  // Pressing the speaker again stops both synthesis and playback.
  const value=pendingTrace&&Date.now()-pendingTrace.at<10000?pendingTrace.value:metadata;
  pendingTrace=null;
  const trace={enabled:window.SEYVEO_DISCREET_MODE!==true,question:typeof value?.question==='string'?value.question.slice(0,300):'',route:typeof value?.route==='string'?value.route.slice(0,100):(scope||'direct-voice'),device:deviceName()};
  if(starting||request||source){stop();return}
  const parts=splitPhrases(text,scope);
  if(!parts.length)return;
  owner=scope;
  // Unlock sound NOW, inside the physical click handler.
  try{
   const AudioEngine=window.AudioContext||window.webkitAudioContext;
   if(!AudioEngine)throw Error('Браузер не поддерживает Web Audio.');
   if(!context)context=new AudioEngine();
   const unlock=context.resume();
   const ticket=++revision;
   starting=true;
   await unlock;
   if(ticket===revision)void playPart(parts,0,ticket,trace);
  }catch(error){
   starting=false;
   announce('error',String(error?.message||error));owner=null;
  }
 };
 // A physical watch gesture can unlock the same audio context before
 // asynchronous speech recognition returns. No recording or synthesis here.
 const prepare=()=>{
  try{
   const AudioEngine=window.AudioContext||window.webkitAudioContext;
   if(!AudioEngine)return;
   if(!context)context=new AudioEngine();
   if(context.state!=='running')void context.resume().catch(()=>{});
  }catch{}
 };
 // Scoped guidance never interrupts another speaker. Only its owner may cancel it.
 const readOwned=(text,scope,metadata=null)=>{if(!scope||starting||request||source){pendingTrace=null;return false}void read(text,scope,metadata);return true};
 const stopOwned=scope=>{if(scope&&owner===scope){stop();return true}return false};
 window.SEYVEO_PRIVATE_VOICE=Object.freeze({read,stop,prepare,readOwned,stopOwned,setTrace,version:'unified-4-prefetch'});
 if(!explicitOnly)window.SEYVEO_CONVERSATION_READ_REPLY=read;
 window.addEventListener('pagehide',stop,{once:true});
})();
