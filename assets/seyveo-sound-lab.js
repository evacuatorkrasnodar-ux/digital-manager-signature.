/* Sound Lab: passive diagnostics for the current page session.
 * No recording, decoding, new audio nodes, storage or network requests. */
(()=>{
'use strict';
const panel=document.getElementById('seyveoSoundLab'),page=document.getElementById('managePage'),audio=document.getElementById('sayviMusicAudio');
if(!panel||!page||!audio)return;
const homeParent=panel.parentNode,homeNext=panel.nextSibling;
let mountedInPlayer=false;
const output=panel.querySelector('[data-lab-values]'),copy=panel.querySelector('[data-lab-copy]'),notice=panel.querySelector('[data-lab-notice]');
const counts={waiting:0,stalled:0,errors:0,plays:0};
let played=false,waiting=false,timer=0,report='';
audio.addEventListener('loadstart',()=>{played=false;waiting=false});
audio.addEventListener('playing',()=>{if(!played)counts.plays++;played=true;waiting=false});
audio.addEventListener('waiting',()=>{if(played&&!audio.paused&&!audio.seeking&&!waiting){waiting=true;counts.waiting++}});
audio.addEventListener('stalled',()=>{if(played&&!audio.paused&&!audio.seeking)counts.stalled++});
audio.addEventListener('error',()=>{counts.errors++;waiting=false});
for(const event of ['pause','ended','seeking'])audio.addEventListener(event,()=>{waiting=false});
const fmt=(n,unit='',digits=1)=>Number.isFinite(n)?n.toFixed(digits)+(unit?' '+unit:''):'—';
const pct=n=>Number.isFinite(n)?Math.round(n*100)+' %':'—';
const flag=v=>v===true?'Да':v===false?'Нет':'—';
const phases={idle:'Ожидание',active:'Применяется',analysing:'Анализ',waiting:'Ожидание анализа',limited:'Ограниченный анализ',unsupported:'Не поддерживается',pure:'Без коррекции'};
const mixPhases={idle:'Ожидание',starting:'Подготовка',overlap:'Переход',handoff:'Передача',settling:'Завершение'};
const preloadPhases={idle:'Нет подготовки',loading:'Загрузка',preparing:'Подготовка',ready:'Готов'};
const pitches=['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const keyLabel=k=>Number.isInteger(k?.root)&&pitches[k.root]&&['major','minor'].includes(k.mode)?pitches[k.root]+' '+(k.mode==='major'?'мажор':'минор'):'Не определена';
const candidateLabel=k=>k?.rejection?keyLabel({root:k.candidateRoot,mode:k.candidateMode})+' · '+({unstable:'разные участки', 'low-diversity':'мало нот',ambiguous:'близкие кандидаты',weak:'слабые данные'})[k.rejection]:Number.isInteger(k?.root)?'Подтверждена алгоритмом':'—';
function rows(){
 const music=window.SEYVEO_MUSIC,engine=window.SEYVEO_ADAPTIVE_SOUND;
 const m=music?.state?.()||{},x=music?.diagnostics?.()||{},a=engine?.state?.()||{},e=engine?.diagnostics?.()||{},p=e.profile||{},c=x.counts||{};
 const perf=e.performance||{};
 const source=m.loaded>0?(m.source==='radio'?'Радио':'Локальный файл'):'Нет записи';
 const remote=audio.remote?.state==='connected'||audio.webkitCurrentPlaybackTargetIsWireless===true;
 const quality=window.SEYVEO_MUSIC_SMART?.sourceQuality?.()||{},q=quality.file,graph=window.SEYVEO_MOBILE_AUDIO?.diagnostics?.()||{};
 const processingRate=a.graph&&!remote?graph.sampleRate:null;
 const route=remote?'Беспроводной вывод':a.graph?'Web Audio':audio.sinkId&&audio.sinkId!=='default'?'Выбранный аудиовыход':'Системный вывод';
 return [
 ['Воспроизведение',[
 ['Источник',source],['Запись',x.title||'—'],['Состояние',e.pausing?'Затухание':e.startPending?'Запуск':m.playing?'Воспроизводится':m.loaded>0?'Пауза':'Ожидание'],
 ['Аудиодорожки SEYVEO',x.activeDecks??'—'],['Вывод',route],['Маршрут Web Audio',({ 'awaiting-gesture':'Ожидает нажатия Play','native-volume':'Системная регулировка','no-context':'Нет AudioContext','setup-failed':'Ошибка создания графа','bridge-install-failed':'Ошибка подключения графа','starting-context':'Запуск графа','web-audio':'Активен','resume-error':'Ошибка запуска контекста','resume-rejected':'Запуск контекста отклонён','resume-timeout':'Превышено время запуска','background-interruption':'Прерывание в фоне','context-not-ready':'Контекст не готов','non-local':'Системный источник','local-play-rejected':'Запуск дорожки отклонён','background-native':'Системный фон iOS','system-native':'Системный Play','background-play-rejected':'Система отклонила продолжение'})[graph.reason]||'—'],['Состояние контекста',graph.contextState||'—'],['Возврат к системному выводу',graph.fallbacks??'—'],['Переходов в системный фон',graph.backgroundTransfers??'—'],['Запусков через системный Play',graph.systemStarts??'—'],['Восстановлений Web Audio',graph.foregroundReturns??'—'],['Неудачных восстановлений',graph.returnFailures??'—'],['Громкость пользователя',pct(engine?.baseVolume?.())],['Плавный старт / пауза',pct(e.transport)],['Запусков плавного старта',e.fadeStarts??'—'],['Запусков плавной паузы',e.fadePauses??'—'],['Приглушение речи',pct(e.voiceDuck)]]],
 ['Hi-Res Intelligence',[
 ['Формат источника',q?.format||(quality.radio?'Радио':quality.pending?'Анализ…':'Не определён')],
 ['Класс источника',q?(q.hiRes?'Hi-Res (параметры файла)':q.lossless?'Lossless':'С потерями'):'—'],
 ['Частота исходника',fmt(q?.sampleRate? q.sampleRate/1000:null,'кГц',q?.sampleRate%1000?1:0)],
 ['Разрядность исходника',q?.format==='MP3'?'Не применима к MP3':fmt(q?.bits,'бит',0)],
 ['Каналы исходника',q?.channels??'—'],['Битрейт (первый кадр MP3)',fmt(q?.bitrateKbps,'кбит/с',0)],
 ['Частота Web Audio',fmt(processingRate?processingRate/1000:null,'кГц',processingRate%1000?1:0)],
 ['Преобразование частоты',q&&processingRate?(q.sampleRate===processingRate?'Совпадает с частотой графа':'Частоты различаются'):'Не определяется'],
 ['Фактические параметры ЦАП','Не доступны браузеру'],['Bit-perfect','Не подтверждён']]],
 ['Анализ записи',[
 ['Adaptive Sound',phases[a.phase]||'—'],['Метод',a.phase==='active'?(a.method==='gated-lufs'?'Оценка LUFS':a.sampled?'Выборочный RMS':'RMS'):'—'],
 ['Громкость',Number.isFinite(a.lufs)?fmt(a.lufs,'LUFS'):fmt(a.rmsDb,'dBFS RMS')],['Пик отсчётов',fmt(a.peakDb,'dBFS')],['Объём анализа',({full:'Полный PCM · 48 кГц', 'duration-unknown':'Предварительный · длительность неизвестна','duration-limit':'RMS · лимит длительности','mobile-fast':'RMS · быстрый мобильный анализ','quality-budget':'RMS · ограничение нагрузки','file-limit':'Выборочный RMS · лимит файла','measurement-fallback':'RMS · полное измерение недоступно'})[a.analysisMode]||'—'],['Коррекция',fmt(a.attenuationDb,'дБ',0)],['Темп (оценка)',fmt(p.bpm,'BPM',0)],['Уверенность темпа',pct(p.tempoConfidence)],['Уверенность сетки ударов',pct(p.confidence)],['Лимит полного анализа',fmt(e.analysisLimit,'с',0)]]],
 ['True Peak Protection',[
 ['Режим',a.pure?'Без коррекции':Number.isFinite(a.truePeakDb)?'Оценка 4× · статическая коррекция':a.phase==='analysing'?'Анализ…':a.analysisMode&&a.analysisMode!=='full'?'Недоступно в режиме RMS':'Межотсчётный пик не измерен'],
 ['Исходный True Peak (оценка)',fmt(a.truePeakDb,'dBTP')],['Частота анализа',fmt(a.truePeakRate?a.truePeakRate/1000:null,'кГц',0)],
 ['Целевой потолок',fmt(a.truePeakCeiling,'dBTP')],['Дополнительное ослабление',fmt(a.truePeakExtraDb,'дБ',2)],
 ['Пик после коррекции (расчёт)',fmt(Number.isFinite(a.truePeakDb)&&Number.isFinite(a.gain)&&a.gain>0?a.truePeakDb+20*Math.log10(a.gain):null,'dBTP')],
 ['Контроль физического выхода','Не измеряется']]],
 ['Harmonic Intelligence',[
 ['Тональность записи (оценка)',keyLabel(p.key)],['Тональность начала',keyLabel(p.keyHead)],['Уверенность кандидата начала',pct(p.keyHead?.confidence)],['Кандидат начала / причина',candidateLabel(p.keyHead)],['Тональность конца',keyLabel(p.keyTail)],['Уверенность кандидата конца',pct(p.keyTail?.confidence)],['Кандидат конца / причина',candidateLabel(p.keyTail)],['Гармония последнего перехода',({idle:'Ожидание',same:'Одинаковая тональность',relative:'Параллельные тональности',neighbor:'Близкие тональности',distant:'Различные тональности',unknown:'Не определена'})[x.harmony]||'—'],['Планируемая длительность Mix',fmt(x.harmonyWindow,'с',1)]]],
 ['Adaptive Beat Sync',[
 ['Темп начала (оценка)',fmt(p.head?.bpm,'BPM',1)],['Уверенность темпа начала',pct(p.head?.tempoConfidence)],['Уверенность сетки начала',pct(p.head?.confidence)],
 ['Темп конца (оценка)',fmt(p.tail?.bpm,'BPM',1)],['Уверенность темпа конца',pct(p.tail?.tempoConfidence)],['Уверенность сетки конца',pct(p.tail?.confidence)],['Метод сетки начала',p.head?.gridMode==='tracked'?'Локальная сетка':p.head?.gridMode==='global'?'Общая фаза':'—'],['Метод сетки конца',p.tail?.gridMode==='tracked'?'Локальная сетка':p.tail?.gridMode==='global'?'Общая фаза':'—'],['Совпадение ударов начала',pct(p.head?.coverage)],['Совпадение ударов конца',pct(p.tail?.coverage)],['Отклонение сетки начала',fmt(Number.isFinite(p.head?.gridRms)?p.head.gridRms*1000:null,'мс',1)],['Отклонение сетки конца',fmt(Number.isFinite(p.tail?.gridRms)?p.tail.gridRms*1000:null,'мс',1)],
 ['Последний Mix',({idle:'Ожидание',candidate:'Проверяется',aligned:'Совпадение оценённых сеток',fallback:'Обычный Mix'})[x.beatMode]||'—'],
 ['Последняя оценка расхождения',fmt(Number.isFinite(x.beatError)?x.beatError*1000:null,'мс',0)],
 ['Завершено с согласованием сеток',c.beatAligned??'—'],['Завершено обычным Mix',c.beatFallback??'—']]],
 ['Переходы',[
 ['Adaptive Mix',mixPhases[x.mixPhase]||'—'],['Следующий трек',preloadPhases[x.preload]||'—'],['Начато',c.mixStarted??'—'],['Завершено',c.mixCompleted??'—'],['Прервано (в т.ч. вручную)',c.mixInterrupted??'—'],['Тишина в конце текущей записи',fmt(p.tailSilence?.seconds,'с',1)],['Переходов без хвостовой тишины',c.tailSkipped??'—'],['Убрано хвостовой тишины',fmt(c.tailSeconds,'с',1)],['Ожидания данных во время Mix',c.overlapWaits??'—'],['Ожидания основной дорожки',c.handoffWaits??'—'],['Повторные попытки передачи',c.handoffRetries??'—'],['Превышения времени передачи',c.handoffTimeouts??'—'],['Макс. время передачи',fmt(c.handoffMaxMs,'мс',0)],['Макс. расхождение при передаче',fmt(c.handoffMaxOffsetMs,'мс',1)]]],
 ['Производительность · анализ',[
 ['Этап',({idle:'Ожидание',decode:'Декодирование',loudness:'LUFS',peak:'True Peak',profile:'Ритм и гармония',sample:'Выборочный RMS'})[perf.stage]||'—'],
 ['Профиль устройства',({economy:'Мобильный быстрый',balanced:'Мобильный расширенный',studio:'Мобильный Studio',desktop:'Стандартный ПК'})[e.qualityTier]||'—'],['Успешных проверок мощности',e.qualityPasses??'—'],['Переключений качества',perf.qualityChanges??'—'],['Ограничений нагрузки',perf.qualityFallbacks??'—'],['Бюджет порции вычислений',fmt(perf.budgetMs,'мс',0)],['Макс. измеренная порция',fmt(perf.maxSliceMs,'мс',1)],
 ['Передач управления интерфейсу',perf.yields??'—'],['Последний полный цикл анализа',fmt(Number.isFinite(perf.lastMs)?perf.lastMs/1000:null,'с',2)],
 ['Завершено циклов',perf.completed??'—'],['Отменено устаревших циклов',perf.cancelled??'—'],['Ошибки анализа ритма / гармонии',perf.profileErrors??'—'],['Использовано результатов из кэша',perf.cacheHits??'—']]],
 ['Стабильность · сеанс страницы',[
 ['Запусков источника',counts.plays],['Ожидания данных после старта',counts.waiting],['События stalled',counts.stalled],['Ошибки медиаплеера',counts.errors],['Повторные подключения радио',c.radioRetries??'—'],['Резервный поток',m.source==='radio'?flag(x.radioFallback):'—'],['Память устройства (оценка браузера)',Number.isFinite(navigator.deviceMemory)?navigator.deviceMemory+' ГБ':'—']]]
 ];
}
function render(){
 const data=rows(),nextReport=data.map(([name,items])=>name+'\n'+items.map(([k,v])=>k+': '+v).join('\n')).join('\n\n');
 if(nextReport===report&&output.childNodes.length)return;report=nextReport;
 const fragment=document.createDocumentFragment();
 for(const [name,items] of data){
  const section=document.createElement('section');section.className='sv-lab-group';
  const h=document.createElement('h3');h.textContent=name;section.append(h);
  const dl=document.createElement('dl');
  for(const [key,value] of items){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=String(value);row.append(dt,dd);dl.append(row)}
  section.append(dl);fragment.append(section);
 }
 output.replaceChildren(fragment);
}
function visible(){return !document.hidden&&!panel.hidden&&(mountedInPlayer?panel.closest('dialog')?.open:!page.hidden)&&panel.getClientRects().length>0}
function refresh(){if(visible()){render();if(!timer)timer=setInterval(()=>{if(visible())render();else refresh()},1000)}else if(timer){clearInterval(timer);timer=0}}
const observer=new MutationObserver(refresh);
for(const el of [panel,page,document.getElementById('manageOverview'),document.getElementById('seyveoCleanDetail')].filter(Boolean))observer.observe(el,{attributes:true,attributeFilter:['hidden']});
document.addEventListener('visibilitychange',refresh);
copy.addEventListener('click',async()=>{render();try{await navigator.clipboard.writeText('SEYVEO Sound Lab · ios-continuity-v19\n'+report);notice.textContent='Отчёт скопирован.'}catch{notice.textContent='Копирование недоступно. Можно выделить показания вручную.'}});
function mountInPlayer(host){
 if(!host)return false;
 mountedInPlayer=true;host.append(panel);panel.hidden=false;refresh();return true;
}
function restore(){
 if(!mountedInPlayer)return;
 panel.hidden=true;mountedInPlayer=false;
 homeParent.insertBefore(panel,homeNext?.parentNode===homeParent?homeNext:null);
 refresh();
}
window.SEYVEO_SOUND_LAB=Object.freeze({mountInPlayer,restore});
refresh();
})();


/* Sound Lab R64: model title, synchronized with the showroom toolbar.
 * Uses the existing model-viewer alt text; never changes the model or camera. */
(()=>{
'use strict';
function initGarageTitle(){
 const dialog=document.getElementById('svSoundLabDialog');
 if(!dialog)return;
 let attached=null;
 function mount(){
  const root=dialog.querySelector('#svSoundLabFrame')?.shadowRoot;
  const stage=root?.querySelector('#carLab .sv-lab-garage-stage-wrap');
  const frame=root?.getElementById('car3dFrame');
  if(!stage||!frame||stage===attached)return;
  attached=stage;
  const title=document.createElement('div');
  title.className='sv-lab-garage-model-title';
  title.setAttribute('aria-hidden','true');
  stage.append(title);
  const style=document.createElement('style');
  style.textContent=[
   '#carLab .sv-lab-garage-model-title{position:absolute;top:12px;left:14px;z-index:3;max-width:calc(100% - 28px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;pointer-events:none;color:#344a5d;font-size:clamp(12px,2.1vw,15px);font-weight:550;letter-spacing:-.01em;line-height:1.25;background:none!important;border:0!important;box-shadow:none!important;-webkit-backdrop-filter:none!important;backdrop-filter:none!important;opacity:1;visibility:visible;transform:translateX(0);clip-path:inset(0 0 0 0);transition:clip-path .34s cubic-bezier(.22,.75,.22,1),transform .34s cubic-bezier(.22,.75,.22,1),opacity .24s ease .08s,visibility 0s}',
   '#carLab .sv-lab-garage-model-title:not(.is-ready),#carLab .sv-lab-garage-stage-wrap.sv-lab-garage-controls-idle>.sv-lab-garage-model-title{opacity:0;visibility:hidden;transform:translateX(-5px);clip-path:inset(0 100% 0 0);transition:clip-path .28s cubic-bezier(.22,.75,.22,1),opacity .22s ease,transform .24s ease,visibility 0s linear .32s}',
   '@media(prefers-reduced-motion:reduce){#carLab .sv-lab-garage-model-title{transition:none!important;transform:none!important}}'
  ].join('\n');
  root.append(style);
  // R65: opaque, locally adaptive glyphs over the unchanged transparent dock.
  const toolbar=stage.querySelector('.sv-lab-garage-toolbar');
  const contrastStyle=document.createElement('style');
  contrastStyle.textContent=[
   '#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-glyph,#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-more>summary{color:var(--sv-garage-glyph,#34495a)!important;background:transparent!important;opacity:1;transition:color .18s ease}',
   '#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-glyph[aria-pressed=true],#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-more[open]>summary{color:var(--sv-garage-active,#1265b8)!important;background:transparent!important}',
   '#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-glyph>svg,#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar>.sv-lab-garage-more>summary>svg{opacity:1!important;stroke:currentColor;stroke-width:1.75;filter:none!important}',
   '@media(prefers-reduced-motion:reduce){#carLab .sv-lab-garage-stage-wrap>.sv-lab-garage-toolbar *{transition:none!important}}'
  ].join('\n');
  root.append(contrastStyle);
  // Apply the same flat selection to the Sound Lab environment/settings docks.
  const flatLabStyle=document.createElement('style');flatLabStyle.textContent=[
   '.sv-lab-dock-slot .sv-lab-env-modes .sv-lab-env-mode,.sv-lab-bottom-dock-row .sv-lab-settings-dock .sv-lab-setting-tab{color:#34495a!important;background:transparent!important;background-image:none!important;box-shadow:none!important;border-color:transparent!important;transform:none!important}',
   '.sv-lab-dock-slot .sv-lab-env-modes .sv-lab-env-mode[aria-pressed=true],.sv-lab-bottom-dock-row .sv-lab-settings-dock .sv-lab-setting-tab[aria-pressed=true]{color:#1265b8!important;background:var(--sv-light-dock-pressed-face,transparent)!important;box-shadow:var(--sv-light-dock-pressed-depth,none)!important}',
   '.sv-lab-dock-slot .sv-lab-env-mode>svg,.sv-lab-bottom-dock-row .sv-lab-setting-tab>svg{color:inherit!important;opacity:1!important;filter:none!important}',
   '.sv-lab-dock-slot .sv-lab-env-mode>span,.sv-lab-bottom-dock-row .sv-lab-setting-tab>span{color:inherit!important}',
   '.sv-lab-dock-slot .sv-lab-env-mode::before,.sv-lab-bottom-dock-row .sv-lab-setting-tab::before{background:none!important;box-shadow:none!important;border-color:transparent!important}'
  ].join('\n');root.append(flatLabStyle);
  let sampleTimer=0,lastSample=0,sampleBusy=false,contrastViewer=null;
  const sampleCanvas=document.createElement('canvas');
  const sampleContext=sampleCanvas.getContext('2d',{willReadFrequently:true});
  function glyphs(){return toolbar?[...toolbar.querySelectorAll(':scope > .sv-lab-garage-glyph, :scope > .sv-lab-garage-more > summary')]:[]}
  function resetContrast(){for(const b of glyphs()){b.style.removeProperty('--sv-garage-glyph');b.style.removeProperty('--sv-garage-active');delete b.dataset.garageDark}}
  function contrastVisible(){return dialog.open&&!stage.classList.contains('sv-lab-garage-controls-idle')&&stage.getClientRects().length>0&&!document.hidden}
  function queueContrast(){
   if(sampleTimer||!contrastViewer||!contrastVisible()||!sampleContext)return;
   sampleTimer=setTimeout(()=>{sampleTimer=0;sampleContrast()},Math.max(0,600-(performance.now()-lastSample)));
  }
  function sampleContrast(){
   const viewer=contrastViewer;
   if(sampleBusy||!viewer||!viewer.loaded||!contrastVisible()||typeof viewer.toDataURL!=='function')return;
   sampleBusy=true;lastSample=performance.now();
   const img=new Image();
   img.onload=()=>{
    try{
     if(viewer!==contrastViewer||!contrastVisible())return;
     const vr=viewer.getBoundingClientRect();
     if(!vr.width||!vr.height||!img.width||!img.height)return;
     sampleCanvas.width=96;sampleCanvas.height=Math.max(1,Math.round(96*img.height/img.width));
     sampleContext.fillStyle='#edf1f5';sampleContext.fillRect(0,0,sampleCanvas.width,sampleCanvas.height);
     sampleContext.drawImage(img,0,0,sampleCanvas.width,sampleCanvas.height);
     const linear=c=>{c/=255;return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4)};
     for(const b of glyphs()){
      if(!b.getClientRects().length)continue;
      const br=b.getBoundingClientRect(),x=Math.round((br.left+br.width/2-vr.left)/vr.width*sampleCanvas.width),y=Math.round((br.top+br.height/2-vr.top)/vr.height*sampleCanvas.height);
      const x0=Math.max(0,x-3),y0=Math.max(0,y-3),w=Math.min(sampleCanvas.width-x0,7),h=Math.min(sampleCanvas.height-y0,7);
      if(w<=0||h<=0)continue;
      const p=sampleContext.getImageData(x0,y0,w,h).data;let lum=0;
      for(let i=0;i<p.length;i+=4)lum+=.2126*linear(p[i])+.7152*linear(p[i+1])+.0722*linear(p[i+2]);
      lum/=p.length/4;
      // Light glass adds a little luminance. Hysteresis prevents flicker at the boundary.
      const dark=lum<(b.dataset.garageDark==='1'?.32:.24);
      b.dataset.garageDark=dark?'1':'0';
      b.style.setProperty('--sv-garage-glyph',dark?'#ffffff':'#34495a');
      b.style.setProperty('--sv-garage-active',dark?'#8ed0ff':'#1265b8');
     }
    }catch(e){/* Retain the last good contrast if a snapshot cannot be read. */}
    finally{sampleBusy=false}
   };
   img.onerror=()=>{sampleBusy=false};
   try{img.src=viewer.toDataURL('image/png')}catch(e){sampleBusy=false}
  }
  function bindContrast(viewer){
   if(viewer===contrastViewer)return;
   if(contrastViewer){contrastViewer.removeEventListener('camera-change',queueContrast);contrastViewer.removeEventListener('load',queueContrast)}
   clearTimeout(sampleTimer);sampleTimer=0;contrastViewer=viewer;resetContrast();
   if(viewer){viewer.addEventListener('camera-change',queueContrast);viewer.addEventListener('load',queueContrast);queueContrast()}
  }
  new MutationObserver(queueContrast).observe(stage,{attributes:true,attributeFilter:['class']});
  stage.addEventListener('pointerup',queueContrast,{passive:true});
  window.addEventListener('resize',queueContrast,{passive:true});
  let current=null, pending=0;
  function sync(){
   const viewer=frame.querySelector('model-viewer');
   if(viewer===current)return;
   current=viewer;bindContrast(viewer);cancelAnimationFrame(pending);title.classList.remove('is-ready');
   let name=(viewer?.getAttribute('alt')||'').replace(/\s+SEYVEO$/i,'').trim();
   if(/^(?:2020\s+)?bmw\s+m8\s+coup[eé]$/i.test(name))name='BMW M8 Coupé';
   else if(/^audi\s+rs7\s+sportback$/i.test(name))name='Audi RS7 Sportback';
   title.textContent=name;
   if(name)pending=requestAnimationFrame(()=>{pending=requestAnimationFrame(()=>{if(current===viewer&&viewer.isConnected)title.classList.add('is-ready')})});
  }
  new MutationObserver(sync).observe(frame,{childList:true});
  sync();
 }
 new MutationObserver(mount).observe(dialog,{childList:true});
 mount();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initGarageTitle,{once:true});else initGarageTitle();
})();


