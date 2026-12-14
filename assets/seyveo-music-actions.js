/* SEYVEO Music · explicit Russian voice/text actions on the existing local player.
 * Never claims access to streaming catalogs or iOS hardware volume. */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const msg=text=>{const el=$('sayviMusicStatus');if(el){el.textContent=text;el.hidden=false}};
const namePart=s=>String(s||'').replace(/\s+/g,' ').trim().replace(/^[«"']|[»"']$/g,'');
// V584: on-demand, read-only diagnostics. Never change audio, storage or transport.
function diagnosticIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return false;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 return /^(?:проверь (?:аудиодвижок|аудиотракт|аудиосистему|плеер|систему звука)|(?:самодиагностика|диагностика) (?:аудиодвижка|аудиотракта|плеера|системы звука)|почему (?:нет звука|не играет музыка|не работает звук|музыка не играет))$/.test(q);
}
function classifyDiagnostic(x){
 const report=(code,message)=>Object.freeze({status:'diagnostic',code,message:message+' Настройки и воспроизведение не изменены.'});
 if(!x?.music||!x.audio)return report('unavailable','Не удалось получить состояние плеера. Откройте приложение заново, если ошибка повторяется.');
 const {music:m,audio:a,bridge:b,adaptive:d}=x;
 if(m.libraryLoading&&!m.loaded)return report('library-loading','Музыкальная библиотека ещё загружается. Дождитесь завершения.');
 if(!m.loaded||m.trackIndex<0)return report('no-track','Трек не выбран. Выберите запись или радиостанцию.');
 if(a.error){const causes={1:'Загрузка записи прервана.',2:'Ошибка получения аудиоданных.',3:'Ошибка декодирования записи.',4:'Источник или формат не поддерживается.'};return report('media-error',(causes[a.error]||'Плеер сообщает об ошибке источника.')+' Попробуйте повторно выбрать запись или другой источник.')}
 if(a.ended)return report('ended','Воспроизведение завершилось.');
 if(a.paused)return report('paused','Плеер на паузе. Нажмите Play, если хотите продолжить.');
 if(b?.active&&b.contextState&&b.contextState!=='running')return report('context-interrupted','Web Audio не в состоянии running ('+b.contextState+'). Дождитесь восстановления или нажмите Play после паузы.');
 if(a.seeking)return report('seeking','Выполняется перемотка. Проверку слышимости лучше повторить после неё.');
 if(Number.isFinite(a.readyState)&&a.readyState<3)return report('buffering',m.source==='radio'?'Радиопоток ожидает данные. Проверьте соединение или выберите другую станцию.':'Плеер ожидает аудиоданные. Если это не проходит, повторно выберите запись.');
 if(a.muted||Number.isFinite(d?.base)&&d.base===0||!b?.active&&a.volume===0)return report('muted','Обнаружено программное отключение звука или нулевая громкость. Проверьте громкость плеера.');
 if(d?.pausing||d?.startPending||d?.voiceDuck<1)return report('envelope','Активно плавное управление громкостью или приглушение для речи. Проверьте повторно после завершения.');
 if(m.source==='radio')return report('radio','Радио воспроизводится в прямом тракте, без DSP Sound Lab. Системную громкость и слышимость проверить не могу.');
 if(b?.studioMode&&!b.studioActive)return report('studio-unavailable','Sound Lab выбран, но его DSP сейчас не активен. Откройте Sound Lab или повторно запустите запись вручную.');
 if(b?.needsGraph&&!b.active)return report('native-fallback','Используется прямое воспроизведение вместо Web Audio. Некоторые программные регулировки могут быть недоступны.');
 if(d?.phase==='unsupported'||d?.phase==='limited')return report('analysis-limited','Анализ Adaptive Sound ограничен или недоступен для текущего источника. Это не означает неисправность акустики.');
 if(b?.active&&b.contextState==='running')return report('running','Плеер и Web Audio сообщают о работе. Слышимость на выходе, аппаратную громкость и состояние колонок программно не подтверждаю.');
 return report('native','Плеер сообщает о воспроизведении. Используется обычный аудиотракт; фактическую слышимость и аппаратную громкость проверить не могу.');
}
function diagnose(){
 const read=fn=>{try{return fn()}catch{return null}};
 const music=window.SEYVEO_MUSIC,bridge=window.SEYVEO_MOBILE_AUDIO,adaptive=window.SEYVEO_ADAPTIVE_SOUND,a=$('sayviMusicAudio');
 const m=read(()=>music?.state?.()),b=read(()=>bridge?{active:bridge.active?.(),needsGraph:bridge.needsGraph,studioMode:bridge.studioMode?.(),studioActive:bridge.studioActive?.(),contextState:bridge.diagnostics?.()?.contextState}:null);
 const d=read(()=>adaptive?{phase:adaptive.state?.()?.phase,base:adaptive.baseVolume?.(),...adaptive.diagnostics?.()}:null);
 const audio=read(()=>a?{paused:a.paused,ended:a.ended,seeking:a.seeking,error:a.error?.code||0,muted:a.muted,volume:a.volume,readyState:a.readyState}:null);
 return classifyDiagnostic({music:m,audio,bridge:b,adaptive:d});
}
// V585: explicit recovery requests only; preserve transport and user preferences.
function recoveryIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return false;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 return /^(?:восстанови (?:звук|аудиодвижок|аудиотракт|работу плеера)|(?:устрани|исправь) (?:сбой звука|сбой аудиодвижка|ошибку аудиодвижка))$/.test(q);
}
let lastRecovery=-Infinity;
function recoverCore(fromStudio=false){
 const result=(code,message)=>Object.freeze({status:'recovery',code,message});
 const read=fn=>{try{return fn()}catch{return null}};
 if(document.hidden||(!fromStudio&&$('svSoundLabDialog')?.open))return result('blocked','Восстановление недоступно в фоне или вне текущего окна Sound Lab.');
 const a=$('sayviMusicAudio'),m=read(()=>window.SEYVEO_MUSIC?.state?.()),b=window.SEYVEO_MOBILE_AUDIO,d=window.SEYVEO_ADAPTIVE_SOUND;
 if(!a||!m?.loaded||m.trackIndex<0||m.source!=='local-file'||!m.playing||a.paused||a.ended||a.seeking||a.error||a.muted)return result('blocked','Не возобновляю остановленную запись, радио или источник с ошибкой. Проверьте плеер вручную.');
 const mix=read(()=>window.SEYVEO_MUSIC?.diagnostics?.()),ad=read(()=>d?.diagnostics?.()),base=read(()=>d?.baseVolume?.());
 if(!mix||mix.mixPhase!=='idle'||mix.activeDecks!==1||!ad||ad.pausing||ad.startPending||!Number.isFinite(base)||base<=0)return result('blocked','Идёт переход, плавная пауза либо состояние громкости неизвестно. Восстановление не выполнено.');
 const report=diagnose();
 if(report.code!=='context-interrupted')return result('no-action',report.message+' Безопасная автоматическая операция для этого состояния не требуется или недоступна.');
 if(typeof b?.recoverInterrupted!=='function')return result('unsupported','Повторный запуск Web Audio недоступен. Настройки не изменены.');
 const now=Date.now();if(now-lastRecovery<5000)return result('cooldown','Повторная попытка пока ограничена. Проверьте состояние аудиодвижка.');
 lastRecovery=now;
 const state=read(()=>b.recoverInterrupted());
 if(state==='requested'||state==='pending')return result(state,'Запрошено восстановление текущего Web Audio без запуска новой записи. Результат ещё не подтверждён; попросите проверить аудиодвижок.');
 if(state==='running')return result('running','Web Audio уже работает. Настройки не изменены.');
 if(state==='fallback')return result('fallback','Встроенный аудиотракт переключился на резервный путь. Проверьте состояние плеера.');
 return result('blocked','Безопасно восстановить текущий тракт не удалось. Настройки не сбрасываю.');
}
// V586: bounded, session-local instability indicators; no timers or audio changes.
function stabilityIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return false;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 return /^(?:проверь стабильность (?:звука|аудиодвижка|плеера|аудиотракта)|оцен[иь] стабильность (?:звука|аудиодвижка|плеера|аудиотракта)|есть ли риск (?:сбоя звука|сбоя аудиодвижка)|прогноз стабильности звука)$/.test(q);
}
const stabilityWindow=60000;
function stabilityStep(state,event,now,key,eligible){
 if(!Number.isFinite(now)||!key||!eligible)return {key:null,last:Number.isFinite(now)?now:0,episodes:[],waiting:false};
 if(state.key!==key||now<state.last)state={key,last:now,episodes:[],waiting:false};
 const episodes=state.episodes.filter(t=>now-t>=0&&now-t<=stabilityWindow);
 let waiting=state.waiting;
 if(event==='playing')waiting=false;
 if(event==='waiting'&&!waiting){episodes.push(now);waiting=true}
 return {key,last:now,episodes:episodes.slice(-12),waiting};
}
function stabilityAssessment(state,now,key,eligible,pressure=false){
 if(!eligible||!key||!Number.isFinite(now)||state.key!==key||now<state.last)return {level:'unknown',episodes:0,pressure:false};
 const episodes=state.episodes.filter(t=>now-t>=0&&now-t<=stabilityWindow).length;
 return {level:episodes>=3?'elevated':episodes>=2||pressure?'watch':episodes===1?'observed':'no-signal',episodes,pressure:!!pressure};
}
let stabilityMemory={key:null,last:0,episodes:[],waiting:false};
function stabilitySnapshot(){
 try{
  const a=$('sayviMusicAudio'),m=window.SEYVEO_MUSIC?.state?.(),mix=window.SEYVEO_MUSIC?.diagnostics?.(),ad=window.SEYVEO_ADAPTIVE_SOUND?.diagnostics?.();
  const id=m?.source==='radio'?m.stationId:m?.trackId,key=id?m.source+':'+id:null;
  const eligible=!!(a&&m?.playing&&key&&!document.hidden&&!a.paused&&!a.ended&&!a.seeking&&!a.error&&a.currentTime>1&&mix?.mixPhase==='idle'&&mix.activeDecks===1&&!ad?.pausing&&!ad?.startPending);
  const p=ad?.performance,pressure=!!(p?.busy&&Number.isFinite(p.maxSliceMs)&&Number.isFinite(p.budgetMs)&&p.budgetMs>0&&p.maxSliceMs>p.budgetMs);
  return {key,eligible,pressure};
 }catch{return {key:null,eligible:false,pressure:false}}
}
function stabilityEvent(event){
 const {key,eligible}=stabilitySnapshot(),now=performance.now();
 // Start observing only after actual playback; reset across source changes and pauses.
 if(event==='reset'){stabilityMemory={key:null,last:now,episodes:[],waiting:false};return}
 stabilityMemory=stabilityStep(stabilityMemory,event,now,key,eligible);
}
function stabilityReport(){
 const x=stabilitySnapshot(),r=stabilityAssessment(stabilityMemory,performance.now(),x.key,x.eligible,x.pressure);
 const messages={unknown:'Недостаточно наблюдений текущего непрерывного воспроизведения.',elevated:'За последнюю минуту наблюдались повторные ожидания аудиоданных. Риск дальнейших прерываний повышен; проверьте источник или соединение.',watch:'Есть признаки нагрузки или повторного ожидания аудиоданных. Стоит понаблюдать за воспроизведением.',observed:'Зафиксирован один эпизод ожидания аудиоданных; этого недостаточно для вывода о нестабильности.', 'no-signal':'В наблюдаемом интервале нет зафиксированных ожиданий аудиоданных. Это не гарантия отсутствия будущих сбоев.'};
 return Object.freeze({status:'stability',...r,message:messages[r.level]+(r.level==='unknown'?'':' Эпизодов за последние 60 секунд: '+r.episodes+'.')+' Настройки и звук не изменены.'});
}
const stabilityAudio=$('sayviMusicAudio');
if(stabilityAudio){
 for(const name of ['playing','waiting'])stabilityAudio.addEventListener(name,()=>stabilityEvent(name));
 for(const name of ['loadstart','emptied','pause','ended','error','seeking'])stabilityAudio.addEventListener(name,()=>stabilityEvent('reset'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stabilityEvent('reset')});
}
// V587: one decision policy, session-only opt-in for event-driven recovery.
function systemIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return '';
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 if(/^(?:проверь интеллект звука|отчет ядра интеллекта|покажи состояние интеллекта звука|единая диагностика звука|проверь весь интеллект звука|отчет интеллекта звука|проверь все способности звука)$/.test(q))return 'core';
 if(/^(?:проверь систему звука целиком|проверь и восстанови звук|комплексная проверка звука|проведи комплексную диагностику звука)$/.test(q))return q==='проверь и восстанови звук'?'recover':'check';
 if(/^(?:включи|разреши) автоматическое восстановление(?: звука)?$/.test(q))return 'on';
 if(/^(?:выключи|отключи|запрети) автоматическое восстановление(?: звука)?$/.test(q))return 'off';
 return '';
}
// V590: one policy for explicit, observational and opted-in automatic decisions.
function unifiedDecision(code,level,experience,mode='check',enabled=false){
 if(mode==='auto'){
  if(!enabled||code!=='context-interrupted')return 'no-action';
  if(!experience||typeof experience.hold!=='boolean'||typeof experience.awaiting!=='boolean')return 'manual';
  if(experience.hold)return 'experience-hold';
  if(experience.awaiting)return 'observation-pending';
  return 'recover';
 }
 if(code==='context-interrupted')return mode==='recover'?'recover':'offer-recovery';
 if(['running','native','radio','analysis-limited'].includes(code))return level==='elevated'||level==='watch'?'observe':'no-action';
 if(['paused','ended','no-track','library-loading','seeking','envelope'].includes(code))return 'wait';
 return 'manual';
}
let autoRecovery=false,autoBusy=false,autoEpisode=false,lastAutoOutcome=null;
function systemReport(mode='check',fromStudio=false){
 const diag=diagnose(),risk=stabilityReport(),before=experienceStatus(),decision=unifiedDecision(diag.code,risk.level,before,mode,autoRecovery);
 if(mode==='check'&&['context-interrupted','media-error','studio-unavailable','native-fallback','buffering'].includes(diag.code))recordSystemMemory(diag.code);
 const action=decision==='recover'?recover(fromStudio):null;
 const experience=experienceStatus();
 const advice={ 'offer-recovery':'Можно запросить безопасное восстановление Web Audio.',observe:'Рекомендую проверить источник и соединение при повторении ожиданий.', 'no-action':'Автоматическое вмешательство не требуется.',wait:'Не вмешиваюсь в текущее состояние плеера.',manual:'Требуется ручная проверка; настройки не меняю.'};
 return Object.freeze({status:'system',coreVersion:590,decision,diagnostic:diag.code,level:risk.level,episodes:risk.episodes,action:action?.code||null,autoRecovery,experienceHold:experience.hold,observationPending:experience.awaiting,message:(mode==='core'?'Единое ядро интеллекта звука V590. ':'')+diag.message+' '+risk.message+' '+(action?.message||advice[decision]||'')+(memorySummary().interrupted>=3?' В локальной истории есть повторные сообщения о прерывании Web Audio; это не доказывает отдельные сбои.':'')+' '+experienceAdvice(experience)+' Автовосстановление '+(autoRecovery?'разрешено на эту сессию.':'выключено.')});
}
function systemCommand(mode,fromStudio=false){
 if(mode==='on'||mode==='off'){
  autoRecovery=mode==='on';autoEpisode=false;lastAutoOutcome=null;
  return Object.freeze({status:'system',autoRecovery,message:autoRecovery?'Автовосстановление разрешено до перезагрузки страницы, только для прерванного Web Audio при активной локальной записи вне Sound Lab.':'Автовосстановление выключено. Звук и настройки не изменены.'});
 }
 return systemReport(mode,fromStudio);
}
function systemEvent(){
 if(!autoRecovery||autoBusy||document.hidden||$('svSoundLabDialog')?.open)return;
 const diag=diagnose();
 if(diag.code!=='context-interrupted'){if(['running','native','radio','paused','ended','no-track'].includes(diag.code))autoEpisode=false;return}
 if(autoEpisode)return;
 autoEpisode=true;autoBusy=true;
 try{const experience=experienceStatus(),decision=unifiedDecision(diag.code,'unknown',experience,'auto',autoRecovery);if(decision!=='recover'){lastAutoOutcome=decision;return}
  const action=recover(false);lastAutoOutcome=action.code;
  // Do not announce success before Web Audio actually reports a running state.
  if(['requested','pending','fallback'].includes(action.code))msg(action.message);
 }finally{autoBusy=false}
}
if(stabilityAudio){
 stabilityAudio.addEventListener('waiting',systemEvent);
 document.addEventListener('seyveo:audio-route',systemEvent);
 for(const name of ['loadstart','pause','ended','emptied'])stabilityAudio.addEventListener(name,()=>{autoEpisode=false});
}
// V588: bounded local technical memory. No track IDs, titles or audio are persisted.
const systemMemoryKey='seyveo.system.recovery.memory.v1',systemMemoryLimit=40;
const systemMemoryKinds=new Set(['requested','pending','fallback','blocked','unsupported','running-observed','unconfirmed','retry-timeout','context-interrupted','media-error','studio-unavailable','native-fallback','buffering']);
function sanitizeSystemMemory(value){
 return Array.isArray(value)?value.filter(x=>typeof x==='string'&&systemMemoryKinds.has(x)).slice(-systemMemoryLimit):[];
}
let systemMemory=[],systemMemoryStored=true,systemPending=null;
try{systemMemory=sanitizeSystemMemory(JSON.parse(window.localStorage.getItem(systemMemoryKey)||'[]'))}catch{systemMemoryStored=false}
function saveSystemMemory(){
 try{window.localStorage.setItem(systemMemoryKey,JSON.stringify(systemMemory));systemMemoryStored=true}catch{systemMemoryStored=false}
}
function recordSystemMemory(kind){
 if(!systemMemoryKinds.has(kind))return;
 systemMemory=[...systemMemory,kind].slice(-systemMemoryLimit);saveSystemMemory();
}
function memoryIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return '';
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 if(/^(?:покажи историю сбоев|отчет о восстановлении звука|что ты помнишь о сбоях звука|память аудиосистемы)$/.test(q))return 'report';
 if(/^(?:очисти историю сбоев звука|очисти память восстановления звука)$/.test(q))return 'clear';
 return '';
}
function pendingSource(){
 try{const a=$('sayviMusicAudio'),m=window.SEYVEO_MUSIC?.state?.();return a&&!a.paused&&!a.ended&&!a.seeking&&!a.error&&m?.playing&&m.source==='local-file'&&m.trackId?m.trackId:null}catch{return null}
}
function settleSystemPending(cancel=false){
 if(!systemPending)return;
 const elapsed=performance.now()-systemPending.at;
 if(cancel||elapsed<0||pendingSource()!==systemPending.source){systemPending=null;recordSystemMemory('unconfirmed');return}
 let running=false;
 try{const b=window.SEYVEO_MOBILE_AUDIO;running=!!b?.active?.()&&b.diagnostics?.()?.contextState==='running'}catch{}
 if(elapsed>10000){systemPending=null;recordSystemMemory(running?'unconfirmed':'retry-timeout');return}
 if(running){systemPending=null;recordSystemMemory('running-observed')}
}
function recover(fromStudio=false){
 settleSystemPending();
 const before=diagnose(),source=pendingSource(),action=recoverCore(fromStudio);
 if(before.code==='context-interrupted'&&['requested','pending','fallback','blocked','unsupported'].includes(action.code)){
  recordSystemMemory(action.code);
  if(['requested','pending'].includes(action.code)&&source&&!systemPending){systemPending={source,at:performance.now()};settleSystemPending()}
  else if(action.code==='fallback'&&systemPending)settleSystemPending(true);
 }
 return action;
}
function memorySummary(){
 settleSystemPending();
 const counts=Object.create(null);for(const kind of systemMemory)counts[kind]=(counts[kind]||0)+1;
 return Object.freeze({events:systemMemory.length,requested:counts.requested||0,pending:counts.pending||0,runningObserved:counts['running-observed']||0,fallback:counts.fallback||0,unconfirmed:counts.unconfirmed||0,retryTimeout:counts['retry-timeout']||0,blocked:counts.blocked||0,unsupported:counts.unsupported||0,interrupted:counts['context-interrupted']||0,stored:systemMemoryStored,awaiting:!!systemPending});
}
function memoryCommand(mode){
 if(mode==='clear'){
  systemPending=null;systemMemory=[];
  try{window.localStorage.removeItem(systemMemoryKey);systemMemoryStored=true}catch{systemMemoryStored=false}
  return {status:'system-memory',message:'История технических событий очищена в текущей сессии.'+(systemMemoryStored?' Локальная копия удалена.':' Не удалось удалить локальную копию.')+' Профили звука не изменены.'};
 }
 const m=memorySummary();
 return {status:'system-memory',...m,message:'Техническая память: '+m.events+' последних событий из '+systemMemoryLimit+'. Запросов восстановления: '+m.requested+', уже ожидавших восстановления: '+m.pending+', наблюдений работающего Web Audio после запроса: '+m.runningObserved+', переходов на резервный тракт: '+m.fallback+', неподтверждённых: '+m.unconfirmed+', истечений срока наблюдения: '+m.retryTimeout+'.'+(m.awaiting?' Есть незавершённое наблюдение.':'')+(m.stored?' История хранится локально.':' Хранилище недоступно; история только в текущей сессии.')+' Работа Web Audio не доказывает слышимость или причину восстановления.'};
}
if(stabilityAudio){
 document.addEventListener('seyveo:audio-route',()=>settleSystemPending());
 stabilityAudio.addEventListener('playing',()=>settleSystemPending());
 for(const event of ['loadstart','pause','ended','emptied','seeking','error'])stabilityAudio.addEventListener(event,()=>settleSystemPending(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)settleSystemPending(true)});
}
// V589: conservative experience policy, never treat cancellations as failures.
function experiencePolicy(history){
 let setbacks=0,observed=0;
 for(const kind of history){
  if(kind==='running-observed'){observed++;setbacks=0}
  else if(kind==='fallback'||kind==='retry-timeout')setbacks=Math.min(2,setbacks+1);
 }
 return {setbacks,observed,hold:setbacks>=2};
}
function experienceStatus(){
 settleSystemPending();
 const e=experiencePolicy(systemMemory);
 return Object.freeze({...e,awaiting:!!systemPending});
}
function experienceAdvice(e){
 return e.hold?'Опыт восстановления: два результата без подтверждения возврата Web Audio. Дополнительные автоматические попытки приостановлены; доступна явная команда восстановления.':e.awaiting?'Опыт восстановления: наблюдение ещё не завершено.':e.setbacks?'Опыт восстановления: ранее зафиксирован переход на резервный тракт или истечение срока наблюдения.':'Опыт восстановления: оснований для дополнительной блокировки нет.';
}
function experienceIntent(raw){
 if(typeof raw!=='string'||raw.length>420)return false;
 const q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').trim().replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ').trim();
 return /^(?:покажи опыт восстановления|что ты узнала о восстановлении звука|почему приостановлено автовосстановление|отчет об опыте восстановления)$/.test(q);
}
function experienceReport(){
 const e=experienceStatus();
 return Object.freeze({status:'system-experience',...e,message:experienceAdvice(e)+' Наблюдений работающего Web Audio в сохранённой истории: '+e.observed+'. Ручное управление и ограничения безопасности сохраняются.'});
}
// Connect commands target only the selected remote player. Never fall back to
// the phone's audio element, even if the PC is offline or its state is stale.
function remoteMusicAction(q,target,connect,{musicFocused=false}={}){
 if(!target)return null;
 let kind='',value;
 if(/^(?:(?:включи|запусти|поставь|продолжи)\s+(?:мою\s+)?музык[уауы]|продолжи воспроизведение|играй дальше)$/.test(q))kind='play';
 else if(/^(?:пауза|поставь (?:музыку )?на паузу|останови музыку|приостанови (?:музыку|воспроизведение))$/.test(q))kind='pause';
 else if(/^(?:следующ(?:ий|ую) (?:трек|песню)|переключи на следующ(?:ий|ую)|переключи (?:трек|песню|музыку)|пропусти (?:трек|песню)|предыдущ(?:ий|ую) (?:трек|песню)|верни предыдущ(?:ий|ую))$/.test(q))kind=/предыдущ/.test(q)?'previous':'next';
 else if(/^(?:добавь (?:эту )?(?:песню|трек) в избранное|поставь звездочку|убери (?:эту )?(?:песню|трек) из избранного)$/.test(q)){kind='favorite';value=!q.startsWith('убери');}
 else if(/^(?:(?:сделай|убавь|уменьши|прибавь|увеличь)\s+(?:музыку|звук|громкость)(?:\s+(?:тише|громче))?|сделай\s+(?:потише|погромче|тише|громче)|(?:музыку|звук|громкость)\s+(?:потише|погромче|тише|громче)|(?:потише|погромче|тише|громче)\s+(?:музыку|звук|громкость)|(?:тише|громче|потише|погромче))$/.test(q)){
  if(/^(?:сделай\s+)?(?:тише|громче|потише|погромче)$/.test(q)&&!target.state?.playing&&!musicFocused)return null;
  if(!/громче|тише|прибавь|увеличь|убавь|уменьши/.test(q))return {status:'clarify',message:'Уточни, сделать музыку на ПК громче или тише.'};
  kind=/громче|прибавь|увеличь/.test(q)&&!/тише|убавь|уменьши/.test(q)?'louder':'quieter';
 }
 if(!kind)return null;
 if(!target.online)return {status:'unavailable',message:'Выбран компьютер, но связи с ним нет. На этом устройстве ничего не меняю.'};
 if(!target.state?.loaded)return {status:'missing',message:'На компьютере ещё не выбрана музыка.'};
 if(kind==='favorite'&&(!target.state.playing||target.state.radio||!target.state.trackId))return {status:'unavailable',message:'Звёздочку можно поставить только текущей песне во время воспроизведения.'};
 if(kind==='louder'||kind==='quieter'){
  const old=target.state.volume;
  if(!Number.isFinite(old)||old<0||old>1)return {status:'unavailable',message:'Не удалось определить громкость плеера на компьютере.'};
  value=Math.max(0,Math.min(1,Math.round((old+(kind==='louder'?.1:-.1))*100)/100));
  if(value===old)return {status:'limit',message:'Громкость плеера на компьютере уже на пределе.'};
  kind='volume';
 }
 const accepted=connect?.control?.(kind,value,kind==='favorite'?target.state.trackId:undefined)===true;
 return accepted?{status:'requested',message:'Команда передана плееру на компьютере. Ожидаю подтверждения.'}:{status:'unavailable',message:'Не удалось передать команду на компьютер. Местный плеер не изменён.'};
}
function handle(raw){
 if(typeof raw!=='string'||raw.length>420)return null;
 let q=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/\s+/g,' ').trim()
  .replace(/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/,'').replace(/[!?]+$/,'').trim();
 if(!q)return null;
 const connect=window.SEYVEO_MUSIC_CONNECT;
 const remote=connect?.targetState?.()||(connect?.selectedDevice?.()==='pc'?{online:false}:null);
 if(remote){
  const result=remoteMusicAction(q,remote,connect,{musicFocused:location.hash==='#sayvi-music'});
  if(result){msg(result.message);return result}
  if(diagnosticIntent(raw)||recoveryIntent(raw)||stabilityIntent(raw)||systemIntent(raw)||memoryIntent(raw)||experienceIntent(raw)||/^(?:включи|верни) (?:pure sound|пьюр саунд|чистый звук|оригинальное звучание|adaptive sound|адаптив саунд|адаптивный звук|автоматический звук)$/.test(q)||/^(?:отмени|отключи)\s+таймер сна$/.test(q)||window.SEYVEO_MUSIC_SMART?.sleepMinutes?.(q)!=null){
   const result={status:'unsupported',message:'Выбран компьютер. Настройки и диагностика местного аудиотракта не изменены. Выполни эту команду на самом ПК.'};msg(result.message);return result;
  }
 }
 if(experienceIntent(raw)){const result=experienceReport();msg(result.message);return result}
 const memory=memoryIntent(raw);if(memory){const result=memoryCommand(memory);msg(result.message);return result}
 const system=systemIntent(raw);if(system){const result=systemCommand(system);msg(result.message);return result}
 if(stabilityIntent(raw)){const result=stabilityReport();msg(result.message);return result}
 if(recoveryIntent(raw)){const result=recover();msg(result.message);return result}
 if(diagnosticIntent(raw)){const result=diagnose();msg(result.message);return result}
 const addressed=/^(?:сэйви|сейви|сэйва|сейва|сэй|сей|seyveo)[,.!:\s]+/iu.test(raw.trim());
 const shortListen=/^слушай[.]?$/.test(q)&&(addressed||location.hash==='#sayvi-music');
 if(shortListen||/^(?:слушай (?:музыку|песню|что играет)|(?:распознай|узнай|определи) (?:эту )?(?:песню|музыку|мелодию|трек)|что за песня(?: играет)?|какая песня (?:сейчас )?звучит)[.]?$/.test(q)){
  const open=window.SEYVEO_MUSIC_SMART?.recognitionSheet;
  if(open)return {status:'recognition-request',message:'Готова распознать музыку. Подтверди короткую запись.',open};
 }
 const smart=window.SEYVEO_MUSIC_SMART?.handle?.(q);if(smart){msg(smart.message);return smart}
 const music=window.SEYVEO_MUSIC,audio=$('sayviMusicAudio');
 if(!music||!audio)return null;
 const local=()=>music.state?.().loaded||0;
 let found=q.match(/^(?:(?:найди|найти|отыщи|покажи|поищи)\s+(?:мне\s+)?(?:трек|песню|музыку)\s+)(.+)$/);
 if(found){
  const name=namePart(found[1]),results=music.searchTracks?.(name)||[];
  music.open();
  if(!results.length){
   const message=local()?'Не нашла «'+name+'» среди загруженных аудиофайлов.':'Сначала добавь свои песни в «Моя музыка». Пока внешние каталоги не подключены.';
   msg(message);return {status:'missing',message};
  }
  music.openQueue?.();
  const message=results.length===1?'Нашла «'+results[0].title+'» в твоей музыке. Нажми Play или попроси включить.':'Нашла '+results.length+' подходящих треков. Показываю список.';
  msg(message);return {status:'found',message};
 }
 found=q.match(/^(?:(?:включи|поставь|запусти|проиграй|сыграй)\s+(?:мне\s+)?(?:трек|песню)\s+)(.+)$/);
 if(found){
  const name=namePart(found[1]),result=music.playFromSearch?.(name);
  const message=result?.status==='started'?'Пробую включить «'+(result.track?.title||name)+'».':
   result?.status==='requested'?'Запрос на воспроизведение отправлен компьютеру. Ожидаю подтверждения.':
   result?.status==='unavailable'?'Песня найдена, но запустить её не удалось. Проверь выбранный плеер.':
   result?.status==='multiple'?'Нашла несколько подходящих песен. Выбери нужную из списка.':
   'Такого трека нет среди загруженных файлов. Сэйви не подключена к музыкальным каталогам.';
  msg(message);return {status:result?.status||'missing',message};
 }
 if(/^(?:(?:включи|запусти|поставь|продолжи)\s+(?:мою\s+)?музык[уауы]|продолжи воспроизведение|играй дальше)$/.test(q)){
  music.open();
  if(!local()){const message='Пока нет загруженных аудиофайлов. Добавь их через «Моя музыка».';msg(message);return{status:'missing',message}}
  if(audio.paused){const action=audio.play();action?.catch?.(()=>msg('Браузер не разрешил воспроизведение. Нажми Play в плеере.'))}
  const message='Запускаю музыку, если браузер разрешит воспроизведение.';
  msg(message);return{status:'requested',message};
 }
 if(/^(?:пауза|поставь (?:музыку )?на паузу|останови музыку|приостанови (?:музыку|воспроизведение))$/.test(q)){
  if(!local())return {status:'missing',message:'Пока нет загруженных треков.'};
  audio.pause();
  const message='Музыка на паузе.';msg(message);return{status:'paused',message};
 }
 if(/^(?:следующ(?:ий|ую) (?:трек|песню)|переключи на следующ(?:ий|ую)|переключи (?:трек|песню|музыку)|пропусти (?:трек|песню)|предыдущ(?:ий|ую) (?:трек|песню)|верни предыдущ(?:ий|ую))$/.test(q)){
  const next=!/предыдущ/.test(q),button=$(next?'sayviMusicNext':'sayviMusicPrevious');
  if(!local()||!button||button.disabled){const message='Сейчас нечего переключать.';msg(message);return{status:'unavailable',message}}
  button.click();
  const message=next?'Переключаю на следующий трек.':'Возвращаю предыдущий трек.';
  msg(message);return{status:'requested',message};
 }
 if(/^(?:(?:сделай|убавь|уменьши|прибавь|увеличь)\s+(?:музыку|звук|громкость)\s+(?:тише|громче)?|сделай\s+(?:потише|погромче|тише|громче)|(?:музыку|звук|громкость)\s+(?:потише|погромче|тише|громче)|(?:потише|погромче|тише|громче)\s+(?:музыку|звук|громкость)|(?:тише|громче|потише|погромче))$/.test(q)){
  if(/^(?:тише|громче|потише|погромче|сделай\s+(?:тише|громче|потише|погромче))$/.test(q)&&!music.state?.().playing&&location.hash!=='#sayvi-music')return null;
  const up=/громче|прибавь|увеличь/.test(q)&&!/уменьши/.test(q);
  // iPhone Safari exposes hardware-controlled volume. The website cannot
  // honestly promise to change the user's physical speaker level.
  const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||
    (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  if(ios){
   const message='На iPhone системная громкость управляется боковыми кнопками. Сэйви не может менять её из Safari.';
   msg(message);return {status:'unsupported',message};
  }
  const adaptive=window.SEYVEO_ADAPTIVE_SOUND;
  const old=adaptive?.baseVolume()??audio.volume,target=Math.max(0,Math.min(1,Math.round((old+(up?.15:-.15))*100)/100));
  if(target===old){
   const message=up?'Громкость плеера уже на максимуме.':'Громкость плеера уже на минимуме.';
   msg(message);return {status:'limit',message};
  }
  let applied=false;
  if(adaptive)applied=adaptive.setBaseVolume(target);else{try{audio.volume=target;applied=Math.abs(audio.volume-target)<=.025}catch{}}
  if(!applied){
   const message='iPhone не разрешает менять системную громкость из браузера. Используй боковые кнопки.';
   msg(message);return {status:'unsupported',message};
  }
  const message=(up?'Делаю громче':'Делаю тише')+'.';
  msg(message);return {status:'changed',message};
 }
 return null;
}
window.SEYVEO_MUSIC_ACTIONS=Object.freeze({handle,remoteMusicAction,diagnosticIntent,diagnose,recoveryIntent,recover,stabilityIntent,stabilityReport,systemIntent,systemCommand,systemReport,unifiedDecision,memoryIntent,memoryCommand,memorySummary,experienceIntent,experienceReport,systemState:()=>Object.freeze({autoRecovery,lastAutoOutcome})});
})();