/* SEYVEO Acoustic Intelligence v4 — measured, local, guided calibration.
 * Separate low-level reference signals; no microphone monitoring or automatic DSP writes. */
(()=>{
'use strict';
const mounted=new WeakSet();
const db=p=>10*Math.log10(Math.max(p,1e-12));
const rmsPower=a=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*a[i];return s/a.length};
const peak=a=>{let p=0;for(const x of a)p=Math.max(p,Math.abs(x));return p};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function makeSignal(ctx,band,channel){
 const duration=2.8,n=Math.round(ctx.sampleRate*duration),b=ctx.createBuffer(2,n,ctx.sampleRate);
 const signal=new Float32Array(n);let seed=93731,lo=0,hi=0,s=0;
 const edges=({wide:[180,4500],bass:[45,120],mid:[350,1500],high:[2500,6500]})[band];
 const a=1-Math.exp(-2*Math.PI*edges[0]/ctx.sampleRate),c=1-Math.exp(-2*Math.PI*edges[1]/ctx.sampleRate);
 for(let i=0;i<n;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1;hi+=c*(white-hi);lo+=a*(hi-lo);signal[i]=hi-lo;s+=signal[i]*signal[i]}
 const gain=Math.min(.025/Math.sqrt(s/n),.10/Math.max(peak(signal),1e-8));
 for(let i=0;i<n;i++){const f=Math.min(1,i/(ctx.sampleRate*.12),(n-1-i)/(ctx.sampleRate*.12));signal[i]*=gain*Math.max(0,f)}
 if(channel!=='right')b.getChannelData(0).set(signal);
 if(channel!=='left')b.getChannelData(1).set(signal);
 return b;
}
/* Original deterministic stereo composition, generated as uncompressed PCM.
 * This is a listening reference, not a calibrated transfer-function measurement. */
function makeReference(ctx){
 const sr=ctx.sampleRate,duration=12,n=Math.round(sr*duration),b=ctx.createBuffer(2,n,sr);
 const l=b.getChannelData(0),r=b.getChannelData(1),beat=.625,notes=[48,48,55,50,53,53,57,55,45,45,52,55,48,48,55,60,48,55,52,48];
 const hz=m=>440*Math.pow(2,(m-69)/12),tau=2*Math.PI;
 for(let i=0;i<n;i++){
  const t=i/sr,j=Math.floor(t/beat),u=t-j*beat,f=hz(notes[j%notes.length]),env=Math.min(1,u/.018)*Math.exp(-u*5.2);
  const bass=.62*Math.sin(tau*f*.5*u)*env;
  const kick=.45*Math.sin(tau*(49*u+2.7*(1-Math.exp(-u*35))))*Math.min(1,u/.006)*Math.exp(-u*23);
  const melody=.32*env*(Math.sin(tau*f*2*u)+.18*Math.sin(tau*f*4*u));
  const chord=[0,4,7].map((d,k)=>.075*Math.sin(tau*hz(notes[j%notes.length]+12+d)*u+k*.35)*Math.min(1,u/.075)*Math.exp(-u*3)).reduce((a,c)=>a+c,0);
  const shimmer=.11*(Math.sin(tau*2800*u)+.4*Math.sin(tau*4300*u))*Math.min(1,u/.004)*Math.exp(-u*55);
  const pan=j%2===0?.73:.27,fade=Math.max(0,Math.min(1,t/.18,(duration-t)/.4));
  l[i]=fade*(bass+kick+melody+chord*(1-pan)+shimmer*pan);
  r[i]=fade*(bass+kick+melody+chord*pan+shimmer*(1-pan));
 }
 const scale=.085/Math.max(peak(l),peak(r),.001);
 for(let i=0;i<n;i++){l[i]*=scale;r[i]*=scale}
 return b;
}
const profileStore='seyveo.acoustic.driver.v2';
function loadProfiles(){try{const p=JSON.parse(localStorage.getItem(profileStore)||'{}');return p&&typeof p==='object'&&!Array.isArray(p)?p:{}}catch{return {}}}
function putProfile(name,record,baseline){
 const all=loadProfiles(),key='driver:'+name.toLowerCase();
 const old=Object.prototype.hasOwnProperty.call(all,key)?all[key]:{};
 all[key]=baseline?{name,before:record,after:null}:{name,before:old.before||null,after:record};
 localStorage.setItem(profileStore,JSON.stringify(all));return all[key];
}
function mount(dialog,root){
 const car=root.getElementById('carLab'),roomSheet=root.getElementById('svRoomSheet'),roomToggle=root.querySelector('.sv-room-toolbar-button'),roomLayer=roomSheet?.closest('.sv-room-layer'),roomStart=root.getElementById('roomStart'),roomStop=root.getElementById('roomStop');
 const livePanel=root.getElementById('carLiveTune'),liveAutoButton=root.getElementById('carLiveAuto'),liveMicButton=root.getElementById('carLiveMic'),liveMeter=root.getElementById('carLiveTuneMeter'),liveAccept=root.getElementById('carLiveAccept'),smartToggle=root.getElementById('intelligenceToggle'),smartAccept=root.getElementById('intelligenceAccept'),smartOptions=root.querySelector('.sv-lab-intelligence-options'),main=root.querySelector('main');
 if(!car||!roomSheet||!roomToggle||!roomLayer||!roomStart||!roomStop||!livePanel||!liveAutoButton||!liveMicButton||!liveMeter||!liveAccept||!smartToggle||!smartAccept||!smartOptions||!main||mounted.has(root))return;
 mounted.add(root);
 const style=document.createElement('style');style.textContent=
 '.sv-acoustic-entry{display:flex;justify-content:center;margin:8px 0 12px}.sv-acoustic-entry button,.sv-acoustic-action{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:1px solid #d5dfe8;border-radius:24px;padding:8px 18px;font:inherit;font-weight:550;color:#315d83;background:#f7fafc;box-shadow:none}.sv-acoustic-entry svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.55}.sv-acoustic-overlay[hidden]{display:none!important}.sv-acoustic-overlay{position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;padding:16px;background:rgba(38,57,76,.18);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}.sv-acoustic-sheet{width:min(100%,440px);max-height:85dvh;overflow:auto;box-sizing:border-box;padding:22px;border-radius:28px;background:#f9fbfd;color:#283e52;border:1px solid #fff;box-shadow:0 12px 48px #34516b19;font:14px/1.5 system-ui,sans-serif}.sv-acoustic-sheet h2{font-size:20px;line-height:1.2;margin:5px 0 8px;letter-spacing:-.03em}.sv-acoustic-sheet p{margin:8px 0}.sv-acoustic-sheet small{display:block;color:#63788b;letter-spacing:.08em}.sv-acoustic-sheet label{display:flex;align-items:flex-start;gap:8px;margin:12px 0}.sv-acoustic-sheet input{margin-top:4px}.sv-acoustic-sheet progress{width:100%;height:5px;accent-color:#699bc5}.sv-acoustic-controls{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.sv-acoustic-action:disabled{opacity:.45}.sv-acoustic-primary{background:#e8f1fa}.sv-acoustic-result{white-space:pre-line;font-variant-numeric:tabular-nums}.sv-acoustic-status{color:#315d83;min-height:22px}.sv-acoustic-sheet .sv-acoustic-close{float:right;border:0;background:transparent;color:#536b80;font-size:23px;width:44px;height:44px;line-height:1}.sv-acoustic-sheet [hidden]{display:none!important}';
 style.textContent+='.sv-acoustic-profile{border-top:1px solid #e1e8ee;margin-top:16px;padding-top:12px}.sv-acoustic-sheet .sv-acoustic-name{display:block;width:100%;box-sizing:border-box;min-height:44px;margin:6px 0 10px;padding:8px 12px;border:1px solid #d5dfe8;border-radius:14px;background:white;color:#283e52;font:inherit}.sv-acoustic-comparison{white-space:pre-line;font-variant-numeric:tabular-nums;font-size:13px}.sv-acoustic-sheet .sv-acoustic-caption{color:#63788b;font-size:12px}.sv-acoustic-profile .sv-acoustic-controls{margin-top:8px}';
 style.textContent+='.sv-acoustic-details{margin-top:14px;border-top:1px solid #dfe8ee;padding-top:5px}.sv-acoustic-details>summary{display:flex;align-items:center;justify-content:space-between;gap:8px;list-style:none;min-height:44px;font-size:14px;font-weight:600;color:#385b70;cursor:pointer}.sv-acoustic-details>summary::-webkit-details-marker{display:none}.sv-acoustic-details>summary svg{width:18px;height:18px;transition:transform .18s ease}.sv-acoustic-details[open]>summary svg{transform:rotate(90deg)}.sv-acoustic-inline .sv-acoustic-sheet{width:100%;max-height:none;overflow:visible;padding:4px 0 0;border:0;border-radius:0;background:transparent;box-shadow:none;font-size:13px}.sv-acoustic-inline .sv-acoustic-sheet p{margin:8px 0}.sv-acoustic-inline .sv-acoustic-controls{gap:6px}.sv-acoustic-inline .sv-acoustic-action{padding:8px 12px!important;font-size:13px;min-height:44px}.sv-room-sheet[data-sayvi-active=true] .sv-room-rings,.sv-room-sheet[data-sayvi-active=true] .sv-room-live-disc,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-rings,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-live-disc{visibility:visible!important}.sv-room-sheet[data-sayvi-active=true] .sv-room-wave,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-wave{display:block!important}.sv-room-sheet[data-sayvi-active=true] .sv-room-check,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-check{display:none!important}.sv-room-sheet[data-sayvi-active=true] .sv-room-rings circle,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-rings circle{transform-origin:80px 77px;animation:svRoomRing 2.4s ease-out infinite}.sv-room-sheet[data-sayvi-active=true] .sv-room-rings circle:nth-child(2){animation-delay:.4s}.sv-room-sheet[data-sayvi-active=true] .sv-room-rings circle:nth-child(3){animation-delay:.8s}@media(prefers-reduced-motion:reduce){.sv-acoustic-details>summary svg{transition:none}.sv-room-sheet[data-sayvi-active=true] .sv-room-rings circle,.sv-room-toolbar-button[data-sayvi-active=true] .sv-room-rings circle{animation:none!important}}';
 style.textContent+='#carLiveTune{display:none!important}.sv-acoustic-listen{border-top:1px solid #dfe8ee;margin-top:12px;padding-top:5px}.sv-acoustic-listen>summary{display:flex;align-items:center;justify-content:space-between;gap:8px;list-style:none;min-height:44px;font-size:13px;font-weight:550;color:#385b70;cursor:pointer}.sv-acoustic-listen>summary::-webkit-details-marker{display:none}.sv-acoustic-listen>summary svg{width:16px;height:16px;flex-shrink:0;transition:transform .18s ease}.sv-acoustic-listen[open]>summary svg{transform:rotate(90deg)}.sv-acoustic-listen p{font-size:12px;line-height:1.5;color:#63788b;margin:4px 0 8px}.sv-acoustic-listen .sv-acoustic-action{flex:1;min-width:0;font-size:12px;padding:8px 10px!important}.sv-acoustic-listen #carLiveTuneMeter{margin:8px 0!important;color:#63788b}.sv-acoustic-listen[hidden]{display:none!important}@media(prefers-reduced-motion:reduce){.sv-acoustic-listen>summary svg{transition:none}}';
 root.append(style);
 // Extend the original room sheet; do not create a second garage shortcut or modal.
 const details=document.createElement('details');details.className='sv-acoustic-details';
 const heading=document.createElement('summary');heading.innerHTML='<span>Настройка с Сэйви</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
 details.append(heading);
 const overlay=document.createElement('div');overlay.className='sv-acoustic-inline';
 roomToggle.title='Настройка акустики с Сэйви';
 const tip=roomToggle.querySelector('.sv-room-toolbar-tip');if(tip)tip.textContent='Настройка акустики с Сэйви';
 overlay.innerHTML='<section class="sv-acoustic-sheet" aria-label="Настройка водительского места"><small>ACOUSTIC INTELLIGENCE · ВОДИТЕЛЬ</small><p>Припаркуйтесь, выключите музыку и климат, закройте окна. Установите телефон на уровне ушей водителя. Подключите вывод звука к автомобилю.</p><p>Установите тихую комфортную громкость магнитолы. Не меняйте её между измерениями. Тестовые сигналы имеют ограниченный цифровой уровень, но фактическая громкость зависит от усилителя.</p><label><input type="checkbox" data-ready>Машина стоит, телефон закреплён, звук направлен в автомобиль.</label><button type="button" class="sv-acoustic-action" data-voice disabled>Послушать рекомендацию Сэйви</button><p class="sv-acoustic-status" role="status" aria-live="polite">Готова к проверке.</p><progress max="8" value="0" hidden></progress><p class="sv-acoustic-result" aria-live="polite"></p><div class="sv-acoustic-controls"><button type="button" class="sv-acoustic-action sv-acoustic-primary" data-start disabled>Начать измерение</button><button type="button" class="sv-acoustic-action" data-stop disabled>Остановить</button></div><div class="sv-acoustic-profile"><small>REFERENCE AUDIO</small><p>Signature 01 · оригинальный стереофрагмент SEYVEO</p><p class="sv-acoustic-caption">12 секунд · PCM без сжатия, частота аудиосистемы. Слушайте до и после настройки на одной громкости. Не используется для расчёта точного EQ.</p><button type="button" class="sv-acoustic-action" data-reference disabled>Прослушать эталон</button></div><div class="sv-acoustic-profile"><small>ПРОФИЛЬ ВОДИТЕЛЯ</small><label for="svAcousticName">Название автомобиля / аудиосистемы</label><input id="svAcousticName" class="sv-acoustic-name" data-name maxlength="100" placeholder="Например, BMW X5 · штатная акустика"><p class="sv-acoustic-caption">Одинаковый телефон, вывод, положение и громкость для сравнения. Сохранение — только по вашему нажатию.</p><p class="sv-acoustic-comparison" data-comparison aria-live="polite"></p><div class="sv-acoustic-controls"><button type="button" class="sv-acoustic-action" data-baseline disabled>Сохранить «До»</button><button type="button" class="sv-acoustic-action" data-after disabled>Сохранить «После»</button></div></div><p style="font-size:12px;color:#63788b">Микрофон работает только во время теста. Запись не сохраняется и не отправляется. Результат ориентировочный: без калиброванного микрофона не измеряем абсолютный SPL, точную АЧХ или задержки.</p></section>';
 details.append(overlay);roomSheet.append(details);
 // Keep the original live audio engine. Its only visible controls now belong
 // to the existing smart-sound panel or the car's acoustic sheet.
 const listen=document.createElement('details');listen.className='sv-acoustic-listen';
 listen.innerHTML='<summary><span>Во время музыки</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></summary><p>Сэйви может приблизительно оценивать звук через микрофон при воспроизведении музыки. Включайте только на стоянке. Закрытие окна отключает микрофон.</p><div class="sv-acoustic-controls"></div>';
 const listenControls=listen.querySelector('.sv-acoustic-controls');
 const listenStart=document.createElement('button');listenStart.type='button';listenStart.className='sv-acoustic-action';listenStart.textContent='Слушать музыку';
 const listenKeep=document.createElement('button');listenKeep.type='button';listenKeep.className='sv-acoustic-action';listenKeep.textContent='Принять';
 const listenCancel=document.createElement('button');listenCancel.type='button';listenCancel.className='sv-acoustic-action';listenCancel.textContent='Отменить';
 liveMicButton.classList.add('sv-acoustic-action');listenControls.append(listenStart,listenKeep,listenCancel,liveMicButton);liveMicButton.style.setProperty('display','none','important');
 listen.append(liveMeter);roomSheet.append(listen);
 const micOn=()=>liveMicButton.getAttribute('aria-pressed')==='true'||/Подключение/.test(liveMicButton.textContent);
 const smartOn=()=>smartToggle.getAttribute('aria-pressed')==='true';
 const legacyOn=()=>liveAutoButton.getAttribute('aria-pressed')==='true';
 let ownsSmart=false;
 function stopListenMic(){if(micOn())liveMicButton.click()}
 function stopListening(revert=true){stopListenMic();if(ownsSmart&&smartOn()&&revert)smartToggle.click();ownsSmart=false}
 function syncListen(){
  const carMode=main.dataset.environment==='car';
  if(carMode&&listen.parentElement!==roomSheet){stopListening();listen.open=false;roomSheet.append(listen)}
  else if(!carMode&&listen.parentElement!==smartOptions){stopListening();listen.open=false;smartOptions.append(listen)}
  listenStart.textContent=micOn()?'Остановить прослушивание':'Слушать музыку';
  syncActive();listenStart.disabled=!!run||originalRunning();listenKeep.disabled=!smartOn()||!ownsSmart;listenCancel.disabled=!micOn()&&!ownsSmart;
 }
 listenStart.addEventListener('click',()=>{
  if(run||originalRunning())return;
  if(micOn()){stopListenMic();syncListen();return}
  if(!window.confirm('Включить анализ музыки и микрофон? Используйте безопасную громкость и не выполняйте настройку в движении.'))return;
  if(!smartOn()){smartToggle.click();ownsSmart=smartOn()}
  if(smartOn()||legacyOn())liveMicButton.click();
  syncListen();
 });
 listenKeep.addEventListener('click',()=>{stopListenMic();if(ownsSmart&&smartOn())smartAccept.click();ownsSmart=false;syncListen()});
 listenCancel.addEventListener('click',()=>{stopListening();syncListen()});
 listen.addEventListener('toggle',()=>{if(!listen.open)stopListening();syncListen()});
 new MutationObserver(syncListen).observe(main,{attributes:true,attributeFilter:['data-environment']});
 const listenObserver=new MutationObserver(syncListen);listenObserver.observe(liveMicButton,{attributes:true,attributeFilter:['aria-pressed'],childList:true,subtree:true});listenObserver.observe(smartToggle,{attributes:true,attributeFilter:['aria-pressed']});
 const assistant=root.getElementById('svLabSayviConversation');
 if(assistant)new MutationObserver(()=>{if(assistant.hidden&&listen.parentElement===smartOptions){stopListening();listen.open=false}}).observe(assistant,{attributes:true,attributeFilter:['hidden']});
 // Existing voice command for auto EQ starts the coordinated intelligence engine.
 liveAutoButton.addEventListener('click',e=>{if(!legacyOn()&&!smartOn()){e.preventDefault();e.stopImmediatePropagation();smartToggle.click()}},{capture:true});
 const q=s=>overlay.querySelector(s),ready=q('[data-ready]'),voice=q('[data-voice]'),start=q('[data-start]'),stop=q('[data-stop]'),status=q('.sv-acoustic-status'),result=q('.sv-acoustic-result'),progress=q('progress');
 const name=q('[data-name]'),baseline=q('[data-baseline]'),after=q('[data-after]'),comparison=q('[data-comparison]'),reference=q('[data-reference]');
 let run=null,last=null,openedModel='',voiceSummary='';
 voice.addEventListener('click',()=>{if(run||!voiceSummary)return;const api=window.SEYVEO_PRIVATE_VOICE;if(!api){status.textContent='Голос Сэйви пока недоступен. Рекомендация показана текстом.';return}void api.read(voiceSummary)});
 document.addEventListener('seyveo:voice-status',e=>{if(!overlay.isConnected||!details.open||!voiceSummary)return;if(e.detail?.stage==='error')status.textContent='Голос Сэйви недоступен. Рекомендация показана текстом.'});
 const originalRunning=()=>!roomStop.hidden&&!roomStop.disabled;
 function syncActive(){
  const active=(!!run&&run.mode!=='reference')||(main.dataset.environment==='car'&&!roomLayer.hidden&&micOn());
  roomSheet.dataset.sayviActive=String(active);roomToggle.dataset.sayviActive=String(active);
 }
 // Existing frequency test and guided test may never run together.
 roomStart.addEventListener('click',e=>{if(run){e.preventDefault();e.stopImmediatePropagation();status.textContent='Сначала завершите текущую проверку Сэйви.'}},{capture:true});
 const roomPanel=roomStart.closest('.sv-lab-room-compact')||roomStart.parentElement;
 roomPanel?.addEventListener('sv-room-state',()=>{if(originalRunning()&&run)cancel('Проверка Сэйви остановлена.');renderProfile()});
 new MutationObserver(()=>{if(originalRunning()&&run)cancel('Проверка Сэйви остановлена.');renderProfile()}).observe(roomStop,{attributes:true,attributeFilter:['hidden','disabled']});
 const profileName=()=>name.value.trim();
 const getProfile=()=>loadProfiles()['driver:'+profileName().toLowerCase()];
 const fmt=n=>Number.isFinite(n)?n.toFixed(1)+' дБ':'—';
 function renderProfile(){
  const p=getProfile(),match=last&&last.name===profileName()&&last.reliable;
  voice.disabled=!!run||!voiceSummary;
  baseline.disabled=!!run||!match;
  after.disabled=!!run||!match||!p?.before||!(last?.at>p.before.at);
  reference.disabled=!!run||!ready.checked||originalRunning();
  start.disabled=!!run||!ready.checked||originalRunning();syncActive();syncListen();
  name.disabled=!!run;
  if(!p?.before){comparison.textContent='Исходное измерение ещё не сохранено.';return}
  const a=p.before,b=p.after;
  const lines=['До: разница каналов '+fmt(Math.abs(a.delta))+' · '+new Date(a.at).toLocaleString('ru-RU')];
  if(b){
   const diff=Math.abs(a.delta)-Math.abs(b.delta);
   lines.push('После: разница каналов '+fmt(Math.abs(b.delta))+' · '+new Date(b.at).toLocaleString('ru-RU'));
   lines.push(Math.abs(diff)<1?'Разница менее 1 дБ — заметное улучшение не подтверждено.':diff>0?'Разница каналов уменьшилась на '+fmt(diff)+'.':'Разница каналов увеличилась на '+fmt(-diff)+'.');
   if([a.bass,a.high,b.bass,b.high].every(Number.isFinite))lines.push('Изменение относительного отклика: бас '+fmt(b.bass-a.bass)+', высокие '+fmt(b.high-a.high)+'. Это не оценка качества или целевой АЧХ.');
  }
  comparison.textContent=lines.join('\n');
 }
 function saveProfile(isBaseline){
  if(run||!last?.reliable||last.name!==profileName())return;
  const p=getProfile();
  if(!isBaseline&&(!p?.before||!(last.at>p.before.at))){status.textContent='Сделайте новый замер после сохранения исходного.';return;}
  if(isBaseline&&p?.before&&!window.confirm('Заменить исходное измерение и сбросить сравнение?'))return;
  try{putProfile(profileName(),last,isBaseline);renderProfile();status.textContent=isBaseline?'Исходный замер сохранён. Скорректируйте звук и повторите тест.':'Повторный замер сохранён. Сравнение обновлено.'}
  catch{status.textContent='Не удалось сохранить профиль на устройстве.'}
 }
 function musicPlaying(){return [...document.querySelectorAll('audio,video'),...root.querySelectorAll('audio,video')].some(a=>!a.paused&&!a.ended)||window.SEYVEO_MUSIC?.diagnostics?.().activeDecks>0}
 async function playReference(){
  if(run||!ready.checked||originalRunning())return;
  stopListening();
  if(musicPlaying()){status.textContent='Сначала поставьте текущую музыку на паузу.';return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C){status.textContent='Web Audio недоступен.';return}
  const r={cancelled:false,ctx:null,stream:null,source:null,mode:'reference'};run=r;ready.disabled=true;start.disabled=true;stop.disabled=false;renderProfile();
  try{
   window.SEYVEO_PRIVATE_VOICE?.stop()
   r.ctx=new C();await r.ctx.resume();check(r);
   const source=r.ctx.createBufferSource();source.buffer=makeReference(r.ctx);source.connect(r.ctx.destination);r.source=source;
   status.textContent='Reference Signature · '+Math.round(r.ctx.sampleRate/1000*10)/10+' кГц · микрофон выключен.';
   let ended=false;source.onended=()=>{ended=true};source.start();
   while(!ended){await wait(100);check(r)}
   run=null;cleanup(r);cancel('Эталон завершён. Можно повторить прослушивание.');
  }catch(e){if(run===r)cancel('Прослушивание прервано: '+(e.message||'Проверьте вывод звука.'))}
 }
 function cleanup(r){
  if(!r)return;
  r.cancelled=true;
  try{r.source?.stop()}catch{}
  r.stream?.getTracks().forEach(t=>t.stop());
  if(r.ctx&&r.ctx.state!=='closed')r.ctx.close().catch(()=>{});
 }
 function cancel(message){if(run){const r=run;run=null;cleanup(r)}stop.disabled=true;start.disabled=!ready.checked;ready.disabled=false;progress.hidden=true;if(message)status.textContent=message;renderProfile()}
 function close(){if(listen.parentElement===roomSheet){stopListening();listen.open=false}cancel(run?'Проверка остановлена.':null);ready.checked=false;details.open=false;voiceSummary='';renderProfile();window.SEYVEO_PRIVATE_VOICE?.stop()}
 function check(r){if(r.cancelled||run!==r||document.hidden||!dialog.open||roomLayer.hidden||!details.open||!overlay.isConnected||originalRunning()||musicPlaying()||r.ctx.state!=='running'||r.stream?.getAudioTracks().some(t=>t.readyState!=='live'))throw Error('Измерение прервано. Проверьте подключение и повторите.');}
 async function measure(r,band,channel){
  check(r);let source=null;
  if(band){source=r.ctx.createBufferSource();source.buffer=makeSignal(r.ctx,band,channel);source.connect(r.ctx.destination);r.source=source;source.start()}
  const samples=new Float32Array(r.analyser.fftSize);let power=0,count=0,p=0;
  try{
   await wait(band?650:150);check(r);
   const end=performance.now()+(band?1400:900);
   while(performance.now()<end){check(r);r.analyser.getFloatTimeDomainData(samples);power+=rmsPower(samples);p=Math.max(p,peak(samples));count++;await wait(55)}
   check(r);return {power:power/Math.max(count,1),peak:p};
  }finally{if(source){try{source.stop()}catch{}source.disconnect();if(r.source===source)r.source=null}}
 }
 async function startTest(){
  if(run||!ready.checked||originalRunning())return;
  stopListening();
  if(!profileName()){status.textContent='Укажите название автомобиля для сохранения и сравнения.';name.focus();return}
  if(!navigator.mediaDevices?.getUserMedia||!(window.AudioContext||window.webkitAudioContext)){status.textContent='Микрофон или Web Audio недоступен. Откройте приложение по HTTPS.';return}
  if(musicPlaying()){status.textContent='Сначала поставьте текущую музыку на паузу в плеере.';return}
  const r={cancelled:false,ctx:null,stream:null,source:null};run=r;last=null;voiceSummary='';ready.disabled=true;start.disabled=true;stop.disabled=false;result.textContent='';progress.hidden=false;progress.value=0;renderProfile();
  try{
   window.SEYVEO_PRIVATE_VOICE?.stop()
   r.ctx=new (window.AudioContext||window.webkitAudioContext)();await r.ctx.resume();check(r);
   status.textContent='Разрешите доступ к микрофону…';
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false,channelCount:1},video:false});
   if(r.cancelled||run!==r){stream.getTracks().forEach(t=>t.stop());return}
   r.stream=stream;await r.ctx.resume();check(r);
   if(r.ctx.destination.maxChannelCount<2)throw Error('Стереовыход не подтверждён. Проверьте подключение автомобиля.');
   const track=stream.getAudioTracks()[0],settings=track.getSettings?.()||{};
   const raw=['echoCancellation','noiseSuppression','autoGainControl'].every(k=>settings[k]===false);
   const input=r.ctx.createMediaStreamSource(stream),analyser=r.ctx.createAnalyser();analyser.fftSize=2048;input.connect(analyser);r.analyser=analyser;
   const steps=[['Фоновый шум',null,null],['Левый канал · 1','wide','left'],['Правый канал · 1','wide','right'],['Правый канал · 2','wide','right'],['Левый канал · 2','wide','left'],['Низкие частоты','bass','both'],['Средние частоты','mid','both'],['Высокие частоты','high','both']];
   const values=[];for(const [label,band,side] of steps){status.textContent='Сэйви слушает: '+label;values.push(await measure(r,band,side));progress.value=values.length;await wait(180)}
   check(r);const noise=values[0].power;
   const clean=x=>Math.max(1e-12,x.power-noise);
   const usable=x=>x.peak<.95&&db(x.power)-db(noise)>=12;
   const d1=db(clean(values[1]))-db(clean(values[2])),d2=db(clean(values[4]))-db(clean(values[3]));
   const delta=(d1+d2)/2,stable=Math.abs(d1-d2)<=2;
   const reliable=raw&&values.slice(1,5).every(usable)&&stable;let advice,summary;
   if(!values.slice(1,5).every(usable)||!stable){advice='Не удалось надёжно сравнить каналы. Проверьте тишину, вывод звука и положение телефона. Повторите тест.'}
   else if(!raw){advice='Микрофон не подтвердил отключение обработки. Измерение ориентировочное; не меняйте баланс только по этому результату.'}
   else if(Math.abs(delta)>2){advice='Попробуйте немного уменьшить '+(delta>0?'левый':'правый')+' канал, затем повторите измерение. Не повышайте общий уровень.'}
   else{advice='Заметного различия уровня левого и правого канала не обнаружено.'}
   summary=advice;
   const bandReliable=raw&&values.slice(5).every(usable),midPower=db(clean(values[6]));
   last={name:profileName(),at:Date.now(),delta,reliable,bass:bandReliable?db(clean(values[5]))-midPower:null,high:bandReliable?db(clean(values[7]))-midPower:null};
   const lines=[advice];
   if(values.slice(1,5).every(usable)&&stable)lines.push('Разница каналов (микрофон): '+(delta>=0?'+':'')+delta.toFixed(1)+' дБ, левый относительно правого.');
   if(values.slice(5).every(usable)){const mid=db(clean(values[6]));lines.push('Относительный отклик микрофона: бас '+(db(clean(values[5]))-mid).toFixed(1)+' дБ, высокие '+(db(clean(values[7]))-mid).toFixed(1)+' дБ относительно средних. Это не целевая АЧХ; не используйте как значения EQ.')}
   else lines.push('Отклик частотных диапазонов недостаточно надёжен.');
   lines.push('Для точной коррекции баса, фазы и задержек нужен калиброванный микрофон и измерение отдельных каналов.');
   run=null;cleanup(r);result.textContent=lines.join('\n\n');status.textContent='Измерение завершено. Микрофон отключён.';progress.hidden=true;stop.disabled=true;ready.disabled=false;start.disabled=false;start.textContent='Повторить измерение';renderProfile();
   voiceSummary=summary;renderProfile();
  }catch(e){if(run!==r)return;cancel('Не удалось завершить: '+(e?.message||'Проверьте микрофон и вывод.'))}
 }
 function initializeRoom(){
  const model=(root.querySelector('#car3dFrame model-viewer')?.getAttribute('alt')||root.querySelector('.sv-lab-garage-model-title')?.textContent||'').trim();
  if(model&&model!==openedModel){name.value=model.slice(0,100);last=null;openedModel=model}
  else if(!model&&openedModel){name.value='';last=null;openedModel=''}
  ready.checked=false;renderProfile();
 }
 new MutationObserver(()=>{if(roomLayer.hidden)close();else initializeRoom()}).observe(roomLayer,{attributes:true,attributeFilter:['hidden']});
 details.addEventListener('toggle',()=>{if(!details.open&&run)cancel('Проверка остановлена.');renderProfile()});
 ready.addEventListener('change',()=>{start.disabled=!!run||!ready.checked;renderProfile()});
 name.addEventListener('input',renderProfile);
 baseline.addEventListener('click',()=>saveProfile(true));after.addEventListener('click',()=>saveProfile(false));
 reference.addEventListener('click',playReference);
 start.addEventListener('click',startTest);stop.addEventListener('click',()=>cancel('Проверка остановлена. Микрофон отключён.'));
 // Original room close button / Escape closes the unified sheet and cancels both tests.
 renderProfile();
 dialog.addEventListener('close',close);document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)cancel('Проверка остановлена при сворачивании приложения.')});
 window.addEventListener('pagehide',()=>{stopListening();close()});
}
function init(){
 const dialog=document.getElementById('svSoundLabDialog');if(!dialog)return;
 let timer=0;function inspect(){const root=dialog.querySelector('#svSoundLabFrame')?.shadowRoot;if(root)mount(dialog,root)}
 function sync(){inspect();if(dialog.open&&!timer)timer=setInterval(inspect,350);else if(!dialog.open&&timer){clearInterval(timer);timer=0}}
 new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();


/* SEYVEO Acoustic Atlas v9.4 — vehicle-specific, source-labelled fitment records.
 * User-initiated vPIC make/model lookup; acoustic data remains manually sourced. */
(()=>{
'use strict';
const key='seyveo.acoustic.atlas.v1',mounted=new WeakSet();
const read=()=>{try{const x=JSON.parse(localStorage.getItem(key)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{}}catch{return {}}};
const field=(v,max=160)=>String(v??'').trim().slice(0,max);
const number=(v,min,max)=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const slotTypes=['Передняя дверь','Задняя дверь','Твитер','Центральный канал','Под сиденьем','Сабвуфер','Другое'];
const goals={daily:'Повседневное звучание',sq:'Competition SQ',spl:'Competition SPL'};
// Starter catalog: dimensions from manufacturer specifications and drawings.
const equipment=Object.freeze([
 {id:'focal-icu165',name:'Focal ICU 165',type:'Коаксиальный',hole:138,depth:49,outer:165,ohm:4,watts:70,source:'https://www.focal.com/products/icu-165'},
 {id:'hertz-dcx1653',name:'Hertz DCX 165.3',type:'Коаксиальный',hole:144,depth:64,outer:165,ohm:4,watts:60,source:'https://static.hertz-audio.com/media/2021/04/DIECI3_TechSheet_DCX-165_3.pdf'},
 {id:'audison-apx65',name:'Audison APX 6.5',type:'Коаксиальный',hole:141,depth:57,outer:165,ohm:4,watts:70,source:'https://static.audison.com/media/2022/10/AUDISON_Prima_APX6_5_Tech_Sheet.pdf'}
]);
function catalogFit(slot,item){
 if(!['Передняя дверь','Задняя дверь','Другое'].includes(slot.type))return 'category';
 if(Number.isFinite(slot.hole)&&(slot.hole<item.hole||slot.hole>=item.outer))return 'no';
 if(Number.isFinite(slot.depth)&&slot.depth<item.depth)return 'no';
 if(Number.isFinite(slot.oemOhm)&&item.ohm<slot.oemOhm)return 'load';
 if(!Number.isFinite(slot.hole)||!Number.isFinite(slot.depth)||!Number.isFinite(slot.oemOhm)||!slot.source)return 'unknown';
 return 'candidate';
}
function budgetSummary(slots,budget,extras){
 const selected=slots.filter(x=>x.candidate),priced=selected.filter(x=>Number.isFinite(x.price));
 const subtotal=priced.reduce((sum,x)=>sum+x.price,0),total=subtotal+(Number.isFinite(extras)?extras:0);
 return {subtotal,total,selected:selected.length,missing:selected.length-priced.length,over:Number.isFinite(budget)&&total>budget,complete:selected.length>0&&selected.length===priced.length&&Number.isFinite(extras)};
}
const vehicleApi='https://vpic.nhtsa.dot.gov/api/vehicles/';
const aliases={'мерседес':'Mercedes-Benz','мерседес-бенц':'Mercedes-Benz','mercedes':'Mercedes-Benz','бмв':'BMW','ауди':'Audi','тойота':'Toyota','лексус':'Lexus','хендай':'Hyundai','хёндай':'Hyundai','киа':'Kia','фольксваген':'Volkswagen','шкода':'Skoda','ниссан':'Nissan','хонда':'Honda','лада':'Lada','ваз':'Lada','форд':'Ford','вольво':'Volvo','порше':'Porsche'};
function normalizeMake(v){const t=field(v,80);return aliases[t.toLowerCase()]||t}
function vehicleModels(payload,make){
 if(!Array.isArray(payload?.Results))throw Error('Неверный формат справочника');
 const m=make.toLowerCase(),seen=new Set(),out=[];
 for(const x of payload.Results){const brand=field(x.Make_Name,80),name=field(x.Model_Name,120);if(brand.toLowerCase()!==m||!name||!Number.isInteger(x.Model_ID)||seen.has(x.Model_ID))continue;seen.add(x.Model_ID);out.push({make:brand,model:name,id:x.Model_ID})}
 return out.sort((a,b)=>a.model.localeCompare(b.model,undefined,{numeric:true})).slice(0,600);
}
async function requestModels(make,year,signal){
 const url=vehicleApi+'GetModelsForMakeYear/make/'+encodeURIComponent(make)+'/modelyear/'+year+'?format=json';
 const r=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',headers:{Accept:'application/json'}});
 if(!r.ok)throw Error('Справочник временно недоступен');
 return vehicleModels(await r.json(),make);
}
// Acoustic Design: ideal small-signal sealed enclosure, one driver.
function sealedBox(fs,vas,qts,qtc){
 if(![fs,vas,qts,qtc].every(x=>Number.isFinite(x)&&x>0)||qtc<=qts)return null;
 const ratio=qtc/qts,volume=vas/(ratio*ratio-1),fc=fs*ratio,a=1/(qtc*qtc)-2;
 const f3=fc*Math.sqrt((a+Math.sqrt(a*a+4))/2);
 return [volume,fc,f3].every(x=>Number.isFinite(x)&&x>0)?{volume,fc,f3}:null;
}
function nominalLoad(ohm,count,wiring,min){
 if(!Number.isFinite(ohm)||ohm<=0||!Number.isInteger(count)||count<1||count>16||!['series','parallel'].includes(wiring))return null;
 const load=wiring==='series'?ohm*count:ohm/count;
 return {load,check:Number.isFinite(min)&&min>0?(load<min?'below':'nominal-ok'):'unknown'};
}
// Competition Studio: preparation journal, not an official judging system.
const competitionChecks=Object.freeze({
 sq:[['rules','Проверен актуальный регламент и класс'],['mount','Проверены крепления, проводка и защита'],['noise','Проверены шумы, дребезг и искажения на комфортной громкости'],['balance','Проверен тональный баланс'],['stage','Проверены локализация, центр и звуковая сцена'],['repeat','Повторены замеры с одинаковой позиции'],['documents','Подготовлена документация установки']],
 spl:[['rules','Проверен актуальный регламент и класс'],['mount','Крепления и электрика проверены специалистом'],['meter','Подготовлен профессиональный измеритель и протокол'],['safety','Организованы безопасная зона и дистанционное управление без людей в салоне'],['documents','Подготовлена документация установки']]
});
function competitionProgress(mode,checked){
 const tasks=competitionChecks[mode]||competitionChecks.sq;
 return {done:tasks.filter(([id])=>checked?.[id]===true).length,total:tasks.length};
}
function competitionRecord(mode,r){
 if(!competitionChecks[mode]||!r.date||!r.event||!r.source)return null;
 if(mode==='spl'&&(!r.instrument||!r.protocol||!Number.isFinite(r.value)))return null;
 if(mode==='sq'&&(!Number.isFinite(r.value)||!Number.isFinite(r.max)||r.max<=0||r.value>r.max))return null;
 return {...r,mode};
}
// AI Judge v1: transparent local rules, no automatic judging or external AI.
const coachSteps={
 rules:'Уточните организатора, класс и версию регламента.',
 mount:'Попросите специалиста проверить крепления, проводку и защиту.',
 noise:'Проверьте посторонние шумы и дребезг на комфортной громкости.',
 balance:'Повторите измерение баланса на водительском месте с одинаковыми условиями.',
 stage:'Проверьте центр сцены и локализацию по знакомой эталонной записи.',
 repeat:'Повторите замеры, не меняя позицию микрофона и уровень воспроизведения.',
 meter:'Подготовьте профессиональный измеритель и протокол организатора.',
 safety:'Согласуйте безопасную зону и дистанционную процедуру без людей в салоне.',
 documents:'Соберите схему установки, перечень оборудования и протоколы.'
};
function coachPlan(mode,checks,meta){
 const list=competitionChecks[mode]||competitionChecks.sq;
 const needed=list.filter(([id])=>checks?.[id]!==true).map(([id])=>id);
 if(!meta?.org||!meta?.className||!meta?.rules){if(!needed.includes('rules'))needed.unshift('rules')}
 if(mode==='spl'){const order=['safety','mount','rules','meter','documents'];needed.sort((a,b)=>order.indexOf(a)-order.indexOf(b))}
 return needed.map(id=>coachSteps[id]);
}
function comparableSQ(a,b){
 return !!a&&!!b&&a.mode==='sq'&&b.mode==='sq'&&a.date!==b.date&&
 ['org','className','rules','group'].every(k=>typeof a[k]==='string'&&a[k].trim()&&a[k].trim()===b[k]?.trim())&&
 Number.isFinite(a.max)&&a.max>0&&a.max===b.max&&Number.isFinite(a.value)&&a.value>=0&&a.value<=a.max&&Number.isFinite(b.value)&&b.value>=0&&b.value<=b.max;
}
function sqTrend(history,meta){
 const ordered=history.filter(r=>r.mode==='sq'&&['org','className','rules'].every(k=>meta?.[k]&&r[k]===meta[k])&&Number.isFinite(r.value)&&Number.isFinite(r.max)&&r.max>0&&r.value>=0&&r.value<=r.max).sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 const latest=ordered[0];if(!latest)return null;
 const previous=ordered.find(r=>comparableSQ(latest,r));
 return {latest,previous:previous||null,delta:previous?latest.value-previous.value:null};
}
// Acoustic Cloud foundation: opt-in offline exchange, no upload endpoint.
const cloudKey='seyveo.acoustic.cloud.local.v1',cloudSchema='seyveo.acoustic.exchange.v1';
function cleanMeasurement(r){
 if(!r||!Number.isFinite(r.delta)||Math.abs(r.delta)>60)return null;
 const rounded=v=>Number.isFinite(v)&&Math.abs(v)<=60?Math.round(v*10)/10:null;
 return {delta:rounded(r.delta),bass:rounded(r.bass),high:rounded(r.high)};
}
function cloudPacket(p,profile){
 const ref=p.vehicleRef;
 if(!ref||!Number.isInteger(ref.year)||ref.year<1996||ref.year>2100||!Number.isInteger(ref.modelId)||ref.modelId<=0)return null;
 const before=profile?.before?.reliable===true?cleanMeasurement(profile.before):null;
 const after=before&&profile?.after?.reliable===true&&Number.isFinite(profile.before.at)&&profile.after.at>profile.before.at?cleanMeasurement(profile.after):null;
 const items=p.slots.map(slot=>({type:slot.type,id:equipment.find(e=>e.name===slot.candidate)?.id})).filter(x=>x.id&&slotTypes.includes(x.type));
 return {schema:cloudSchema,vehicle:{make:ref.make,model:ref.model,modelId:ref.modelId,year:ref.year},equipment:items.slice(0,24),measurement:before?{method:'phone-relative-stereo-v2',before,after}:null};
}
function validatePacket(obj){
 if(!obj||obj.schema!==cloudSchema)return null;
 const v=obj.vehicle,validName=t=>typeof t==='string'&&t.length>=1&&t.length<=120&&/^[\p{L}\p{N} .&+()'/_-]+$/u.test(t);
 if(!v||!validName(v.make)||!validName(v.model)||!Number.isInteger(v.modelId)||v.modelId<=0||!Number.isInteger(v.year)||v.year<1996||v.year>2100||!Array.isArray(obj.equipment)||obj.equipment.length>24)return null;
 const items=[];
 for(const x of obj.equipment){if(!x||!slotTypes.includes(x.type)||!equipment.some(e=>e.id===x.id))return null;items.push({type:x.type,id:x.id})}
 let measurement=null;
 if(obj.measurement!=null){const m=obj.measurement;if(m.method!=='phone-relative-stereo-v2')return null;const before=cleanMeasurement(m.before),after=m.after==null?null:cleanMeasurement(m.after);if(!before||(m.after!=null&&!after))return null;measurement={method:m.method,before,after}}
 if(!items.length&&!measurement)return null;
 // Reconstruct rather than preserve any extra fields or free-text notes.
 return {schema:cloudSchema,vehicle:{make:v.make,model:v.model,modelId:v.modelId,year:v.year},equipment:items,measurement};
}
function cloudLibrary(){try{const x=JSON.parse(localStorage.getItem(cloudKey)||'[]');return Array.isArray(x)?x.slice(0,50).map(validatePacket).filter(Boolean):[]}catch{return []}}
function cloudText(p){
 const names=p.equipment.map(x=>x.type+' · '+equipment.find(e=>e.id===x.id).name);
 const lines=[p.vehicle.make+' '+p.vehicle.model+' · '+p.vehicle.year,...names];
 if(p.measurement){const m=p.measurement;lines.push('Телефон, относительный баланс Л/П: '+m.before.delta+' дБ'+(m.after?' → '+m.after.delta+' дБ':''));lines.push('Не калиброванная АЧХ, не SPL.')}
 return lines.join('\n');
}
// Acoustic Pro Network v1: external official directories and personal quote comparison.
const dealerDirectories=Object.freeze([
 {name:'Focal',url:'https://www.focal.com/stores'},
 {name:'Hertz',url:'https://hertz-audio.com/distributors-and-dealers/'},
 {name:'Audison',url:'https://audison.com/audison-dealers/'}
]);
const proTypes={shop:'Магазин',installer:'Установочный центр',tuner:'Настройщик',manufacturer:'Производитель'};
function quoteAmount(q){return ['equipment','work','materials'].every(k=>Number.isFinite(q[k])&&q[k]>=0)?q.equipment+q.work+q.materials:null}
function quoteComparison(quotes,group,budget){
 const rows=quotes.filter(q=>q.group===group&&group&&q.complete===true&&quoteAmount(q)!==null&&q.currency==='RUB');
 if(rows.length<2)return null;
 const prices=rows.map(quoteAmount),min=Math.min(...prices),max=Math.max(...prices);
 return {count:rows.length,min,max,spread:max-min,under:Number.isFinite(budget)?prices.filter(x=>x<=budget).length:null};
}
function checkFit(slot){
 const pairs=[['Диаметр отверстия',slot.hole,slot.required],['Монтажная глубина',slot.depth,slot.installDepth]];
 const issues=[],missing=[];
 for(const [label,available,needed] of pairs){if(!Number.isFinite(available)||!Number.isFinite(needed))missing.push(label);else if(available<needed)issues.push(label+': не хватает '+(needed-available).toFixed(1)+' мм')}
 if(issues.length)return 'Не подходит по введённым размерам. '+issues.join('; ')+'.';
 if(missing.length)return 'Недостаточно данных: '+missing.join(', ')+'.';
 return 'Проходит предварительную проверку размеров. Проверьте форму, крепления, ход стекла, разъёмы и электрическую совместимость.';
}
const studioModules=[
 ['atlas','Acoustic Atlas','Паспорт автомобиля','<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h4"/>'],
 ['market','Acoustic Market','Подбор динамиков и смета','<path d="M3 9h18l-2-5H5L3 9zm1 0v11h16V9M9 20v-6h6v6M3 9c0 3 6 3 6 0 0 3 6 3 6 0 0 3 6 3 6 0"/>'],
 ['design','Acoustic Design','Инженерный проект системы','<path d="m3 17 14-14 4 4L7 21zM12 8l2 2M8 12l2 2M16 4l2 2"/>'],
 ['intelligence','Acoustic Intelligence','Измерение и настройка звука','<path d="M3 12h2m3-5v10m4-14v18m4-14v10m3-5h2"/>'],
 ['competition','Competition Studio','Подготовка с Сэйви','<path d="M7 3h10v7a5 5 0 0 1-10 0V3zM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4M12 15v5m-4 1h8"/>'],
 ['cloud','Acoustic Cloud','Локальная библиотека и обмен','<path d="M6 18a4 4 0 1 1 0-8 6 6 0 0 1 11-2 5 5 0 0 1 1 10z"/>'],
 ['pro','Acoustic Pro Network','Дилеры, установщики и предложения','<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><path d="M2 20v-3a5 5 0 0 1 10 0v3m2-7a5 5 0 0 1 8 4v3"/>']
];
function mount(root){
 const layer=root.querySelector('.sv-garage-catalog-layer'),sheet=layer?.querySelector('.sv-garage-catalog-sheet'),grid=sheet?.querySelector('.sv-garage-grid');
 if(!grid||mounted.has(root))return;
 mounted.add(root);
 const style=document.createElement('style');style.textContent=
 '.sv-garage-catalog-sheet.sv-atlas-open{max-height:calc(100% - 12px);overflow:auto;overscroll-behavior:contain}.sv-garage-catalog-sheet.sv-atlas-open>:not(.sv-atlas){display:none!important}.sv-atlas[hidden]{display:none!important}.sv-atlas{color:#344a5e;font:13px/1.5 system-ui,sans-serif}.sv-atlas h2{font-size:21px!important;letter-spacing:-.03em}.sv-atlas h3{font-size:14px;margin:12px 0 6px;font-weight:600}.sv-atlas p{margin:6px 0;color:#63788b}.sv-atlas small{color:#63788b}.sv-atlas-head{display:flex;align-items:center;gap:8px}.sv-atlas-head>div{flex:1;min-width:0}.sv-atlas-head button{background:transparent!important;flex:none}.sv-atlas-head svg,.sv-atlas-passport svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}.sv-atlas-brand{text-align:center;border-bottom:1px solid #e0e7ee;padding:10px 0 13px;margin:0 0 8px;letter-spacing:.04em}.sv-atlas-brand strong{letter-spacing:.24em;font-size:16px;display:block}.sv-atlas-brand span{font-size:11px;font-style:italic;color:#63788b}.sv-atlas label{display:block;color:#52677b;font-size:12px;margin:8px 0 0}.sv-atlas input,.sv-atlas select{width:100%;box-sizing:border-box;min-height:44px!important;padding:7px 10px!important;border:1px solid #dce5ed!important;border-radius:12px!important;background:#fff!important;color:#344a5e!important;font:inherit}.sv-atlas-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.sv-atlas-section{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:6px}.sv-atlas-slot{padding:10px 0;border-bottom:1px solid #e1e8ee}.sv-atlas-slot-head{display:flex;gap:8px;align-items:center}.sv-atlas-slot-head>label{flex:1;margin:0}.sv-atlas-slot-head button{background:transparent!important;color:#8f5960!important}.sv-atlas-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.sv-atlas-actions button{flex:1;min-height:44px;padding:8px 12px!important;font-size:13px;font-weight:550}.sv-atlas-status{min-height:20px;white-space:pre-line}.sv-garage-catalog-sheet .sv-atlas-passport{display:flex;align-items:center;justify-content:center;gap:4px;width:100%;min-height:44px;background:transparent!important;color:#507b9b!important;font-size:11px;padding:2px!important;border:0!important;box-shadow:none!important}.sv-atlas-passport svg{width:16px;height:16px;flex:none}.sv-atlas-note{font-size:12px;line-height:1.5}.sv-atlas-fit{font-size:12px;white-space:normal;overflow-wrap:anywhere}.sv-atlas input[type=checkbox]{width:18px;min-height:18px!important;vertical-align:middle;margin:0 5px 0 0}';
 style.textContent+='.sv-atlas-equipment{margin:8px 0;padding:8px 0;border-top:1px solid #e0e7ee}.sv-atlas-equipment>summary{min-height:44px;display:flex;align-items:center;color:#456a88;font-weight:550;cursor:pointer}.sv-atlas-equipment-list{display:grid;gap:8px}.sv-atlas-equipment-row{padding:9px 0;border-bottom:1px solid #e1e8ee}.sv-atlas-equipment-row strong{display:block;color:#344a5e;font-size:13px}.sv-atlas-equipment-row a{font-size:12px;color:#527c9c;overflow-wrap:anywhere}.sv-atlas-equipment-row button{width:100%;margin-top:5px;font-size:12px;min-height:44px}.sv-atlas-equipment-row button:disabled{opacity:.45}.sv-atlas-budget-summary{white-space:pre-line;font-variant-numeric:tabular-nums}';
 style.textContent+='.sv-atlas-lookup{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:5px}.sv-atlas-lookup summary{display:flex;align-items:center;min-height:44px;font-weight:550;cursor:pointer;color:#456a88}.sv-atlas-lookup .sv-atlas-actions{margin:8px 0}.sv-atlas-lookup [hidden]{display:none!important}.sv-atlas-lookup select{font-size:13px}.sv-atlas-lookup a{color:#527c9c;font-size:12px}';
 style.textContent+='.sv-atlas-design{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:5px}.sv-atlas-design>summary{display:flex;align-items:center;min-height:44px;font-weight:600;color:#385b70;cursor:pointer}.sv-atlas-design details{border-top:1px solid #e1e8ee;margin-top:8px;padding-top:5px}.sv-atlas-design details>summary{min-height:44px;display:flex;align-items:center;color:#456a88;font-weight:550;cursor:pointer}.sv-atlas-design-result{white-space:pre-line;font-variant-numeric:tabular-nums}.sv-atlas-design .sv-atlas-note{font-size:12px}';
 style.textContent+='.sv-atlas-competition{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:5px}.sv-atlas-competition>summary{display:flex;align-items:center;min-height:44px;font-weight:600;color:#385b70;cursor:pointer}.sv-atlas-competition .sv-competition-check{display:flex;align-items:flex-start;gap:8px;min-height:44px;padding:8px 0;box-sizing:border-box;border-bottom:1px solid #e7edf2;font-size:13px;margin:0}.sv-atlas-competition .sv-competition-check input{flex:0 0 18px;margin:2px 0 0!important}.sv-atlas-competition progress{width:100%;height:5px;accent-color:#699bc5}.sv-atlas-competition [hidden]{display:none!important}.sv-competition-history{display:grid;gap:8px}.sv-competition-record{border-bottom:1px solid #e1e8ee;padding:8px 0;overflow-wrap:anywhere}.sv-competition-record strong{display:block;color:#344a5e}.sv-competition-record button{background:transparent!important;color:#8f5960!important;min-height:44px}.sv-atlas-competition [data-comp-status]{white-space:pre-line}';
 style.textContent+='.sv-judge{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:8px}.sv-judge h3{margin:4px 0!important}.sv-judge .sv-judge-caption{font-size:11px;color:#63788b}.sv-judge ol{margin:6px 0;padding-left:22px;color:#455e73}.sv-judge li{padding:4px 0}.sv-judge-result{white-space:pre-line;font-variant-numeric:tabular-nums}.sv-judge [hidden]{display:none!important}';
 style.textContent+='.sv-atlas-cloud{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:5px}.sv-atlas-cloud>summary{display:flex;align-items:center;min-height:44px;font-weight:600;color:#385b70;cursor:pointer}.sv-atlas-cloud pre{white-space:pre-wrap;overflow-wrap:anywhere;font:11px/1.5 system-ui,sans-serif;background:#f1f5f8;padding:10px;border-radius:12px;color:#42586b}.sv-atlas-cloud [hidden]{display:none!important}.sv-atlas-cloud-row{border-bottom:1px solid #e1e8ee;padding:8px 0;white-space:pre-line}.sv-atlas-cloud-row button{background:transparent!important;color:#8f5960!important}.sv-atlas-cloud [data-cloud-status]{white-space:pre-line}';
 style.textContent+='.sv-atlas-pro{border-top:1px solid #e1e8ee;margin-top:12px;padding-top:5px}.sv-atlas-pro>summary{display:flex;align-items:center;min-height:44px;font-weight:600;color:#385b70;cursor:pointer}.sv-pro-directories{display:grid;gap:0}.sv-pro-directories a{display:flex;justify-content:space-between;align-items:center;min-height:44px;color:#456a88;text-decoration:none;border-bottom:1px solid #e1e8ee}.sv-pro-row{border-bottom:1px solid #e1e8ee;padding:10px 0;overflow-wrap:anywhere}.sv-pro-row strong{display:block;color:#344a5e}.sv-pro-row button{background:transparent!important;color:#8f5960!important}.sv-pro-row a{color:#456a88}.sv-pro-ad{display:inline-block;font-size:11px;color:#786b56;background:#f3efe8;padding:2px 6px;border-radius:6px}.sv-atlas-pro [data-pro-compare],.sv-atlas-pro [data-pro-status]{white-space:pre-line;font-variant-numeric:tabular-nums}.sv-atlas-pro textarea{width:100%;box-sizing:border-box;min-height:92px;border:1px solid #dce5ed;border-radius:12px;background:#fff;color:#344a5e;padding:10px;font:inherit}.sv-atlas-pro .sv-pro-check{display:flex;align-items:flex-start;gap:6px}.sv-atlas-pro .sv-pro-check input{flex:0 0 18px}.sv-atlas-pro details>summary{display:flex;align-items:center;min-height:44px;color:#456a88;cursor:pointer}';
 style.textContent+='.sv-garage-catalog-sheet.sv-studio-open{max-height:calc(100% - 12px);overflow:auto;overscroll-behavior:contain}.sv-garage-catalog-sheet.sv-studio-open>:not(.sv-studio){display:none!important}.sv-studio[hidden],.sv-atlas [data-studio-hidden]{display:none!important}.sv-studio{color:#344a5e;font:13px/1.5 system-ui,sans-serif}.sv-studio-head{display:flex;align-items:center;justify-content:space-between;gap:8px}.sv-studio-head button{background:transparent!important;font-size:23px}.sv-studio .sv-atlas-brand{margin-top:5px;padding:12px 0 16px}.sv-studio .sv-atlas-brand strong{font-size:21px;font-weight:450;letter-spacing:.27em}.sv-studio label{display:block;color:#63788b;font-size:12px;margin:12px 0}.sv-studio select{width:100%;min-height:44px;background:#fff;color:#344a5e;border:1px solid #dce5ed;border-radius:12px;padding:8px;font:inherit;box-sizing:border-box}.sv-studio-menu{display:grid}.sv-garage-catalog-sheet .sv-studio-item{display:flex;align-items:center;gap:12px;text-align:left;background:transparent!important;border-radius:0!important;border:0;border-bottom:1px solid #e1e8ee;width:100%;min-height:62px;padding:8px 3px!important;box-shadow:none!important;transform:none!important}.sv-studio-item svg,.sv-studio-entry svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;flex:none;color:#728b9f}.sv-studio-item span{flex:1;min-width:0}.sv-studio-item strong{display:block;font-size:13px;font-weight:600;color:#344a5e}.sv-studio-item small{display:block;color:#63788b;font-size:11px;font-weight:400}.sv-studio-item:disabled{opacity:.42}.sv-studio-item svg:last-child{width:15px;height:15px}.sv-studio-entry{display:flex!important;align-items:center;justify-content:center;gap:7px;min-height:44px!important;width:100%;background:transparent!important;color:#507b9b!important;font-size:12px!important}.sv-lab-fixed-brand[data-studio-entry]{cursor:pointer;pointer-events:auto!important;min-height:44px;touch-action:manipulation;-webkit-tap-highlight-color:transparent}.sv-lab-fixed-brand[data-studio-entry]>*{pointer-events:none}.sv-lab-fixed-brand[data-studio-entry]:focus-visible{outline:2px solid #91b4d2;outline-offset:3px;border-radius:6px}.sv-lab-fixed-brand[data-studio-entry] span:last-child::after{content:" ›";color:#6e8fa7}.sv-atlas .sv-studio-save{position:sticky;bottom:0;z-index:2;background:rgba(250,252,254,.96);padding:4px 0 max(4px,env(safe-area-inset-bottom));border-top:1px solid #e1e8ee}.sv-atlas .sv-studio-save .sv-atlas-actions{margin:5px 0}.sv-atlas .sv-studio-save [data-status]{min-height:0;margin:3px 0}.sv-atlas .sv-studio-section>summary{display:none!important}.sv-atlas .sv-studio-section{border-top:0;margin-top:8px}.sv-studio p{color:#63788b;margin:8px 0}';
 style.textContent+='.sv-lab-dock-slot.sv-lab-desktop-studio-header>.sv-lab-desktop-studio-brand[data-studio-entry]{border:1px solid rgba(133,150,166,.24)!important;border-radius:22px!important;background:linear-gradient(155deg,rgba(255,255,255,.66),rgba(226,233,239,.35))!important;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);box-shadow:none!important;transition:border-color .15s ease}.sv-lab-dock-slot.sv-lab-desktop-studio-header>.sv-lab-desktop-studio-brand[data-studio-entry]:hover{border-color:rgba(95,139,172,.48)!important}#carLab .sv-room-toolbar-button>.sv-studio-room-label{display:block!important;position:absolute;left:50%;bottom:1px;transform:translateX(-50%);white-space:nowrap;pointer-events:none;color:#466d88;font-size:10px;font-weight:550;line-height:12px;letter-spacing:.01em} #carLab .sv-lab-garage-compact-header>.sv-room-toolbar-button[data-studio-room]{height:56px!important;min-height:56px!important;border-radius:18px!important}#carLab .sv-room-toolbar-button[data-studio-room]>.sv-room-entry-art{width:49px!important;height:49px!important;top:21px!important}#carLab .sv-room-toolbar-button[data-studio-room]>.sv-studio-room-label{display:block!important}.sv-lab-fixed-brand[data-studio-passive]{pointer-events:none!important;cursor:default!important}.sv-lab-fixed-brand[data-studio-passive] span:last-child::after{content:none!important}';
 root.append(style);
 // V201: Studio uses the same light material as Sound Lab, including every project module.
 const studioGlass=document.createElement('style');studioGlass.textContent=`
 /* Shared Sound Lab accent palette: ordinary graphics, active accents and pearl detail.
    Only decorative accents; signal levels, warning colors and glass geometry stay intact. */
 :host{--sv-lab-brand:#216d68;--sv-lab-brand-active:#173f3c;--sv-lab-pearl:#a3c5be;--sv-lab-brand-soft:#e4efed}

 :host .sv-garage-catalog-sheet:is(.sv-studio-open,.sv-atlas-open){--studio-ink:#25343e;--studio-muted:#52646f;--studio-line:#dce4e8;color:var(--studio-ink)!important;color-scheme:light;scrollbar-width:none;overscroll-behavior:contain}
 :host .sv-garage-catalog-sheet:is(.sv-studio-open,.sv-atlas-open)::-webkit-scrollbar{display:none}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas){color:var(--studio-ink,#25343e)!important;font-family:inherit;font-size:13px;font-weight:400}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :is(h2,h3,strong,output){color:var(--studio-ink,#25343e)!important;-webkit-text-fill-color:currentColor!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :is(p,small,label,li,summary){color:var(--studio-muted,#52646f)!important;-webkit-text-fill-color:currentColor!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :is(a){color:var(--sv-lab-brand)!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :is(input:not([type=checkbox]):not([type=radio]),select,textarea,.sv-studio-car-trigger){color:#25343e!important;-webkit-text-fill-color:currentColor!important;background:#f5f7f8!important;border:1px solid var(--studio-line)!important;border-radius:20px!important;box-shadow:inset 0 1px 1px rgba(255,255,255,.9)!important;min-height:44px!important;padding:9px 13px!important;font:inherit;box-sizing:border-box}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) option{background:#ffffff!important;color:#25343e!important}
 :host .sv-garage-catalog-sheet .sv-atlas :is(input,textarea)::placeholder{color:#627681!important;opacity:1}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :is(.sv-atlas-brand,.sv-atlas-section,details,.sv-atlas-slot,.sv-atlas-equipment-row,.sv-pro-row,.sv-pro-directories a,.sv-competition-record,.sv-competition-check,.sv-atlas-cloud-row,.sv-judge){border-color:var(--studio-line)!important}
 :host .sv-garage-catalog-sheet .sv-studio-item{border-bottom:1px solid var(--studio-line)!important;min-height:58px!important;padding:9px 5px!important;color:var(--studio-ink)!important}
 :host .sv-garage-catalog-sheet .sv-studio-item strong{font-size:14px!important;font-weight:600!important}
 :host .sv-garage-catalog-sheet .sv-studio-item small{font-size:12px!important;color:var(--studio-muted)!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio-item,.sv-atlas-head,.sv-studio-head) svg{color:var(--sv-lab-brand)!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio-head,.sv-atlas-head) button{width:44px!important;height:44px!important;min-width:44px!important;color:#25343e!important;border:0!important;background:transparent!important;box-shadow:none!important}
 :host .sv-garage-catalog-sheet .sv-atlas button:not([data-back]){color:#25343e!important;background:#f2f5f6!important;border:1px solid var(--studio-line)!important;border-radius:22px!important;box-shadow:none!important}
 :host .sv-garage-catalog-sheet .sv-atlas button.primary{background:var(--sv-lab-brand-soft)!important;border-color:var(--sv-lab-pearl)!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) button:disabled{opacity:.42}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) button:not(:disabled):active{transform:scale(.97)!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) :focus-visible{outline:2px solid var(--sv-lab-brand)!important;outline-offset:2px}
 :host .sv-garage-catalog-sheet .sv-atlas .sv-studio-save{background:#ffffff!important;border-color:var(--studio-line)!important}
 :host .sv-garage-catalog-sheet .sv-atlas :is(pre,.sv-pro-ad){background:#f2f5f6!important;color:var(--studio-muted)!important}
 :host .sv-garage-catalog-sheet .sv-studio-car-trigger{display:flex;width:100%;align-items:center;justify-content:space-between;gap:8px;text-align:left;min-width:0}
 :host .sv-studio-car-trigger span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
 :host .sv-studio-car-trigger svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6}
 :host .sv-garage-catalog-sheet .sv-studio-car-menu{display:grid;gap:3px;padding:5px;margin:6px 0 0;background:#f5f7f8;border:1px solid var(--studio-line);border-radius:20px;max-height:210px;overflow:auto;scrollbar-width:none}
 :host .sv-studio-car-menu[hidden],:host .sv-studio select[data-studio-car][hidden]{display:none!important}
 :host .sv-garage-catalog-sheet .sv-studio-car-menu button{display:flex;align-items:center;text-align:left;padding:8px 12px!important;border:0!important;border-radius:15px!important;color:#25343e!important;background:transparent!important;min-height:44px!important;box-shadow:none!important}
 :host .sv-garage-catalog-sheet .sv-studio-car-menu button[aria-selected=true]{background:var(--sv-lab-brand-soft)!important;color:var(--sv-lab-brand-active)!important}
 
 :host .sv-garage-catalog-sheet:is(.sv-studio-open,.sv-atlas-open){background:#fff!important}
 :host .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) .sv-atlas-brand span{color:var(--studio-muted)!important}
 :host .sv-garage-catalog-sheet .sv-studio-head h2{font-size:clamp(18px,4.6vw,23px)!important;line-height:1.2;font-weight:650;letter-spacing:-.025em;margin:0}
 :host .sv-garage-catalog-sheet .sv-studio-item strong{font-size:15px!important;line-height:1.3}
 :host .sv-garage-catalog-sheet .sv-studio-item small{font-size:13px!important;line-height:1.35}
 :host .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand{padding:10px 0 12px}
 :host .sv-garage-catalog-sheet .sv-studio-item:not(:disabled):hover{background:#f5f8f8!important}
 :host .sv-garage-catalog-sheet .sv-studio-car-trigger{margin-top:5px}
 
 :host .sv-garage-catalog-sheet .sv-studio-car-trigger svg{color:var(--sv-lab-brand)!important}
 :host .sv-garage-catalog-sheet .sv-atlas :is(input[type=checkbox],input[type=radio],progress){accent-color:var(--sv-lab-brand)!important}
 :host .sv-garage-catalog-sheet .sv-atlas-passport{color:var(--sv-lab-brand)!important}
 :host([data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column :is(.sv-collection-card>svg,.sv-console-title-icon,.sv-processing-icon,.sv-collection-car-icon){color:var(--sv-lab-brand)!important}
 :host([data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column .sv-studio-processing :is(.sv-processing-icon,.sv-director-gauge),:host .sv-studio-monitor-strip>button>svg{color:var(--sv-lab-brand)!important}
 :host([data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column .sv-studio-processing .sv-director-gauge .sv-gauge-symbol{stroke:var(--sv-lab-brand)!important}
 :host([data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column .sv-studio-processing .sv-director-metrics>div[data-measured=true] .sv-gauge-symbol{stroke:var(--sv-lab-brand-active)!important}
 :host([data-sv-lab-layout]) .sv-lab-responsive[data-environment] .sv-lab-column .sv-studio-processing .sv-director-gauge .sv-gauge-fill{stroke:var(--sv-lab-brand)!important}
 
 /* Compact Sound Director: one comfortable hierarchy, no DSP or voice changes. */
 @layer svApprovedGlass {
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet{width:min(440px,calc(100% - 24px))!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content{padding:5px 12px 10px!important;gap:0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-assistant-header{margin:0 0 2px!important;gap:2px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-assistant-header>h3{font-size:16px!important;font-weight:650!important;line-height:1.2!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-assistant-header :is(.sv-sayvi-assistant-info,.sv-lab-assistant-close)>svg{width:17px!important;height:17px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #intelligenceState{font-size:12px!important;line-height:1.35!important;margin:0 0 5px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content .sv-car-smart{min-height:44px!important;margin:2px 0 0!important;padding:0 1px 0 8px!important;border-radius:22px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #carVoiceText{min-height:44px!important;padding:10px 4px!important;font-size:16px!important;line-height:22px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #carVoiceStatus{font-size:12px!important;line-height:1.35!important;margin:4px 0 0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #carVoiceStatus:empty{display:none!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-diagnostic-action{min-height:40px!important;padding:0 2px!important;margin:0!important;font-size:12px!important;gap:6px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content .sv-lab-quick{display:flex!important;flex-wrap:wrap!important;gap:4px!important;margin:1px 0 5px!important;padding:0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content .sv-lab-quick>button{flex:0 0 auto!important;min-height:34px!important;height:auto!important;padding:4px 8px!important;font-size:11.5px!important;line-height:1.2!important;white-space:nowrap!important;border-radius:999px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content>.sv-lab-engine-actions{gap:5px!important;margin:5px 0 6px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content :is(#intelligenceToggle,#intelligenceAccept){min-height:44px!important;height:auto!important;padding:6px 9px!important;font-size:13px!important;line-height:1.25!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-memory-entry{margin:0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-memory-entry>button{min-height:44px!important;height:auto!important;padding:3px 2px!important;gap:7px!important;font-size:12.5px!important;line-height:1.3!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-memory-entry>button>svg{width:18px!important;height:18px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-intelligence-options>summary{min-height:44px!important;font-size:12.5px!important;gap:6px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #intelligenceModules{margin:0 0 4px!important;padding:2px 0 4px!important;gap:0!important;align-items:stretch!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #intelligenceModules>div{display:grid!important;grid-template-rows:minmax(28px,auto) auto!important;align-content:center!important;min-height:0!important;padding:3px 4px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #intelligenceModules span{font-size:11px!important;line-height:1.25!important;align-self:start!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet #intelligenceModules output{font-size:14px!important;line-height:1.2!important;margin:2px 0 0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-protection-info{margin:0!important;padding:5px 0 0!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-protection-info>strong{font-size:12px!important}
 :host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet :is(#acousticProtectionStatus,#intelligenceDetail){font-size:11.5px!important;line-height:1.35!important;margin:3px 0!important}
 @media(pointer:coarse){:host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-assistant-content .sv-lab-quick>button,:host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-lab-diagnostic-action{min-height:44px!important}}
 @media(max-width:350px){:host(#svSoundLabFrame[data-sv-lab-layout]) .sv-lab-assistant-sheet .sv-sayvi-assistant-header>h3{font-size:14px!important}}
 }
 `;studioGlass.textContent+="\n @layer svApprovedGlass {\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet:is(.sv-studio-open,.sv-atlas-open){\n  background:#fff!important;background-image:none!important;border-radius:26px!important;padding:12px 16px 16px!important;box-sizing:border-box!important;--studio-line:#e4e8ea;--studio-muted:#68747c;--studio-ink:#26343e;\n }\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas){min-width:0;font:400 13px/1.45 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-head,.sv-atlas-head){display:grid!important;grid-template-columns:44px minmax(0,1fr) 44px!important;align-items:center!important;gap:4px!important;border-bottom:1px solid var(--studio-line)!important;padding:0 0 6px!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-head h2{grid-column:2;grid-row:1;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-head>button{grid-column:3;grid-row:1;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-head,.sv-atlas-head) h2{font:650 16px/1.25 -apple-system,BlinkMacSystemFont,system-ui,sans-serif!important;text-align:center;letter-spacing:-.02em;margin:0!important;overflow-wrap:anywhere;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas-head p{font-size:11px!important;text-align:center;margin:3px 0 0!important;overflow-wrap:anywhere;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-head,.sv-atlas-head)>button{display:grid!important;place-items:center!important;width:44px!important;height:44px!important;padding:0!important;border-radius:50%!important;border:0!important;box-shadow:none!important;background:transparent!important;color:#216d68!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-head>button svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.55;stroke-linecap:round;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand{padding:10px 0!important;margin:0!important;border-bottom:1px solid var(--studio-line)!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand strong{font:450 20px/1.3 system-ui,sans-serif!important;letter-spacing:.25em!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand small{display:block;font-size:11px!important;margin-top:3px;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand br{display:none;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio .sv-atlas-brand span{display:block;font-size:10px!important;margin-top:2px;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio>label{margin:10px 0 5px!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio>[data-studio-note]{font-size:11px!important;margin:5px 0 8px!important;line-height:1.4!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item{display:grid!important;grid-template-columns:25px minmax(0,1fr) 16px!important;align-items:center!important;gap:10px!important;min-height:50px!important;height:auto!important;padding:6px 4px!important;border:0!important;border-bottom:1px solid var(--studio-line)!important;border-radius:0!important;box-shadow:none!important;background:transparent!important;transform:none!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item>svg{width:20px!important;height:20px!important;justify-self:center;stroke-width:1.55!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item>svg:last-child{width:14px!important;height:14px!important;color:#68747c!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item>span{display:grid;min-width:0;gap:2px;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item strong{font:600 14px/1.25 system-ui,sans-serif!important;white-space:normal!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-studio-item small{font:400 11px/1.35 system-ui,sans-serif!important;white-space:normal!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas :is(label,p,small,summary){overflow-wrap:anywhere;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas label:not(.sv-competition-check):not(.sv-pro-check){font-size:12px!important;margin:8px 0 0!important;min-width:0;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas :is(input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]),textarea){border-radius:16px!important;border:1px solid #dce1e4!important;background:#f7f8fa!important;color:#26343e!important;max-width:100%!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas .sv-atlas-pair{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas details>summary{list-style:none!important;min-height:44px!important;gap:8px!important;align-items:center!important;color:#34414b!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas details>summary::-webkit-details-marker{display:none;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas details:not(.sv-studio-section)>summary::after{content:'';margin-left:auto;flex:0 0 7px;width:7px;height:7px;border-right:1.4px solid #68747c;border-bottom:1.4px solid #68747c;transform:rotate(-45deg);}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas details[open]:not(.sv-studio-section)>summary::after{transform:rotate(45deg);}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas :is(.sv-atlas-section,.sv-atlas-slot,.sv-pro-row,.sv-competition-record){border-color:var(--studio-line)!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas button:not([data-back]):not([data-remove]):not(.sv-studio-select-option){min-height:44px!important;border-radius:999px!important;background:#f5f7f8!important;border:1px solid #dce1e4!important;box-shadow:0 1px 3px #26343e0d!important;color:#34414b!important;white-space:normal!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas button:is(.primary,[data-save]){color:#216d68!important;font-weight:650!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio,.sv-atlas) button:not(:disabled):active{transform:none!important;box-shadow:inset 0 1px 4px #26343e20!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-trigger,.sv-studio-select-trigger){display:flex!important;align-items:center!important;justify-content:space-between!important;width:100%!important;min-width:0!important;min-height:44px!important;gap:8px!important;padding:8px 12px!important;border-radius:999px!important;border:1px solid #dce1e4!important;background:#f7f8fa!important;box-shadow:inset 0 1px 0 #fff,0 1px 3px #26343e0d!important;color:#26343e!important;text-align:left!important;font:500 13px/1.3 system-ui,sans-serif!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-trigger,.sv-studio-select-trigger)>span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-trigger,.sv-studio-select-trigger)>svg{width:16px!important;height:16px!important;flex:0 0 16px;fill:none;stroke:#216d68;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-trigger,.sv-studio-select-trigger)[aria-expanded=true]>svg{transform:rotate(180deg);}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu):not([hidden]){display:grid!important;gap:2px!important;margin:5px 0 2px!important;padding:4px!important;max-height:220px!important;overflow:auto!important;scrollbar-width:none;box-sizing:border-box!important;background:#f7f8fa!important;border:1px solid #dce1e4!important;border-radius:18px!important;box-shadow:0 5px 15px #26343e12!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu)::-webkit-scrollbar{display:none;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu)>button[role=option]{display:flex!important;align-items:center!important;justify-content:space-between!important;gap:8px!important;min-height:44px!important;height:auto!important;width:100%!important;margin:0!important;padding:8px 10px!important;border:0!important;border-radius:13px!important;background:transparent!important;color:#34414b!important;text-align:left!important;box-shadow:none!important;font:500 13px/1.3 system-ui,sans-serif!important;white-space:normal!important;overflow-wrap:anywhere;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu)>button[aria-selected=true]{background:#e5efee!important;color:#216d68!important;font-weight:650!important;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu)>button[aria-selected=true]::after{content:'✓';flex:none;color:#216d68;font-size:14px;}\n :host(#svSoundLabFrame) .sv-garage-catalog-sheet :is(.sv-studio-car-menu,.sv-studio-select-menu)[hidden],:host(#svSoundLabFrame) .sv-garage-catalog-sheet select[data-sv-studio-native]{display:none!important;}\n @media(max-width:370px){:host(#svSoundLabFrame) .sv-garage-catalog-sheet:is(.sv-studio-open,.sv-atlas-open){padding:8px 10px 12px!important;}:host(#svSoundLabFrame) .sv-garage-catalog-sheet .sv-atlas .sv-atlas-pair{grid-template-columns:minmax(0,1fr);}}\n }\n";root.append(studioGlass);
 const panel=document.createElement('section');panel.className='sv-atlas';panel.hidden=true;sheet.append(panel);
 let active=null,dirty=false,previousFocus=null,lookupController=null,hubFrom=null,projectId='';
 const hub=document.createElement('section');hub.className='sv-studio';hub.hidden=true;
 hub.innerHTML='<div class="sv-studio-head"><h2>Профессиональная студия</h2><button type="button" data-studio-close aria-label="Закрыть"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></div><div class="sv-atlas-brand"><strong>SEYVEO</strong><small>Sound Lab Signature</small><br><span>The Intelligence of Sound.</span></div><label>Автомобиль проекта<select data-studio-car></select></label><p data-studio-note role="status"></p><div class="sv-studio-menu"></div>';
 sheet.append(hub);
 const carSelect=hub.querySelector('[data-studio-car]'),hubNote=hub.querySelector('[data-studio-note]');
 carSelect.hidden=true;carSelect.tabIndex=-1;
 const carTrigger=document.createElement('button');carTrigger.type='button';carTrigger.className='sv-studio-car-trigger';carTrigger.setAttribute('aria-haspopup','listbox');carTrigger.setAttribute('aria-expanded','false');carTrigger.innerHTML='<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
 const carMenu=document.createElement('div');carMenu.className='sv-studio-car-menu';carMenu.id='svStudioCarMenu';carMenu.setAttribute('role','listbox');carMenu.setAttribute('aria-label','Автомобиль проекта');carMenu.hidden=true;carTrigger.setAttribute('aria-controls',carMenu.id);carSelect.after(carTrigger,carMenu);
 function closeCarMenu(){carMenu.hidden=true;carTrigger.setAttribute('aria-expanded','false')}
 function syncCarPicker(){
  const label=carSelect.selectedOptions[0]?.textContent||'Нет автомобилей';carTrigger.firstElementChild.textContent=label;carTrigger.disabled=carSelect.disabled;carTrigger.setAttribute('aria-label','Автомобиль проекта: '+label);
  if(carMenu.hidden)return;
  carMenu.replaceChildren(...Array.from(carSelect.options,o=>{const b=document.createElement('button');b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===carSelect.value));b.textContent=o.textContent;b.onclick=()=>{carSelect.value=o.value;closeCarMenu();carSelect.dispatchEvent(new Event('change',{bubbles:true}));carTrigger.focus({preventScroll:true})};return b}));
 }
 carTrigger.onclick=()=>{if(!carMenu.hidden){closeCarMenu();return}carMenu.hidden=false;carTrigger.setAttribute('aria-expanded','true');syncCarPicker();(carMenu.querySelector('[aria-selected=true]')||carMenu.firstElementChild)?.focus({preventScroll:true})};
 carMenu.addEventListener('keydown',e=>{const options=[...carMenu.children],i=options.indexOf(root.activeElement);if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeCarMenu();carTrigger.focus({preventScroll:true})}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();options[e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length]?.focus()}});
 root.addEventListener('pointerdown',e=>{if(!e.composedPath().includes(carTrigger)&&!e.composedPath().includes(carMenu))closeCarMenu()},{capture:true});


 // Native selects remain the source of truth; only the visible control is replaced.
 const studioSelects=new WeakMap();let openStudioSelect=null,studioSelectId=0;
 function closeStudioSelect(focus=false){const e=openStudioSelect;if(!e)return;openStudioSelect=null;e.menu.hidden=true;e.trigger.setAttribute('aria-expanded','false');if(focus&&e.trigger.isConnected)e.trigger.focus({preventScroll:true});}
 function syncStudioSelect(e){
  const value=e.select.selectedOptions[0]?.textContent||'Выбрать';
  if(e.trigger.firstElementChild.textContent!==value)e.trigger.firstElementChild.textContent=value;
  e.trigger.disabled=e.select.disabled;e.trigger.setAttribute('aria-label',e.label+': '+value);
  e.trigger.hidden=e.select.hidden;e.menu.hidden=openStudioSelect!==e||e.select.hidden;
  if((e.select.disabled||e.select.hidden)&&openStudioSelect===e)closeStudioSelect();
 }
 function openStudioPicker(e){
  if(e.select.disabled||e.select.hidden)return;
  if(openStudioSelect===e){closeStudioSelect(true);return}
  closeStudioSelect();openStudioSelect=e;syncStudioSelect(e);
  e.menu.replaceChildren();
  for(const [i,opt] of Array.from(e.select.options).entries()){
   if(opt.hidden)continue;
   const b=document.createElement('button');b.type='button';b.className='sv-studio-select-option';b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===e.select.selectedIndex));b.disabled=opt.disabled||!!opt.closest('optgroup')?.disabled;b.textContent=opt.textContent;
   b.onclick=ev=>{ev.preventDefault();if(b.disabled||e.select.disabled||openStudioSelect!==e||e.select.options[i]!==opt)return;e.select.selectedIndex=i;closeStudioSelect(true);syncStudioSelect(e);e.select.dispatchEvent(new Event('input',{bubbles:true}));e.select.dispatchEvent(new Event('change',{bubbles:true}));};
   e.menu.append(b);
  }
  if(!e.menu.children.length){closeStudioSelect();return}
  e.menu.hidden=false;e.trigger.setAttribute('aria-expanded','true');
  (e.menu.querySelector('[aria-selected=true]:not(:disabled)')||e.menu.querySelector('button:not(:disabled)'))?.focus({preventScroll:true});
 }
 function installStudioSelect(select){
  let e=studioSelects.get(select);if(e){syncStudioSelect(e);return}
  const label=select.getAttribute('aria-label')||Array.from(select.closest('label')?.childNodes||[]).filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()||'Выбор';
  const trigger=document.createElement('button');trigger.type='button';trigger.className='sv-studio-select-trigger';trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.innerHTML='<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const menu=document.createElement('div');menu.className='sv-studio-select-menu';menu.id='svStudioSelectMenu'+(++studioSelectId);menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label);menu.hidden=true;trigger.setAttribute('aria-controls',menu.id);
  select.setAttribute('data-sv-studio-native','');select.setAttribute('aria-hidden','true');select.tabIndex=-1;select.after(trigger,menu);
  e={select,trigger,menu,label};studioSelects.set(select,e);syncStudioSelect(e);
  trigger.onclick=ev=>{ev.preventDefault();openStudioPicker(e)};
  trigger.addEventListener('keydown',ev=>{if(['ArrowDown','ArrowUp'].includes(ev.key)){ev.preventDefault();if(openStudioSelect!==e)openStudioPicker(e)}});
  select.addEventListener('change',()=>syncStudioSelect(e));
  menu.addEventListener('keydown',ev=>{const items=Array.from(menu.querySelectorAll('button:not(:disabled)'));if(!items.length)return;if(ev.key==='Tab'){closeStudioSelect();return}if(['ArrowDown','ArrowUp','Home','End'].includes(ev.key)){ev.preventDefault();const i=items.indexOf(root.activeElement);items[ev.key==='Home'?0:ev.key==='End'?items.length-1:(i+(ev.key==='ArrowDown'?1:-1)+items.length)%items.length]?.focus({preventScroll:true})}});
 }
 function syncStudioSelects(){if(openStudioSelect&&!panel.contains(openStudioSelect.select))closeStudioSelect();for(const select of panel.querySelectorAll('select'))installStudioSelect(select);}
 new MutationObserver(records=>{if(records.some(m=>m.target.matches?.('select,option,optgroup')||m.type==='childList'&&[...m.addedNodes,...m.removedNodes].some(n=>n.nodeType===1&&(n.matches('select,option,optgroup')||n.querySelector('select'))))){if(openStudioSelect&&!panel.contains(openStudioSelect.select))closeStudioSelect();else if(openStudioSelect&&records.some(m=>openStudioSelect.select.contains(m.target))){closeStudioSelect();}syncStudioSelects();}}).observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','hidden']});
 root.addEventListener('pointerdown',ev=>{if(openStudioSelect&&!ev.composedPath().includes(openStudioSelect.trigger)&&!ev.composedPath().includes(openStudioSelect.menu))closeStudioSelect()},{capture:true});

 const svg=path=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+path+'</svg>';
 function picks(){return [...grid.querySelectorAll('.sv-garage-pick[data-car-model]')]}
 function syncHub(){
  if(hub.hidden)return;
  const rows=picks(),selected=rows.find(x=>x.dataset.carModel===projectId)||rows.find(x=>x.getAttribute('aria-pressed')==='true')||rows[0];
  const signature=JSON.stringify(rows.map(x=>[x.dataset.carModel,x.getAttribute('aria-label')]));
  if(carSelect.dataset.signature!==signature){carSelect.dataset.signature=signature;carSelect.replaceChildren();if(!rows.length){const o=document.createElement('option');o.textContent='Нет автомобилей';o.value='';carSelect.append(o)}for(const row of rows){const o=document.createElement('option');o.value=row.dataset.carModel;o.textContent=row.getAttribute('aria-label')||row.textContent.trim();carSelect.append(o)}}
  projectId=selected?.dataset.carModel||'';carSelect.value=projectId;carSelect.disabled=!rows.length;syncCarPicker();
  for(const b of hub.querySelectorAll('[data-module]'))b.disabled=!selected&&!(b.dataset.module==='intelligence'&&!root.getElementById('carLab')?.hidden);
  hubNote.textContent=selected?'Инструменты используют один паспорт автомобиля.':'Добавьте автомобиль в гараж для проекта. Измерения доступны в среде «Авто».';
 }
 carSelect.onchange=()=>{projectId=carSelect.value;syncHub()};
 function hideHub(){closeCarMenu();hub.hidden=true;sheet.classList.remove('sv-studio-open')}
 function showHub(){hub.hidden=false;sheet.classList.add('sv-studio-open');syncHub();sheet.scrollTop=0;hub.querySelector('[data-studio-close]').focus({preventScroll:true})}
 function closeHub(){hideHub();if(hubFrom==='brand'||hubFrom==='room'){const opener=hubFrom==='room'?root.querySelector('.sv-car-studio-button'):root.querySelector('.sv-lab-fixed-brand');sheet.querySelector('.sv-garage-catalog-close')?.click();opener?.focus({preventScroll:true})}else sheet.querySelector('.sv-studio-entry')?.focus({preventScroll:true});hubFrom=null}
 hub.querySelector('[data-studio-close]').onclick=closeHub;
 for(const [id,title,sub,icon] of studioModules){
  const b=document.createElement('button');b.type='button';b.className='sv-studio-item';b.dataset.module=id;
  b.innerHTML=svg(icon)+'<span><strong></strong><small></small></span>'+svg('<path d="m9 6 6 6-6 6"/>');b.querySelector('strong').textContent=title;b.querySelector('small').textContent=sub;
  b.onclick=()=>{
   const row=picks().find(x=>x.dataset.carModel===projectId);
   if(id==='intelligence'){
    const main=root.querySelector('main'),room=root.querySelector('.sv-room-toolbar-button');
    if((row&&row.getAttribute('aria-pressed')!=='true')||!room||room.disabled||root.getElementById('carLab')?.hidden){hubNote.textContent='Для измерений сначала выберите этот автомобиль в «Моих автомобилях» и откройте среду «Авто».';return}
    hideHub();hubFrom=null;sheet.querySelector('.sv-garage-catalog-close')?.click();room.click();return;
   }
   if(!row)return;hideHub();edit(row.dataset.carModel,row.getAttribute('aria-label')||row.textContent.trim(),b,id,true);
  };
  hub.querySelector('.sv-studio-menu').append(b);
 }
 const garageEntry=document.createElement('button');garageEntry.type='button';garageEntry.className='sv-studio-entry';garageEntry.innerHTML=svg('<circle cx="12" cy="5" r="2"/><path d="M12 2v1M10.8 7 4 21l3-2m6.2-12L20 21l-3-2M7.5 14a8 8 0 0 0 9 0"/>')+'Профессиональная студия';garageEntry.onclick=()=>{hubFrom='garage';showHub()};grid.after(garageEntry);
 function abortLookup(){lookupController?.abort();lookupController=null}
 function close(force=false){if(!active)return;if(!force&&dirty&&!window.confirm('Закрыть раздел без сохранения изменений?'))return;closeStudioSelect();const backToHub=active.fromHub;abortLookup();panel.hidden=true;sheet.classList.remove('sv-atlas-open');active=null;dirty=false;if(!force&&backToHub&&!layer.hidden){showHub();return}if(!force&&previousFocus?.isConnected)previousFocus.focus({preventScroll:true})}
 function edit(id,name,opener,view='atlas',fromHub=false){
  abortLookup();active={id,name,view,fromHub};dirty=false;previousFocus=opener;
  const store=read(),saved=store['car:'+id],p=saved?.vehicleName===name?saved:{};
  panel.innerHTML='<div class="sv-atlas-head"><button type="button" data-back aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg></button><div><h2>Паспорт акустики</h2><p data-car-name></p></div></div><div class="sv-atlas-brand"><strong>SEYVEO</strong><small>Sound Lab Signature</small><br><span>The Intelligence of Sound.</span></div><p class="sv-atlas-note">Acoustic Atlas · личная база измеренных и документированных данных. Пустое поле означает «неизвестно».</p><div class="sv-atlas-pair"><label>Год выпуска<input data-year type="number" min="1900" max="2100" inputmode="numeric" placeholder="Год"></label><label>Комплектация<input data-trim placeholder="Штатная система"></label></div><details class="sv-atlas-lookup"><summary>Найти автомобиль в справочнике</summary><p class="sv-atlas-note">NHTSA vPIC · преимущественно автомобили рынка США, модельные годы после 1995. По запросу передаются только марка и год. Не определяет размеры динамиков или комплектацию аудиосистемы.</p><div class="sv-atlas-pair"><label>Марка<input data-make placeholder="BMW, Toyota, Mercedes-Benz"></label><label>Модель<input data-model placeholder="Можно указать вручную"></label></div><div class="sv-atlas-actions"><button type="button" data-search>Найти модели по году</button></div><label data-results-wrap hidden>Выберите точную модель<select data-model-results></select></label><div class="sv-atlas-actions" data-use-wrap hidden><button type="button" data-use>Подтвердить модель</button></div><p data-lookup-status role="status"></p><a href="https://vpic.nhtsa.dot.gov/api/" target="_blank" rel="noopener noreferrer">Источник: NHTSA vPIC</a></details><p data-vehicle-confirm class="sv-atlas-note"></p><label>Объём салона, л<input data-volume type="number" min="1" max="30000" step="any" inputmode="decimal" placeholder="Неизвестно"></label><label>Как определён объём<select data-volume-method><option value="">Неизвестно</option><option value="manufacturer">Данные производителя</option><option value="measured">Измерение / расчёт</option><option value="estimated">Приблизительная оценка</option></select></label><label>Источник данных об объёме<input data-source placeholder="Документ, ссылка или метод замера"></label><label>Цель настройки<select data-goal><option value="daily">Повседневный звук</option><option value="sq">Competition SQ</option><option value="spl">Competition SPL</option></select></label><label>Бюджет (₽, необязательно)<input data-budget type="number" min="0" max="100000000" inputmode="numeric" placeholder="Не указан"></label><div class="sv-atlas-section"><h3>Посадочные места</h3><p class="sv-atlas-note">Размер отверстия — не номинальный диаметр динамика. Измерьте доступное пространство и сверьте монтажные размеры кандидата с чертежом.</p><div data-slots></div><div class="sv-atlas-actions"><button type="button" data-add>＋ Добавить место</button></div></div><details class="sv-atlas-design"><summary>Acoustic Design · проект системы</summary><p class="sv-atlas-note">Расчёты выполняются на устройстве по введённым вами характеристикам. Не заменяют проверку монтажа и измерения.</p><details><summary>Закрытый корпус сабвуфера</summary><label>Модель сабвуфера<input data-sub-name placeholder="Марка и модель"></label><label>Источник параметров T/S<input data-sub-source placeholder="Паспорт производителя"></label><div class="sv-atlas-pair"><label>Fs, Гц<input data-sub-fs type="number" min="5" max="200" step="any" inputmode="decimal"></label><label>Vas, л<input data-sub-vas type="number" min=".1" max="2000" step="any" inputmode="decimal"></label><label>Qts<input data-sub-qts type="number" min=".05" max="2" step="any" inputmode="decimal"></label><label>Целевой Qtc<input data-sub-qtc type="number" min=".5" max="1.5" step="any" inputmode="decimal" placeholder="0.707"></label></div><div class="sv-atlas-pair"><label>Объём динамика и распорок, л<input data-sub-displacement type="number" min="0" max="500" step="any" inputmode="decimal"></label><label>Доступный внутренний объём, л<input data-sub-space type="number" min="1" max="3000" step="any" inputmode="decimal"></label></div><p data-sub-result class="sv-atlas-design-result" aria-live="polite"></p><p class="sv-atlas-note">Один динамик, идеальный герметичный корпус. Расчёт малосигнальный, без влияния салона, утечек, нагрева, хода диффузора и наполнителя. Сверьте с рекомендованным производителем корпусом.</p></details><details><summary>Нагрузка усилителя</summary><label>Усилитель и режим подключения<input data-amp-name placeholder="Модель, канал или мост"></label><label>Источник допустимой нагрузки<input data-amp-source placeholder="Руководство производителя"></label><div class="sv-atlas-pair"><label>Номинал одинаковых нагрузок, Ом<input data-load-ohm type="number" min=".25" max="64" step="any" inputmode="decimal"></label><label>Количество нагрузок<input data-load-count type="number" min="1" max="16" step="1" inputmode="numeric"></label></div><label>Соединение<select data-load-wiring><option value="series">Последовательное</option><option value="parallel">Параллельное</option></select></label><label>Минимальный номинал усилителя в выбранном режиме, Ом<input data-load-min type="number" min=".25" max="64" step="any" inputmode="decimal"></label><p data-load-result class="sv-atlas-design-result" aria-live="polite"></p><p class="sv-atlas-note">Только одинаковые номинальные нагрузки на одном выходе. Не расчёт реального импеданса по частоте. Не соединяйте выходы усилителя между собой. Схему, мощность, мостовой режим, проводку и защиту проверяет установщик.</p></details><div class="sv-atlas-section"><h3>План системы</h3><p data-design-plan class="sv-atlas-design-result"></p></div></details><details class="sv-atlas-competition"><summary>Competition Studio</summary><p class="sv-atlas-note">Личный журнал подготовки. Не официальный протокол, не оценка судьи и не допуск к соревнованию.</p><label>Дисциплина<select data-comp-mode><option value="sq">SQ · качество звука</option><option value="spl">SPL · звуковое давление</option></select></label><div class="sv-atlas-pair"><label>Организатор<input data-comp-org placeholder="EMMA, IASCA или другой"></label><label>Класс<input data-comp-class placeholder="По регламенту"></label></div><label>Регламент, версия / ссылка<input data-comp-rules placeholder="Актуальный документ"></label><p data-comp-safety class="sv-atlas-note"></p><h3>Подготовка</h3><div data-comp-checks></div><p data-comp-progress aria-live="polite"></p><progress data-comp-bar max="7" value="0"></progress><div class="sv-judge"><h3>Сэйви · тренер</h3><p class="sv-judge-caption">Локальный анализ по правилам подготовки, не официальный судья. Оценки не генерируются.</p><p data-judge-status role="status"></p><ol data-judge-plan></ol><p data-judge-trend class="sv-judge-result"></p></div><h3>История результатов</h3><p class="sv-atlas-note">Вносите только уже полученные результаты. Никаких тестовых сигналов SPL или автоматического повышения громкости.</p><label>Соревнование / контрольный замер<input data-comp-event maxlength="120"></label><label>Дата<input data-comp-date type="date"></label><div class="sv-atlas-pair"><label><span data-comp-value-label>Баллы</span><input data-comp-value type="number" min="0" max="100000" step="any" inputmode="decimal"></label><label data-comp-max-wrap>Максимум баллов<input data-comp-max type="number" min=".01" max="100000" step="any" inputmode="decimal"></label></div><label data-comp-meter-wrap hidden>Измеритель и калибровка<input data-comp-meter placeholder="Модель / калибровка"></label><label data-comp-protocol-wrap hidden>Условия и методика измерения<input data-comp-protocol placeholder="По протоколу организатора"></label><label data-comp-group-wrap>Группа сопоставимых SQ-замеров (необязательно)<input data-comp-group placeholder="Одинаковые методика, условия и шкала"><small>Одинаковое название только для действительно сопоставимых замеров.</small></label><label>Источник результата<input data-comp-source placeholder="Протокол, документ или запись замера"></label><div class="sv-atlas-actions"><button type="button" data-comp-add>Добавить результат</button></div><p data-comp-status role="status"></p><div data-comp-history class="sv-competition-history"></div></details><details class="sv-atlas-cloud"><summary>Acoustic Cloud · обмен данными</summary><p class="sv-atlas-note">Локальная библиотека и обмен JSON-файлами. Облачный сервер пока не подключён. Ничего не отправляется автоматически. Редкая конфигурация может быть узнаваемой.</p><h3>Подготовить пакет</h3><label>Замеры водителя (необязательно)<select data-cloud-profile><option value="">Не включать замеры</option></select></label><p class="sv-atlas-note">Выберите профиль только этого автомобиля. Передаются модель, год, позиции из каталога и относительные замеры. Не включаются имена профилей, VIN, даты замеров, цены, ссылки и аудио.</p><div class="sv-atlas-actions"><button type="button" data-cloud-preview>Проверить пакет</button></div><pre data-cloud-json hidden></pre><label data-cloud-consent-wrap hidden><input type="checkbox" data-cloud-consent>Я проверил данные и согласен сохранить этот пакет для добровольной передачи.</label><div class="sv-atlas-actions"><button type="button" data-cloud-export disabled>Скачать JSON</button></div><h3>Локальная библиотека</h3><p class="sv-atlas-note">Импортированные записи — чужие непроверенные примеры. Они не меняют паспорт, настройки или рекомендации автоматически.</p><div class="sv-atlas-actions"><button type="button" data-cloud-import>Импорт JSON</button><input type="file" data-cloud-file accept=".json,application/json" hidden></div><p data-cloud-status role="status"></p><div data-cloud-library></div></details><details class="sv-atlas-pro"><summary>Acoustic Pro Network</summary><p class="sv-atlas-note">Поиск специалистов через официальные источники и личное сравнение предложений. Партнёры SEYVEO ещё не подключены.</p><h3>Производители и дилеры</h3><div class="sv-pro-directories" data-pro-directories></div><p class="sv-atlas-note">Внешние справочники производителей. Не реклама SEYVEO и не подтверждение партнёрства, наличия или качества конкретного продавца.</p><details><summary>Подготовить запрос установщику</summary><div class="sv-atlas-actions"><button type="button" data-pro-brief>Составить запрос</button></div><textarea data-pro-draft readonly placeholder="Запрос появится здесь"></textarea><p class="sv-atlas-note">Скопируйте текст и отправьте самостоятельно. Контакты и данные не передаются автоматически.</p></details><details><summary>Добавить предложение</summary><label>Компания / специалист<input data-pro-name maxlength="120"></label><label>Тип<select data-pro-type><option value="shop">Магазин</option><option value="installer">Установочный центр</option><option value="tuner">Настройщик</option><option value="manufacturer">Производитель</option></select></label><div class="sv-atlas-pair"><label>Город<input data-pro-city maxlength="100"></label><label>Дата сметы<input data-pro-date type="date"></label></div><label>Источник / ссылка на предложение<input data-pro-source maxlength="300"></label><label>Группа сопоставимых предложений<input data-pro-group maxlength="100" placeholder="Например, проект 1 — одинаковый состав"></label><label>Что входит, гарантия, сроки<textarea data-pro-scope maxlength="600"></textarea></label><div class="sv-atlas-pair"><label>Оборудование, ₽<input data-pro-equipment type="number" min="0" max="100000000" step="any"></label><label>Работы, ₽<input data-pro-work type="number" min="0" max="100000000" step="any"></label></div><label>Материалы и остальные расходы, ₽<input data-pro-materials type="number" min="0" max="100000000" step="any"></label><label class="sv-pro-check"><input type="checkbox" data-pro-complete>Все расходы, налоги и доставка учтены; состав соответствует указанной группе.</label><label class="sv-pro-check"><input type="checkbox" data-pro-ad>Это предложение обозначено источником как реклама / платное размещение.</label><div class="sv-atlas-actions"><button type="button" data-pro-add>Добавить в сравнение</button></div></details><h3>Мои предложения</h3><label>Группа сравнения<select data-pro-filter><option value="">Все предложения</option></select></label><p data-pro-compare></p><p data-pro-status role="status"></p><div data-pro-list></div><p class="sv-atlas-note">Сравнение цен только внутри подтверждённой одинаковой группы. Спонсорство не влияет на порядок. Данные введены вручную; совместимость, репутация и гарантия не проверены SEYVEO.</p></details><div class="sv-atlas-section"><h3>Смета оборудования</h3><label>Прочее оборудование, монтаж и материалы, ₽<input data-extras type="number" min="0" max="100000000" inputmode="numeric" placeholder="Не рассчитано"></label><p class="sv-atlas-budget-summary" data-budget-summary aria-live="polite"></p></div><div class="sv-atlas-section"><h3>Рекомендации</h3><p data-advice class="sv-atlas-status" aria-live="polite"></p><div class="sv-atlas-actions"><button type="button" data-check>Проверить данные</button><button type="button" data-save class="primary">Сохранить</button></div><p data-status role="status" class="sv-atlas-status"></p></div>';
  const q=x=>panel.querySelector(x);
  q('[data-car-name]').textContent=name;
  for(const [k,v] of Object.entries({year:p.year,trim:p.trim,volume:p.volume,'volume-method':p.volumeMethod,source:p.source,goal:p.goal||'daily',budget:p.budget,extras:p.extras,make:p.make||'',model:p.model||''}))q('[data-'+k+']').value=v??'';
  let quotes=Array.isArray(p.proQuotes)?p.proQuotes.filter(x=>x&&typeof x.name==='string').slice(0,50):[];
  const proStatus=q('[data-pro-status]'),proFilter=q('[data-pro-filter]');
  for(const d of dealerDirectories){const a=document.createElement('a');a.href=d.url;a.target='_blank';a.rel='noopener noreferrer';const name=document.createElement('span');name.textContent=d.name;const hint=document.createElement('span');hint.textContent='Дилеры ↗';a.append(name,hint);q('[data-pro-directories]').append(a)}
  function renderQuotes(){
   const selected=proFilter.value;proFilter.replaceChildren();const all=document.createElement('option');all.value='';all.textContent='Все предложения';proFilter.append(all);
   for(const group of [...new Set(quotes.map(x=>x.group).filter(Boolean))]){const opt=document.createElement('option');opt.value=group;opt.textContent=group;proFilter.append(opt)}
   if([...proFilter.options].some(o=>o.value===selected))proFilter.value=selected;
   const group=proFilter.value,host=q('[data-pro-list]');host.replaceChildren();
   const fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
   const budget=number(q('[data-budget]').value,0,100000000),comparison=quoteComparison(quotes,group,budget);
   q('[data-pro-compare]').textContent=comparison?['Полных сопоставимых смет: '+comparison.count,'Диапазон: '+fmt(comparison.min)+' — '+fmt(comparison.max),'Разница: '+fmt(comparison.spread),comparison.under===null?'': 'В рамках бюджета: '+comparison.under+' из '+comparison.count].filter(Boolean).join('\n'):'Выберите группу с двумя или более полными сопоставимыми сметами. Цена сама по себе не подтверждает качество.';
   for(const [i,r] of quotes.entries()){
    if(group&&r.group!==group)continue;
    const row=document.createElement('div');row.className='sv-pro-row';
    const title=document.createElement('strong');title.textContent=r.name;
    const info=document.createElement('p');info.textContent=[proTypes[r.type]||'Специалист',r.city,r.date,r.group].filter(Boolean).join(' · ');
    const amount=document.createElement('p'),total=quoteAmount(r);amount.textContent=total===null?'Сумма неполная':fmt(total)+(r.complete?' · заявлена полная смета':' · полнота не подтверждена');
    const scope=document.createElement('p');scope.textContent=r.scope||'Состав не указан.';
    const source=document.createElement('p');source.textContent='Источник: '+r.source;
    const disclosure=document.createElement('span');disclosure.className=r.ad?'sv-pro-ad':'sv-atlas-note';disclosure.textContent=r.ad?'Реклама · по отметке пользователя':'Статус размещения не проверен';
    const del=document.createElement('button');del.type='button';del.textContent='Удалить';del.onclick=()=>{if(!window.confirm('Удалить предложение?'))return;quotes.splice(i,1);dirty=true;renderQuotes()};
    row.append(title,info,disclosure,amount,scope,source,del);host.append(row);
   }
   if(!host.children.length){const empty=document.createElement('p');empty.textContent='Предложений пока нет.';host.append(empty)}
  }
  q('[data-pro-add]').onclick=()=>{
   const v=k=>q('[data-pro-'+k+']').value;
   const item={name:field(v('name')),type:v('type'),city:field(v('city')),date:field(v('date'),10),source:field(v('source'),300),group:field(v('group'),100),scope:field(v('scope'),600),equipment:number(v('equipment'),0,100000000),work:number(v('work'),0,100000000),materials:number(v('materials'),0,100000000),complete:q('[data-pro-complete]').checked,ad:q('[data-pro-ad]').checked,currency:'RUB'};
   if(!item.name||!item.date||!item.source||!proTypes[item.type]){proStatus.textContent='Укажите название, дату и источник предложения.';return}
   if(item.complete&&(!item.scope||!item.group||quoteAmount(item)===null)){proStatus.textContent='Для полной сметы укажите все суммы, состав и группу. Нулевые расходы вводите как 0.';return}
   if(quotes.length>=50){proStatus.textContent='Лимит — 50 предложений на автомобиль.';return}
   quotes.unshift(item);dirty=true;
   for(const k of ['name','city','date','source','group','scope','equipment','work','materials'])q('[data-pro-'+k+']').value='';
   q('[data-pro-complete]').checked=false;q('[data-pro-ad]').checked=false;renderQuotes();proStatus.textContent='Добавлено. Сохраните паспорт автомобиля.';
  };
  proFilter.onchange=renderQuotes;q('[data-budget]').addEventListener('input',renderQuotes);
  q('[data-pro-brief]').onclick=()=>{
   const p=data(),vehicle=[p.make,p.model,p.year,p.trim].filter(Boolean).join(' '),items=p.slots.map(x=>[x.type,x.label,x.candidate].filter(Boolean).join(' — '));
   q('[data-pro-draft]').value=['Здравствуйте! Прошу подготовить предложение по автомобильной акустике.', 'Автомобиль: '+(vehicle||'уточню отдельно'), 'Цель: '+(goals[p.goal]||goals.daily),Number.isFinite(p.budget)?'Бюджет: '+p.budget.toLocaleString('ru-RU')+' ₽':'',items.length?'Посадочные места / кандидаты:\n'+items.join('\n'):'', 'Пожалуйста, подтвердите совместимость, состав оборудования, стоимость работ и материалов, гарантию, сроки и возможность измерения после установки.'].filter(Boolean).join('\n\n');
  };
  renderQuotes();
  const cp=p.competition||{},compMode=q('[data-comp-mode]');
  const checkState={sq:{...(cp.checks?.sq||{})},spl:{...(cp.checks?.spl||{})}};
  const meta={sq:{...(cp.meta?.sq||{})},spl:{...(cp.meta?.spl||{})}};
  let history=Array.isArray(cp.history)?cp.history.filter(x=>x&&competitionChecks[x.mode]).slice(0,100):[];
  let mode=cp.mode==='spl'||(!cp.mode&&p.goal==='spl')?'spl':'sq';
  compMode.value=mode;
  function saveMeta(){meta[mode]={org:field(q('[data-comp-org]').value),className:field(q('[data-comp-class]').value),rules:field(q('[data-comp-rules]').value,300)}}
  function renderProgress(){const x=competitionProgress(mode,checkState[mode]);q('[data-comp-progress]').textContent='Отмечено '+x.done+' из '+x.total+' пунктов. Это прогресс подготовки, не оценка готовности.';q('[data-comp-bar]').max=x.total;q('[data-comp-bar]').value=x.done;renderCoach()}
  function renderCoach(){
   const current={org:field(q('[data-comp-org]').value),className:field(q('[data-comp-class]').value),rules:field(q('[data-comp-rules]').value,300)};
   const plan=coachPlan(mode,checkState[mode],current),list=q('[data-judge-plan]');list.replaceChildren();
   q('[data-judge-status]').textContent=plan.length?'Следующие шаги · '+plan.length:'Все пункты отмечены вами. Допуск и качество подтверждает организатор / специалист.';
   for(const step of plan){const li=document.createElement('li');li.textContent=step;list.append(li)}
   const out=q('[data-judge-trend]');
   if(mode==='spl'){out.textContent='SPL: журнал результатов без советов по увеличению давления. Безопасность и профессиональное измерение обязательны.';return}
   const trend=sqTrend(history,current);
   if(!trend){out.textContent='Для анализа динамики добавьте результаты SQ по выбранному организатору, классу и регламенту.';return}
   const r=trend.latest,fmt=v=>v.toLocaleString('ru-RU',{maximumFractionDigits:2});
   const lines=['Последний результат: '+fmt(r.value)+' / '+fmt(r.max)+' баллов · '+r.date+'.'];
   if(trend.previous){const d=trend.delta;lines.push('Сопоставимый предыдущий: '+fmt(trend.previous.value)+' / '+fmt(r.max)+' · '+trend.previous.date+'.','Изменение: '+(d>0?'+':'')+fmt(d)+' балла.','Сравнение по указанной вами группе условий. Причину изменения нужно установить по протоколу и измерениям.')}
   else lines.push('Нет подтверждённо сопоставимого предыдущего результата. Нужны одинаковые класс, регламент, шкала и группа условий на разные даты.');
   out.textContent=lines.join('\n');
  }
  for(const k of ['org','class','rules'])q('[data-comp-'+k+']').addEventListener('input',renderCoach);
  function renderCompetition(){
   q('[data-comp-org]').value=meta[mode].org||'';q('[data-comp-class]').value=meta[mode].className||'';q('[data-comp-rules]').value=meta[mode].rules||'';
   const spl=mode==='spl';
   q('[data-comp-safety]').textContent=spl?'SPL: только профессиональные измерители, безопасная процедура вне салона и под контролем организатора. Телефон не является SPL-измерителем.':'SQ: оцените звучание и установку на безопасной комфортной громкости. Используйте официальный регламент своего класса.';
   q('[data-comp-value-label]').textContent=spl?'Измеренный SPL, дБ':'Баллы';
   q('[data-comp-max-wrap]').hidden=spl;q('[data-comp-max]').disabled=spl;
   q('[data-comp-group-wrap]').hidden=spl;q('[data-comp-group]').disabled=spl;
   q('[data-comp-meter-wrap]').hidden=!spl;q('[data-comp-protocol-wrap]').hidden=!spl;
   const host=q('[data-comp-checks]');host.replaceChildren();
   for(const [id,title] of competitionChecks[mode]){
    const label=document.createElement('label');label.className='sv-competition-check';
    const input=document.createElement('input');input.type='checkbox';input.checked=checkState[mode][id]===true;
    input.onchange=()=>{checkState[mode][id]=input.checked;dirty=true;renderProgress()};
    const text=document.createElement('span');text.textContent=title;label.append(input,text);host.append(label);
   }
   renderProgress();renderHistory();
  }
  function renderHistory(){
   renderCoach();const host=q('[data-comp-history]');host.replaceChildren();
   const entries=history.map((r,i)=>({r,i})).filter(x=>x.r.mode===mode);
   if(!entries.length){const p=document.createElement('p');p.textContent='Результатов пока нет.';host.append(p);return}
   for(const {r,i} of entries){
    const row=document.createElement('div');row.className='sv-competition-record';
    const title=document.createElement('strong');title.textContent=r.event+' · '+r.date;
    const value=document.createElement('p');value.textContent=(r.mode==='spl'?r.value+' дБ (внесено вручную)':r.value+' / '+r.max+' баллов')+(r.className?' · '+r.className:'');
    const source=document.createElement('p');source.textContent=[r.source,r.org,r.rules,r.instrument,r.protocol,r.group?'Группа: '+r.group:''].filter(Boolean).join(' · ');
    const del=document.createElement('button');del.type='button';del.textContent='Удалить результат';del.onclick=()=>{if(!window.confirm('Удалить эту запись из истории?'))return;history.splice(i,1);dirty=true;renderHistory()};
    row.append(title,value,source,del);host.append(row);
   }
  }
  function clearRecord(){for(const k of ['event','date','value','max','meter','protocol','source','group'])q('[data-comp-'+k+']').value='';q('[data-comp-status]').textContent=''}
  compMode.onchange=()=>{saveMeta();mode=compMode.value==='spl'?'spl':'sq';clearRecord();dirty=true;renderCompetition()};
  q('[data-comp-add]').onclick=()=>{
   const v=k=>q('[data-comp-'+k+']').value;
   saveMeta();
   const item=competitionRecord(mode,{event:field(v('event')),date:field(v('date'),10),value:number(v('value'),0,100000),max:mode==='sq'?number(v('max'),.01,100000):null,instrument:mode==='spl'?field(v('meter')):'',protocol:mode==='spl'?field(v('protocol'),300):'',source:field(v('source'),300),group:mode==='sq'?field(v('group')):'',...meta[mode]});
   if(!item){q('[data-comp-status]').textContent=mode==='spl'?'Укажите событие, дату, измеренный результат, профессиональный прибор, методику и источник.':'Укажите событие, дату, баллы, максимум и источник. Баллы не должны превышать максимум.';return}
   if(history.length>=100){q('[data-comp-status]').textContent='Лимит журнала — 100 записей.';return}
   history.unshift(item);dirty=true;clearRecord();renderHistory();q('[data-comp-status]').textContent='Добавлено в журнал. Нажмите «Сохранить» в паспорте.';
  };
  function competitionData(){saveMeta();return {mode,checks:checkState,meta,history}}
  renderCompetition();
  const design=p.design||{};
  for(const [k,v] of Object.entries({'sub-name':design.subName,'sub-source':design.subSource,'sub-fs':design.fs,'sub-vas':design.vas,'sub-qts':design.qts,'sub-qtc':design.qtc??.707,'sub-displacement':design.displacement,'sub-space':design.space,'amp-name':design.ampName,'amp-source':design.ampSource,'load-ohm':design.ohm,'load-count':design.count??1,'load-wiring':design.wiring||'series','load-min':design.min}))q('[data-'+k+']').value=v??'';
  function designData(){const v=k=>q('[data-'+k+']').value;return {subName:field(v('sub-name')),subSource:field(v('sub-source'),300),fs:number(v('sub-fs'),5,200),vas:number(v('sub-vas'),.1,2000),qts:number(v('sub-qts'),.05,2),qtc:number(v('sub-qtc'),.5,1.5),displacement:number(v('sub-displacement'),0,500),space:number(v('sub-space'),1,3000),ampName:field(v('amp-name')),ampSource:field(v('amp-source'),300),ohm:number(v('load-ohm'),.25,64),count:number(v('load-count'),1,16),wiring:v('load-wiring'),min:number(v('load-min'),.25,64)}}
  const slots=q('[data-slots]'),search=q('[data-search]'),models=q('[data-model-results]'),resultWrap=q('[data-results-wrap]'),useWrap=q('[data-use-wrap]'),lookupStatus=q('[data-lookup-status]');
  let found=[],queryKey='',verified=p.vehicleRef||null;
  if(!q('[data-make]').value){const m=name.match(/^(Mercedes-Benz|Mercedes Benz|BMW|Audi|Toyota|Lexus|Volkswagen|Honda|Nissan|Hyundai|Kia|Ford|Volvo|Porsche|Lada)\s+/i);if(m){q('[data-make]').value=m[1];q('[data-model]').value=name.slice(m[0].length)}}
  const signature=()=>[normalizeMake(q('[data-make]').value).toLowerCase(),q('[data-year]').value.trim()].join('|');
  function showIdentity(){const current=verified&&verified.make.toLowerCase()===normalizeMake(q('[data-make]').value).toLowerCase()&&verified.model===q('[data-model]').value.trim()&&String(verified.year)===q('[data-year]').value.trim();q('[data-vehicle-confirm]').textContent=current?'Справочник vPIC: '+verified.make+' '+verified.model+' · '+verified.year+'. Аудиокомплектация уточняется отдельно.':'Марка и модель — вручную / по названию модели. Данные не подтверждены справочником.';return current?verified:null}
  function resetResults(){abortLookup();found=[];queryKey='';resultWrap.hidden=true;useWrap.hidden=true;models.replaceChildren();search.disabled=false;lookupStatus.textContent='';showIdentity()}
  for(const k of ['make','year'])q('[data-'+k+']').addEventListener('input',resetResults);
  q('[data-model]').addEventListener('input',showIdentity);
  search.onclick=async()=>{
   const make=normalizeMake(q('[data-make]').value),year=Number(q('[data-year]').value);
   if(!make||make==='*'||!Number.isInteger(year)||year<=1995||year>2100){lookupStatus.textContent='Укажите марку и модельный год после 1995. Для остальных автомобилей заполните паспорт вручную.';return}
   resetResults();const controller=new AbortController();lookupController=controller;const sig=signature(),timer=setTimeout(()=>controller.abort(),12000);search.disabled=true;lookupStatus.textContent='Ищу модели в NHTSA…';
   try{
    const rows=await requestModels(make,year,controller.signal);
    if(lookupController!==controller||!active||signature()!==sig)return;
    found=rows;queryKey=sig;
    if(!rows.length){lookupStatus.textContent='Совпадений нет. Попробуйте официальное латинское название марки или заполните паспорт вручную.';return}
    const placeholder=document.createElement('option');placeholder.value='';placeholder.textContent='Выберите модель';models.append(placeholder);
    for(const row of rows){const o=document.createElement('option');o.value=String(row.id);o.textContent=row.model;models.append(o)}
    const exact=rows.find(x=>x.model.toLowerCase()===q('[data-model]').value.trim().toLowerCase());if(exact)models.value=String(exact.id);
    resultWrap.hidden=false;useWrap.hidden=false;lookupStatus.textContent='Найдено моделей: '+rows.length+'. Сверьте год и модель.';
   }catch(e){if(lookupController===controller&&active)lookupStatus.textContent='Не удалось получить справочник. Проверьте интернет или введите данные вручную.'}
   finally{clearTimeout(timer);if(lookupController===controller){lookupController=null;search.disabled=false}}
  };
  q('[data-use]').onclick=()=>{
   const row=found.find(x=>String(x.id)===models.value);
   if(!row||queryKey!==signature()){lookupStatus.textContent='Сначала выберите модель из актуального списка.';return}
   q('[data-make]').value=row.make;q('[data-model]').value=row.model;
   verified={make:row.make,model:row.model,modelId:row.id,year:Number(q('[data-year]').value),source:'NHTSA vPIC',checkedAt:Date.now()};
   dirty=true;invalidatePreview();showIdentity();lookupStatus.textContent='Модель подтверждена в справочнике. Сохраните паспорт.';advise();
  };showIdentity();
  function addSlot(item={}){
   if(slots.children.length>=24){q('[data-status]').textContent='До 24 посадочных мест в одном паспорте.';return}
   const el=document.createElement('div');el.className='sv-atlas-slot';
   el.innerHTML='<div class="sv-atlas-slot-head"><label>Расположение<select data-type></select></label><button type="button" data-remove aria-label="Удалить посадочное место">×</button></div><label>Сторона / уточнение<input data-label placeholder="Например, передняя левая"></label><div class="sv-atlas-pair"><label>Отверстие, мм<input type="number" min="1" max="1500" step="any" inputmode="decimal" data-hole></label><label>Глубина, мм<input type="number" min="1" max="1500" step="any" inputmode="decimal" data-depth></label></div><label>Источник размеров<input data-source-slot placeholder="Замер или документация"></label><label>Кандидат (марка, модель)<input data-candidate placeholder="Не выбран"></label><div class="sv-atlas-pair"><label>Нужное отверстие, мм<input type="number" min="1" max="1500" step="any" inputmode="decimal" data-required></label><label>Глубина кандидата, мм<input type="number" min="1" max="1500" step="any" inputmode="decimal" data-install-depth></label></div><label>Источник размеров кандидата<input data-candidate-source placeholder="Чертёж производителя"></label><div class="sv-atlas-pair"><label>Номинал штатного динамика, Ом<input type="number" min=".25" max="64" step="any" inputmode="decimal" data-oem-ohm></label><label>Номинал кандидата, Ом<input type="number" min=".25" max="64" step="any" inputmode="decimal" data-candidate-ohm></label></div><label>Цена одного динамика / стоимость этого места, ₽<input data-price type="number" min="0" max="100000000" inputmode="numeric" placeholder="Не указана"></label><details class="sv-atlas-equipment"><summary>Подобрать из каталога</summary><p class="sv-atlas-note">Стартовый каталог универсальных коаксиальных динамиков. Не гарантия установки. Цена и наличие не проверены.</p><div class="sv-atlas-equipment-list" data-equipment></div></details><p class="sv-atlas-fit" data-fit></p>';
   const sel=el.querySelector('[data-type]');for(const t of slotTypes){const op=document.createElement('option');op.value=t;op.textContent=t;sel.append(op)}
   for(const [k,v] of Object.entries({type:item.type||slotTypes[0],label:item.label,hole:item.hole,depth:item.depth,'source-slot':item.source,candidate:item.candidate,required:item.required,'install-depth':item.installDepth,'candidate-source':item.candidateSource,'oem-ohm':item.oemOhm,'candidate-ohm':item.candidateOhm,price:item.price}))el.querySelector('[data-'+k+']').value=v??'';
   const eq=el.querySelector('[data-equipment]');
   for(const product of equipment){
    const row=document.createElement('div');row.className='sv-atlas-equipment-row';row.dataset.id=product.id;
    const title=document.createElement('strong');title.textContent=product.name;
    const spec=document.createElement('p');spec.textContent=product.type+' · '+product.hole+' × '+product.depth+' мм (отверстие × глубина) · '+product.ohm+' Ом · '+product.watts+' Вт ном.';
    const link=document.createElement('a');link.href=product.source;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Данные производителя';
    const match=document.createElement('p');match.dataset.match='';
    const choose=document.createElement('button');choose.type='button';choose.textContent='Выбрать для проверки';
    choose.onclick=()=>{
     const state=catalogFit(slotData(el),product);if(!['candidate','unknown'].includes(state))return;
     const existing=el.querySelector('[data-candidate]').value.trim();
     if(existing&&existing!==product.name&&!window.confirm('Заменить выбранный динамик?'))return;
     for(const [k,v] of Object.entries({candidate:product.name,required:product.hole,'install-depth':product.depth,'candidate-source':product.source,'candidate-ohm':product.ohm}))el.querySelector('[data-'+k+']').value=v;
     if(existing!==product.name)el.querySelector('[data-price]').value='';
     dirty=true;invalidatePreview();advise();
    };
    row.append(title,spec,link,match,choose);eq.append(row);
   }
   el.querySelector('[data-remove]').onclick=()=>{el.remove();dirty=true;invalidatePreview();advise()};slots.append(el);
  }
  function slotData(el){const v=k=>el.querySelector('[data-'+k+']').value;return {type:field(v('type')),label:field(v('label')),hole:number(v('hole'),1,1500),depth:number(v('depth'),1,1500),source:field(v('source-slot'),300),candidate:field(v('candidate')),required:number(v('required'),1,1500),installDepth:number(v('install-depth'),1,1500),candidateSource:field(v('candidate-source'),300),oemOhm:number(v('oem-ohm'),.25,64),candidateOhm:number(v('candidate-ohm'),.25,64),price:number(v('price'),0,100000000)}}
  function data(){const v=k=>q('[data-'+k+']').value;return {vehicleName:name,make:field(v('make'),80),model:field(v('model'),120),vehicleRef:showIdentity(),year:number(v('year'),1900,2100),trim:field(v('trim')),volume:number(v('volume'),1,30000),volumeMethod:field(v('volume-method')),source:field(v('source'),300),goal:goals[v('goal')]?v('goal'):'daily',budget:number(v('budget'),0,100000000),extras:number(v('extras'),0,100000000),design:designData(),competition:competitionData(),proQuotes:quotes,slots:[...slots.children].map(slotData),updatedAt:Date.now()}}
  function advise(){
   const p=data(),lines=[];
   const d=p.design,box=sealedBox(d.fs,d.vas,d.qts,d.qtc),load=nominalLoad(d.ohm,d.count,d.wiring,d.min),fmt=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
   const boxLines=[];
   if(box){
    boxLines.push('Чистый объём: '+fmt(box.volume)+' л.','Fc: '+fmt(box.fc)+' Гц · F3: '+fmt(box.f3)+' Гц (вне салона, модель).');
    if(Number.isFinite(d.displacement)){const gross=box.volume+d.displacement;boxLines.push('Внутренний объём до вычета вытеснения: '+fmt(gross)+' л.');if(Number.isFinite(d.space))boxLines.push(gross>d.space?'Не помещается в указанный доступный объём.':'По объёму помещается; форму и размеры проверьте отдельно.')}
    else boxLines.push('Для полного внутреннего объёма укажите вытеснение динамика и распорок.');
    if(!d.subSource)boxLines.push('Источник T/S не указан. Расчёт не подтверждён.');
   }else boxLines.push(d.qts!==null&&d.qtc!==null&&d.qtc<=d.qts?'Для конечного закрытого корпуса Qtc должен быть больше Qts.':'Укажите Fs, Vas, Qts и целевой Qtc.');
   q('[data-sub-result]').textContent=boxLines.join('\n');
   q('[data-load-result]').textContent=load?'Номинальная нагрузка: '+fmt(load.load)+' Ом.\n'+(load.check==='below'?'Ниже указанного минимума. Не подключать.':load.check==='nominal-ok'?'Не ниже указанного минимума; электрическая совместимость ещё не подтверждена.':'Укажите допустимую нагрузку усилителя.')+(d.ampSource?'':'\nИсточник ограничения не указан.'):'Укажите номинал, количество и схему.';
   const selected=p.slots.filter(x=>x.candidate),missing=p.slots.filter(x=>!x.candidate);
   q('[data-design-plan]').textContent=['Посадочные места: '+p.slots.length+' · выбрано кандидатов: '+selected.length+(missing.length?' · не выбрано: '+missing.length:''),d.subName?'Сабвуфер: '+d.subName:'Сабвуфер: не указан',d.ampName?'Усилитель: '+d.ampName:'Усилитель: не указан','DSP, проводка, предохранители, фильтры и монтаж: требуют отдельной проверки.','После монтажа — измерение в Acoustic Intelligence.'].join('\n');
   const b=budgetSummary(p.slots,p.budget,p.extras),rub=n=>n.toLocaleString('ru-RU')+' ₽';
   const budgetLines=['Известная стоимость: '+rub(b.total)];
   if(b.missing)budgetLines.push('Без цены: '+b.missing+' из '+b.selected+' выбранных позиций.');
   if(!Number.isFinite(p.extras))budgetLines.push('Монтаж и прочее оборудование не рассчитаны.');
   if(!b.selected)budgetLines.push('Выберите оборудование для расчёта.');
   if(Number.isFinite(p.budget))budgetLines.push(b.over?'Уже превышает бюджет на '+rub(b.total-p.budget)+'.':b.complete?'Остаток бюджета: '+rub(p.budget-b.total)+'.':'Предварительный остаток: '+rub(p.budget-b.total)+'; смета неполная.');
   q('[data-budget-summary]').textContent=budgetLines.join('\n');
   if(!p.year||!p.trim)lines.push('Уточните год и комплектацию: штатные системы одной модели отличаются.');
   if(!p.volume||!p.volumeMethod||!p.source)lines.push('Объём салона не подтверждён: не используем его для акустических расчётов.');
   else lines.push('Объём указан: '+p.volume.toLocaleString('ru-RU')+' л · '+(p.volumeMethod==='estimated'?'оценка, не точное измерение':'по указанному вами источнику')+'. Объём салона не равен объёму корпуса сабвуфера.');
   if(!p.slots.length)lines.push('Добавьте измеренные посадочные места или данные из монтажной документации.');
   p.slots.forEach((v,i)=>{
    const out=slots.children[i].querySelector('[data-fit]'),parts=[checkFit(v)];
    if(!v.source||!v.candidateSource)parts.push('Не подтверждены источники размеров.');
    if(v.oemOhm!==null&&v.candidateOhm!==null&&v.candidateOhm<v.oemOhm)parts.push('Сопротивление ниже штатного. Не подключайте до проверки допустимой нагрузки усилителя.');
    else parts.push('Электрическая совместимость не подтверждена: проверьте усилитель, нагрузку и фильтры.');
    const chosen=equipment.find(x=>x.name===v.candidate);
    if(chosen&&Number.isFinite(v.hole)&&v.hole>=chosen.outer)parts.push('Отверстие не меньше наружного диаметра: требуется отдельная проверка крепления.');
    out.textContent=parts.join(' ');
    for(const row of slots.children[i].querySelectorAll('[data-equipment] [data-id]')){
     const item=equipment.find(x=>x.id===row.dataset.id),state=catalogFit(v,item);
     row.querySelector('[data-match]').textContent=({category:'Не для выбранного типа посадочного места.',no:'Не проходит проверку размеров.',load:'Ниже штатного номинала сопротивления — нужна проверка усилителя.',unknown:'Не хватает подтверждённых данных автомобиля.',candidate:'Предварительно проходит размеры и номинал сопротивления.'})[state];
     row.querySelector('button').disabled=!['candidate','unknown'].includes(state);
    }
   });
   if(p.goal==='sq')lines.push('Competition SQ: после проверки монтажа измерьте баланс каналов, АЧХ и сцену. Оценка по правилам конкретного класса — следующий этап.');
   else if(p.goal==='spl')lines.push('Competition SPL: необходимы профессиональный измеритель и безопасная процедура вне салона. Телефон не подходит для экстремальных уровней.');
   else lines.push('Следующий шаг: проверка совместимости и измерения в акустическом окне автомобиля.');
   q('[data-advice]').textContent=lines.join('\n\n');
  }
  for(const v of (Array.isArray(p.slots)?p.slots.slice(0,24):[]))addSlot(v);
  // Privacy preview is a snapshot; edits invalidate consent.
  let preview=null,profiles=[];
  const profileSelect=q('[data-cloud-profile]'),consent=q('[data-cloud-consent]'),exportButton=q('[data-cloud-export]'),jsonPreview=q('[data-cloud-json]'),cloudStatus=q('[data-cloud-status]'),consentWrap=q('[data-cloud-consent-wrap]');
  function invalidatePreview(){preview=null;consent.checked=false;exportButton.disabled=true;jsonPreview.hidden=true;consentWrap.hidden=true}
  try{const source=JSON.parse(localStorage.getItem('seyveo.acoustic.driver.v2')||'{}');profiles=Object.values(source).filter(x=>x&&typeof x.name==='string'&&x.before?.reliable===true&&cleanMeasurement(x.before)).slice(0,100)}catch{}
  for(const [i,p] of profiles.entries()){const o=document.createElement('option');o.value=String(i);o.textContent=p.name;profileSelect.append(o)}
  profileSelect.onchange=invalidatePreview;
  q('[data-cloud-preview]').onclick=()=>{
   invalidatePreview();const p=data(),profile=profileSelect.value===''?null:profiles[Number(profileSelect.value)];
   if(profile&&!window.confirm('Подтверждаете, что выбранные замеры сделаны именно на этом автомобиле и с указанной конфигурацией?'))return;
   const packet=cloudPacket(p,profile);preview=validatePacket(packet);
   if(!preview){cloudStatus.textContent='Для пакета подтвердите модель в vPIC и добавьте позицию из каталога или сохранённый надёжный замер.';return}
   jsonPreview.textContent=JSON.stringify(preview,null,2);jsonPreview.hidden=false;consentWrap.hidden=false;cloudStatus.textContent='Проверьте точное содержимое файла. Передачи в интернет нет.';
  };
  consent.onchange=()=>{exportButton.disabled=!preview||!consent.checked};
  exportButton.onclick=()=>{
   if(!preview||!consent.checked)return;
   const blob=new Blob([JSON.stringify(preview,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=url;a.download='seyveo-acoustic-exchange.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   cloudStatus.textContent='Подготовлен файл для добровольного обмена. На сервер ничего не отправлено.';
  };
  function renderLibrary(){
   const list=cloudLibrary(),host=q('[data-cloud-library]');host.replaceChildren();
   if(!list.length){const p=document.createElement('p');p.textContent='Библиотека пока пуста.';host.append(p);return}
   for(const [i,entry] of list.entries()){
    const row=document.createElement('div');row.className='sv-atlas-cloud-row';const info=document.createElement('p');info.textContent=cloudText(entry);const del=document.createElement('button');del.type='button';del.textContent='Удалить из библиотеки';del.onclick=()=>{if(!window.confirm('Удалить локальную запись?'))return;try{const all=cloudLibrary();all.splice(i,1);localStorage.setItem(cloudKey,JSON.stringify(all));renderLibrary()}catch{cloudStatus.textContent='Не удалось удалить запись.'}};row.append(info,del);host.append(row);
   }
  }
  const fileInput=q('[data-cloud-file]');
  q('[data-cloud-import]').onclick=()=>fileInput.click();
  fileInput.onchange=async()=>{
   const f=fileInput.files?.[0];fileInput.value='';if(!f)return;
   const owner=active;
   try{
    if(f.size>100000)throw Error('Файл слишком большой.');
    const packet=validatePacket(JSON.parse(await f.text()));
    if(!active||active!==owner)return;
    if(!packet)throw Error('Неподдерживаемый формат или неверные данные.');
    const all=cloudLibrary(),canonical=JSON.stringify(packet);
    if(all.some(x=>JSON.stringify(x)===canonical)){cloudStatus.textContent='Такая запись уже есть.';return}
    if(all.length>=50)throw Error('Лимит библиотеки — 50 записей.');
    if(!window.confirm('Добавить непроверенный пример в локальную библиотеку?\n'+cloudText(packet)))return;
    all.unshift(packet);localStorage.setItem(cloudKey,JSON.stringify(all));renderLibrary();cloudStatus.textContent='Импортировано. Настройки автомобиля не изменены.';
   }catch(e){if(active===owner)cloudStatus.textContent='Импорт отклонён: '+field(e.message)}
  };
  renderLibrary();
  panel.oninput=e=>{if(e.target.closest('.sv-atlas-cloud,.sv-atlas-pro'))return;dirty=true;invalidatePreview();advise()};
  panel.onchange=e=>{if(e.target.closest('.sv-atlas-cloud,.sv-atlas-pro'))return;dirty=true;invalidatePreview();advise()};
  q('[data-back]').onclick=()=>close();
  q('[data-add]').onclick=()=>{addSlot();dirty=true;invalidatePreview();advise()};
  q('[data-check]').onclick=advise;
  q('[data-save]').onclick=()=>{
   if(!active)return;
   if([...panel.querySelectorAll('input[type=number]')].some(x=>!x.validity.valid)){q('[data-status]').textContent='Проверьте диапазоны числовых полей.';return}
   try{const all=read();all['car:'+id]=data();localStorage.setItem(key,JSON.stringify(all));dirty=false;q('[data-status]').textContent='Паспорт сохранён на этом устройстве.';advise()}catch{q('[data-status]').textContent='Не удалось сохранить паспорт в хранилище.'}
  };
  // Keep all fields in one editor instance; only expose the current module.
  const heading=q('.sv-atlas-head h2'),brand=q('.sv-atlas-brand'),note=brand.nextElementSibling;
  const slotSection=q('[data-slots]').closest('.sv-atlas-section'),budgetSection=q('[data-budget-summary]').closest('.sv-atlas-section'),adviceSection=q('[data-advice]').closest('.sv-atlas-section');
  const footer=document.createElement('div');footer.className='sv-studio-save';
  footer.append(q('[data-save]').parentElement,q('[data-status]'));panel.append(footer);
  const fields={atlas:[note,q('[data-year]').closest('.sv-atlas-pair'),q('.sv-atlas-lookup'),q('[data-vehicle-confirm]'),...['volume','volume-method','source','goal'].map(k=>q('[data-'+k+']').closest('label')),slotSection,adviceSection],market:[q('[data-budget]').closest('label'),slotSection,budgetSection,adviceSection],design:[q('.sv-atlas-design')],competition:[q('.sv-atlas-competition')],cloud:[q('.sv-atlas-cloud')],pro:[q('[data-budget]').closest('label'),q('.sv-atlas-pro')]};
  const visible=new Set(fields[view]||fields.atlas);
  for(const child of [...panel.children])if(!visible.has(child)&&child!==q('.sv-atlas-head')&&child!==footer)child.setAttribute('data-studio-hidden','');
  for(const el of visible)if(el.matches('details')&&!el.classList.contains('sv-atlas-lookup')){el.open=true;el.classList.add('sv-studio-section')}
  heading.textContent=view==='atlas'?'Паспорт акустики':studioModules.find(x=>x[0]===view)?.[1]||'Паспорт акустики';
  if(view==='atlas'){for(const el of panel.querySelectorAll('.sv-atlas-equipment'))el.setAttribute('data-studio-hidden','')}
  if(view==='market'){slotSection.querySelector('h3').textContent='Подбор по посадочным местам';for(const el of panel.querySelectorAll('.sv-atlas-equipment'))el.open=true}
  // New slots follow the same view as existing slots.
  const slotObserver=new MutationObserver(()=>{for(const el of slotSection.querySelectorAll('.sv-atlas-equipment')){if(view==='atlas')el.setAttribute('data-studio-hidden','');else if(view==='market'&&!el.hasAttribute('data-studio-initial')){el.open=true;el.setAttribute('data-studio-initial','')}}});
  slotObserver.observe(slots,{childList:true});
  if(!['atlas','market'].includes(view))q('[data-check]').setAttribute('data-studio-hidden','');
  sheet.classList.add('sv-atlas-open');panel.hidden=false;sheet.scrollTop=0;advise();syncStudioSelects();q('[data-back]').focus({preventScroll:true});
 }
 function sync(){
  for(const tile of grid.querySelectorAll('.sv-garage-tile')){
   const pick=tile.querySelector('.sv-garage-pick[data-car-model]');if(!pick||tile.querySelector('.sv-atlas-passport'))continue;
   const id=pick.dataset.carModel,name=pick.getAttribute('aria-label')||pick.textContent.trim();
   const b=document.createElement('button');b.type='button';b.className='sv-atlas-passport';b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>Паспорт';b.setAttribute('aria-label','Паспорт акустики: '+name);b.onclick=()=>edit(id,name,b);tile.append(b);
  }
 }
 new MutationObserver(()=>{sync();syncHub()}).observe(grid,{childList:true});
 new MutationObserver(()=>{if(layer.hidden){close(true);hideHub();hubFrom=null}}).observe(layer,{attributes:true,attributeFilter:['hidden']});
 layer.addEventListener('keydown',e=>{if((active||!hub.hidden)&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(openStudioSelect){closeStudioSelect(true);return}if(!carMenu.hidden){closeCarMenu();carTrigger.focus({preventScroll:true});return}if(active)close();else closeHub()}},{capture:true});
 layer.addEventListener('click',e=>{if((active||!hub.hidden)&&e.target===layer){e.stopImmediatePropagation();if(active)close();else closeHub()}},{capture:true});
 const brand=root.querySelector('.sv-lab-fixed-brand'),room=root.querySelector('.sv-room-toolbar-button'),studio=root.querySelector('.sv-car-studio-button'),main=root.querySelector('main');
 function openStudio(from){
  const pick=root.querySelector('.sv-lab-garage-pick-glyph');if(!pick)return false;
  pick.click();if(layer.hidden)return false;
  if(from==='room'||main?.dataset.environment==='car')projectId=picks().find(x=>x.getAttribute('aria-pressed')==='true')?.dataset.carModel||'';
  hubFrom=from;showHub();return true;
 }
 function syncEntry(){
  const carPhone=!!studio&&main?.dataset.environment==='car';
  if(studio)studio.removeAttribute('data-studio-duplicate');
  if(room){
   room.removeAttribute('data-studio-room');
   room.title='Настройка акустики с Сэйви';room.setAttribute('aria-label','Настройка акустики с Сэйви');
   const tip=room.querySelector('.sv-room-toolbar-tip');if(tip)tip.textContent='Настройка акустики с Сэйви';
  }
  if(brand){
   brand.toggleAttribute('data-studio-passive',carPhone);
   if(carPhone){brand.removeAttribute('role');brand.removeAttribute('tabindex');brand.removeAttribute('aria-label');brand.title='The Intelligence of Sound.'}
   else{brand.setAttribute('role','button');brand.setAttribute('tabindex','0');brand.setAttribute('aria-label','Открыть профессиональную студию Sound Lab');brand.title='Профессиональная студия · The Intelligence of Sound.'}
  }
 }
 if(studio){
  studio.addEventListener('sv-open-studio',e=>{if(openStudio('room'))e.preventDefault()});
 }
 if(brand){
  brand.setAttribute('data-studio-entry','');
  brand.addEventListener('click',e=>{if(brand.hasAttribute('data-studio-passive'))return;e.preventDefault();e.stopPropagation();openStudio('brand')});
  brand.addEventListener('keydown',e=>{if(!brand.hasAttribute('data-studio-passive')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();openStudio('brand')}});
 }
 if(main)new MutationObserver(syncEntry).observe(main,{attributes:true,attributeFilter:['data-environment']});
 syncEntry();
 sync();
}
function init(){
 const dialog=document.getElementById('svSoundLabDialog');if(!dialog)return;
 let timer=0;function inspect(){const root=dialog.querySelector('#svSoundLabFrame')?.shadowRoot;if(root)mount(root)}
 function sync(){inspect();if(dialog.open&&!timer)timer=setInterval(inspect,400);else if(!dialog.open&&timer){clearInterval(timer);timer=0}}
 new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});sync();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
