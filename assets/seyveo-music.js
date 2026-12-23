/* SEYVEO Air · Music — native-first, PWA test drive.
 * Plays user-selected local files and curated HTTPS radio streams.
 * Does NOT fetch or stream Spotify/Apple Music/YouTube; stores user-imported audio locally in IndexedDB.
 * Keep the ORIGINAL Sayvi sphere and routing. Object URLs are ephemeral.
 */
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const page=$('sayviMusicPage');
const audio=$('sayviMusicAudio');
const fileInput=$('sayviMusicFiles');
const player=$('sayviMusicPlay');
const previous=$('sayviMusicPrevious');
const next=$('sayviMusicNext');
const seek=$('sayviMusicSeek');
const elapsed=$('sayviMusicElapsed');
const duration=$('sayviMusicDuration');
const heading=$('sayviMusicTrack');
const artist=$('sayviMusicArtist');
const status=$('sayviMusicStatus');
const collection=$('sayviMusicCollection');
const stage=$('sayviMusicStage');
const artwork=$('sayviMusicArtwork');
const miniArtwork=$('sayviMusicMiniArtwork');
const miniTitle=$('sayviMusicMiniTitle');
const miniArtist=$('sayviMusicMiniArtist');
const importBtn=$('sayviMusicImport');
const options=$('sayviMusicProviders');
const providerText=$('sayviMusicProviderText');
const sourcesPanel=$('sayviMusicSourcesPanel');
const sourcesToggle=$('sayviMusicSourcesToggle');
const sourcesClose=$('sayviMusicSourcesClose');
const mini=$('sayviMusicMini');
const miniOpen=$('sayviMusicMiniOpen');
const miniPlay=$('sayviMusicMiniPlay');
const miniNext=$('sayviMusicMiniNext');
 const miniHomeSlot=$('svMusicHomeMiniSlot');
 const miniOrigin=document.createComment('seyveo music mini original position');
 if(mini?.parentNode)mini.parentNode.insertBefore(miniOrigin,mini);
 const miniOnMusicHome=()=>location.hash==='#sayvi-music'&&page.dataset.musicView==='home'&&!page.hidden&&!!miniHomeSlot;
const miniIcon=$('sayviMusicMiniIcon');
const minimize=$('sayviMusicMinimize');
const favoriteButton=$('sayviMusicFavorite');
const favoritesToggle=$('sayviMusicFavoritesToggle');
if(!page||!audio||!fileInput||!player||!seek||!status||!heading||!collection||!importBtn)return;
// The original audio file is never renamed, transcoded, uploaded or modified.
const remoteDevice=()=>window.SEYVEO_MUSIC_CONNECT?.targetState?.()||null;
const remoteControl=(kind,value,id)=>window.SEYVEO_MUSIC_CONNECT?.control?.(kind,value,id)===true;
const metadata=window.SEYVEO_MUSIC_METADATA;
const fallbackInfo=file=>metadata?.filenameParts(file?.name)||{
 title:String(file?.name||'Без названия').replace(/\.[^.]+$/,''),
 artist:'',display:String(file?.name||'Без названия')
};
let trackDescriptions=new WeakMap(),trackThumbnails=new WeakMap(),coverDataURL=null,coverReader=null;
let recentFiles=[];
const libraryAddedAt=new WeakMap();
const recentPlayedAt=new Map();
const infoFor=file=>file?.radio?{title:file.name,artist:(file.city||file.country),display:file.name,album:'SEYVEO RADIO'}:file?(trackDescriptions.get(file)||cleanTrackInfo(fallbackInfo(file))):fallbackInfo(null);
const safeName=file=>infoFor(file).display;
const smoothPlay=()=>{if(isRadio())radioWanted=true;return window.SEYVEO_ADAPTIVE_SOUND?.playSmooth?.()??audio.play()};
const smoothPause=()=>{playIntentVersion++;radioStopRecovery();if(mix?.phase==='starting')mixCancel();const engine=window.SEYVEO_ADAPTIVE_SOUND;if(engine?.pauseSmooth)engine.pauseSmooth(mixCancel);else{mixCancel();audio.pause()}};
// Shorten only unambiguous repeated compilation phrases in the player.
// The original title remains in metadata, collection and media session.
function setPlayerTitle(value,compact=true){
 const full=String(value||'Без названия');
 const label=compact?full.replace(/^Музыка\s+(20\d{2})\s+Русские\s+хиты\s+Сборник\s+русских\s+хитов\s+\1(?=$|[\s,.:;—–-])/i,'Русские хиты $1'):full;
 heading.dataset.fullTitle=full;
 delete heading.dataset.fullArtist;
 heading.title=full;
 heading.setAttribute('aria-label',full);
 heading.textContent=label;
}
const extensions=/\.(mp3|m4a|aac|wav|ogg|opus|flac|alac|aiff|aif|mp4)$/i;
const MAX_TRACKS=40,MAX_FILE_SIZE=180*1024*1024;
const providers=Object.freeze({
 apple:{
  name:'Apple Music',
  copy:'Для полноценной мобильной версии планируем официальное подключение MusicKit с разрешением владельца и проверкой подписки там, где сервис доступен. Сейчас подписка не подключена, и PWA не воспроизводит каталог Apple Music.'
 },
 spotify:{
  name:'Spotify',
  copy:'Здесь пока нет связи со Spotify. Его SDK и правила использования ограничивают управление воспроизведением и работу голосовых помощников; мы не будем выдавать отдельный плеер за готовую интеграцию.'
 },
 yandex:{
  name:'Яндекс Музыка',
  copy:'Добавили в план SEYVEO Play. Сейчас каталог Яндекс Музыки не подключён: для воспроизведения внутри Сэйви нужно отдельно проверить официально доступную интеграцию, права на музыку, подписку и согласие пользователя. Эта надпись пока не запускает музыку.'
 },
 vk:{
  name:'VK Музыка',
  copy:'Добавили в план SEYVEO Play. Подключение VK Музыки и право воспроизводить её каталог внутри Сэйви пока не подтверждены. Нужны официальные разрешения и поддерживаемый способ интеграции. Сейчас этот пункт показывает замысел, а не действующее подключение.'
 },
 local:{
  name:'Мои записи',
  copy:'Сейчас доступно настоящее прослушивание ваших собственных аудиофайлов. Они сохраняются в локальной медиатеке этого браузера и не отправляются на сервер.'
 }
});
let playIntentVersion=0,trackDetailsTimer=0;
let tracks=[],localTracks=[],index=-1,url=null,selectVersion=0,queueOpen=false,collectionMode='tracks',radioFallback=false,queueFinished=false;
// The closed catalogue demo plays a temporary File through the native deck,
// never through ingestion, IndexedDB or the user's local collection.
const catalogPreviewMeta=new WeakMap();let catalogPreviewBefore=null;
const isCatalogPreview=()=>catalogPreviewMeta.has(tracks[index]);
const catalogDemoHost=()=>location.protocol==='http:'&&['127.0.0.1:8790','localhost:8790'].includes(location.host);
let trackContextClose=null;
let seekPreview=null,seekTimer=0;
 const isRadio=()=>!!tracks[index]?.radio;
const chapterAPI=window.SEYVEO_MUSIC_CHAPTERS;
let chapterFile=null,chapterRows=[],chapterSource='',chapterIndex=-1,chapterJob=0,chapterTimer=0,chapterBusy=false,chapterProgress='',chapterLastTime=-1,chapterScanned=false,chapterReadBusy=false,chapterReadDone=false;
const chapterCandidate=()=>!!chapterAPI&&!isRadio()&&!!tracks[index]&&Number.isFinite(audio.duration)&&audio.duration>=600;
const chapterCanWork=()=>!document.hidden&&!page.classList.contains('sv-karaoke-active')&&audio.paused;
const chapterLabel=i=>chapterRows[i]?.title||'Композиция '+(i+1);
const chapterAt=time=>{let at=-1;for(let i=0;i<chapterRows.length;i++){if(chapterRows[i].start>time+.025)break;at=i}return at};
function resetChapters(file){
 ++chapterJob;clearTimeout(chapterTimer);chapterFile=file?.radio||catalogPreviewMeta.has(file)?null:file;chapterRows=[];chapterSource='';chapterIndex=-1;chapterBusy=false;chapterProgress='';chapterLastTime=-1;chapterScanned=false;chapterReadBusy=false;chapterReadDone=false;const queue=$('svNowQueue');if(queue){queue.title='Очередь';queue.setAttribute('aria-label','Очередь воспроизведения');delete queue.dataset.chapterBusy}
}
function paintChapter(force=false){
 if(!chapterRows.length||chapterFile!==tracks[index])return;
 const at=chapterAt(audio.currentTime||0);
 if(!force&&at===chapterIndex)return;
 chapterIndex=at;
 if(at<0)return;
 const info=infoFor(chapterFile);
 setPlayerTitle(chapterLabel(at),false);
 heading.dataset.fullTitle=info.title;heading.dataset.fullArtist=info.artist||'';heading.title=info.title;
 artist.textContent='Сборник · '+(at+1)+' из '+chapterRows.length;
 if(queueOpen&&collectionMode==='tracks')collection.querySelectorAll('[data-chapter-index]').forEach(btn=>{if(Number(btn.dataset.chapterIndex)===at)btn.setAttribute('aria-current','true');else btn.removeAttribute('aria-current')});
 syncResume();mediaSession();
}
function acceptChapters(rows,source,persist=true){
 if(chapterFile!==tracks[index]||rows.length<2)return false;
 ++chapterJob;chapterBusy=false;chapterRows=rows;chapterSource=source;chapterIndex=-1;chapterProgress='';chapterLastTime=-1;
 if(persist&&!chapterAPI.save(favoriteId(chapterFile),rows,source))chapterProgress='Метки сохранены только до закрытия страницы.';
 paintChapter(true);updateChapterStatus();if(queueOpen&&collectionMode==='tracks')collectionRender();return true;
}
async function loadChapters(){
 if(!chapterAPI||isRadio()||chapterFile!==tracks[index]||!Number.isFinite(audio.duration)||audio.duration<=0||chapterReadBusy||chapterReadDone)return;
 const file=chapterFile,version=selectVersion;chapterReadBusy=true;
 try{
  const stored=chapterAPI.read(favoriteId(file),audio.duration);
  if(stored){if(version===selectVersion&&chapterFile===file)acceptChapters(stored.rows,stored.source,false);return}
  const rows=await chapterAPI.embedded(file,audio.duration);
  if(version===selectVersion&&chapterFile===file&&!chapterRows.length&&rows.length>1)acceptChapters(rows,'embedded');
 }catch{}finally{if(version===selectVersion&&chapterFile===file){chapterReadBusy=false;chapterReadDone=true;updateChapterStatus();scheduleChapterScan()}}
}
function updateChapterStatus(){
 const el=collection.querySelector('[data-chapter-status]');
 if(el)el.textContent=chapterProgress||chapterSummary();
 const queue=$('svNowQueue');if(queue){queue.title=chapterCandidate()?(chapterProgress||chapterSummary()):'Очередь';queue.setAttribute('aria-label',queue.title);queue.dataset.chapterBusy=String(chapterBusy)}
}
function chapterSummary(){
 if(chapterRows.length)return (chapterSource==='auto-preview'?'Предварительные метки · анализ не завершён':chapterSource==='auto'?'Возможные границы · проверьте переходы':chapterSource==='embedded'?'Главы из аудиофайла':'Сохранённые временные метки')+' · '+chapterRows.length+' комп.';
 return audio.paused?'Готов к поиску границ песен.':'Поставьте сборник на паузу для поиска границ.';
}
function scheduleChapterScan(){
 clearTimeout(chapterTimer);
 if(!chapterCandidate()||!chapterReadDone||chapterRows.length||chapterScanned||chapterBusy||!chapterCanWork())return;
 if(!/\.mp3$/i.test(chapterFile?.name||''))return;
 chapterTimer=setTimeout(startChapterScan,1500);
}
async function startChapterScan(){
 if(!chapterCandidate()||chapterRows.length||chapterBusy||!chapterCanWork()||!chapterReadDone)return;
 const file=chapterFile,job=++chapterJob;
 const valid=()=>job===chapterJob&&chapterFile===file&&tracks[index]===file;
 chapterBusy=true;chapterProgress='Ищем паузы между песнями…';updateChapterStatus();
 try{
  const rows=await chapterAPI.scan(file,audio.duration,valid,(p,candidates)=>{
   if(!valid())return;
   const count=Array.isArray(candidates)?candidates.length:0;
   chapterProgress='Анализ сборника · '+p+'%'+(count>1?' · найдено границ: '+(count-1):'');
   if(count>1&&count>chapterRows.length){
    chapterRows=candidates;chapterSource='auto-preview';chapterIndex=-1;
    paintChapter(true);
    // Keep an open manual editor intact while automatic candidates arrive.
    if(queueOpen&&collectionMode==='tracks'&&!collection.querySelector('.sv-chapters-edit[open]'))collectionRender();
   }
   updateChapterStatus();
  },chapterCanWork);
  if(!valid())return;
  chapterScanned=true;
  if(rows.length>1){acceptChapters(rows,'auto');return}
  chapterProgress=chapterRows.length>1?'Анализ не подтвердил все метки. Проверьте предварительные границы.':'Уверенные границы не найдены. Можно добавить метки вручную.';
 }catch(error){if(valid()){chapterScanned=true;const reasons={'offline-unavailable':'Браузер не поддерживает локальный анализ','format':'Формат не MP3','limit':'Запись вне лимита анализа','frame-header':'Не найдены корректные заголовки MP3','frame-timing':'Время MP3-кадров не совпадает с длительностью','decode-block':'Браузер не декодировал фрагмент MP3','decode mismatch':'Длительность декодированного фрагмента не совпала'};chapterProgress=(reasons[error?.message]||'Ошибка анализа аудио')+'. Можно добавить метки вручную.'}}
 finally{if(job===chapterJob){chapterBusy=false;updateChapterStatus()}}
}
function stopChapterScan(){
 clearTimeout(chapterTimer);
 if(chapterBusy&&!chapterCanWork()){chapterProgress='Анализ приостановлен · продолжится автоматически';updateChapterStatus()}
 else if(!chapterBusy&&chapterCanWork())scheduleChapterScan();
}
function jumpChapter(i,autoplay=true){
 const row=chapterRows[i];if(!row||chapterFile!==tracks[index])return false;
 try{audio.currentTime=row.start;chapterLastTime=-1;paintChapter(true);updateTime();savePosition(true);
  if(autoplay&&audio.paused)smoothPlay().catch(()=>sayviMessage('Нажмите Play для воспроизведения.'));
  return true;
 }catch{return false}
}
function chapterTick(){
 if(!chapterRows.length||chapterFile!==tracks[index])return;
 const time=audio.currentTime,at=chapterAt(time),old=chapterIndex;
 if(repeat==='one'&&!audio.paused&&!audio.seeking&&old>=0&&at>old&&chapterLastTime>=0&&time>=chapterLastTime&&time-chapterLastTime<3){jumpChapter(old);return}
 chapterLastTime=time;paintChapter();
}
function renderChapters(list){
 if(!chapterCandidate()&&!chapterRows.length)return;
 const section=document.createElement('section');section.className='sv-chapters';
 const label=document.createElement('strong');label.textContent='Композиции сборника';section.append(label);
 const mark=document.createElement('button');mark.type='button';mark.className='sv-chapter-row';mark.textContent='Отметить начало песни · '+fmt(audio.currentTime||0);
 mark.addEventListener('click',()=>{const t=audio.currentTime;if(!Number.isFinite(t)||t<1||t>=audio.duration-1){note.textContent='Выберите начало следующей песни на шкале.';return}const rows=chapterAPI.normalize([...chapterRows,{start:t,title:''}],audio.duration);if(rows.length>1)acceptChapters(rows,'manual');});
 const note=document.createElement('p');note.className='sv-chapters-note';note.dataset.chapterStatus='';note.setAttribute('role','status');note.textContent=chapterProgress||chapterSummary();section.append(note);
 for(let i=0;i<chapterRows.length;i++){
  const row=chapterRows[i],btn=document.createElement('button');btn.type='button';btn.className='sv-chapter-row';btn.dataset.chapterIndex=String(i);
  if(i===chapterIndex)btn.setAttribute('aria-current','true');
  const number=document.createElement('span');number.textContent=String(i+1).padStart(2,'0');
  const name=document.createElement('span');name.textContent=chapterLabel(i);
  const time=document.createElement('small');time.textContent=fmt(row.start);
  btn.append(number,name,time);btn.addEventListener('click',()=>jumpChapter(i));section.append(btn);
 }
 const edit=document.createElement('details');edit.className='sv-chapters-edit';const summary=document.createElement('summary');summary.textContent=chapterRows.length?'Изменить временные метки':'Добавить временные метки';
 const area=document.createElement('textarea');area.setAttribute('aria-label','Временные метки композиций');area.placeholder='0:00 Первая песня\n3:42 Вторая песня\n7:18 Третья песня';
 area.value=chapterRows.map(row=>{const t=Math.floor(row.start),h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=t%60;return (h?h+':'+String(m).padStart(2,'0'):String(m))+':'+String(s).padStart(2,'0')+(row.title?' '+row.title:'')}).join('\n');
 const actions=document.createElement('div');actions.className='sv-chapters-edit-actions';
 const save=document.createElement('button');save.type='button';save.textContent='Сохранить';
 save.addEventListener('click',()=>{const rows=chapterAPI.parse(area.value,audio.duration);if(!rows){note.textContent='Нужны хотя бы две возрастающие метки в пределах записи (мин:сек).';return}acceptChapters(rows,'manual')});actions.append(save);
 if(chapterRows.length){const reset=document.createElement('button');reset.type='button';reset.textContent='Удалить метки';reset.addEventListener('click',()=>{++chapterJob;chapterBusy=false;clearTimeout(chapterTimer);chapterAPI.clear(favoriteId(chapterFile));chapterRows=[];chapterIndex=-1;chapterScanned=true;chapterProgress='Метки удалены.';const info=infoFor(chapterFile);setPlayerTitle(info.title);artist.textContent=info.artist||'Моя музыка';syncResume();mediaSession();collectionRender()});actions.append(reset)}
 edit.append(summary,area,actions);section.append(edit,mark);
 if(chapterBusy){const resume=document.createElement('button');resume.type='button';resume.className='sv-chapter-row';resume.textContent='Продолжить анализ на паузе';resume.addEventListener('click',()=>{if(!audio.paused)smoothPause();else{note.textContent='Анализ уже выполняется.'}});section.append(resume)}
 if(!chapterRows.length&&!chapterBusy){const scan=document.createElement('button');scan.type='button';scan.className='sv-chapter-row';scan.textContent='Найти границы песен';scan.addEventListener('click',()=>{if(!audio.paused){smoothPause();note.textContent='Поиск начнётся после паузы.';chapterScanned=false;return}if(!chapterCanWork()){note.textContent='Откройте плеер и выключите караоке для анализа.';return}if(!/\.mp3$/i.test(chapterFile?.name||'')){note.textContent='Автопоиск доступен для MP3; добавьте метки вручную.';return}chapterScanned=false;startChapterScan()});section.append(scan)}
 list.append(section);
}

// One transport for full player, mini-player, swipe and Media Session.
const shuffleButton=$('sayviMusicShuffle'),repeatButton=$('sayviMusicRepeat');
const MODE_KEY='seyveo-music-playback-modes-v1';
let shuffle=false,repeat='off',autoplayNext=false,autoMix=true,shuffleOrder=[],shufflePosition=-1;
try{const saved=JSON.parse(localStorage.getItem(MODE_KEY)||'null');shuffle=saved?.shuffle===true;autoplayNext=saved?.autoplayNext===true;autoMix=saved?.autoMix!==false;repeat=['all','one'].includes(saved?.repeat)?saved.repeat:'off'}catch{}
function persistModes(){try{localStorage.setItem(MODE_KEY,JSON.stringify({shuffle,repeat,autoplayNext,autoMix}))}catch{}}
function syncModes(){
 if(remoteDevice()){for(const b of [shuffleButton,repeatButton])if(b){b.disabled=true;b.hidden=false}return;}
 const loaded=index>=0&&tracks.length>0,radio=isRadio();
 const prop=(node,key,value)=>{if(node[key]!==value)node[key]=value};
 const attr=(node,key,value)=>{if(node.getAttribute(key)!==value)node.setAttribute(key,value)};
 if(shuffleButton){
  prop(shuffleButton,'disabled',!loaded||tracks.length<2||radio);prop(shuffleButton,'hidden',radio);
  attr(shuffleButton,'aria-pressed',String(shuffle));
  attr(shuffleButton,'aria-label',shuffle?'Выключить перемешивание':'Включить перемешивание');
  prop(shuffleButton,'title',shuffle?'Перемешивание включено':'Перемешать');
 }
 if(repeatButton){
  prop(repeatButton,'disabled',!loaded||radio);prop(repeatButton,'hidden',radio);
  prop(repeatButton.dataset,'repeat',repeat);attr(repeatButton,'aria-pressed',String(repeat!=='off'));
  const label=repeat==='one'?'Повтор одной песни':repeat==='all'?'Повтор очереди':'Повтор выключен';
  attr(repeatButton,'aria-label',label+'. Изменить режим');prop(repeatButton,'title',label);
 }
 for(const source of [shuffleButton,repeatButton]){
  if(!source)continue;
  const control=collection?.querySelector('[data-mode-source="'+source.id+'"]');
  if(!control)continue;
  prop(control,'disabled',source.disabled);prop(control,'hidden',source.hidden);
  attr(control,'aria-pressed',source.getAttribute('aria-pressed')||'false');
  attr(control,'aria-label',source.getAttribute('aria-label')||'Режим воспроизведения');
  prop(control,'title',source.title);
  if(source===repeatButton){
   prop(control.dataset,'repeat',repeat);
   const label=control.querySelector('span');if(label)prop(label,'textContent',repeat==='one'?'Повтор песни':repeat==='all'?'Повтор очереди':'Повтор');
  }
 }
}
function resetShuffle(current=tracks[index]){
 const rest=tracks.filter(file=>file!==current);
 for(let i=rest.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[rest[i],rest[j]]=[rest[j],rest[i]]}
 shuffleOrder=current?[current,...rest]:rest;shufflePosition=current?0:-1;
}
function ensureShuffle(){
 if(shuffleOrder.length!==tracks.length||shuffleOrder[shufflePosition]!==tracks[index]||shuffleOrder.some(file=>!tracks.includes(file)))resetShuffle();
}
function navigateTrack(direction,automatic=false){
 if(isCatalogPreview())return false;
 if(remoteDevice())return !automatic&&remoteControl(direction<0?'previous':'next');
 // Manual skip changes the chosen track without turning Pause into Play.
 // Capture the active transport intent before cancelling any pending mix.
 const activeMix=mix&&['overlap','handoff','settling'].includes(mix.phase)&&!mix.deck.paused&&!mix.deck.ended;
 const autoplay=automatic||(!mixEngine()?.isPausing?.()&&((!audio.paused&&!audio.ended)||!!activeMix));
 if(!automatic)mixCancel();
 if(!tracks.length||index<0)return false;
 if(!automatic)miniDismissed=false;
 if(isRadio())return automatic?false:tracks.length>1&&switchTrack(index+direction,autoplay);
 if(chapterRows.length>1){const at=Math.max(0,chapterAt(audio.currentTime));if(automatic&&repeat==='one')return jumpChapter(at);if(!automatic){const target=at+direction;if(target>=0&&target<chapterRows.length)return jumpChapter(target,autoplay);if(tracks.length===1)return jumpChapter(direction>0?0:chapterRows.length-1,autoplay)}}
 if(automatic&&repeat==='one')return switchTrack(index,true,true);
 if(shuffle&&tracks.length>1){
  ensureShuffle();
  const target=shufflePosition+direction;
  if(target>=0&&target<shuffleOrder.length){
   shufflePosition=target;return switchTrack(tracks.indexOf(shuffleOrder[target]),autoplay,true);
  }
  if(direction<0){if(!automatic){try{audio.currentTime=0}catch{}}return false}
  if(automatic&&repeat==='off')return autoplayNext&&continueLocalQueue();
  // Start another randomized cycle, with no immediate duplicate.
  resetShuffle();shufflePosition=1;return switchTrack(tracks.indexOf(shuffleOrder[1]),autoplay,true);
 }
 const target=index+direction;
 if(automatic&&(target>=tracks.length||target<0)&&repeat==='off')return direction>0&&autoplayNext&&continueLocalQueue();
 if(tracks.length===1&&!automatic)return false;
 return switchTrack(target,autoplay,true);
}
shuffleButton?.addEventListener('click',()=>{if(shuffleButton.disabled)return;mixCancel();shuffle=!shuffle;resetShuffle();persistModes();syncModes();collectionRender();syncResume()});
repeatButton?.addEventListener('click',()=>{if(repeatButton.disabled)return;mixCancel();repeat=repeat==='off'?'all':repeat==='all'?'one':'off';persistModes();syncModes();syncResume()});


/* Saved favorites are track fingerprints, not copied audio or subscriptions. */
const FAVORITES_KEY='seyveo-music-favorites-v1';
let favorites=new Set();
try{
 const stored=JSON.parse(localStorage.getItem(FAVORITES_KEY)||'[]');
 if(Array.isArray(stored))favorites=new Set(stored.filter(x=>typeof x==='string'&&x.length<350).slice(-200));
}catch{}
const favoriteIdCache=new WeakMap();
const favoriteId=file=>{
 if(!file)return '';
 if(file instanceof File&&favoriteIdCache.has(file))return favoriteIdCache.get(file);
 const id=[String(file.name||'').trim().toLocaleLowerCase('ru-RU'),String(file.size||0),String(file.lastModified||0)].join('|');
 if(file instanceof File)favoriteIdCache.set(file,id);
 return id;
};


// Local musical identity is separate from the original file/storage ID.
// Keep versions with distinct titles; strip only download-site decoration.
const cleanTrackTitle=value=>String(value||'').replace(/\s*[\[(]\s*[\p{L}\d-]+(?:\(\d+\))?(?:\.[\p{L}\d-]+)*\.(?:net|ru|com|org|me|su|info|music|site)\s*[\])]/giu,' ').replace(/\s+/g,' ').trim();
const songNorm=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/\s+/g,' ').trim();
function songIdentity(info){
 const title=songNorm(cleanTrackTitle(info?.title)),artist=songNorm(info?.artist);
 return title&&artist&&!/^(?:моя музыка|неизвестный исполнитель|unknown artist|unknown|n\/a|без исполнителя)$/i.test(artist)&&title!=='без названия'?JSON.stringify([artist,title]):'';
}
function cleanTrackInfo(info){
 if(!info)return info;
 const title=cleanTrackTitle(info.title)||info.title;
 return {...info,title,display:info.artist?info.artist+' — '+title:title};
}
const describeTrack=async file=>cleanTrackInfo(await metadata.describe(file));
async function indexTrack(file){
 if(!trackDescriptions.has(file)&&metadata?.describe){
  try{const info=await describeTrack(file);if(info){const {artwork,...details}=info;trackDescriptions.set(file,details)}}catch{}
 }
 return songIdentity(infoFor(file));
}
// Old duplicate copies stay on disk; their saved IDs resolve to the visible song.
const trackAliases=new Map(),songIndex=new Map();
const canonicalTrackId=id=>trackAliases.get(id)||id;
function rebuildSongIndex(){
 songIndex.clear();
 for(const file of localTracks){const key=songIdentity(infoFor(file));if(key&&!songIndex.has(key))songIndex.set(key,file)}
}
const savedSongCount=()=>localTracks.filter(file=>savedTrackIds.has(favoriteId(file))).length;

// Remember the exact local file and playback position, not a transient URL.
const POSITION_KEY='seyveo-music-position-v1',QUEUE_KEY='seyveo-music-queue-v2';
let persistedQueueSignature='';
let positionFile=null,positionSource='',positionPending=null,positionLastSave=0;
function readPosition(){
 try{
  const v=JSON.parse(localStorage.getItem(POSITION_KEY)||'null');
  if(v&&typeof v.id==='string'&&Number.isFinite(v.seconds)&&v.seconds>=0)return v;
 }catch{}
 return null;
}
function writePosition(file,seconds){
 if(!file||file.radio||catalogPreviewMeta.has(file)||!Number.isFinite(seconds)||seconds<0)return;
 try{localStorage.setItem(POSITION_KEY,JSON.stringify({id:favoriteId(file),seconds,at:Date.now()}));positionLastSave=Date.now()}catch{}
}
function savePosition(force=false){
 if(!positionFile||!positionSource||audio.getAttribute('src')!==positionSource||positionPending!==null)return;
 if(!force&&Date.now()-positionLastSave<2000)return;
 if(audio.readyState<1&&!audio.ended)return;
 writePosition(positionFile,audio.ended?0:Math.max(0,audio.currentTime||0));
}
function restorePosition(){
 if(positionPending===null||!positionFile||audio.getAttribute('src')!==positionSource||audio.readyState<1)return;
 const total=audio.duration;
 if(!Number.isFinite(total)||total<=0)return;
 const liveMix=mix?.phase==='handoff'&&mix.file===positionFile?mix.deck.currentTime:positionPending;
 const target=Math.min(Math.max(positionPending,Number.isFinite(liveMix)?liveMix:0),Math.max(0,total-.1));
 try{audio.currentTime=target;positionPending=null;writePosition(positionFile,target)}catch{}
}

// Offline audio library: store owned audio bytes and original file identity.
const LIBRARY_DB='seyveo-music-library-v1',LIBRARY_STORE='tracks';
const savedTrackIds=new Set();
let libraryLoading=true,libraryQueue=Promise.resolve(),librarySaving=0;
const RECENT_KEY='seyveo-music-recent-local-v1';
function rememberRecent(){
 try{localStorage.setItem(RECENT_KEY,JSON.stringify(recentFiles.slice(0,12).map(file=>({id:favoriteId(file),at:recentPlayedAt.get(file)||0}))))}catch{}
}
// History is independent of audio bytes, favorites, queue and replay statistics.
function removeRecentHistory(id=null){
 const next=id===null?[]:recentFiles.filter(file=>favoriteId(file)!==id);
 try{localStorage.setItem(RECENT_KEY,JSON.stringify(next.slice(0,12).map(file=>({id:favoriteId(file),at:recentPlayedAt.get(file)||0}))))}catch{return false}
 recentFiles=next;
 for(const file of recentPlayedAt.keys())if(!recentFiles.includes(file))recentPlayedAt.delete(file);
 return true;
}
function restoreRecent(){
 try{
  const saved=JSON.parse(localStorage.getItem(RECENT_KEY)||'[]');if(!Array.isArray(saved))return;
  const byId=new Map(localTracks.map(file=>[favoriteId(file),file]));
  for(const entry of saved.slice(0,12)){const file=byId.get(canonicalTrackId(entry?.id));if(!file)continue;if(!recentFiles.includes(file))recentFiles.push(file);recentPlayedAt.set(file,Math.max(recentPlayedAt.get(file)||0,Number(entry.at)||0))}
 }catch{}
}
const libraryNote=$('svMusicStorageStatus');
function libraryMessage(message){if(libraryNote)libraryNote.textContent=message;}
function libraryRefresh(){
 previous.disabled=next.disabled=tracks.length<2;
 collectionRender();syncResume();
 document.dispatchEvent(new Event('seyveo:music-library'));
}
function libraryCount(){return savedSongCount()+' сохранено на этом устройстве';}
function openLibraryDB(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('IndexedDB unavailable'));return}
  const request=indexedDB.open(LIBRARY_DB,1);
  let settled=false;
  const fail=error=>{if(settled)return;settled=true;reject(error)};
  request.onupgradeneeded=()=>{
   if(settled){try{request.transaction?.abort()}catch{}return}
   if(!request.result.objectStoreNames.contains(LIBRARY_STORE))request.result.createObjectStore(LIBRARY_STORE,{keyPath:'id'});
  };
  request.onerror=()=>fail(request.error||Error('Library open failed'));
  request.onblocked=()=>fail(Error('Library blocked'));
  request.onsuccess=()=>{
   const db=request.result;
   if(settled){db.close();return}
   settled=true;db.onversionchange=()=>db.close();resolve(db);
  };
 });
}
async function libraryTransaction(mode,operation){
 const db=await openLibraryDB();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction(LIBRARY_STORE,mode);
  let request;
  tx.oncomplete=()=>resolve(request?request.result:undefined);
  tx.onabort=tx.onerror=()=>reject(tx.error||Error('Library transaction failed'));
  try{request=operation(tx.objectStore(LIBRARY_STORE))}catch(error){try{tx.abort()}catch{}reject(error)}
 })}finally{db.close()}
}
function removeLibraryTracks(ids){
 if(remoteDevice())return Promise.resolve(false);
 const keys=new Set((Array.isArray(ids)?ids:[]).map(canonicalTrackId));
 const task=libraryQueue.then(async()=>{
  const existing=new Set(localTracks.map(f=>favoriteId(f)));
  const targets=[...keys].filter(id=>existing.has(id));if(!targets.length)return true;
  const removed=new Set(targets);
  for(const [id,canonical] of trackAliases)if(removed.has(canonical))removed.add(id);
  const persisted=[...removed].filter(id=>savedTrackIds.has(id));
  if(persisted.length)await libraryTransaction('readwrite',store=>{for(const id of persisted)store.delete(id)});
  // Keep the current source alive until playback changes; never delete the original device file.
  const current=tracks[index];
  localTracks=localTracks.filter(f=>!removed.has(favoriteId(f)));
  tracks=tracks.filter(f=>f===current||f.radio||!removed.has(favoriteId(f)));
  index=current?tracks.indexOf(current):-1;resetShuffle(current);
  for(const id of removed){savedTrackIds.delete(id);favorites.delete(id);trackAliases.delete(id)}
  rebuildSongIndex();
  recentFiles=recentFiles.filter(f=>!removed.has(favoriteId(f)));
  for(const f of recentPlayedAt.keys())if(!recentFiles.includes(f))recentPlayedAt.delete(f);
  rememberRecent();
  try{localStorage.setItem(FAVORITES_KEY,JSON.stringify([...favorites].slice(-200)))}catch{}
  updateFavorite();libraryRefresh();libraryMessage(libraryCount()+'.');return true;
 }).catch(()=>false);
 libraryQueue=task.then(()=>{});return task;
}
async function restoreLibrary(){
 try{
  const keys=await libraryTransaction('readonly',store=>store.getAllKeys());
  const restored=[];let failed=0;
  // Read records one at a time rather than allocating the entire library at once.
  for(const key of keys){
   try{
    const record=await libraryTransaction('readonly',store=>store.get(key));
    if(!record||typeof record.name!=='string'){failed++;continue}
    const parts=Array.isArray(record.bytes)&&record.bytes.length&&record.bytes.every(part=>part instanceof ArrayBuffer)
     ?record.bytes:record.blob instanceof Blob&&record.blob.size?[record.blob]:null;
    if(!parts){failed++;continue}
    const file=new File(parts,record.name,{type:record.type||record.blob?.type||'',lastModified:record.lastModified||0});
    if(!file.size||(Number.isFinite(record.size)&&file.size!==record.size)){failed++;continue}
    restored.push({file,addedAt:record.addedAt||0});
   }catch{failed++}
  }
  const groups=new Map(),resume=readPosition();
  for(const {file,addedAt} of restored.sort((a,b)=>a.addedAt-b.addedAt)){
   libraryAddedAt.set(file,addedAt);
   const id=favoriteId(file);if(savedTrackIds.has(id))continue;
   savedTrackIds.add(id);
   const identity=await indexTrack(file),key=identity?'song:'+identity:'file:'+id;
   const group=groups.get(key)||[];group.push(file);groups.set(key,group);
  }
  for(const group of groups.values()){
   const file=group.find(item=>favoriteId(item)===resume?.id)||group[0],id=favoriteId(file);
   localTracks.push(file);
   for(const item of group){const alias=favoriteId(item);if(alias!==id)trackAliases.set(alias,id)}
  }
  rebuildSongIndex();
  favorites=new Set([...favorites].map(canonicalTrackId));
  restoreRecent();
  libraryLoading=false;
  if(localTracks.length&&!tracks.length){
   const saved=readPosition(),found=saved?localTracks.findIndex(file=>favoriteId(file)===canonicalTrackId(saved.id)):-1;
   tracks=localTracks;
   const restoredOrder=restoreQueueOrder(saved);
   if(restoredOrder){tracks=restoredOrder.order;shuffleOrder=tracks.slice();shufflePosition=restoredOrder.at;switchTrack(restoredOrder.at,false,true,saved.seconds)}
   else switchTrack(found>=0?found:Math.max(0,localTracks.indexOf(recentFiles[0])),false,false,found>=0?saved.seconds:0);
  }
  libraryRefresh();
  libraryMessage(libraryCount()+'. '+(failed?'Не удалось восстановить файлов: '+failed+'. Добавьте их повторно.':'Доступно без повторной загрузки.'));
 }catch(error){
  libraryLoading=false;libraryMessage('Не удалось открыть хранилище. Музыку можно слушать, но её сохранение может быть недоступно.');
  libraryRefresh();
 }
}
function readOwnedBytes(blob){
 if(typeof blob.arrayBuffer==='function')return blob.arrayBuffer();
 return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.onabort=()=>reject(Error('Read cancelled'));reader.readAsArrayBuffer(blob)});
}
async function saveLibraryFiles(files){
 const pending=files.filter(file=>!savedTrackIds.has(favoriteId(file)));
 if(!pending.length)return;
 const addedAt=Date.now();let failures=0;
 // Copy the actual bytes from iOS/Android file picker references. One track
 // per committed transaction, so a failed import never rolls back the others.
 const chunkSize=4*1024*1024;
 for(const [i,file] of pending.entries()){
  try{
   const bytes=[];
   for(let offset=0;offset<file.size;offset+=chunkSize)bytes.push(await readOwnedBytes(file.slice(offset,offset+chunkSize)));
   if(bytes.reduce((sum,part)=>sum+part.byteLength,0)!==file.size)throw Error('Incomplete file');
   const record={id:favoriteId(file),name:file.name,type:file.type,lastModified:file.lastModified,addedAt:libraryAddedAt.get(file)||addedAt+i,size:file.size,bytes};
   await libraryTransaction('readwrite',store=>store.put(record));
   savedTrackIds.add(record.id);
  }catch{failures++}
  libraryMessage('Сохранение на устройстве: '+(i+1)+' из '+pending.length+' · '+libraryCount());
 }
 if(failures)throw Error('Unsaved files: '+failures);
}

/* Replay: count actual advancing playback, never pauses, buffering or seeks.
   Local-only, no audio uploads. Keep up to 24 monthly aggregates. */
const REPLAY_KEY='seyveo-music-replay-v1';
let replayMonths={},replaySample=null,replayDirty=false,replayLastSave=0;
try{const saved=JSON.parse(localStorage.getItem(REPLAY_KEY)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))replayMonths=saved}catch{}
function replayMonth(d=new Date()){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function replaySave(){
 if(!replayDirty)return;
 try{const keys=Object.keys(replayMonths).sort().slice(-24);localStorage.setItem(REPLAY_KEY,JSON.stringify(Object.fromEntries(keys.map(k=>[k,replayMonths[k]]))));replayDirty=false;replayLastSave=Date.now()}catch{}
}
function replayTick(){
 const file=tracks[index],now=Date.now(),pos=audio.currentTime;
 if(!file||catalogPreviewMeta.has(file)||audio.paused||audio.ended||audio.seeking||audio.readyState<2||!Number.isFinite(pos)){replaySample=null;return}
 const prior=replaySample;replaySample={version:selectVersion,now,pos};
 if(!prior||prior.version!==selectVersion)return;
 const wall=(now-prior.now)/1000,advance=pos-prior.pos;
 if(wall<=0||advance<=0||advance>wall*Math.max(1,audio.playbackRate)+.8)return;
 const seconds=Math.min(wall,advance/Math.max(.1,audio.playbackRate),10);
 if(seconds<=0)return;
 const month=replayMonth(),bucket=replayMonths[month]||(replayMonths[month]={seconds:0,items:{}});
 // Preserve old combined totals, but record a separate music-only timeline.
 if(!file.radio&&!bucket.musicDays){
  const hasRadio=Object.entries(bucket.items||{}).some(([k,r])=>k.startsWith('radio:')||r?.radio);
  bucket.musicDays=hasRadio?{}:{...(bucket.days||{})};
  bucket.musicHours=hasRadio?Array(24).fill(0):Array.from({length:24},(_,i)=>Number(bucket.hours?.[i])||0);
  bucket.musicTrackedFrom=hasRadio?'':(bucket.trackedFrom||'');
 }
 const key=file.radio?'radio:'+file.id:'file:'+favoriteId(file);
 const info=infoFor(file);
 const row=bucket.items[key]||(bucket.items[key]={seconds:0,title:'',artist:'',radio:!!file.radio});
 row.title=info.title||safeName(file);row.artist=file.radio?file.country:(info.artist||'');row.seconds+=seconds;bucket.seconds+=seconds;
 if(!file.radio){if(info.genre)row.genre=info.genre;if(info.language)row.language=info.language;const source=portraitSource(info.genre);if(source)row.source=source;}
 if(file.radio&&file.genre)row.genre=String(file.genre).slice(0,160);
 const stamp=new Date(now),day=month+'-'+String(stamp.getDate()).padStart(2,'0');
 bucket.days=bucket.days||{};bucket.days[day]=(Number(bucket.days[day])||0)+seconds;
 bucket.hours=Array.isArray(bucket.hours)?bucket.hours:Array(24).fill(0);
 bucket.hours[stamp.getHours()]=(Number(bucket.hours[stamp.getHours()])||0)+seconds;
 if(!bucket.trackedFrom)bucket.trackedFrom=day;
 if(!file.radio){bucket.musicDays[day]=(Number(bucket.musicDays[day])||0)+seconds;bucket.musicHours[stamp.getHours()]=(Number(bucket.musicHours[stamp.getHours()])||0)+seconds;if(!bucket.musicTrackedFrom)bucket.musicTrackedFrom=day;}
 replayDirty=true;if(now-replayLastSave>15000)replaySave();
}
audio.addEventListener('timeupdate',replayTick);
for(const event of ['playing','pause','seeking','waiting','ended','emptied','error'])audio.addEventListener(event,()=>{replaySample=null;replaySave()});
window.addEventListener('pagehide',replaySave);
document.addEventListener('visibilitychange',()=>{if(document.hidden)replaySave()});
function replaySummary(period){
 const months=Object.keys(replayMonths).filter(k=>k===period||(/^\d{4}$/.test(period)&&k.startsWith(period+'-')));
 const rows=new Map();let seconds=0;
 for(const month of months){const b=replayMonths[month];seconds+=Number(b.seconds)||0;for(const [rawKey,item] of Object.entries(b.items||{})){const key=rawKey.startsWith('file:')?'file:'+canonicalTrackId(rawKey.slice(5)):rawKey;const old=rows.get(key);rows.set(key,{...item,title:cleanTrackTitle(item.title),key,seconds:(old?.seconds||0)+(Number(item.seconds)||0)});}}
 const all=[...rows.values()].sort((a,b)=>b.seconds-a.seconds);
 const artists=new Map();for(const t of all.filter(t=>!t.radio&&t.artist)){const old=artists.get(t.artist);artists.set(t.artist,{title:t.artist,seconds:(old?.seconds||0)+t.seconds});}
 const radioSeconds=all.filter(t=>t.radio).reduce((sum,t)=>sum+t.seconds,0);
 const musicSeconds=all.filter(t=>!t.radio).reduce((sum,t)=>sum+t.seconds,0);
 return {seconds,musicSeconds,radioSeconds,tracks:all.filter(t=>!t.radio).slice(0,5),stations:all.filter(t=>t.radio).slice(0,5),artists:[...artists.values()].sort((a,b)=>b.seconds-a.seconds).slice(0,5)};
}
// Musical portrait: use actual listening duration and explicit embedded tags.
const portraitSource=value=>{
 const v=String(value||'').trim();
 const match=v.match(/(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9-]+\.)+(?:com|net|org|ru|me|fm|io|info|su|xn--p1ai|music|pro|club|cc|biz|site|online|xyz))(?=$|[\s\/:?#),;])/i);
 if(!match)return '';
 const host=match[1].toLowerCase();
 if(host==='drivemusic.me')return 'DriveMusic.me';
 if(/(^|\.)youtube\.com$/.test(host))return 'YouTube';
 return host;
};
const portraitGenre=value=>{
 const v=String(value||'').trim();if(!v)return '';
 const numeric=v.match(/^\(?(\d{1,3})\)?$/);
 const codes={0:'Блюз',1:'Классический рок',2:'Кантри',3:'Танцевальная',4:'Диско',5:'Фанк',7:'Хип-хоп',8:'Джаз',9:'Метал',13:'Поп',14:'R&B',15:'Рэп',17:'Рок',18:'Техно',19:'Индастриал',20:'Альтернатива',24:'Саундтрек',26:'Эмбиент',31:'Транс',32:'Классика',33:'Инструментальная',40:'Альтернативный рок',43:'Панк',48:'Этническая',52:'Электронная',53:'Поп-фолк',54:'Европоп',55:'Dream',56:'Южный рок',59:'Гангста-рэп',62:'Поп/фанк',65:'Кабаре',66:'New Wave',67:'Психоделическая',69:'Шоу',70:'Трейлер',71:'Lo-Fi',73:'Эйсид-панк',74:'Эйсид-джаз',75:'Полька',76:'Ретро',77:'Мюзикл',78:'Рок-н-ролл',79:'Хард-рок',80:'Фолк',81:'Фолк-рок',84:'Быстрый фьюжн',85:'Бибоп',86:'Латинская',87:'Ревайвал',88:'Кельтская',89:'Блюграсс',90:'Авангард',91:'Готик-рок',92:'Прогрессивный рок',93:'Психоделический рок',94:'Симфонический рок',95:'Медленный рок',96:'Биг-бэнд',97:'Хор',98:'Лёгкая музыка',99:'Акустическая',100:'Юмор',101:'Речь',102:'Шансон',103:'Опера',104:'Камерная',105:'Соната',106:'Симфония',107:'Бути-басс',108:'Primus',109:'Порногрув',110:'Сатира',111:'Slow Jam',112:'Клаб',113:'Танго',114:'Самба',115:'Фольклор',116:'Баллада',117:'Пауэр-баллада',118:'Ритмичный соул',119:'Фристайл',120:'Дуэт',121:'Панк-рок',122:'Драм-соло',123:'Акапелла',124:'Евро-хаус',125:'Dance Hall',126:'Goa',127:'Драм-н-бейс',128:'Club-House',129:'Хардкор',130:'Террор',131:'Инди',132:'Бритпоп',133:'Afro-Punk',134:'Польский панк',135:'Бит',136:'Христианский гангста-рэп',137:'Хэви-метал',138:'Блэк-метал',139:'Кроссовер',140:'Современная христианская',141:'Христианский рок',142:'Меренге',143:'Сальса',144:'Трэш-метал',145:'Аниме',146:'J-Pop',147:'Синтипоп'};
 const raw=numeric?(codes[Number(numeric[1])]||''):v.replace(/^\(\d+\)\s*/,'').trim();if(!raw)return '';
 const k=raw.toLowerCase();
 // Source websites and placeholder tags are not musical genres.
 if(/(?:https?:\/\/|www\.|[\p{L}\d-]+\.(?:com|net|org|ru|me|fm|io|info|su|рф|music|pro|club|cc|biz|site|online|xyz)\b)/iu.test(k)||/^(?:unknown|undefined|none|other|music|audio|неизвестно|музыка|другое|n\/a|нет жанра|без жанра)$/i.test(k))return '';
 if(/^(?:country(?:\s*(?:&|and)?\s*music)?|кантри)$/i.test(k))return 'Кантри';
 if(/^(?:dance(?:\s*(?:&|and)?\s*music)?|танцевальная(?:\s+музыка)?)$/i.test(k))return 'Танцевальная';
 if(/russian rock|русский рок/.test(k))return 'Русский рок';
 if(/russian pop|русский поп/.test(k))return 'Русский поп';
 if(/chanson|шансон/.test(k))return 'Шансон';
 if(/rock|рок|metal|метал|punk|панк/.test(k))return 'Рок';
 if(/hip.?hop|rap|рэп|хип.?хоп/.test(k))return 'Хип-хоп';
 if(/pop|поп/.test(k))return 'Поп';
 if(/electro|электрон|techno|техно|house|хаус|trance|транс/.test(k))return 'Электроника';
 if(/jazz|джаз/.test(k))return 'Джаз';if(/classical|классик/.test(k))return 'Классика';
 return raw.slice(0,40);
};
const portraitLanguage=value=>{
 const v=String(value||'').trim().toLowerCase();if(!v||/^(und|xxx|zxx|mul|unknown)$/.test(v))return '';
 const codes={rus:'Русский',ru:'Русский',russian:'Русский',русский:'Русский',eng:'Английский',en:'Английский',english:'Английский',английский:'Английский',deu:'Немецкий',ger:'Немецкий',de:'Немецкий',fra:'Французский',fre:'Французский',fr:'Французский',spa:'Испанский',es:'Испанский',ita:'Итальянский',it:'Итальянский',por:'Португальский',pt:'Португальский',ukr:'Украинский',uk:'Украинский',jpn:'Японский',ja:'Японский',kor:'Корейский',ko:'Корейский',zho:'Китайский',chi:'Китайский',zh:'Китайский',ara:'Арабский',ar:'Арабский',tur:'Турецкий',tr:'Турецкий',fin:'Финский',fi:'Финский'};
 return codes[v]||'';
};
function replayPortrait(period,musicOnly=false){
 const months=Object.keys(replayMonths).filter(k=>k===period||(/^\d{4}$/.test(period)&&k.startsWith(period+'-')));
 const files=new Map(localTracks.map(file=>['file:'+favoriteId(file),file]));
 const genres=new Map(),languages=new Map(),artists=new Map(),sources=new Map(),days={},hours=Array(24).fill(0);
 let total=0,music=0,genreKnown=0,languageKnown=0,trackedFrom='';
 for(const month of months){
  const bucket=replayMonths[month];if(!musicOnly)total+=Number(bucket.seconds)||0;
  const mixed=musicOnly&&Object.entries(bucket.items||{}).some(([k,r])=>k.startsWith('radio:')||r?.radio);
  const localDays=musicOnly?(bucket.musicDays||(mixed?{}:bucket.days)):bucket.days;
  const localHours=musicOnly?(bucket.musicHours||(mixed?[]:bucket.hours)):bucket.hours;
  const from=musicOnly?(bucket.musicTrackedFrom||(mixed?'':bucket.trackedFrom)):bucket.trackedFrom;
  if(from&&(!trackedFrom||from<trackedFrom))trackedFrom=from;
  for(const [day,value] of Object.entries(localDays||{}))if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Number(value)))days[day]=(days[day]||0)+Math.max(0,Number(value));
  for(let i=0;i<24;i++)hours[i]+=Math.max(0,Number(localHours?.[i])||0);
  for(const [key,row] of Object.entries(bucket.items||{})){
   if(!row)continue;const seconds=Number(row.seconds)||0;if(seconds<=0)continue;
   if(musicOnly&&(row.radio||key.startsWith('radio:')))continue;
   if(musicOnly)total+=seconds;
   const file=files.get(key),info=file?trackDescriptions.get(file):null;
   const source=row.radio?'Радио':portraitSource(info?.genre)||portraitSource(row.source)||portraitSource(row.genre)||'Медиатека · без источника';
   sources.set(source,(sources.get(source)||0)+seconds);
   if(row.radio)continue;music+=seconds;
   const genre=portraitGenre(info?.genre||row.genre),language=portraitLanguage(info?.language||row.language);
   if(genre){genres.set(genre,(genres.get(genre)||0)+seconds);genreKnown+=seconds}
   if(language){languages.set(language,(languages.get(language)||0)+seconds);languageKnown+=seconds}
   if(row.artist&&row.artist!=='Моя музыка')artists.set(row.artist,(artists.get(row.artist)||0)+seconds);
  }
 }
 const list=map=>[...map].map(([name,seconds])=>({name,seconds})).sort((a,b)=>b.seconds-a.seconds);
 return {total,music,genreKnown,languageKnown,genres:list(genres),languages:list(languages),artists:list(artists),sources:list(sources),days,hours,trackedFrom};
}
let portraitScan=null;const portraitScanned=new WeakSet();
function enrichReplayPortrait(){
 if(portraitScan||!metadata?.describe)return portraitScan||Promise.resolve(false);
 const heard=new Map();for(const bucket of Object.values(replayMonths))for(const [key,row] of Object.entries(bucket.items||{}))if(!row.radio)heard.set(key,(heard.get(key)||0)+(Number(row.seconds)||0));
 const targets=localTracks.filter(f=>heard.has('file:'+favoriteId(f))&&!portraitScanned.has(f)).sort((a,b)=>(heard.get('file:'+favoriteId(b))||0)-(heard.get('file:'+favoriteId(a))||0)).slice(0,24);
 if(!targets.length)return Promise.resolve(false);
 portraitScan=(async()=>{let changed=false;for(const file of targets){
  if(document.hidden)break;portraitScanned.add(file);
  try{const info=await describeTrack(file);if(!info)continue;const prior=trackDescriptions.get(file)||{};const {artwork,...details}=info;trackDescriptions.set(file,{...prior,...details});const key='file:'+favoriteId(file);
   for(const bucket of Object.values(replayMonths)){const row=bucket.items?.[key];if(!row)continue;if(info.genre){row.genre=info.genre;const source=portraitSource(info.genre);if(source)row.source=source;changed=true}if(info.language){row.language=info.language;changed=true}}
  }catch{}
 }if(changed){replayDirty=true;replaySave()}return changed})().finally(()=>{portraitScan=null});
 return portraitScan;
}
// Shared taste taxonomy: radio formats may contain more than one genre.
const tastePatterns=[
 ['russian rock',/русский рок|russian rock/i],['russian pop',/русский поп|russian pop/i],['rock',/rock|рок|metal|метал|punk|панк/i],
 ['pop',/\bpop\b|поп/i],['electronic',/electro|электрон|techno|техно|house|хаус|trance|транс|edm/i],
 ['dance',/dance|танцевальн|диско|disco/i],['jazz',/jazz|джаз/i],['classical',/classical|классическ|классика/i],
 ['hip hop',/hip.?hop|\brap\b|рэп|хип.?хоп/i],['indie',/indie|инди|альтернатив/i],
 ['russian chanson',/chanson|шансон/i],['country',/\bcountry\b|кантри/i],['blues',/blues|блюз/i],
 ['soul',/\bsoul\b|соул|r&b|rhythm and blues/i],['folk',/\bfolk\b|фолк/i]
];
function genreTasteTags(value){
 const v=String(value||'');if(!v||portraitSource(v))return [];
 const normalized=portraitGenre(v),text=v+' '+normalized;
 const hits=tastePatterns.filter(([,test])=>test.test(text)).map(([tag])=>tag);
 // Classical rock is rock, not classical music.
 return /classic(?:al)? rock|классическ[а-я]* рок/i.test(v)?hits.filter(t=>t!=='classical'):hits;
}
function sharedGenreTaste(afterMonth=''){
 const now=new Date(),current=now.getFullYear()*12+now.getMonth();
 const rows=new Map(),files=new Map(localTracks.map(file=>['file:'+favoriteId(file),file]));
 for(const [month,bucket] of Object.entries(replayMonths)){
  if(!/^\d{4}-\d{2}$/.test(month)||month<=afterMonth)continue;
  const [y,m]=month.split('-').map(Number),age=current-(y*12+m-1);if(age<0||age>2)continue;
  for(const [key,row] of Object.entries(bucket.items||{})){
   const seconds=Number(row?.seconds);if(!Number.isFinite(seconds)||seconds<=0)continue;
   const file=files.get(key),info=file?trackDescriptions.get(file):null;
   const tags=genreTasteTags(row.radio?row.genre:info?.genre||row.genre);if(!tags.length)continue;
   const weight=[1,.5,.25][age]/tags.length;
   for(const tag of tags){const item=rows.get(tag)||{tag,musicSeconds:0,radioSeconds:0};item[row.radio?'radioSeconds':'musicSeconds']+=seconds*weight;rows.set(tag,item)}
  }
 }
 return [...rows.values()].map(r=>({...r,score:r.musicSeconds+r.radioSeconds*.5})).filter(r=>r.score>=60).sort((a,b)=>b.score-a.score);
}
// Read-only summary of the same local statistics shown in My Musical World.
function discoveryTaste(){
 const months=Object.keys(replayMonths).filter(k=>/^\d{4}-\d{2}$/.test(k)).sort().slice(-3);
 const now=new Date(),current=now.getFullYear()*12+now.getMonth();
 const rows=[];
 for(const month of months){
  const [year,num]=month.split('-').map(Number),age=current-(year*12+num-1);
  if(age<0||age>2)continue;
  const artists=new Map();
  for(const item of Object.values(replayMonths[month]?.items||{})){
   if(!item||item.radio||!item.artist||item.artist==='Моя музыка')continue;
   const name=String(item.artist).trim().slice(0,100),seconds=Number(item.seconds);
   if(!name||!Number.isFinite(seconds)||seconds<=0)continue;
   const key=name.normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/\s+/g,' ').trim();
   const old=artists.get(key);artists.set(key,{name,key,seconds:(old?.seconds||0)+seconds,month,weight:[1,.5,.25][age]});
  }
  rows.push(...artists.values());
 }
 return rows.sort((a,b)=>b.seconds*b.weight-a.seconds*a.weight).slice(0,150);
}
function isFavorite(file){return !!file&&favorites.has(favoriteId(file))}
function updateFavorite(){
 const target=remoteDevice();if(target){if(favoriteButton){favoriteButton.disabled=!target.online||!target.state?.trackId||!!target.state?.radio;favoriteButton.setAttribute('aria-pressed',String(!!target.state?.favorite));}return;}
 if(!favoriteButton)return;
 const file=index>=0?tracks[index]:null;
 const liked=isFavorite(file);
 favoriteButton.disabled=!file||!!file.radio||catalogPreviewMeta.has(file);
 favoriteButton.setAttribute('aria-pressed',String(liked));
 favoriteButton.setAttribute('aria-label',!file?'Выберите трек для избранного':liked?'Убрать из избранного':'Добавить в избранное');
 favoriteButton.title=liked?'Убрать из избранного':'В избранное';
}
function setCurrentFavorite(wanted){
 if(remoteDevice())return remoteControl('favorite',wanted);
 const file=index>=0?tracks[index]:null;
 if(typeof wanted!=='boolean'||!file||file.radio||!localTracks.includes(file))return false;
 if(isFavorite(file)===wanted)return true;
 // Use the same storage-first transaction as the queue context menu.
 // Do not change the star or report success if persistence fails.
 if(!queueFileAction(file,'favorite')){
  sayviMessage('Не удалось сохранить избранное на этом устройстве.');
  return false;
 }
 return isFavorite(file)===wanted;
}
function toggleFavorite(){
 if(remoteDevice())return remoteControl('favorite',!remoteDevice().state?.favorite);
 const file=index>=0?tracks[index]:null;
 return !!file&&setCurrentFavorite(!isFavorite(file));
}
favoriteButton?.addEventListener('click',toggleFavorite);

// A dismissed remote stays hidden while the audio keeps playing.
// Only explicit playback or selection restores a dismissed remote; routes and AutoMix do not.
let miniDismissed=false,miniIdleHidden=false,miniIdleTimer=0;
const MINI_IDLE_MS=180000;
function syncMiniIdle(playing,eligible){
 if(playing){clearTimeout(miniIdleTimer);miniIdleTimer=0;miniIdleHidden=false;return;}
 if(!eligible||miniDismissed||miniIdleHidden){clearTimeout(miniIdleTimer);miniIdleTimer=0;return;}
 if(!miniIdleTimer)miniIdleTimer=setTimeout(()=>{miniIdleTimer=0;if(!audio.paused&&!audio.ended&&!audio.error)return;miniIdleHidden=true;syncResume()},MINI_IDLE_MS);
}
// A selected local file is not a playing session. Show the small remote only
// after the audio element has actually started playback at least once.
let hasPlayed=false;
// Home session begins on actual playback and ends only by explicit Stop.
let homeMusicSession=false;
// Discovery counts actual playback only after 30 uninterrupted seconds.
// This timer is independent of the approved mini-player and MediaSession.
let discoveryListenTimer=0,discoveryCountedVersion=-1;
function stopDiscoveryListen(){
 if(discoveryListenTimer){clearTimeout(discoveryListenTimer);discoveryListenTimer=0;}
}
function qualifyDiscoveryListen(){
 stopDiscoveryListen();
 if(!window.SEYVEO_DISCOVERY?.enabled?.()||index<0||audio.paused||isRadio()||isCatalogPreview())return;
 const selectedVersion=selectVersion;
 if(selectedVersion===discoveryCountedVersion)return;
 discoveryListenTimer=setTimeout(()=>{
  discoveryListenTimer=0;
  if(selectedVersion!==selectVersion||audio.paused||audio.ended||
   !window.SEYVEO_DISCOVERY?.enabled?.())return;
  const record=infoFor(tracks[index]);
  const performer=typeof record?.artist==='string'?record.artist.trim():'';
  if(!performer||performer==='Моя музыка')return;
  discoveryCountedVersion=selectedVersion;
  window.dispatchEvent(new CustomEvent('seyveo:music-qualified-listen',{
   detail:{artist:performer,title:record.title||safeName(tracks[index]),album:typeof record.album==='string'?record.album:''}
  }));
 },30000);
}
const fmt=time=>{
 if(!Number.isFinite(time)||time<0)return '0:00';
 const t=Math.floor(time);return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
};
const sayviMessage=message=>{status.textContent=message;status.hidden=!message;};
function updatePlay(){
 if(remoteDevice()){paintDevice();return;}
 const playing=!audio.paused&&!audio.ended&&!!audio.src;
 if(playing)hasPlayed=true;
 page.classList.toggle('sv-music-playing',playing);
 if('mediaSession' in navigator){
  try{navigator.mediaSession.playbackState=playing?'playing':'paused'}catch{}
 }
 player.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');
 player.setAttribute('aria-pressed',String(playing));
 $('sayviMusicPlayIcon')?.setAttribute('d',playing?'M8 5v14M16 5v14':'M8 5.5 18 12 8 18.5z');
 syncResume();
}
let radioAirState='',radioWanted=false,radioRetry=0,radioTimer=0,radioStable=0,radioEpoch=0;
function radioStopRecovery(){radioEpoch++;radioWanted=false;radioRetry=0;clearTimeout(radioTimer);clearTimeout(radioStable);radioTimer=radioStable=0}
function radioRecover(reason){
 if(!isRadio()||!radioWanted)return;
 if(radioRetry>=3){sayviMessage('Эфир недоступен. Нажмите Play для повторного подключения.');return}
 if(navigator.onLine===false)return;
 if(radioTimer){if(reason==='stall')return;clearTimeout(radioTimer);radioTimer=0}
 const version=selectVersion,station=tracks[index],epoch=radioEpoch;const delay=reason==='stall'?8500:Math.min(8000,1000*2**radioRetry);
 const valid=()=>radioWanted&&epoch===radioEpoch&&version===selectVersion&&tracks[index]===station&&isRadio();
 radioTimer=setTimeout(()=>{radioTimer=0;if(!valid())return;
  if(reason==='stall'&&(audio.paused||audio.readyState>=3))return;
  radioRetry++;soundLabCounts.radioRetries++;if(station.fallback&&!radioFallback)radioFallback=true;
  const source=radioFallback?station.fallback:station.stream;if(!source)return;
  sayviMessage('Восстанавливаю эфир…');audio.src=source;
  const retry=()=>{if(valid())radioRecover('error')};
  try{Promise.resolve(audio.play()).catch(retry)}catch{retry()}
 },delay);
}
for(const event of ['waiting','stalled'])audio.addEventListener(event,()=>{if(isRadio()&&!audio.paused)radioRecover('stall')});
audio.addEventListener('playing',()=>{if(!isRadio())return;clearTimeout(radioTimer);radioTimer=0;clearTimeout(radioStable);radioStable=setTimeout(()=>{radioRetry=0},30000)});
audio.addEventListener('pause',()=>{if(isRadio()&&audio.paused&&!audio.ended&&!audio.error)radioStopRecovery()});
window.addEventListener('online',()=>{if(isRadio()&&radioWanted&&(audio.error||audio.ended||!audio.paused&&audio.readyState<3))radioRecover('error')});
function updateRadioAir(event){
 const active=isRadio();
 if(!active){radioAirState='';page.classList.remove('sv-radio-on-air');return}
 if(event==='playing')radioAirState='live';
 else if(event==='waiting'||event==='stalled'||event==='loadstart'||event==='emptied'||event==='play')radioAirState='connecting';
 else if(event==='error')radioAirState='error';
 else if(event==='pause'||event==='ended')radioAirState='paused';
 const mode=audio.error?'error':audio.paused||audio.ended?'paused':radioAirState==='live'?'live':'connecting';
 page.classList.toggle('sv-radio-on-air',mode==='live');
 const label=$('svRadioAirLabel'),value=mode==='live'?'В эфире':mode==='connecting'?'Подключение…':mode==='error'?'Эфир недоступен':'Пауза';
 if(label&&label.textContent!==value)label.textContent=value;
}
for(const event of ['playing','waiting','stalled','loadstart','emptied','play','error','pause','ended'])audio.addEventListener(event,()=>updateRadioAir(event));
function syncResume(){
 if(remoteDevice()){paintDevice();return;}
 syncModes();persistQueueOrder();
 const loaded=tracks.length>0&&index>=0;
 if(loaded)previous.disabled=next.disabled=tracks.length<2&&chapterRows.length<2;
 // Empty-state visuals must never resemble a broken, disabled progress bar.
 page.classList.toggle('sv-music-empty',!loaded);
 const playing=loaded&&!audio.paused&&!audio.ended;
 const radioMode=loaded&&isRadio();page.classList.toggle('sv-music-radio-player',radioMode);
 previous.setAttribute('aria-label',radioMode?'Предыдущая станция':'Предыдущий трек');previous.title=previous.getAttribute('aria-label');
 next.setAttribute('aria-label',radioMode?'Следующая станция':'Следующий трек');next.title=next.getAttribute('aria-label');
 const radioName=$('svRadioPlayerName');if(radioName){const name=radioMode?tracks[index].name:'';if(radioName.textContent!==name)radioName.textContent=name;}
 const radioFreq=$('svRadioPlayerFrequency');if(radioFreq){const match=radioMode?String(tracks[index].quality||'').match(/^\s*(\d{2,3}(?:[.,]\d+)?)\s*FM\s*$/i):null;const value=match?match[1].replace(',','.') : '';radioFreq.textContent=value;radioFreq.hidden=!value;}
 updateRadioAir();
 // One actual audio element. The mini is a small remote, not a second player.
 if(mini){
  // Replay shares the approved floating Music Home remote during an active or paused session.
  const inline=miniOnMusicHome()||(location.hash==='#sayvi-music'&&page.dataset.musicView==='replay'&&!page.hidden&&!!miniHomeSlot&&loaded&&hasPlayed&&!audio.ended&&!miniDismissed);
  if(inline){if(mini.parentNode!==miniHomeSlot)miniHomeSlot.append(mini)}
  else if(miniOrigin.parentNode&&mini.parentNode!==miniOrigin.parentNode)miniOrigin.parentNode.insertBefore(mini,miniOrigin.nextSibling);
  mini.classList.toggle('sv-music-mini-inline',inline);
  syncMiniIdle(playing,loaded&&hasPlayed||inline);
  mini.hidden=true; // Legacy remote markup is retained only for shared state bindings.
  mini.classList.toggle('is-playing',playing);
  if(loaded){
   const file=tracks[index];
   const info=infoFor(file);
   renderMiniCover(file.radio?String(file.id||file.name):favoriteId(file),file.radio?file.artwork:trackThumbnails.get(file));
   if(miniTitle)miniTitle.textContent=chapterRows.length&&chapterIndex>=0?chapterLabel(chapterIndex):info.title||safeName(file);
   if(miniArtist)miniArtist.textContent=isRadio()&&radioFallback?(file.city||file.country):info.artist||'Моя музыка';
   if(miniOpen)miniOpen.setAttribute('aria-label','Открыть плеер: '+safeName(file));
   if(miniPlay){
    miniPlay.setAttribute('aria-label',playing?'Пауза':'Продолжить воспроизведение');
    miniPlay.setAttribute('aria-pressed',String(playing));
   }
   miniIcon?.setAttribute('d',playing?'M8 6v12M16 6v12':'M8 5.5 18 12 8 18.5z');
   const canSkip=tracks.length>1||chapterRows.length>1;
   if(miniNext)miniNext.disabled=!canSkip;
  }else if(inline){
   const last=window.SEYVEO_RADIO?.recent?.()[0];
   if(miniTitle)miniTitle.textContent=last?.title||'Моя музыка';
   if(miniArtist)miniArtist.textContent=last?.artist||'Выберите музыку или радио';
   if(miniOpen)miniOpen.setAttribute('aria-label',last?'Открыть плеер':'Выбрать музыку или радио');
   if(miniPlay){miniPlay.setAttribute('aria-label',last?'Включить '+last.title:'Выбрать музыку или радио');miniPlay.setAttribute('aria-pressed','false')}
   miniIcon?.setAttribute('d','M8 5.5 18 12 8 18.5z');
   if(miniNext)miniNext.disabled=true;
   renderMiniCover(last?String(last.id||last.title):null,last?.artwork);
  }
 }
 document.dispatchEvent(new CustomEvent('seyveo:music-state',{detail:{loaded,playing,hasPlayed}}));
}
let queuePicking=false;const queuePicked=new Set();
function syncQueueToggle(){
 const active=queueOpen&&collectionMode==='tracks'&&!collection.hidden&&!(remoteDevice()?remoteDevice().state?.radio:isRadio());
 const changed=page.classList.contains('sv-queue-inline')!==active;
 page.classList.toggle('sv-queue-inline',active);
 page.classList.toggle('sv-queue-picking',active&&queuePicking);
 $('svNowQueue')?.setAttribute('aria-pressed',String(active));
 $('svNowQueue')?.setAttribute('aria-expanded',String(active));
 if(collection)collection.setAttribute('aria-label',collectionMode==='favorites'?'Избранные песни':'Треки SEYVEO Music');
 if(favoritesToggle){
  favoritesToggle.setAttribute('aria-expanded',String(queueOpen&&collectionMode==='favorites'&&!collection.hidden));
  favoritesToggle.setAttribute('aria-label','Избранное · песен: '+favorites.size);
 }
 if(changed)document.dispatchEvent(new CustomEvent('seyveo:music-player-mode',{detail:{queue:active}}));
}
function hidePanels(){
 queuePicking=false;queuePicked.clear();queueOpen=false;
 trackContextClose?.();
 collection.hidden=true;
 if(collection.hasChildNodes())collection.replaceChildren();
 if(sourcesPanel)sourcesPanel.hidden=true;
 if(sourcesToggle)sourcesToggle.setAttribute('aria-expanded','false');
 syncQueueToggle();
}
function showCollection(mode){
 if(remoteDevice()){queueOpen=true;collectionMode=mode;queuePicking=false;collectionRender();return true;}
 if(mode==='tracks'&&!tracks.length){
  sayviMessage('Сначала выберите свои аудиофайлы.');
  importBtn.focus({preventScroll:true});
  return false;
 }
 if(mode==='tracks'&&!isRadio())window.SEYVEO_MUSIC_SMART?.closeKaraoke?.();
 if(sourcesPanel)sourcesPanel.hidden=true;
 sourcesToggle?.setAttribute('aria-expanded','false');
 queuePicking=false;queuePicked.clear();collectionMode=mode;
 queueOpen=true;
 collectionRender();
 collection.scrollTop=0;
 const list=collection.querySelector('.sv-collection-list');if(list)list.scrollTop=0;
 syncQueueToggle();
 (page.dataset.musicView==='player'&&page.classList.contains('sv-queue-inline')?minimize:collection.querySelector('.sv-music-panel-close'))?.focus({preventScroll:true});
 return true;
}
function showQueue(){if(isCatalogPreview()){sayviMessage('Тестовый трек не добавляется в обычную очередь.');return false}return showCollection('tracks')}
function toggleQueue(){
 if(queueOpen&&!collection.hidden&&collectionMode==='tracks'){
  hidePanels();
  return false;
 }
 return showQueue();
}
function toggleFavorites(){
 if(queueOpen&&!collection.hidden&&collectionMode==='favorites'){hidePanels();return false}
 return showCollection('favorites');
}
function toggleSources(force){
 if(!sourcesPanel)return;
 const show=typeof force==='boolean'?force:sourcesPanel.hidden;
 if(show)hidePanels();
 sourcesPanel.hidden=!show;
 sourcesToggle?.setAttribute('aria-expanded',String(show));
 if(show)sourcesClose?.focus({preventScroll:true});
 else sourcesToggle?.focus({preventScroll:true});
}

// Adaptive Mix v1: bounded, local two-deck crossfade. The primary element
// remains the source of truth for metadata, transport and Media Session.
let mix=null,mixAttempt=-1,mixPrep=null,nextPreload=null,preloadFailure=null;
const transitionTrace=[];
function traceAudio(event,deck=audio){try{transitionTrace.push({event,at:Math.round(performance.now()),position:Math.round((deck.currentTime||0)*1000)/1000,ready:deck.readyState,phase:mix?.phase||'idle',graph:!!mixBridge()?.active?.()});if(transitionTrace.length>64)transitionTrace.shift()}catch{}}
const soundLabCounts={mixStarted:0,mixCompleted:0,mixInterrupted:0,radioRetries:0,beatAligned:0,beatFallback:0,tailSkipped:0,tailSeconds:0,handoffWaits:0,handoffRetries:0,handoffTimeouts:0,handoffMaxMs:0,handoffMaxOffsetMs:0,overlapWaits:0};
let beatTimer=0,lastBeatMode='idle',lastBeatError=null,lastHarmony='idle',lastHarmonyWindow=null;
function cancelBeatTimer(){clearTimeout(beatTimer);beatTimer=0}
const mixMetaRequested=new WeakSet();
function releasePreload(){const p=nextPreload;nextPreload=null;if(!p)return;try{p.deck.pause();p.deck.removeAttribute('src');p.deck.load()}catch{}try{URL.revokeObjectURL(p.url)}catch{}}
function prepareNext(target){
 if(!target||document.hidden||mixBridge()?.active?.()||mixRemoteActive()||(preloadFailure?.file===target.file&&preloadFailure.version===selectVersion))return;
 if(nextPreload?.file===target.file&&nextPreload.version===selectVersion)return;
 releasePreload();let deck,source;
 try{deck=new Audio();deck.preload='auto';deck.volume=0;if(deck.volume!==0)return;source=URL.createObjectURL(target.file);const p={deck,url:source,file:target.file,version:selectVersion};nextPreload=p;deck.addEventListener('loadedmetadata',()=>{if(nextPreload===p)mixEngine()?.prepareProfile?.(p.file,deck.duration)},{once:true});deck.addEventListener('error',()=>{if(nextPreload===p){preloadFailure={file:p.file,version:p.version};releasePreload()}},{once:true});deck.src=source;deck.load()}catch{if(source)URL.revokeObjectURL(source);nextPreload=null;preloadFailure={file:target.file,version:selectVersion}}
}
function albumSequence(target){const a=trackDescriptions.get(tracks[index]),b=trackDescriptions.get(target?.file);return !shuffle&&!!a?.album&&a.album===b?.album&&!!a?.artist&&a.artist===b?.artist&&target.at===index+1}
function effectiveMixEnd(target,total){
 if(!target||albumSequence(target)||chapterRows.length>1||repeat==='one'||mixIsPure())return total;
 const tail=mixEngine()?.profileFor?.(tracks[index])?.tailSilence;
 if(!tail||!Number.isFinite(tail.end)||!Number.isFinite(tail.duration)||Math.abs(total-tail.duration)>.25||tail.seconds<.8||tail.seconds>12)return total;
 return Math.min(total,Math.max(20,total-tail.seconds));
}
function noteTailSkip(end,total){
 if(Number.isFinite(end)&&Number.isFinite(total)&&total-end>=.8){
  soundLabCounts.tailSkipped++;soundLabCounts.tailSeconds+=total-end;
 }
}
// Keep a real audible overlap even before tempo analysis is available.
function mixWindow(target){const engine=mixEngine(),a=engine?.profileFor?.(tracks[index]),b=engine?.profileFor?.(target.file);if(!a?.bpm||!b?.bpm||a.tempoConfidence<.45||b.tempoConfidence<.45)return 6;const planned=window.SEYVEO_AUDIO_ANALYSIS?.transition?.(a,b);return Number.isFinite(planned)?Math.max(5,Math.min(7,planned)):6}
const mixEngine=()=>window.SEYVEO_ADAPTIVE_SOUND;
const mixBridge=()=>window.SEYVEO_MOBILE_AUDIO;
function mixDeckLevel(m,v){if(m.graph){if(!mixBridge()?.deckGain?.(m.deck,v))throw Error("mix gain unavailable")}else m.deck.volume=v}
let mixLabelActive=false,mixSkipReason='';
// Pure Sound bypasses steady-state normalization, not the independent transition envelope.
const mixIsPure=()=>!!mixEngine()?.state?.()?.pure;
function mixLabel(on){const label=$('svNowMixing');if(label)label.hidden=!on;if(mixLabelActive===!!on)return;mixLabelActive=!!on;document.dispatchEvent(new CustomEvent('seyveo:mix-state',{detail:{active:mixLabelActive}}))}
function mixCancel(){
 cancelBeatTimer();const m=mix;mix=null;mixPrep=null;releasePreload();mixLabel(false);if(m?.handoffRate){try{audio.playbackRate=1}catch{}m.handoffRate=false}
 if(m){if(m.phase!=='starting'&&!m.labCompleted)soundLabCounts.mixInterrupted++;clearInterval(m.timer);clearTimeout(m.deadline);try{m.deck.pause();m.deck.removeAttribute('src');m.deck.load()}catch{}if(m.graph)mixBridge()?.releaseDeck?.(m.deck);try{if(m.url)URL.revokeObjectURL(m.url)}catch{}}
 mixEngine()?.endHandoff?.();mixEngine()?.setMixGain?.(1);
}
function mixTarget(){
 if(index<0||isRadio()||repeat==='one'||tracks.length<2||chapterRows.length>1)return null;
 if(shuffle){ensureShuffle();const file=shuffleOrder[shufflePosition+1];return file&&!file.radio?{file,at:tracks.indexOf(file),shuffleAt:shufflePosition+1}:null}
 const at=index+1< tracks.length?index+1:repeat==='all'?0:-1;
 return at>=0&&tracks[at]&&!tracks[at].radio?{file:tracks[at],at,shuffleAt:null}:null;
}
const mixRemoteActive=()=>audio.remote?.state==='connected'||audio.remote?.state==='connecting'||audio.webkitCurrentPlaybackTargetIsWireless===true;
function mixValid(m){
 const target=mixTarget();
 return m.version===selectVersion&&tracks[index]===m.from&&target?.file===m.file&&target.at===m.at&&target.shuffleAt===m.shuffleAt&&!mixRemoteActive()&&!document.hidden&&!page.classList.contains('sv-karaoke-active');
}
function mixTick(){
 const m=mix;if(!m||m.phase!=='overlap')return;
 if(audio.ended)return;
 if(!mixValid(m)||audio.paused||audio.seeking||m.deck.paused||m.deck.ended||audio.playbackRate!==1){mixCancel();return}
 // A transient data wait is not a user cancellation. Keep whichever deck
 // can play audible; don't abruptly return to a stalled outgoing source.
 if(m.deck.readyState<2||audio.readyState<2){
  if(!m.overlapWaitAt){m.overlapWaitAt=performance.now();soundLabCounts.overlapWaits++}
  const engine=mixEngine();
  try{
   if(m.deck.readyState>=3&&audio.readyState<2&&m.deck.currentTime>=.25){
    if(performance.now()-m.overlapWaitAt>=250){m.beatValid=false;mixFinish();return}
    mixDeckLevel(m,engine.mixLevel()*m.inGain);engine.setMixGain(0);
   }else if(audio.readyState>=2){mixDeckLevel(m,0);engine.setMixGain(1)}
  }catch{mixCancel();return}
  if(performance.now()-m.overlapWaitAt>1500)mixCancel();
  return;
 }
 m.overlapWaitAt=0;
 // Finish at the verified musical end rather than fading through empty PCM.
 if(m.end<audio.duration-.75&&audio.currentTime>=m.end&&m.deck.currentTime>=.25){mixFinish();return}
 const p=Math.min(1,Math.max(0,(audio.currentTime-m.start)/m.length));
 if(m.beatPlan&&m.beatValid){const error=window.SEYVEO_AUDIO_ANALYSIS?.beatError?.(m.beatPlan,audio.currentTime,m.deck.currentTime);if(Number.isFinite(error)){lastBeatError=error;m.beatMaxError=Math.max(m.beatMaxError,error);if(m.beatMaxError>.10){m.beatValid=false;lastBeatMode='fallback'}}}
 const engine=mixEngine(),blend=p*p*(3-2*p),out=Math.cos(blend*Math.PI/2),incoming=Math.sin(blend*Math.PI/2);
 // Equal-power transition, with a conservative combined gain ceiling.
 const peakBound=((Number.isFinite(m.outPeak)?m.outPeak:1)*out+(Number.isFinite(m.inPeak)?m.inPeak:1)*incoming)/10**((-1*Math.sin(p*Math.PI))/20);
 const scale=1/Math.max(1,m.outGain*out+m.inGain*incoming,peakBound);
 try{mixDeckLevel(m,engine.mixLevel()*m.inGain*incoming*scale);if(!engine.setMixGain(out*scale)){mixCancel();return}}catch{mixCancel()}
}
function mixMaybe(){
 if(isCatalogPreview())return;
 if(seekPreview!==null||mix||mixEngine()?.isPausing?.()||mixRemoteActive()||audio.paused||audio.seeking||document.hidden||audio.playbackRate!==1||page.classList.contains('sv-karaoke-active'))return;
 const total=audio.duration,remaining=total-audio.currentTime;
 if(remaining>12)mixAttempt=-1;
 if(remaining>60){cancelBeatTimer();mixPrep=null;releasePreload();return}
 if(!Number.isFinite(total)||total<20||total>=600)return;
 const e=mixEngine(),target=mixTarget();
 if(!target){mixSkipReason='Нет следующего трека / повтор одного / сборник / радио';mixPrep=null;releasePreload();return}
 const end=effectiveMixEnd(target,total),musicalRemaining=end-audio.currentTime;
 // If overlap could not start, use a ready local successor rather than
 // waiting through confirmed silence. No automatic skip of an unready track.
 if(autoMix&&end<total-.75&&musicalRemaining<=0&&nextPreload?.file===target.file&&nextPreload.version===selectVersion&&nextPreload.deck.readyState>=3){
  const before=selectVersion;
  if(navigateTrack(1,true)&&selectVersion!==before)noteTailSkip(end,total);
  return;
 }
 if(mixAttempt===selectVersion||remaining<1.6)return;
 if(remaining>9){prepareNext(target);if(mixBridge()?.active?.())e?.prepareProfile?.(target.file);else if(nextPreload?.file===target.file&&Number.isFinite(nextPreload.deck.duration))e?.prepareProfile?.(target.file,nextPreload.deck.duration);if(metadata?.describe&&!trackDescriptions.has(target.file)&&!mixMetaRequested.has(target.file)){mixMetaRequested.add(target.file);Promise.resolve(describeTrack(target.file)).then(info=>{if(info)trackDescriptions.set(target.file,info)}).catch(()=>{})}}
 if(!autoMix){mixSkipReason='Автомикс выключен';mixPrep=null;return}
 if(albumSequence(target)||!e?.setMixGain||!e?.mixLevel||!e.state?.().mixAvailable){mixSkipReason=albumSequence(target)?'Непрерывный альбом':'Аудиомаршрут не готов';mixPrep=null;return}
 if(remaining>9&&!e.isAnalysisBusy?.()&&mixBridge()?.ready?.()&&!mixBridge()?.isDecoding?.()&&mixBridge()?.prepareMixBuffer&&(mixPrep?.version!==selectVersion||mixPrep?.file!==target.file||!mixPrep.buffer&&!mixPrep.pending&&mixPrep.attempts<2&&performance.now()-mixPrep.at>1500)){
  const attempts=mixPrep?.version===selectVersion&&mixPrep?.file===target.file?mixPrep.attempts+1:1;
  const prep={version:selectVersion,file:target.file,buffer:null,pending:true,attempts,at:performance.now()};mixPrep=prep;
  mixBridge().prepareMixBuffer(target.file).then(buffer=>{if(mixPrep===prep){prep.buffer=buffer;prep.pending=false}}).catch(()=>{if(mixPrep===prep)prep.pending=false});
 }
 const windowLength=mixWindow(target),normalStart=end-windowLength,analysis=window.SEYVEO_AUDIO_ANALYSIS;
 if(musicalRemaining>windowLength+.65)return;
 // Opt in only with a warm local HTML audio deck and trustworthy grids.
 // No tempo or pitch changes to the audible overlap.
 const candidate=end===total&&!mixBridge()?.active?.()&&nextPreload?.file===target.file&&nextPreload.version===selectVersion&&nextPreload.deck.readyState>=3
  ?analysis?.beatPlan?.(e.profileFor?.(tracks[index]),e.profileFor?.(target.file),normalStart,windowLength):null;
 if(candidate&&audio.readyState>=3&&audio.currentTime<candidate.time-.015){
  if(!beatTimer){const version=selectVersion;beatTimer=setTimeout(()=>{beatTimer=0;if(version===selectVersion)mixMaybe()},Math.max(16,Math.min(250,(candidate.time-audio.currentTime)*1000-8)))}
  return;
 }
 if(!candidate&&musicalRemaining>windowLength)return;
 cancelBeatTimer();
 const beatPlan=candidate&&Math.abs(audio.currentTime-candidate.time)<=.075?candidate:null;
 // If detailed analysis is not ready, retain the actual outgoing gain and use a conservative ordinary crossfade.
 const measuredIn=e.gainFor?.(target.file),currentGain=e.state().gain;
 const inGain=Number.isFinite(measuredIn)?measuredIn:1,outGain=Number.isFinite(currentGain)?currentGain:1;
 if(!Number.isFinite(measuredIn)&&beatPlan)lastBeatMode='fallback';
 let deck,source;const graph=!!mixBridge()?.active?.();
 const prepared=graph&&mixPrep?.version===selectVersion&&mixPrep.file===target.file?mixPrep.buffer:null;
 // iOS may deny a second HTML media element's autoplay. Only use a decoded
 // buffer there; otherwise the primary element continues to the next song.
 if(graph&&mixBridge()?.ios&&!prepared){mixSkipReason='Следующий трек не декодирован для iOS';return}
 mixAttempt=selectVersion;mixPrep=null;
 try{deck=prepared?mixBridge().createBufferDeck(prepared):null;if(!deck&&!graph&&nextPreload?.file===target.file&&nextPreload.version===selectVersion){deck=nextPreload.deck;source=nextPreload.url;nextPreload=null}if(!deck){deck=graph?mixBridge().createDeck():new Audio();if(!deck){mixSkipReason='Не удалось создать вторую аудиодорожку';return}deck.preload='auto';if(!graph){deck.volume=0;if(deck.volume!==0)return}source=URL.createObjectURL(target.file);deck.src=source}}catch{if(graph&&deck)mixBridge()?.releaseDeck?.(deck);if(source)URL.revokeObjectURL(source);return}
 const m={...target,from:tracks[index],version:selectVersion,deck,graph,url:source,end,inGain,outGain,outPeak:e.peakFor?.(tracks[index])??null,inPeak:e.peakFor?.(target.file)??null,harmony:analysis?.harmony?.(e.profileFor?.(tracks[index]),e.profileFor?.(target.file))||'unknown',harmonyWindow:windowLength,beatPlan:Number.isFinite(measuredIn)?beatPlan:null,beatValid:false,beatMaxError:0,phase:'starting',timer:0,deadline:0};
 mix=m;
 m.deadline=setTimeout(()=>{if(mix===m&&m.phase==='starting'){mixSkipReason='Не успела запуститься вторая дорожка';mixCancel()}},Math.min(4000,Math.max(1000,(musicalRemaining-.6)*1000)));
 for(const event of ['playing','waiting','stalled','seeking','seeked','ended','error'])deck.addEventListener(event,()=>{if(mix===m)traceAudio('mix:'+event,deck)});
 deck.addEventListener('error',()=>{if(mix===m)mixCancel()});
 try{const sink=!graph?audio.sinkId:'';const ready=sink&&sink!=='default'?(typeof deck.setSinkId==='function'?deck.setSinkId(sink):Promise.reject(Error('output unavailable'))):Promise.resolve();Promise.resolve(ready).then(()=>{if(mix!==m||mixRemoteActive())throw Error('output changed');return deck.play()}).then(()=>{
  if(mix!==m)return;
  clearTimeout(m.deadline);
  const left=m.end-audio.currentTime;
  if(!mixValid(m)||audio.paused||audio.seeking||audio.duration-audio.currentTime<.5||deck.duration<12||!Number.isFinite(deck.duration)){mixCancel();return}
  mixSkipReason='';m.phase='overlap';soundLabCounts.mixStarted++;lastHarmony=m.harmony;lastHarmonyWindow=m.harmonyWindow;
  const error=analysis?.beatError?.(m.beatPlan,audio.currentTime,deck.currentTime);lastBeatError=Number.isFinite(error)?error:null;
  m.beatValid=!!m.beatPlan&&Number.isFinite(error)&&error<=.075;m.beatMaxError=m.beatValid?error:0;lastBeatMode=m.beatValid?'candidate':'fallback';
  m.start=audio.currentTime;m.length=Math.max(.35,left);mixLabel(true);
  m.timer=setInterval(mixTick,45);mixTick();
 }).catch(()=>{if(mix===m)mixCancel()})}catch{mixCancel()}
}
function mixFinish(){
 const m=mix;
 if(!m||m.phase!=='overlap'||!mixValid(m)||m.deck.paused||m.deck.ended||m.deck.currentTime<.25){mixCancel();return false}
 clearInterval(m.timer);m.timer=0;m.phase='handoff';
 // Hold the already audible incoming deck until primary playback is ready,
 // positioned and genuinely advancing. Never fade it on a stale playing event.
 try{mixDeckLevel(m,mixEngine().mixLevel()*m.inGain);mixEngine().beginHandoff?.();mixEngine().setMixGain(0)}catch{mixCancel();return false}
 if(m.shuffleAt!==null)shufflePosition=m.shuffleAt;
 const position=m.deck.currentTime,oldDuration=audio.duration,early=!audio.ended;
 if(!switchTrack(m.at,true,true,position,true)){mixCancel();return false}
 if(early&&m.end<oldDuration-.75&&position>=.25)noteTailSkip(m.end,oldDuration);
 m.version=selectVersion;m.alignAttempts=0;m.lastPrimary=null;m.advanceSince=null;m.handoffAt=performance.now();m.waitingPrimary=false;m.retried=false;m.lastAlignAt=0;
 m.timer=setInterval(mixHandoffTick,20);
 // Keep the already audible deck while the primary is being prepared.
 // A fixed 4 s cutoff could itself create silence on slower devices.
 m.deadline=setTimeout(()=>{if(mix===m){soundLabCounts.handoffTimeouts++;mixCancel()}},10000);
 return true;
}
function mixPrimaryPlaying(){
 // The playing event alone does not mean that a requested seek has completed.
 // The handoff poll verifies actual media time advancement.
}
function mixHandoffTick(){
 const m=mix;if(!m||!['handoff','settling'].includes(m.phase))return;
 if(m.version!==selectVersion||tracks[index]!==m.file||m.deck.ended||m.deck.paused||document.hidden){mixCancel();return}
 const engine=mixEngine();
 try{
  const clock=performance.now();
  const resetRate=()=>{if(m.handoffRate){audio.playbackRate=1;m.handoffRate=false}};
  const hold=()=>{m.phase='handoff';m.lastPrimary=null;m.advanceSince=null;resetRate();mixDeckLevel(m,engine.mixLevel()*m.inGain);engine.setMixGain(0)};
  if(audio.paused||audio.seeking||audio.readyState<3||positionPending!==null){
   if(!m.waitingPrimary){m.waitingPrimary=true;soundLabCounts.handoffWaits++}
   hold();
   // Retry a failed automatic play only once, never during a user's pause.
   if(audio.paused&&!m.retried&&!engine.isPausing?.()&&clock-m.handoffAt>1000&&!audio.error){
    m.retried=true;soundLabCounts.handoffRetries++;Promise.resolve(audio.play()).catch(()=>{});
   }
   return;
  }
  m.waitingPrimary=false;
  const now=audio.currentTime,other=m.deck.currentTime,offset=Math.abs(now-other);
  if(m.phase==='handoff'){
   // The incoming deck stays audible while the muted primary aligns. Do not mix delayed copies.
   if(offset>.14&&m.alignAttempts<2&&clock-m.lastAlignAt>350){
    hold();m.alignAttempts++;m.lastAlignAt=clock;soundLabCounts.handoffRetries++;
    audio.currentTime=Math.min(other+.045,Math.max(0,audio.duration-.05));return;
   }
   if(m.lastPrimary===null||now<m.lastPrimary){m.lastPrimary=now;m.advanceSince=null;return}
   if(now-m.lastPrimary<.10)return;
   if(offset>.035&&clock-m.handoffAt<3500){
    const rate=Math.max(.90,Math.min(1.10,1+(other-now)*.8));
    if(Math.abs(audio.playbackRate-rate)>.008){try{audio.playbackRate=rate;m.handoffRate=true}catch{}}
    return;
   }
   resetRate();
   // Keep complementary gains during the handoff; avoid a deliberate zero-volume gap.
   m.phase='settling';m.settleAt=clock;m.unaligned=offset>.05;m.settleMs=m.unaligned?45:85;
   soundLabCounts.handoffMaxOffsetMs=Math.max(soundLabCounts.handoffMaxOffsetMs,offset*1000);
  }
  const p=Math.min(1,Math.max(0,(clock-m.settleAt)/m.settleMs)),ease=p*p*(3-2*p);
  const primary=ease,backup=1-ease;
  mixDeckLevel(m,engine.mixLevel()*m.inGain*backup);
  if(!engine.setMixGain(primary)){mixCancel();return}
  if(p>=1){m.labCompleted=true;soundLabCounts.handoffMaxMs=Math.max(soundLabCounts.handoffMaxMs,clock-m.handoffAt);soundLabCounts.mixCompleted++;if(m.beatValid){soundLabCounts.beatAligned++;lastBeatMode='aligned'}else{soundLabCounts.beatFallback++;lastBeatMode='fallback'}mixCancel();}
 }catch{mixCancel()}
}

function updateTime(){
 const target=remoteDevice();if(target){const s=target.state||{},total=s.radio?0:Number(s.duration)||0,now=Number(s.position)||0,ratio=total?Math.min(1,now/total):0;elapsed.textContent=s.radio?'LIVE':fmt(now);duration.textContent=s.radio?'Эфир':total?'−'+fmt(total-now):'0:00';if(!seek.matches(':active')){seek.value=String(Math.round(ratio*1000));seek.style.setProperty('--music-progress',(ratio*100)+'%')}seek.disabled=!target.online||!total||!!s.radio;mini?.style.setProperty('--sv-mini-progress',(ratio*100)+'%');return;}
 const total=!isRadio()&&Number.isFinite(audio.duration)?audio.duration:0;
 const now=seekPreview!==null?seekPreview:Number.isFinite(audio.currentTime)?audio.currentTime:0;
 const left=isRadio()?'LIVE':fmt(now),right=isRadio()?'Эфир':total?'−'+fmt(Math.ceil(Math.max(0,total-now))):'0:00';
 const value=total>0?String(Math.round(now/total*1000)):'0',label=fmt(now)+' из '+fmt(total),progress=(total>0?Math.min(100,now/total*100):0).toFixed(2)+'%';
 if(elapsed.textContent!==left)elapsed.textContent=left;if(duration.textContent!==right)duration.textContent=right;
 if(seek.max!=='1000')seek.max='1000';if(seek.value!==value)seek.value=value;if(seek.disabled!==!total)seek.disabled=!total;
 if(seek.getAttribute('aria-valuetext')!==label)seek.setAttribute('aria-valuetext',label);
 if(seek.style.getPropertyValue('--music-progress')!==progress)seek.style.setProperty('--music-progress',progress);
 if(mini&&mini.style.getPropertyValue('--sv-mini-progress')!==progress)mini.style.setProperty('--sv-mini-progress',progress);
}
/* Data images are already permitted by the app's CSP; blob: images are not.
   Keep MP3 cover art local, capped, and do not expand the security policy. */
// Decode only the rows requested by the visible list, one at a time.
// The original file and its full-size player artwork remain untouched.
const trackPreviewJobs=new WeakMap();
let trackPreviewQueue=Promise.resolve();
function makeTrackThumbnail(blob){
 return new Promise(resolve=>{
  if(!blob||!['image/jpeg','image/png'].includes(blob.type)||blob.size>1800000){resolve(null);return}
  const reader=new FileReader();
  reader.onerror=reader.onabort=()=>resolve(null);
  reader.onload=()=>{
   const value=reader.result;
   if(typeof value!=='string'||!/^data:image\/(?:png|jpeg);base64,/i.test(value)){resolve(null);return}
   const probe=new Image();
   probe.onerror=()=>resolve(null);
   probe.onload=()=>{
    try{
     const side=Math.min(probe.naturalWidth,probe.naturalHeight);
     if(!side){resolve(null);return}
     const canvas=document.createElement('canvas');canvas.width=112;canvas.height=112;
     const ctx=canvas.getContext('2d');if(!ctx){resolve(null);return}
     ctx.drawImage(probe,(probe.naturalWidth-side)/2,(probe.naturalHeight-side)/2,side,side,0,0,112,112);
     resolve(canvas.toDataURL('image/jpeg',.84));
    }catch{resolve(null)}
   };
   probe.src=value;
  };
  try{reader.readAsDataURL(blob)}catch{resolve(null)}
 });
}
function prepareTrackPreview(trackIndex){
 const file=localTracks[Number(trackIndex)];
 if(!file||file.radio)return Promise.resolve(null);
 const result=()=>{const info=infoFor(file);return {title:info.title||safeName(file),artist:info.artist||'Моя музыка',artwork:trackThumbnails.get(file)||null}};
 if(trackThumbnails.has(file))return Promise.resolve(result());
 if(trackPreviewJobs.has(file))return trackPreviewJobs.get(file);
 if(!metadata?.describe)return Promise.resolve(result());
 const task=trackPreviewQueue.then(async()=>{
  if(trackThumbnails.has(file))return result();
  const info=trackDescriptions.get(file)?.artwork?trackDescriptions.get(file):await describeTrack(file);
  if(!info)return result();
  if(!trackDescriptions.has(file)){const {artwork,...details}=info;trackDescriptions.set(file,details)}
  if(info.artwork&&!trackThumbnails.has(file)){
   const thumb=await makeTrackThumbnail(info.artwork);
   if(thumb&&!trackThumbnails.has(file))trackThumbnails.set(file,thumb);
  }
  return result();
 }).catch(()=>result());
 trackPreviewJobs.set(file,task);
 trackPreviewQueue=task.then(()=>{},()=>{});
 return task;
}

// Two background layers crossfade the decoded artwork without changing audio.
const playerBackdropLayers=Array.from(page.querySelectorAll('.sv-now-backdrop > span'));
let playerBackdropIndex=-1;
function paintPlayerBackdrop(src){
 if(!src){for(const layer of playerBackdropLayers)layer.classList.remove('is-current');return}
 if(playerBackdropLayers.length!==2)return;
 const next=(playerBackdropIndex+1)%2;
 const layer=playerBackdropLayers[next];
 layer.style.backgroundImage='linear-gradient(180deg,rgba(8,15,24,.34),rgba(8,15,24,.64) 56%,rgba(8,15,24,.89)),url("'+src+'")';
 layer.classList.add('is-current');
 if(playerBackdropIndex>=0)playerBackdropLayers[playerBackdropIndex].classList.remove('is-current');
 playerBackdropIndex=next;
}
/* Only a quality-approved cover supplies its palette to the full player. */
function paintCoverPalette(probe){
 try{
  const c=document.createElement('canvas');c.width=12;c.height=12;
  const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return;
  ctx.drawImage(probe,0,0,12,12);
  const data=ctx.getImageData(0,0,12,12).data,sum=[0,0,0];let weight=0;
  for(let i=0;i<data.length;i+=4){
   const spread=Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2]);
   const w=(.3+spread/255)*data[i+3]/255;
   for(let k=0;k<3;k++)sum[k]+=data[i+k]*w;weight+=w;
  }
  if(!weight)return;
  const rgb=sum.map(v=>Math.round(v/weight));
  const top=rgb.map(v=>Math.round(13+v*.49)).join(',');
  const bottom=rgb.map(v=>Math.round(8+v*.20)).join(',');
  page.style.setProperty('--sv-cover-tint-top','rgb('+top+')');
  page.style.setProperty('--sv-cover-tint-bottom','rgb('+bottom+')');
  page.classList.add('sv-music-cover-palette');
 }catch{}
}
function clearArtwork(){
 paintPlayerBackdrop(null);
 page.classList.remove('sv-music-cover-palette');
 page.style.removeProperty('--sv-cover-tint-top');
 page.style.removeProperty('--sv-cover-tint-bottom');
 page.classList.remove('sv-music-player-has-art');page.style.removeProperty('--sv-music-player-art');
 stage?.classList.remove('has-artwork','is-checking-artwork');
 renderMiniCover(null,null);
 for(const surface of [artwork]){
  if(!surface)continue;
  surface.hidden=true;
  surface.style.removeProperty('background-image');
 }
}
/* Strict editorial cover gate: only sufficiently large, square, opaque
   images without obvious compression or blur are allowed on the expanded player. This is a
   conservative image heuristic, not a guarantee of original resolution. */
function coverDetail(pixels,w,h){
 const gray=new Float32Array(w*h);let sum=0,square=0,transparent=0;
 for(let i=0;i<gray.length;i++){
  const p=i*4,v=.2126*pixels[p]+.7152*pixels[p+1]+.0722*pixels[p+2];
  gray[i]=v;sum+=v;square+=v*v;if(pixels[p+3]<245)transparent++;
 }
 const n=gray.length,variance=square/n-(sum/n)**2;
 let edges=0,sharp=0,gradient=0,laplace=0,blocks=0,blockSum=0,otherSum=0,otherCount=0;
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
  const i=y*w+x,v=gray[i],dx=Math.abs(v-gray[i-1]),dy=Math.abs(v-gray[i-w]);
  const g=dx+dy,l=Math.abs(4*v-gray[i-1]-gray[i+1]-gray[i-w]-gray[i+w]);
  gradient+=g;laplace+=l;if(g>=12){edges++;if(l>=10)sharp++}
  if(x%8===0){blockSum+=dx;blocks++}else{otherSum+=dx;otherCount++}
  if(y%8===0){blockSum+=dy;blocks++}else{otherSum+=dy;otherCount++}
 }
 const count=(w-2)*(h-2),blockRatio=(blockSum/Math.max(1,blocks))/Math.max(.5,otherSum/Math.max(1,otherCount));
 // Sparse artwork, typography and smooth artistic gradients are valid.
 // Detail alone is not evidence of poor resolution. Reject obvious
 // compression grids or diffuse edges only when the image has enough
 // structure to support that inference.
 if(transparent/n>.005)return false;
 const edgeDensity=edges/count,meanGradient=gradient/count;
 const sharpRatio=sharp/Math.max(1,edges),curvature=laplace/Math.max(1,gradient);
 const obviousBlocking=meanGradient>=2&&blockRatio>=4.2;
 const obviousBlur=edgeDensity>=.018&&sharpRatio<.16&&curvature<.18;
 return !obviousBlocking&&!obviousBlur;
}
function qualifiesFullCover(probe,file){
 const w=probe.naturalWidth,h=probe.naturalHeight;
 if(!file||file.radio||Math.min(w,h)<900||w/h<.9||w/h>1.1||w*h>16000000)return false;
 try{
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=320;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return false;
  const side=Math.min(w,h);
  ctx.drawImage(probe,(w-side)/2,(h-side)/2,side,side,0,0,320,320);
  return coverDetail(ctx.getImageData(0,0,320,320).data,320,320);
 }catch{return false}
}
function showArtwork(){
 if(remoteDevice()||!coverDataURL)return;
 const candidate=coverDataURL,version=selectVersion,file=tracks[index];
 // Never show a candidate at full size until its decoded pixels pass.
 const probe=new Image();
 probe.onload=()=>{
  if(remoteDevice()||coverDataURL!==candidate||version!==selectVersion||tracks[index]!==file)return;
  if(file&&!file.radio&&!trackThumbnails.has(file)){
   try{
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=160;
    const ctx=canvas.getContext('2d');const side=Math.min(probe.naturalWidth,probe.naturalHeight);
    if(ctx&&side>0){ctx.drawImage(probe,(probe.naturalWidth-side)/2,(probe.naturalHeight-side)/2,side,side,0,0,160,160);trackThumbnails.set(file,canvas.toDataURL('image/jpeg',.84));}
   }catch{}
  }
  // Thumbnail is independent of the full cover and remains available
  // even when the candidate fails the editorial quality gate.
  renderMiniCover(file?.radio?String(file.id||file.name):favoriteId(file),trackThumbnails.get(file)||candidate);
  const approved=qualifiesFullCover(probe,file);
  if(approved){
   paintCoverPalette(probe);
   page.style.setProperty('--sv-music-player-art','url("'+candidate+'")');page.classList.add('sv-music-player-has-art');
   paintPlayerBackdrop(candidate);
   if(artwork){artwork.style.backgroundImage='url("'+candidate+'")';artwork.hidden=false;stage?.classList.add('has-artwork')}
  }else{
   // Keep the animated rings and ambient palette; no blurred rejected cover.
   page.classList.remove('sv-music-player-has-art');page.style.removeProperty('--sv-music-player-art');
   stage?.classList.remove('has-artwork');
   if(artwork){artwork.hidden=true;artwork.style.removeProperty('background-image')}
   paintPlayerBackdrop(null);
   coverDataURL=null;
  }
  stage?.classList.remove('is-checking-artwork');
  mediaSession();syncResume();
 };
 probe.onerror=()=>{if(version===selectVersion&&coverDataURL===candidate){coverDataURL=null;stage?.classList.remove('is-checking-artwork');mediaSession()}};
 probe.src=candidate;
}
function loadArtwork(blob,version,file){
 if(!blob||!['image/jpeg','image/png'].includes(blob.type)||blob.size>1800000){
  stage?.classList.remove('is-checking-artwork');return;
 }
 const reader=new FileReader();
 coverReader=reader;
 reader.onload=()=>{
  if(coverReader!==reader||version!==selectVersion||tracks[index]!==file)return;
  coverReader=null;
  const value=reader.result;
  if(typeof value!=='string'||!/^data:image\/(?:png|jpeg);base64,/i.test(value)){
   stage?.classList.remove('is-checking-artwork');return;
  }
  coverDataURL=value;
  showArtwork();
 };
 reader.onerror=()=>{
  if(coverReader!==reader)return;
  coverReader=null;stage?.classList.remove('is-checking-artwork');
 };
 try{reader.readAsDataURL(blob)}
 catch{if(coverReader===reader)coverReader=null;stage?.classList.remove('is-checking-artwork')}
}
function safeRelease(){
 if(coverReader){
  try{if(coverReader.readyState===FileReader.LOADING)coverReader.abort()}catch{}
  coverReader=null;
 }
 clearArtwork();
 if(url){try{URL.revokeObjectURL(url)}catch{}url=null}
 coverDataURL=null;
}
function mediaSession(){
 if(remoteDevice()){deviceMediaSession();return;}
 if(!('mediaSession' in navigator))return;
 try{
  if(typeof MediaMetadata==='function'&&index>=0){
   const info=infoFor(tracks[index]);
   navigator.mediaSession.metadata=new MediaMetadata({
    title:chapterRows.length&&chapterIndex>=0?chapterLabel(chapterIndex):info.title,
    artist:info.artist||'Моя музыка · SEYVEO',
    album:info.album||'SEYVEO SOUND',
    // Only the real embedded cover (CSP-approved data URL) is used by MediaSession.
    artwork:page.classList.contains('sv-music-player-has-art')&&coverDataURL&&info.artwork?[{src:coverDataURL,type:info.artwork.type||'image/jpeg',sizes:''}]:[]
   });
  }
 }catch{}
 const bind=(action,handler)=>{try{navigator.mediaSession.setActionHandler(action,handler)}catch{}};
 bind('play',()=>{
  if(!tracks.length)return;
  // A system Play command is not a toggle. It must resume even if the
  // media element reports playing while its audio context is interrupted.
  const engine=window.SEYVEO_ADAPTIVE_SOUND,bridge=window.SEYVEO_MOBILE_AUDIO;
  if(isRadio())radioWanted=true;
  const start=bridge?.ios&&!isRadio()&&(document.hidden||!bridge.ready?.())
   ?()=>bridge.systemPlay():()=>smoothPlay();
  try{Promise.resolve(start()).then(()=>updatePlay(),()=>{updatePlay();sayviMessage('Нажмите Play для продолжения.')})}catch{updatePlay()}
 });
 bind('pause',smoothPause);
 bind('previoustrack',()=>navigateTrack(-1));
 bind('nexttrack',()=>navigateTrack(1));
 bind('seekto',details=>{
  mixCancel();if(!isRadio()&&Number.isFinite(details.seekTime))audio.currentTime=Math.min(Math.max(0,details.seekTime),audio.duration||0);
 });
}
// Match the existing Music library fallback art, including its stable palette.
const collectionCoverPalettes=[['#77969B','#315759'],['#8299B8','#354D73'],['#A091B3','#55446F'],['#BA9A81','#74513D'],['#819D8E','#3C6555'],['#B18F9E','#754C61'],['#8D9FAE','#465A71'],['#A9A17D','#6D633F']];
function collectionFallbackArt(tile,key){
 let hash=2166136261;
 for(const char of String(key||'music'))hash=Math.imul(hash^char.charCodeAt(0),16777619);
 const [light,deep]=collectionCoverPalettes[(hash>>>0)%collectionCoverPalettes.length];
 tile.classList.add('sv-track-fallback');
 tile.style.setProperty('--sv-track-light',light);tile.style.setProperty('--sv-track-deep',deep);
 tile.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.2V5.6l11-2.3v11.6M9 9l11-2.3"/><ellipse cx="5.9" cy="17.6" rx="3.1" ry="2.35" transform="rotate(-12 5.9 17.6)"/><ellipse cx="16.9" cy="15.3" rx="3.1" ry="2.35" transform="rotate(-12 16.9 15.3)"/></svg>';
}
function collectionRealArt(tile,src){
 tile.classList.remove('sv-track-fallback');tile.classList.add('sv-track-cover');
 tile.replaceChildren();tile.style.backgroundImage='url("'+src+'")';
}
// Reuse exactly the library's note, rings and stable per-track palette.
let miniCoverKey=null,miniCoverSource=null;
function renderMiniCover(key,src){
 if(!miniArtwork||!mini)return;
 key=key||null;src=src||null;
 if(key===miniCoverKey&&src===miniCoverSource&&miniArtwork.hidden===!(key||src))return;
 miniCoverKey=key;miniCoverSource=src;
 miniArtwork.classList.remove('sv-track-fallback','sv-track-cover');
 miniArtwork.replaceChildren();
 miniArtwork.style.removeProperty('background-image');
 miniArtwork.style.removeProperty('--sv-track-light');
 miniArtwork.style.removeProperty('--sv-track-deep');
 if(src)collectionRealArt(miniArtwork,src);
 else if(key)collectionFallbackArt(miniArtwork,key);
 miniArtwork.hidden=!(key||src);
 mini.classList.toggle('has-artwork',!!(key||src));
}
// One actual playback order, shared by Music and Sound Lab.
function queueOrder(){
 if(shuffle&&!isRadio()&&tracks.length){ensureShuffle();return shuffleOrder.slice()}
 return tracks.slice();
}
function persistQueueOrder(){
 const current=tracks[index];if(!current||current.radio||catalogPreviewMeta.has(current)||libraryLoading)return;
 try{const value=JSON.stringify({current:favoriteId(current),ids:queueOrder().map(f=>favoriteId(f))});if(value!==persistedQueueSignature){localStorage.setItem(QUEUE_KEY,value);persistedQueueSignature=value}}catch{}
}
function restoreQueueOrder(saved){
 if(!saved)return null;
 try{const data=JSON.parse(localStorage.getItem(QUEUE_KEY)||'null');if(!data||!Array.isArray(data.ids)||canonicalTrackId(data.current)!==canonicalTrackId(saved.id))return null;
 const byId=new Map(localTracks.map(f=>[favoriteId(f),f])),order=[...new Set(data.ids.filter(id=>typeof id==='string').map(canonicalTrackId))].map(id=>byId.get(id)).filter(Boolean),at=order.findIndex(f=>favoriteId(f)===canonicalTrackId(saved.id));return at>=0?{order,at}:null}catch{return null}
}
function queueSelect(file,autoplay=true){
 if(!file||isRadio())return false;const at=tracks.indexOf(file);if(at<0)return false;
 if(autoplay){miniDismissed=false;syncResume()}
 if(file===tracks[index]){if(autoplay&&audio.paused)smoothPlay()?.catch?.(()=>{});return true}
 if(shuffle){ensureShuffle();shufflePosition=shuffleOrder.indexOf(file)}
 return switchTrack(at,autoplay,true);
}
function applyQueueOrder(order){
 const current=tracks[index];if(!current||!order.includes(current)||isRadio())return false;
 mixCancel();tracks=order.slice();index=tracks.indexOf(current);
 shuffleOrder=tracks.slice();shufflePosition=index;
 previous.disabled=next.disabled=tracks.length<2;
 collectionRender();syncModes();syncResume();return true;
}
function editQueue(from,to,remove=false){
 if(isRadio())return false;
 const order=queueOrder(),at=order.indexOf(tracks[index]);
 if(at<0||from<=at||from>=order.length||(!remove&&(to<=at||to>=order.length||from===to)))return false;
 const file=order.splice(from,1)[0];if(!remove)order.splice(to,0,file);
 return applyQueueOrder(order);
}
function queueSnapshot(){
 if(isCatalogPreview()||isRadio())return null;
 const current=tracks[index],order=queueOrder(),at=order.indexOf(current);
 if(!current||at<0)return null;
 const describe=file=>{const info=infoFor(file);return {id:favoriteId(file),title:info.title||safeName(file),artist:info.artist||'',album:info.album||''}};
 return {current:describe(current),upcoming:order.slice(at+1).map(describe),repeat,shuffle,autoplayNext};
}
function removeNextFromQueue(){
 if(isRadio())return false;
 const order=queueOrder(),at=order.indexOf(tracks[index]);
 return at>=0&&at+1<order.length&&editQueue(at+1,-1,true);
}
function queueFileAction(file,action){
 if(isCatalogPreview()&&action!=='favorite')return false;
 if(action==='favorite'){
  if(!file||file.radio||!localTracks.includes(file))return false;
  const key=favoriteId(file),set=new Set(favorites);
  if(set.has(key))set.delete(key);else set.add(key);
  try{localStorage.setItem(FAVORITES_KEY,JSON.stringify([...set].slice(-200)))}catch{return false}
  favorites=new Set([...set].slice(-200));updateFavorite();collectionRender();syncResume();return true;
 }
 const current=tracks[index],order=queueOrder(),at=order.indexOf(current);
 if(at<0||isRadio())return false;
 if(action==='clear')return applyQueueOrder(order.slice(0,at+1));
 if(!file||file===current||file.radio||!localTracks.includes(file))return false;
 const from=order.indexOf(file);
 if(action==='remove')return editQueue(from,-1,true);
 if(action!=='next'&&action!=='last')return false;
 if((action==='next'&&from===at+1)||(action==='last'&&from===order.length-1))return true;
 if(from>=0)order.splice(from,1);
 order.splice(action==='next'?order.indexOf(current)+1:order.length,0,file);
 return applyQueueOrder(order);
}
function queueCollection(ids,action){
 if(isCatalogPreview())return false;
 if(!Array.isArray(ids)||!['next','last'].includes(action)||isRadio())return false;
 const current=tracks[index],order=queueOrder(),at=order.indexOf(current);
 if(at<0||!current)return false;
 const byId=new Map(localTracks.map(file=>[favoriteId(file),file]));
 const chosen=[...new Set(ids.map(canonicalTrackId))].map(id=>byId.get(id)).filter(file=>file&&file!==current);
 if(!chosen.length)return false;
 const selected=new Set(chosen),rest=order.filter(file=>!selected.has(file));
 rest.splice(action==='next'?rest.indexOf(current)+1:rest.length,0,...chosen);
 return applyQueueOrder(rest);
}
function toggleAutoplayNext(){if(isRadio())return false;autoplayNext=!autoplayNext;persistModes();collectionRender();syncResume();return autoplayNext}
function continueLocalQueue(){
 const current=tracks[index];if(!current||current.radio)return false;
 const info=infoFor(current),artist=String(info.artist||'').trim().toLowerCase(),tags=genreTasteTags(info.genre);
 const candidates=localTracks.filter(f=>f!==current);
 if(!candidates.length)return false;
 const notRecent=candidates.filter(f=>!recentFiles.includes(f)),pool=notRecent.length?notRecent:candidates;
 const score=f=>{const x=infoFor(f);return (artist&&String(x.artist||'').trim().toLowerCase()===artist?4:0)+genreTasteTags(x.genre).filter(t=>tags.includes(t)).length*2};
 const chosen=pool.slice().sort((a,b)=>score(b)-score(a)||(recentPlayedAt.get(a)||0)-(recentPlayedAt.get(b)||0))[0];
 tracks=[current,chosen];index=0;shuffleOrder=tracks.slice();shufflePosition=0;
 if(shuffle)shufflePosition=1;
 return switchTrack(1,true,true);
}
function queueHeading(list,label,actionLabel,action){
 const line=document.createElement('div');line.className='sv-queue-section-head';line.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 4px 2px;min-height:32px;flex-shrink:0';
 const title=document.createElement('strong');title.textContent=label;title.style.cssText='font-size:13px;font-weight:600;letter-spacing:-.01em;color:inherit';line.append(title);
 if(action){const b=document.createElement('button');b.type='button';b.className='sv-queue-section-action';b.textContent=actionLabel;b.style.cssText='border:0!important;background:transparent!important;box-shadow:none!important;color:var(--sv-queue-link,#216d68)!important;font-size:12px;min-height:36px;padding:3px 8px;border-radius:12px';b.addEventListener('click',action);line.append(b)}
 list.append(line);return line;
}
function queueAutoplayButton(){
 const b=document.createElement('button');b.type='button';b.className='sv-queue-mode';b.setAttribute('aria-pressed',String(autoplayNext));b.setAttribute('aria-label','Автовоспроизведение из медиатеки');b.title='Автовоспроизведение из медиатеки';b.disabled=isRadio();
 b.classList.add('sv-queue-autoplay');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12c-2.2-3-3.8-4.1-5.8-4.1a4.1 4.1 0 1 0 0 8.2c2 0 3.6-1.1 5.8-4.1s3.8-4.1 5.8-4.1a4.1 4.1 0 1 1 0 8.2c-2 0-3.6-1.1-5.8-4.1Z"/></svg><span>Авто</span>';b.addEventListener('click',toggleAutoplayNext);return b;
}

function openTrackContext(file,anchor,extras=[],mount=null){
 if(!file||file.radio||!anchor?.isConnected)return false;
 trackContextClose?.();
 const info=infoFor(file),order=queueOrder(),at=order.indexOf(tracks[index]),position=order.indexOf(file),liked=isFavorite(file);
 const glyphs={pin:'<path d="M8 3h8l-1 6 4 4v2H5v-2l4-4-1-6ZM12 15v6"/>',unpin:'<path d="M8 3h8l-1 6 4 4v2h-4M5 13l4-4-1-6M5 13v2h7v6M3 3l18 18"/>',less:'<path d="M7 13v-9H4v9h3Zm0 0 5 7c1 1 3 0 2-2l-1-4h5a2 2 0 0 0 2-2l-1-6a2 2 0 0 0-2-2H7"/>',unqueue:'<path d="M4 6h16M4 12h10M4 18h10M16 15h5"/>',download:'<circle cx="12" cy="12" r="9" fill="currentColor" stroke="none"/><path d="M12 7v9m-3.5-3.5L12 16l3.5-3.5" stroke="var(--sv-track-popover-icon-cut,#f4f6f6)" stroke-width="1.7"/>',share:'<path d="M12 15V3m-4 4 4-4 4 4M7 10H4v10h16V10h-3"/>',playlist:'<path d="M3 6h13M3 12h10M3 18h8m7-8v8m-4-4h8"/>',back:'<path d="m14 5-7 7 7 7"/>',favorite:'<path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z"/>',next:'<path d="M8 5h13M8 10h13M8 15h13M8 20h13"/><path d="m3 3 3.5 2L3 7z" fill="currentColor" stroke="none"/>',last:'<path d="M8 4h13M8 9h13M8 14h13M8 19h13"/><path d="m3 17 3.5 2L3 21z" fill="currentColor" stroke="none"/>',remove:'<path d="M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6"/>'};
 const menu=document.createElement('div');menu.className='sv-track-popover'+(mount?' sv-track-popover-embedded':'');menu.setAttribute('role','group');menu.setAttribute('aria-label','Действия: '+(info.title||file.name||'Без названия'));
 const head=document.createElement('div');head.className='sv-track-popover-title';
 const title=document.createElement('strong');title.textContent=info.title||file.name||'Без названия';
 const artist=document.createElement('small');artist.textContent=info.artist||'Моя музыка';head.append(title,artist);
 let closed=false;
 const vp=window.visualViewport;
 function dismiss(restore=false){if(closed)return;closed=true;menu.remove();if(mount){document.getElementById('svNowMenuClose')?.click();return;}document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',key,true);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize);vp?.removeEventListener('resize',resize);vp?.removeEventListener('scroll',resize);observer.disconnect();if(trackContextClose===dismiss)trackContextClose=null;if(restore&&anchor.isConnected)anchor.focus?.({preventScroll:true})}
 function outside(e){if(!menu.contains(e.target))dismiss()}
 function key(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss(true)}}
 function scroll(e){if(!menu.contains(e.target))dismiss()}
 function resize(){dismiss()}
 const observer=new MutationObserver(()=>{if(!anchor.isConnected||!anchor.getClientRects().length)dismiss()});
 const add=(key,label,action,danger=false,quick=false,keep=false)=>{const b=document.createElement('button');b.type='button';b.className='sv-track-popover-action'+(danger?' is-danger':'')+(quick?' is-quick':'');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.innerHTML=glyphs[key]||glyphs.remove;const t=document.createElement('span');t.textContent=label;b.append(svg,t);b.addEventListener('click',()=>{if(!keep)dismiss(true);action()});menu.append(b);return b};
 const quick=document.createElement('div');quick.className='sv-track-popover-quick';
 const fav=add('favorite','Избранное',()=>queueFileAction(file,'favorite'),false,true);fav.setAttribute('aria-pressed',String(liked));fav.setAttribute('aria-label',liked?'Убрать из избранного':'Добавить в избранное');
 if(file instanceof Blob){const download=add('download','Скачать',()=>{const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=file.name||'track';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)},false,true);quick.append(download)}
 quick.append(fav);
 if(typeof navigator.share==='function'){const share=add('share','Поделиться',()=>{const text=[info.title||file.name,info.artist].filter(Boolean).join(' — ');const data={title:info.title||file.name||'Музыка',text};try{if(file instanceof File&&navigator.canShare?.({files:[file]}))data.files=[file];navigator.share(data).catch(e=>{if(e?.name!=='AbortError')sayviMessage('Не удалось поделиться песней.')})}catch{sayviMessage('Не удалось поделиться песней.')}},false,true);quick.append(share)}
 menu.append(quick);
 const dock=window.SEYVEO_MUSIC_DOCK;
 if(dock?.addTrackToPlaylist)add('playlist','Добавить в плейлист',()=>{
  menu.replaceChildren(head);
  const caption=document.createElement('div');caption.className='sv-track-popover-section';caption.textContent='Выберите плейлист';menu.append(caption);
  for(const p of dock.browsePlaylists()){const b=add('playlist',p.name,()=>{if(!dock.addTrackToPlaylist(favoriteId(file),p.id))sayviMessage('Не удалось сохранить плейлист.')});if(p.ids.includes(favoriteId(file))){b.disabled=true;b.setAttribute('aria-label',p.name+' — уже добавлено')}}
  add('playlist','Новый плейлист',()=>{const name=window.prompt('Название плейлиста');if(name?.trim()&&!dock.addTrackToPlaylist(favoriteId(file),null,name))sayviMessage('Не удалось создать плейлист.')});
  add('back','Назад',()=>openTrackContext(file,anchor,extras,mount),false,false,!!mount);
  place();
 },false,false,true);
 const canQueue=at>=0&&!isRadio()&&file!==tracks[index];
 if(canQueue){
  const remaining=order.slice(at+1).filter(f=>f!==file),tail=remaining[remaining.length-1];
  // Only offer a move if it would change the actual upcoming order.
  // With no other upcoming song, “next” and “after queue” are equivalent.
  const canPlayNext=position!==at+1,canPlayLast=position!==order.length-1&&!!tail;
  if(canPlayNext){
   const nextAction=add('next','Играть следующим',()=>{if(!queueFileAction(file,'next'))sayviMessage('Не удалось изменить очередь.')});
   nextAction.classList.add('sv-track-queue-start');
  }
  if(canPlayLast){
   const afterAction=add('last','Играть после очереди',()=>{if(!queueFileAction(file,'last'))sayviMessage('Не удалось изменить очередь.')});
   if(!canPlayNext)afterAction.classList.add('sv-track-queue-start');
   const label=afterAction.querySelector('span'),sub=document.createElement('small');
   sub.textContent=infoFor(tail).title||tail.name||'Последний трек';label.append(sub);
  }
 }
 if(position>at&&at>=0&&!isRadio()&&!anchor.closest?.('#sayviMusicCollection:is([data-vq="page"],[data-vqi="inline"])'))add('unqueue','Убрать из очереди',()=>queueFileAction(file,'remove'));
 if(dock?.recommendLessTrack){const less=add('less','Рекомендовать реже',()=>{if(dock.recommendLessTrack(favoriteId(file)))sayviMessage('Учту это в подборке «Ваше направление».');else sayviMessage('Не удалось сохранить предпочтение.')});less.classList.add('sv-track-queue-start')}
 for(const pin of dock?.trackPinActions?.(favoriteId(file))||[])add(pin.key,pin.label,pin.run);
 for(const extra of extras)add(extra.key,extra.label,extra.action,extra.danger);
 if(mount){mount.replaceChildren(menu);return true;}
 document.body.append(menu);trackContextClose=dismiss;
 function place(){if(mount)return;const rect=anchor.getBoundingClientRect(),vw=vp?.width||window.innerWidth,vh=vp?.height||window.innerHeight,vx=vp?.offsetLeft||0,vy=vp?.offsetTop||0;
 menu.style.maxHeight=Math.max(80,vh-24)+'px';const w=menu.offsetWidth,h=menu.offsetHeight;
 menu.style.left=Math.round(Math.max(vx+12,Math.min(rect.right-w,vx+vw-w-12)))+'px';
 const below=rect.bottom+6,above=rect.top-h-6;menu.style.top=Math.round(Math.max(vy+12,Math.min(below+h<=vy+vh-12?below:above,vy+vh-h-12)))+'px';}
 place();
 document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',key,true);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);vp?.addEventListener('resize',resize);vp?.addEventListener('scroll',resize);
 observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','data-music-view']});
 return true;
}
function renderCurrentMenu(mount,anchor){if(remoteDevice()){mount?.replaceChildren();return false;}const file=tracks[index];if(!mount||!anchor)return false;mount.replaceChildren();if(!file||file.radio||!localTracks.includes(file))return false;const dock=window.SEYVEO_MUSIC_DOCK;const extras=dock?.removeLibrary?[{key:'remove',label:'Удалить из медиатеки',danger:true,action:()=>{if(window.confirm('Удалить «'+(infoFor(file).title||file.name)+'» из медиатеки SEYVEO? Исходный файл останется на устройстве.'))void dock.removeLibrary([favoriteId(file)])}}]:[];return openTrackContext(file,anchor,extras,mount)}
function openTrackContextById(id,anchor,extras=[]){if(remoteDevice())return false;const file=localTracks.find(f=>favoriteId(f)===canonicalTrackId(id));return openTrackContext(file,anchor,extras)}
function bindQueueContext(btn,file,anchor=btn,hold=true){
 if(!file||file.radio)return;
 let timer=0,origin=null,blocked=0,longHeld=false,releaseShield=null,pressId=null;
 function close(){clearTimeout(timer);timer=0;origin=null;pressId=null}
 function open(e){
  if(e?.target?.closest('.sv-queue-handle'))return false;
  e?.preventDefault();e?.stopPropagation();close();
  const shown=openTrackContext(file,btn);
  if(shown)blocked=Date.now()+650;
  return shown;
 }
 // A popup can appear beneath the pointer while it is still held.
 // Consume only that press's release-click, never the next intentional tap.
 function shieldReleaseClick(){
  releaseShield?.();
  let expiry=0;
  const cleanup=()=>{
   clearTimeout(expiry);document.removeEventListener('click',swallow,true);
   document.removeEventListener('pointerdown',cleanup,true);document.removeEventListener('keydown',cleanup,true);
   if(releaseShield===cleanup)releaseShield=null;
  };
  const swallow=e=>{if(e.detail===0)return;e.preventDefault();e.stopImmediatePropagation();cleanup()};
  releaseShield=cleanup;
  document.addEventListener('click',swallow,true);
  document.addEventListener('pointerdown',cleanup,true);
  document.addEventListener('keydown',cleanup,true);
  expiry=setTimeout(cleanup,30000);
 }
 btn.addEventListener('contextmenu',open);
 btn.addEventListener('keydown',e=>{
  if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))open(e);
  else if(e.key==='Enter'||e.key===' '){delete btn.dataset.queueContextHold;blocked=0;releaseShield?.()}
 });
 if(hold){
  btn.addEventListener('pointerdown',e=>{
   if(e.button!==0||e.isPrimary===false||e.target.closest('.sv-queue-handle'))return;
   close();releaseShield?.();delete btn.dataset.queueContextHold;blocked=0;longHeld=false;
   origin=[e.clientX,e.clientY];pressId=e.pointerId;
   // Mouse, touch and pen follow the same deliberate hold interaction.
   timer=setTimeout(()=>{
    longHeld=true;btn.dataset.queueContextHold='true';blocked=Date.now()+650;
    shieldReleaseClick();open();
   },520);
  });
  btn.addEventListener('pointermove',e=>{if(origin&&e.pointerId===pressId&&Math.hypot(e.clientX-origin[0],e.clientY-origin[1])>9)close()});
  for(const type of ['pointerup','pointercancel','pointerleave'])btn.addEventListener(type,()=>{
   if(longHeld)blocked=Date.now()+650;longHeld=false;close();
  });
  btn.addEventListener('click',e=>{if(btn.dataset.queueContextHold==='true'||Date.now()<blocked){e.preventDefault();e.stopImmediatePropagation()}},true);
 }
}
function removeFavoriteFromList(key){
 if(!favorites.has(key))return false;
 const remaining=[...favorites].filter(id=>id!==key);
 try{localStorage.setItem(FAVORITES_KEY,JSON.stringify(remaining.slice(-200)))}catch{sayviMessage('Не удалось сохранить избранное на этом устройстве.');return false}
 favorites.delete(key);updateFavorite();collectionRender();return true;
}
function bindQueueGesture(btn,handle,file,list,slide,remove,onRemove=null){
 const WIDTH=56;
 let gesture=null,blockedUntil=0,target=null;
 const locate=()=>queueOrder().indexOf(file);
 const open=()=>slide.classList.contains('sv-queue-open');
 const setOpen=value=>{slide.classList.toggle('sv-queue-open',value);remove.hidden=!value;remove.tabIndex=value?0:-1;};
 const closeOthers=()=>list.querySelectorAll('.sv-queue-slide.sv-queue-open').forEach(row=>{
  if(row!==slide){row.classList.remove('sv-queue-open');const action=row.querySelector('.sv-queue-swipe-delete');if(action){action.hidden=true;action.tabIndex=-1}}
 });
 function begin(x,y,drag,id){
  delete btn.dataset.queueContextHold;
  closeOthers();
  if(!drag&&remove.disabled)return;
  gesture={x,y,drag,id,swipe:false,vertical:false,startOpen:open()};
  if(drag)btn.classList.add('sv-queue-dragging');
 }
 function move(x,y,event){
  const g=gesture;if(!g||g.vertical)return;
  if(btn.dataset.queueContextHold==='true'){if(event.cancelable)event.preventDefault();return}
  const dx=x-g.x,dy=y-g.y;
  if(g.drag){
   if(event.cancelable)event.preventDefault();
   const root=list.getRootNode();const row=(root.elementFromPoint?.(x,y)||document.elementFromPoint(x,y))?.closest('[data-queue-index]');
   const from=locate(),to=Number(row?.dataset.queueIndex),at=queueOrder().indexOf(tracks[index]);
   const next=row&&list.contains(row)&&at>=0&&from>at&&to>at&&to!==from?row:null;
   if(next!==target){target?.classList.remove('sv-queue-target','sv-queue-target-before');target=next;}
   if(target){target.classList.add('sv-queue-target');target.classList.toggle('sv-queue-target-before',to<from);}
   const rect=list.getBoundingClientRect();
   if(y<rect.top+30)list.scrollTop-=10;else if(y>rect.bottom-30)list.scrollTop+=10;
   return;
  }
  if(!g.swipe){
   if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){g.vertical=true;return}
   if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy))return;
   if(dx>0&&!g.startOpen)return;
   g.swipe=true;slide.classList.add('sv-queue-sliding');remove.hidden=false;
  }
  if(event.cancelable)event.preventDefault();
  slide.style.setProperty('--sv-queue-offset',Math.max(-WIDTH,Math.min(0,(g.startOpen?-WIDTH:0)+dx))+'px');
 }
 function finish(x,y,cancel=false){
  const g=gesture;gesture=null;if(!g)return;
  const to=target?Number(target.dataset.queueIndex):-1;
  target?.classList.remove('sv-queue-target','sv-queue-target-before');target=null;
  btn.classList.remove('sv-queue-dragging');slide.classList.remove('sv-queue-sliding');slide.style.removeProperty('--sv-queue-offset');
  if(btn.dataset.queueContextHold==='true'){setOpen(false);return}
  const dx=x-g.x,dy=y-g.y;
  if(g.drag){blockedUntil=Date.now()+450;if(!cancel&&Math.abs(dy)>8&&to>=0)editQueue(locate(),to);return}
  if(g.swipe||(!cancel&&!g.vertical&&dx<-35&&Math.abs(dx)>Math.abs(dy)*1.25)){
   blockedUntil=Date.now()+450;
   setOpen(cancel?g.startOpen:((g.startOpen?-WIDTH:0)+dx)<-26);
  }else if(cancel)setOpen(g.startOpen);
 }
 // Dedicated row surface and non-passive horizontal touchmove, matching notebook swipe.
 slide.addEventListener('touchstart',e=>{
  if(!btn.contains(e.target)||e.touches.length!==1)return;
  const p=e.touches[0],drag=handle?.contains(e.target);begin(p.clientX,p.clientY,drag,p.identifier);
  if(drag&&e.cancelable)e.preventDefault();
 },{passive:false});
 slide.addEventListener('touchmove',e=>{
  if(!gesture||e.touches.length!==1)return;const p=e.touches[0];if(p.identifier===gesture.id)move(p.clientX,p.clientY,e);
 },{passive:false});
 slide.addEventListener('touchend',e=>{
  if(!gesture)return;const p=Array.from(e.changedTouches).find(t=>t.identifier===gesture.id);if(!p)return;
  if((gesture.drag||gesture.swipe)&&e.cancelable)e.preventDefault();finish(p.clientX,p.clientY);
 },{passive:false});
 slide.addEventListener('touchcancel',()=>{if(gesture)finish(gesture.x,gesture.y,true)},{passive:true});
 btn.addEventListener('pointerdown',e=>{
  if(e.pointerType==='touch'||e.button!==0)return;begin(e.clientX,e.clientY,handle?.contains(e.target),e.pointerId);
  if(gesture)try{btn.setPointerCapture(e.pointerId)}catch{}
 });
 btn.addEventListener('pointermove',e=>{if(gesture&&e.pointerType!=='touch'&&gesture.id===e.pointerId)move(e.clientX,e.clientY,e)});
 btn.addEventListener('pointerup',e=>{if(gesture&&e.pointerType!=='touch'&&gesture.id===e.pointerId)finish(e.clientX,e.clientY)});
 btn.addEventListener('pointercancel',e=>{if(gesture&&e.pointerType!=='touch')finish(gesture.x,gesture.y,true)});
 btn.addEventListener('click',e=>{
  if(Date.now()<blockedUntil||handle?.contains(e.target)||open()){e.preventDefault();e.stopImmediatePropagation();if(open()&&Date.now()>=blockedUntil&&!handle?.contains(e.target))setOpen(false)}
 },true);
 btn.addEventListener('keydown',e=>{
  if(handle&&e.altKey&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();const i=locate(),to=i+(e.key==='ArrowUp'?-1:1);if(editQueue(i,to))list.querySelector('[data-queue-index="'+to+'"]')?.focus({preventScroll:true})}
  else if(e.key==='Delete'&&onRemove){e.preventDefault();onRemove()}
  else if(e.key==='Delete'&&file!==tracks[index]){e.preventDefault();const i=locate();if(editQueue(i,-1,true))list.querySelector('[data-queue-index="'+Math.min(i,tracks.length-1)+'"]')?.focus({preventScroll:true})}
 });
}
function queueMixButton(){
 const b=document.createElement('button');b.type='button';b.className='sv-queue-mode sv-queue-mix';
 b.setAttribute('aria-pressed',String(autoMix));b.setAttribute('aria-label','Автомикс');b.title='Плавное сведение песен';b.disabled=isRadio();
 b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/></svg><span>Автомикс</span>';
 b.addEventListener('click',()=>{autoMix=!autoMix;if(!autoMix)mixCancel();else mixAttempt=-1;persistModes();b.setAttribute('aria-pressed',String(autoMix));syncResume()});return b;
}
function renderQueuePicker(){
 const panel=document.createElement('section');panel.className='sv-queue-picker-panel';panel.setAttribute('aria-label','Добавить музыку');
 const head=document.createElement('div');head.className='sv-queue-picker-head';
 const back=document.createElement('button');back.type='button';back.className='sv-queue-picker-action';back.textContent='Отмена';back.onclick=()=>{queuePicking=false;queuePicked.clear();collectionRender()};
 const title=document.createElement('h3');title.textContent='Добавить музыку';
 const done=document.createElement('button');done.type='button';done.className='sv-queue-picker-action';done.onclick=()=>{const ids=[...queuePicked];queuePicking=false;queuePicked.clear();if(!queueCollection(ids,'last'))collectionRender()};
 head.append(back,title,done);
 const field=document.createElement('div');field.className='sv-queue-picker-field';field.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.5 4.5"/></svg>';
 const search=document.createElement('input');search.type='search';search.placeholder='Поиск в медиатеке';search.setAttribute('aria-label',search.placeholder);search.className='sv-queue-picker-search';field.append(search);
 const tabs=document.createElement('div');tabs.className='sv-queue-picker-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Раздел медиатеки');
 const results=document.createElement('div');results.className='sv-queue-picker-results';
 let category='songs',group=null;
 const current=tracks[index],order=queueOrder(),queued=new Set(order.slice(order.indexOf(current)+1).map(favoriteId));
 const records=localTracks.map(file=>{const info=infoFor(file);return {file,id:favoriteId(file),title:info.title||safeName(file),artist:info.artist||'Моя музыка',album:info.album||trackDescriptions.get(file)?.album||''}});
 function updateDone(){done.disabled=!queuePicked.size;done.textContent=queuePicked.size?'Готово ('+queuePicked.size+')':'Готово'}
 const shared=window.SEYVEO_LIBRARY_PICKER,dock=window.SEYVEO_MUSIC_DOCK,library=window.SEYVEO_MUSIC?.browseTracks?.();
 if(shared?.mount&&dock?.browseLibraryPickerSections&&library){
  title.textContent='Добавить в очередь';panel.setAttribute('aria-label',title.textContent);panel.append(head,field,results);collection.append(panel);
  const controller=shared.mount({root:panel,search,results,sections:dock.browseLibraryPickerSections(),library,selected:queuePicked,disabled:new Set(current?[favoriteId(current)]:[]),queued,onChange:updateDone,title:'Выберите музыку из медиатеки'});
  back.onclick=()=>{if(controller.back())return;queuePicking=false;queuePicked.clear();collectionRender()};return;
 }
 function empty(message){const p=document.createElement('p');p.className='sv-queue-empty';p.textContent=message;results.append(p)}
 function makeTrack(record){
  const {file,id,title,artist}=record,already=queued.has(id),playing=file===current;
  const row=document.createElement('button');row.type='button';row.className='sv-music-track-row sv-queue-picker-row';row.disabled=playing;
  const tile=document.createElement('span');tile.className='sv-collection-art sv-music-track-tile';tile.setAttribute('aria-hidden','true');const thumb=trackThumbnails.get(file);if(thumb)collectionRealArt(tile,thumb);else collectionFallbackArt(tile,id);
  const copy=document.createElement('span');copy.className='sv-collection-copy';const name=document.createElement('strong');name.className='sv-music-row-title';name.textContent=title;const sub=document.createElement('small');sub.textContent=artist+(playing?' · Текущий трек':already?' · В очереди':'');copy.append(name,sub);
  const mark=document.createElement('span');mark.className='sv-queue-picker-mark';mark.setAttribute('aria-hidden','true');
  function sync(){const selected=!playing&&queuePicked.has(id);row.setAttribute('aria-pressed',String(selected));row.setAttribute('aria-label',title+(playing?' — текущий трек':selected?' — убрать из выбора':already?' — перенести в конец очереди':' — выбрать'));sub.textContent=artist+(playing?' · Текущий трек':already?(selected?' · В конец очереди':' · В очереди'):'');mark.innerHTML=playing?'':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="'+(selected?'m6 12 4 4 8-8':'M12 6v12M6 12h12')+'"/></svg>'}
  row.onclick=()=>{if(playing)return;if(queuePicked.has(id))queuePicked.delete(id);else queuePicked.add(id);sync();updateDone()};sync();row.append(tile,copy,mark);results.append(row);
 }
 function paint(){
  results.replaceChildren();results.scrollTop=0;const q=search.value.trim().toLocaleLowerCase('ru');
  const matches=r=>!q||[r.title,r.artist,r.album].join(' ').toLocaleLowerCase('ru').includes(q);
  if(category==='songs'||group){const pool=(group?group.records:records).filter(matches);if(group){const nav=document.createElement('button');nav.type='button';nav.className='sv-queue-picker-group-back';nav.textContent='‹  '+group.name;nav.onclick=()=>{group=null;paint()};results.append(nav)}for(const record of pool)makeTrack(record);if(!pool.length)empty('Нет подходящих песен');return}
  let groups=[];
  if(category==='playlists'){const dock=window.SEYVEO_MUSIC_DOCK,byId=new Map(records.map(r=>[r.id,r]));groups=(dock?.browsePickerCollections?.()||dock?.browsePlaylists?.()||[]).map(p=>({name:p.name,records:(p.ids||[]).map(id=>byId.get(canonicalTrackId(id))).filter(Boolean)}))}
  else{const map=new Map();for(const r of records){const name=category==='artists'?r.artist:r.album;if(!name)continue;const key=category==='albums'?r.artist+'|'+name:name;if(!map.has(key))map.set(key,{name,records:[]});map.get(key).records.push(r)}groups=[...map.values()]}
  groups=groups.filter(g=>!q||g.name.toLocaleLowerCase('ru').includes(q)||g.records.some(matches));if(category!=='playlists')groups.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  for(const g of groups){const btn=document.createElement('button');btn.type='button';btn.className='sv-queue-picker-group';const label=document.createElement('span');label.textContent=g.name;const meta=document.createElement('small');meta.textContent=g.records.length+' · ›';btn.append(label,meta);btn.onclick=()=>{group=g;search.value='';paint()};results.append(btn)}if(!groups.length)empty('Нет подходящих записей');
 }
 for(const [key,label] of [['songs','Песни'],['artists','Исполнители'],['albums','Альбомы'],['playlists','Плейлисты']]){const tab=document.createElement('button');tab.type='button';tab.textContent=label;tab.setAttribute('aria-pressed',String(key===category));tab.onclick=()=>{category=key;group=null;for(const t of tabs.children)t.setAttribute('aria-pressed',String(t===tab));paint()};tabs.append(tab)}
 search.addEventListener('input',paint);panel.append(head,field,tabs,results);collection.append(panel);paint();updateDone();
}
function collectionRender(){
 if(remoteDevice()&&queueOpen){renderDeviceQueue();return;}
 // V647: no hidden list or row listeners when the collection is closed.
 if(!queueOpen){collection.hidden=true;if(collection.hasChildNodes())collection.replaceChildren();syncModes();syncQueueToggle();return;}
 const oldTop=collection.dataset.collectionMode===collectionMode?(collection.querySelector('.sv-collection-list')?.scrollTop||0):0;
 collection.dataset.collectionMode=collectionMode;
 collection.replaceChildren();
 if(collectionMode==='tracks'&&!tracks.length){
  collection.hidden=true;syncQueueToggle();return;
 }
 collection.hidden=!queueOpen;
 const favoriteView=collectionMode==='favorites';
 // Favorites belong to the saved local library, not the active radio queue.
 const loaded=new Map(localTracks.map((file,i)=>[favoriteId(file),{file,i,local:true}]));
 const order=favoriteView?[]:queueOrder(),currentAt=order.indexOf(tracks[index]);
 const entries=favoriteView?[...favorites].map(key=>({key,match:loaded.get(key)})).sort((a,b)=>Number(!!b.match)-Number(!!a.match)||(a.match&&b.match?((libraryAddedAt.get(b.match.file)||0)-(libraryAddedAt.get(a.match.file)||0)||b.match.i-a.match.i):0))
  :order.map((file,i)=>({key:favoriteId(file),match:{file,i,local:false}})).filter(({match})=>isRadio()||match.i>=currentAt);
 const header=document.createElement('div');header.className='sv-collection-head';
 const title=document.createElement('h2');title.className='sv-music-collection-label';
 title.textContent=favoriteView?'Избранное':'Очередь';
 const dismiss=document.createElement('button');dismiss.type='button';dismiss.className='sv-music-panel-close';
 dismiss.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>';
 dismiss.setAttribute('aria-label',favoriteView?'Закрыть список':'Закрыть очередь');dismiss.addEventListener('click',hidePanels);
 if(!favoriteView){
  dismiss.classList.add('sv-queue-grabber');dismiss.innerHTML='<span aria-hidden="true" style="display:block;width:32px;height:4px;border-radius:999px;background:#9aa3a9;pointer-events:none"></span>';dismiss.title='Закрыть очередь';
  let origin=null;
  dismiss.addEventListener('pointerdown',e=>{if(e.button!==0)return;origin={id:e.pointerId,x:e.clientX,y:e.clientY};try{dismiss.setPointerCapture(e.pointerId)}catch{}});
  dismiss.addEventListener('pointerup',e=>{if(!origin||origin.id!==e.pointerId)return;const dy=e.clientY-origin.y,dx=e.clientX-origin.x;origin=null;if(dy>36&&dy>Math.abs(dx)){e.preventDefault();dismiss.click()}});
  dismiss.addEventListener('pointercancel',()=>{origin=null});
 }
 header.append(title);
 header.append(dismiss);collection.append(header);
 if(!favoriteView&&queuePicking&&!isRadio()){renderQueuePicker();syncQueueToggle();return}
 if(!favoriteView){
  const modes=document.createElement('div');modes.className='sv-queue-playback-modes';
  modes.setAttribute('role','group');modes.setAttribute('aria-label','Режим воспроизведения');
  for(const [source,label] of [[shuffleButton,'Перемешать'],[repeatButton,'Повтор']]){
   if(!source)continue;
   const control=source.cloneNode(true);control.removeAttribute('id');
   control.className='sv-queue-mode';control.dataset.modeSource=source.id;
   const text=document.createElement('span');text.textContent=label;control.append(text);
   control.addEventListener('click',()=>source.click());
   modes.append(control);
  }
  modes.append(queueAutoplayButton(),queueMixButton());
  // Queue-only vector glyphs: optically balanced, rounded arrows and interlocking loops.
  const queueGlyphs=[
   '<path d="M3.3 7.2c3.4 0 5.1 1.8 7 3.9m3.3 3.5c1.8 1.8 3.4 2.2 6.7 2.2M3.3 16.8c4.1 0 6.2-3.1 9-6.1 2.5-2.7 4.1-3.5 8-3.5M17.5 4.4l2.8 2.8-2.8 2.8m0 4 2.8 2.8-2.8 2.8"/>',
   '<path d="M4.2 10.6V9a3.1 3.1 0 0 1 3.1-3.1h12.5m-2.9-2.9 2.9 2.9-2.9 2.9M19.8 13.4V15a3.1 3.1 0 0 1-3.1 3.1H4.2m2.9-2.9-2.9 2.9 2.9 2.9"/><path class="sv-repeat-one" d="m10.5 10 1.5-1.4v6.8" stroke-width="1.5"/>',
   '<path d="M12 12c-2.2-2.7-3.7-4.1-6-4.1a4.1 4.1 0 1 0 0 8.2c2.3 0 3.8-1.4 6-4.1s3.7-4.1 6-4.1a4.1 4.1 0 1 1 0 8.2c-2.3 0-3.8-1.4-6-4.1Z"/>',
   '<path d="M13.45 14.3A5.5 5.5 0 1 0 10.25 17.2M10.55 9.7A5.5 5.5 0 1 0 13.75 6.8"/>'
  ];
  [...modes.children].forEach((control,i)=>{const svg=control.querySelector('svg');if(!svg||!queueGlyphs[i])return;svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.innerHTML=queueGlyphs[i]});
  collection.append(modes);syncModes();
 }
 const list=document.createElement('div');list.className='sv-collection-list';collection.append(list);
 if(!favoriteView&&queueOpen)renderChapters(list);
 if(!favoriteView){
  const fade=()=>{list.classList.toggle('sv-queue-more',list.scrollHeight-list.clientHeight-list.scrollTop>3);list.classList.toggle('sv-queue-above',list.scrollTop>3)};
  list.addEventListener('scroll',fade,{passive:true});
  if(queueOpen)requestAnimationFrame(()=>{if(list.isConnected)fade()});
 }
 if(favoriteView&&!entries.length){
  const note=document.createElement('p');note.className='sv-music-favorites-note';
  note.textContent='Добавьте любимую песню звёздочкой.';list.append(note);
 }
 let queueHeadShown=false,nextHeadShown=false;
 entries.forEach(({key,match},coverIndex)=>{
  const btn=document.createElement('button');btn.type='button';btn.className='sv-music-track-row';
  if(favoriteView)btn.classList.add('sv-music-favorites-row');
  const current=!!match&&tracks[index]===match.file;
  if(current)btn.setAttribute('aria-current','true');
  if(!favoriteView&&!isRadio()){if(current&&!queueHeadShown){queueHeadShown=true}else if(!current&&!nextHeadShown){collection.insertBefore(queueHeading(collection,'Очередь','Очистить',()=>queueFileAction(null,'clear')),list);nextHeadShown=true}}
  const remembered=String(key).split('|').slice(0,-2).join('|');
  const info=match?infoFor(match.file):metadata?.filenameParts(remembered)||{title:'Любимая песня',artist:''};
  const tile=document.createElement('span');tile.className='sv-collection-art sv-music-track-tile';tile.setAttribute('aria-hidden','true');
  const thumb=match&&(trackThumbnails.get(match.file)||(match.file.radio?match.file.artwork:null));
  if(thumb)collectionRealArt(tile,thumb);
  else{collectionFallbackArt(tile,match?.file?.radio?match.file.id:key);const gallery=window.SEYVEO_MUSIC_GALLERY;if(!match?.file?.radio)gallery?.apply(tile,gallery.at(coverIndex))}
  const copy=document.createElement('span');copy.className='sv-collection-copy';
  const name=document.createElement('strong');name.className='sv-music-row-title';name.textContent=info.title||'Без названия';copy.append(name);
  if(info.artist){const artist=document.createElement('small');artist.textContent=info.artist;copy.append(artist)}
  const action=document.createElement('span');action.className='sv-collection-action';action.setAttribute('aria-hidden','true');
  action.innerHTML=match?'<svg class="sv-music-outline-play" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round"><path d="M8 5.5v13L19 12z"/></svg>':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10M13 3v7h7L13 3M9 15h6m-3-3v6"/></svg>';
  if(current&&!favoriteView){
    action.innerHTML='<span class="sv-queue-equalizer"><i></i><i></i><i></i></span>';
    btn.setAttribute('aria-label',(info.title||'Без названия')+' · текущий трек');
  }
  btn.append(tile,copy,action);
  let row=btn;
  if(!favoriteView&&match&&!match.file.radio){
    btn.dataset.queueIndex=String(match.i);
    const handle=document.createElement('span');handle.className='sv-queue-handle';handle.setAttribute('aria-hidden','true');
    handle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M7 8h10M7 12h10M7 16h10"/></svg>';
    handle.title='Перетащить';btn.append(handle);
    btn.setAttribute('aria-keyshortcuts','Alt+ArrowUp Alt+ArrowDown'+(current?'':' Delete'));
    const slide=document.createElement('div');slide.className='sv-queue-slide';
    const swipeDelete=document.createElement('button');swipeDelete.type='button';swipeDelete.className='sv-queue-swipe-delete';swipeDelete.hidden=true;swipeDelete.tabIndex=-1;swipeDelete.disabled=current;
    swipeDelete.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5h15M9 6.5V4.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.7M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.2M10.2 9.8v7.1m3.6-7.1v7.1"/></svg>';swipeDelete.setAttribute('aria-label','Убрать из очереди: '+(info.title||'Без названия'));
    swipeDelete.addEventListener('click',()=>queueFileAction(match.file,'remove'));
    slide.append(btn,swipeDelete);row=slide;
    bindQueueGesture(btn,current?null:handle,match.file,list,slide,swipeDelete);
    // Standalone ellipsis: never a child of the playback button or drag
    // handle. Every local song has its own actions, and swipe owns removal.
    const more=document.createElement('button');more.type='button';more.className=current?'sv-queue-current-more':'sv-queue-track-more';
    more.setAttribute('aria-label','Действия: '+name.textContent);more.setAttribute('aria-haspopup','true');
    more.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="19" cy="12" r="1.55"/></svg>';
    more.addEventListener('click',e=>{e.stopPropagation();openTrackContext(match.file,more)});
    slide.append(more);
    if(current){
     handle.remove();
     const star=document.createElement('button');star.type='button';star.className='sv-queue-current-star';
     const glyph=favoriteButton?.querySelector('svg')?.cloneNode(true);if(glyph)star.append(glyph);else star.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z"/></svg>';
     const liked=isFavorite(match.file);star.setAttribute('aria-pressed',String(liked));star.title=liked?'Убрать из избранного':'В избранное';star.setAttribute('aria-label',star.title+': '+name.textContent);
     star.addEventListener('click',e=>{e.stopPropagation();queueFileAction(match.file,'favorite')});
     slide.classList.add('sv-queue-current-row');slide.append(star);
    }
    bindQueueContext(btn,match.file,slide);
  }else if(favoriteView){
    const slide=document.createElement('div');slide.className='sv-queue-slide';
    const remove=document.createElement('button');remove.type='button';remove.className='sv-queue-swipe-delete';remove.hidden=true;remove.tabIndex=-1;
    remove.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5h15M9 6.5V4.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.7M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.2M10.2 9.8v7.1m3.6-7.1v7.1"/></svg>';
    remove.setAttribute('aria-label','Убрать из избранного: '+(info.title||'Без названия'));
    const forget=()=>removeFavoriteFromList(key);remove.addEventListener('click',forget);
    btn.setAttribute('aria-keyshortcuts','Delete');slide.append(btn,remove);row=slide;
    bindQueueGesture(btn,null,match?.file,list,slide,remove,forget);
     if(match&&!match.file.radio){
      bindQueueContext(btn,match.file,slide);
      slide.classList.add('sv-favorite-has-more');
      const more=document.createElement('button');more.type='button';more.className='sv-track-more';more.setAttribute('aria-label','Действия: '+name.textContent);more.setAttribute('aria-haspopup','true');more.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="19" cy="12" r="1.55"/></svg>';
      more.addEventListener('click',e=>{e.stopPropagation();openTrackContext(match.file,more)});slide.append(more);
     }
  }
  if(!match){
   btn.classList.add('sv-music-favorites-unavailable');btn.title='Файл недоступен. Добавить повторно';
   btn.setAttribute('aria-label',name.textContent+'. Файл отсутствует. Добавить повторно');
   btn.addEventListener('click',()=>fileInput.click());
  }else{
   btn.addEventListener('click',()=>{if(match.local){if(favoriteView)playCollection(entries.filter(entry=>entry.match).map(entry=>entry.key),key,false);else{tracks=localTracks;switchTrack(match.i,true)}}else if(isRadio())switchTrack(tracks.indexOf(match.file),true);else queueSelect(match.file,true)});
   if(queueOpen&&!thumb&&!match.file.radio){
    const localIndex=localTracks.indexOf(match.file);
    if(localIndex>=0)prepareTrackPreview(localIndex).then(preview=>{
     if(!preview||!btn.isConnected)return;
     name.textContent=preview.title||name.textContent;
     if(preview.artist){let artist=copy.querySelector('small');if(!artist){artist=document.createElement('small');copy.append(artist)}artist.textContent=preview.artist}
     if(preview.artwork)collectionRealArt(tile,preview.artwork)
    }).catch(()=>{});
   }
  }
  if(current&&!favoriteView&&!isRadio()){collection.insertBefore(row,collection.querySelector('.sv-queue-playback-modes'));}else list.append(row);
 });
 if(!favoriteView&&!isRadio()){if(!nextHeadShown){collection.insertBefore(queueHeading(collection,'Очередь'),list);const empty=document.createElement('p');empty.className='sv-queue-empty';empty.textContent='Нет следующих треков';list.append(empty);const add=document.createElement('button');add.type='button';add.className='sv-queue-empty-add';add.textContent='Добавить из медиатеки';add.addEventListener('click',()=>{queuePicking=true;queuePicked.clear();collectionRender()});list.append(add)}const footer=document.createElement('div');footer.className='sv-queue-footer';const actions=[['Добавить из медиатеки','<path d="M12 5v14M5 12h14"/>',()=>{queuePicking=true;queuePicked.clear();collectionRender()}]];for(const [label,glyph,action] of actions){const b=document.createElement('button');b.type='button';b.className='sv-queue-footer-action';b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyph+'</svg>';const t=document.createElement('span');t.textContent=label;b.append(t);b.addEventListener('click',action);footer.append(b)}collection.append(footer)}
 list.scrollTop=queuePicking?0:oldTop;
 syncQueueToggle();
}
function switchTrack(i,autoplay=false,fromNavigation=false,resumeSeconds=0,mixHandoff=false){
 if(!tracks.length)return false;
 queueFinished=false;
 if(autoplay&&!fromNavigation&&!mixHandoff)miniDismissed=false;
 clearTimeout(seekTimer);seekTimer=0;seekPreview=null;
 const newIndex=((i%tracks.length)+tracks.length)%tracks.length;
 const file=tracks[newIndex];const continuous=audio.ended&&!mixHandoff&&(albumSequence({file,at:newIndex})||!!mixBridge()?.ios);
 let warmUrl=mixHandoff&&mix?.file===file?mix.url:null;if(warmUrl)mix.url=null;if(nextPreload?.file===file&&nextPreload.version===selectVersion){const p=nextPreload;nextPreload=null;warmUrl=p.url;try{p.deck.pause();p.deck.removeAttribute('src');p.deck.load()}catch{}}
 if(!mixHandoff)mixCancel();preloadFailure=null;radioStopRecovery();
 const version=++selectVersion;
 clearTimeout(trackDetailsTimer);trackDetailsTimer=0;
 if(!fromNavigation)resetShuffle(file);
 savePosition(true);resetChapters(file);positionFile=null;positionSource='';positionPending=null;
 audio.pause();mixEngine()?.resetTransportForSource?.();if(!mixHandoff&&!mixBridge()?.ios){audio.removeAttribute('src');audio.load()}safeRelease();
 radioFallback=false;
  if(file.radio){
   index=newIndex;audio.src=file.stream;
   coverDataURL=null; // Radio has its own lightweight orbit scene; mini-player keeps station artwork.
   setPlayerTitle(file.name,false);artist.textContent=(file.city||file.country);
   previous.disabled=next.disabled=tracks.length<2;updateFavorite();collectionRender();mediaSession();updatePlay();updateTime();
   if(autoplay){sayviMessage('Подключение к '+file.name+'…');smoothPlay().catch(()=>{if(version===selectVersion&&!audio.error)sayviMessage('Не удалось начать эфир. Нажмите Play ещё раз.')});}
   return true;
  }
  try{url=warmUrl||URL.createObjectURL(file)}catch{
  sayviMessage('Не удалось открыть файл. Попробуйте выбрать другой аудиофайл.');
  updatePlay();return false;
 }
 index=newIndex;
 positionFile=file;positionSource=url;positionPending=resumeSeconds>0?resumeSeconds:null;
 writePosition(file,Math.max(0,resumeSeconds));
 audio.src=url;
 mixEngine()?.syncSource?.();
 // Start the local media request before expensive list/artwork rendering.
 let earlyPlay=null;
 if(autoplay){try{earlyPlay=Promise.resolve(mixHandoff?(mixEngine()?.setMixGain?.(0),audio.play()):continuous?audio.play():smoothPlay());earlyPlay.catch(()=>{})}catch{earlyPlay=null}}
 updateFavorite();
 const visible=infoFor(file);
 setPlayerTitle(visible.title);
 artist.textContent=visible.artist||'Моя музыка';
 previous.disabled=next.disabled=tracks.length<2;
 if(queueOpen)collectionRender();mediaSession();updatePlay();updateTime();
 // Give playback an uncontested startup window before opening artwork or ID3.
 if(metadata?.describe&&!catalogPreviewMeta.has(file)){
  stage?.classList.add('is-checking-artwork');
  const readDetails=()=>{if(version!==selectVersion||tracks[index]!==file)return;
  Promise.resolve(describeTrack(file)).then(info=>{
   if(version!==selectVersion||tracks[index]!==file||!info)return;
   trackDescriptions.set(file,info);
   updateFavorite();
   if(info.artwork)loadArtwork(info.artwork,version,file);
   else stage?.classList.remove('is-checking-artwork');
   if(chapterRows.length)paintChapter(true);else{setPlayerTitle(info.title);artist.textContent=info.artist||'Моя музыка'}
   if(queueOpen)collectionRender();mediaSession();syncResume();
  }).catch(()=>{if(version===selectVersion)stage?.classList.remove('is-checking-artwork')});
  };
  if(autoplay)trackDetailsTimer=setTimeout(()=>{trackDetailsTimer=0;readDetails()},5000);else readDetails();
 }
 if(autoplay){
  const playing=earlyPlay||(mixHandoff?(mixEngine()?.setMixGain?.(0),audio.play()):continuous?audio.play():smoothPlay());
  if(playing&&typeof playing.catch==='function')playing.catch(()=>{
   if(version!==selectVersion)return;
   if(mixHandoff&&mix&&['handoff','settling'].includes(mix.phase))return; // Audible backup remains active; the handoff watchdog owns recovery.
   sayviMessage('Для воспроизведения коснитесь значка Play. Система могла остановить автоматический запуск.');
  });
 }else sayviMessage('');
 return true;
}
function play(){
 const target=remoteDevice();if(target){if(!target.state?.loaded){if(target.online)window.SEYVEO_MUSIC_DOCK?.openLibrary?.();return false}return remoteControl(target.state.playing?'pause':'play');}
 if(libraryLoading&&!tracks.length){sayviMessage('Медиатека загружается.');return}
 if(!tracks.length){
  fileInput.click();
  sayviMessage('Выберите свои аудиофайлы — Сэйви откроет их здесь.');
  return;
 }
 if(!audio.paused&&!audio.ended&&!audio.error&&!window.SEYVEO_ADAPTIVE_SOUND?.isPausing?.()){smoothPause();return}
 miniDismissed=false;
 if(isRadio()){radioStopRecovery();if(!audio.getAttribute('src')||audio.error||audio.ended)audio.src=radioFallback?tracks[index].fallback:tracks[index].stream;}
 const version=selectVersion,intent=++playIntentVersion;
 const report=error=>{
  if(version!==selectVersion||intent!==playIntentVersion||error?.name==='AbortError')return;
  sayviMessage(error?.name==='NotAllowedError'?'Для запуска коснитесь Play. Браузер ограничил автоматическое воспроизведение.':'Не удалось начать воспроизведение. Проверьте источник или формат записи.');
 };
 try{Promise.resolve(smoothPlay()).catch(report)}catch(error){report(error)}
}
function wLyrics(){return window.SEYVEO_LYRICS}
function ingest(list){
 const files=Array.from(list||[]),lyrics=wLyrics();
 const texts=files.filter(file=>lyrics?.isText(file));
 const candidates=files.filter(file=>!lyrics?.isText(file));
 const chosen=candidates.filter(file=>{
  const name=String(file.name||'');
  return (file.type.startsWith('audio/')||extensions.test(name))&&file.size>0&&file.size<=MAX_FILE_SIZE;
 }).slice(0,MAX_TRACKS);
 if(!chosen.length&&texts.length){
  libraryQueue=libraryQueue.then(async()=>{const result=await lyrics.attach(texts,window.SEYVEO_MUSIC.recognitionLibrary());const message='Тексты: сохранено '+result.attached+(result.temporary?', временно '+result.temporary:'')+(result.skipped?', не сопоставлено '+result.skipped:'')+'.';libraryMessage(message);sayviMessage(message)}).catch(()=>libraryMessage('Не удалось добавить тексты песен.'));
  return true;
 }
 if(!chosen.length){
  const message='Не нашла подходящие аудиофайлы. Выберите MP3, M4A, AAC, WAV или другой поддерживаемый формат.';
  sayviMessage(message);libraryMessage(message);return false;
 }
 try{navigator.storage?.persist?.()?.catch(()=>{})}catch{}
 librarySaving++;
 libraryMessage('Сохранение музыки на устройстве… Не закрывайте приложение до завершения.');
 libraryQueue=libraryQueue.then(async()=>{
  const existing=new Map(localTracks.map(file=>[favoriteId(file),file]));
  const selected=new Map();let added=0,duplicates=0;
  for(const file of chosen){
   const id=favoriteId(file),identity=await indexTrack(file);
   let entry=existing.get(canonicalTrackId(id))||(identity?songIndex.get(identity):null);
   if(!entry){entry=file;libraryAddedAt.set(entry,Date.now()+added);localTracks.push(entry);existing.set(id,entry);if(identity)songIndex.set(identity,entry);added++}
   else duplicates++;
   selected.set(favoriteId(entry),entry);
  }
  if(!tracks.length){tracks=localTracks;switchTrack(0,false)}
  libraryRefresh();
  libraryMessage('Сохранение музыки на устройстве…');
  const skipped=candidates.length-chosen.length;
  const suffix=(duplicates?' Повторы не добавлены: '+duplicates+'.':'')+(skipped?' Пропущено: '+skipped+' (до 40 файлов за раз, до 180 МБ каждый).':'');
  try{
   await saveLibraryFiles([...selected.values()]);
   const result=texts.length?await lyrics.attach(texts,window.SEYVEO_MUSIC.recognitionLibrary()):null;
   const lyricSuffix=result?' Тексты: сохранено '+result.attached+(result.temporary?', временно '+result.temporary:'')+(result.skipped?', не сопоставлено '+result.skipped:'')+'.':'';
   const message=(added?'Добавлено '+added+'. ':'Новых файлов нет. ')+libraryCount()+'.'+suffix+lyricSuffix;
   libraryMessage(message);sayviMessage(message);
  }catch(error){
   const message=libraryCount()+'. Не все файлы сохранены. Несохранённые доступны до закрытия страницы. Проверьте свободное место и добавьте их повторно.'+suffix;
   libraryMessage(message);sayviMessage(message);
  }
 }).catch(()=>libraryMessage('Не удалось добавить музыку. Повторите попытку.')).finally(()=>{librarySaving=Math.max(0,librarySaving-1);syncResume()});
 return true;
}
function providerChoose(name){
 const p=providers[name];if(!p)return;
 providerText.hidden=false;
 providerText.replaceChildren();
 const lead=document.createElement('strong');lead.textContent=p.name;
 const copy=document.createElement('p');copy.textContent=p.copy;
 providerText.append(lead,copy);

 options.querySelectorAll('[data-music-provider]').forEach(btn=>{
  btn.setAttribute('aria-pressed',String(btn.dataset.musicProvider===name));
 });
}
function understand(raw){
 if(typeof raw!=='string'||raw.length>300)return null;
 const value=raw.toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/\s+/g,' ').trim();
 if(!value||/[;\n\r]/.test(value))return null;
 const command=/(?:^|[\s,])(?:включи|включить|поставь|поставить|запусти|запустить|открой|открыть|покажи|послушаем|послушать|хочу послушать|хочу слушать|проиграй|давай слушать|сыграй|поставь мне|включи мне)(?:\s+(?:мне|нам|какую-нибудь|что-нибудь|немного|пожалуйста|для меня)){0,4}\s+(?:музык|песн|трек|плейлист|плеер|джаз|рок|мелоди|радио|классик|спотиф|spotify|apple music|ютуб music|youtube music)/i;
 const direct=/^(?:(?:сэйви|сейви)[,!\s]+)?(?:музыка|музыкальный плеер|сэйви музыка|seyveo music|se y veo music)[.!?\s]*$/i;
 return command.test(value)||direct.test(value)?'music':null;
}
// The Now Playing surface returns to its actual source, not unconditionally
// Home.  A remembered route is an in-memory hint only: no new navigation
// history, persistent store or duplicate music session.
const MUSIC_RETURN_ROUTES=new Set(['#home','#life','#tasks','#calendar','#manage','#picture']);
let musicPreviousRoute=location.hash||'#home';
let musicReturnRoute='#home';
function open(){
 if(location.hash==='#sayvi-music')return true;
 // Remember synchronously as well as from hashchange so an immediate
 // minimize/open cycle on iPhone cannot inherit an older origin.
 const origin=location.hash||'#home';
 if(MUSIC_RETURN_ROUTES.has(origin))musicReturnRoute=origin;
 else musicReturnRoute='#home';
 location.hash='#sayvi-music';
 return true;
}
function minimizeMusic(){
 hidePanels();
 // Returning from Music does not stop the single audio element. Its existing
 // mini-player remains available above the original navigation dock.
 location.hash=MUSIC_RETURN_ROUTES.has(musicReturnRoute)?musicReturnRoute:'#home';
 return true;
}
minimize?.addEventListener('click',()=>{
 // V645: the common top handle replaces the inline queue grabber.
 if(page.dataset.musicView==='player'&&page.classList.contains('sv-queue-inline')){
  if(queuePicking){queuePicking=false;queuePicked.clear();collectionRender();return}
  hidePanels();return;
 }
 // The left header arrow handles nested Back; this control only collapses.
 if(!window.SEYVEO_MUSIC_DOCK?.closePlayer?.())minimizeMusic();
});
/* An explicit close lives in the full Music screen, not on Home.
   Pause the real audio session and hide the small remote; preserve
   the selected local tracks so the user can return to Music later. */
const stopAndHide=$('sayviMusicStopAndHide');
function hideMiniRemote(){miniDismissed=true;syncResume();}
function stopMusicAndHide(leave=false){
 if(isCatalogPreview()){closeCatalogPreview();if(leave)minimizeMusic();return;}
 if(remoteDevice()){remoteControl('pause');miniDismissed=true;paintDevice();if(leave)minimizeMusic();return;}
 stopDiscoveryListen();
 miniDismissed=true;
 homeMusicSession=false;
 mixCancel();radioStopRecovery();audio.pause();
 if(isRadio()){audio.removeAttribute('src');audio.load();hasPlayed=false;}
 updatePlay();
 if(leave)minimizeMusic();
 syncResume();
}
stopAndHide?.addEventListener('click',()=>stopMusicAndHide(true));

/* Match the Now Playing dismissal gesture without taking over page scrolling.
 * Only a downward swipe across the album-art region can dismiss Music;
 * it never changes playback, seek, lyric gestures, or the fixed dock. */
if(stage){
 let start=null;
 stage.addEventListener('touchstart',event=>{
  if(event.touches.length!==1||page.classList.contains('sv-music-lyrics-mode')){
   start=null;return;
  }
  const point=event.touches[0];
  start={x:point.clientX,y:point.clientY};
 },{passive:true});
 stage.addEventListener('touchcancel',()=>{start=null},{passive:true});
 stage.addEventListener('touchend',event=>{
  if(!start||page.classList.contains('sv-music-lyrics-mode')){
   start=null;return;
  }
  const point=event.changedTouches[0];
  const dy=point.clientY-start.y,dx=Math.abs(point.clientX-start.x);
  start=null;
  if(dy>72&&dx<40&&location.hash==='#sayvi-music'){if(!window.SEYVEO_MUSIC_DOCK?.closePlayer?.())minimizeMusic()}
 },{passive:true});
}

/* Artwork/title keep the full-player action; horizontal swipes switch
 * the current track without opening the full screen or moving the dock. */
let suppressMiniClickUntil=0;
miniOpen?.addEventListener('click',event=>{
 if(Date.now()<suppressMiniClickUntil){
  event.preventDefault();
  return;
 }
 if(!remoteDevice()&&miniOnMusicHome()&&index<0&&!window.SEYVEO_RADIO?.recent?.().length){window.SEYVEO_MUSIC_DOCK?.show?.('radio');return}
 if(window.SEYVEO_MUSIC_DOCK?.openPlayer)window.SEYVEO_MUSIC_DOCK.openPlayer();else open();
});
if(miniOpen){
 let gesture=null,holdTimer=0,miniMenu=null,mouseId=null;
 const cancelHold=()=>{clearTimeout(holdTimer);holdTimer=0};
 const closeMenu=()=>{if(!miniMenu)return;miniMenu.remove();miniMenu=null;document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',closeMenu);window.removeEventListener('hashchange',closeMenu);window.removeEventListener('seyveo:route-changed',closeMenu)};
 const outside=e=>{if(miniMenu&&!miniMenu.contains(e.target))closeMenu()};
 const escape=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeMenu();miniOpen.focus({preventScroll:true})}};
 function openMiniMenu(){
  if(!mini||mini.hidden)return;closeMenu();suppressMiniClickUntil=Date.now()+700;
  const panel=document.createElement('div');panel.id='svMiniRemoteMenu';panel.setAttribute('role','group');panel.setAttribute('aria-label','Управление мини-плеером');
  const actions=[
   ['Открыть плеер','<path d="M7 14l5-5 5 5"/>',()=>{if(window.SEYVEO_MUSIC_DOCK?.openPlayer)window.SEYVEO_MUSIC_DOCK.openPlayer();else open()}],
   ['Остановить и скрыть','<rect x="6" y="6" width="12" height="12" rx="2"/>',()=>stopMusicAndHide(false)]
  ];
  for(const [label,icon,action] of actions){const b=document.createElement('button');b.type='button';b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';const t=document.createElement('span');t.textContent=label;b.append(t);b.addEventListener('click',()=>{closeMenu();action()});panel.append(b)}
  document.body.append(panel);miniMenu=panel;const r=mini.getBoundingClientRect();const v=window.visualViewport,w=v?.width||window.innerWidth,hh=v?.height||window.innerHeight,x=v?.offsetLeft||0,y=v?.offsetTop||0;
  panel.style.left=Math.max(x+8,Math.min(r.right-panel.offsetWidth,x+w-panel.offsetWidth-8))+'px';
  panel.style.top=Math.max(y+8,Math.min(r.top-panel.offsetHeight-8,y+hh-panel.offsetHeight-8))+'px';
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true);window.addEventListener('resize',closeMenu);window.addEventListener('hashchange',closeMenu);window.addEventListener('seyveo:route-changed',closeMenu);
 }
 function begin(x,y){cancelHold();gesture={x,y,held:false};holdTimer=setTimeout(()=>{if(gesture){gesture.held=true;openMiniMenu()}},520)}
 function move(x,y){if(gesture&&Math.hypot(x-gesture.x,y-gesture.y)>10)cancelHold()}
 function finish(x,y,event){cancelHold();const g=gesture;gesture=null;if(!g)return;if(g.held){if(event.cancelable)event.preventDefault();suppressMiniClickUntil=Date.now()+700;return}
  const dx=x-g.x,dy=y-g.y;const down=dy>=36&&dy>Math.abs(dx)*1.5;const horizontal=Math.abs(dx)>=55&&Math.abs(dy)<=35&&Math.abs(dx)>Math.abs(dy)*1.6;
  if(!down&&!horizontal)return;if(event.cancelable)event.preventDefault();suppressMiniClickUntil=Date.now()+500;closeMenu();
  if(down)hideMiniRemote();else if(tracks.length>1||chapterRows.length>1)navigateTrack(dx>0?-1:1);
 }
 miniOpen.addEventListener('touchstart',e=>{if(e.touches.length!==1){cancelHold();gesture=null;return}const p=e.touches[0];begin(p.clientX,p.clientY)},{passive:true});
 miniOpen.addEventListener('touchmove',e=>{const p=e.touches[0];if(p)move(p.clientX,p.clientY)},{passive:true});
 miniOpen.addEventListener('touchend',e=>{const p=e.changedTouches[0];if(p)finish(p.clientX,p.clientY,e)},{passive:false});
 miniOpen.addEventListener('touchcancel',()=>{cancelHold();gesture=null},{passive:true});
 miniOpen.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0)return;mouseId=e.pointerId;begin(e.clientX,e.clientY);try{miniOpen.setPointerCapture(mouseId)}catch{}});
 miniOpen.addEventListener('pointermove',e=>{if(e.pointerId===mouseId)move(e.clientX,e.clientY)});
 miniOpen.addEventListener('pointerup',e=>{if(e.pointerId===mouseId){mouseId=null;finish(e.clientX,e.clientY,e)}});
 miniOpen.addEventListener('pointercancel',e=>{if(e.pointerId===mouseId){mouseId=null;cancelHold();gesture=null}});
 miniOpen.addEventListener('contextmenu',e=>{e.preventDefault();cancelHold();if(gesture)gesture.held=true;openMiniMenu()});
 miniOpen.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openMiniMenu();miniMenu?.querySelector('button')?.focus({preventScroll:true})}});
}
miniPlay?.addEventListener('click',()=>{
 if(remoteDevice()){play();return;}
 if(!miniOnMusicHome()){play();return}
 if(index<0||!tracks.length){
  const last=window.SEYVEO_RADIO?.recent?.()[0];
  if(last&&window.SEYVEO_RADIO?.play?.(last.id)){window.SEYVEO_MUSIC_DOCK?.openPlayer?.();return}
  window.SEYVEO_MUSIC_DOCK?.show?.('radio');return;
 }
 const wasPlaying=!audio.paused&&!audio.ended;
 miniDismissed=false;play();
 if(!wasPlaying)window.SEYVEO_MUSIC_DOCK?.openPlayer?.();
});
document.addEventListener('seyveo:radio-history',()=>{if(miniOnMusicHome())syncResume()});
miniNext?.addEventListener('click',()=>navigateTrack(1));
// Now Playing stays in one stable position above the dock or chat composer.
// The fixed mini rests ABOVE the native chat writer, including multiline drafts.
// ResizeObserver reads layout changes instead of adding scroll/keyboard timers.
const miniWriter=$('ask');
if(mini&&miniWriter&&typeof ResizeObserver==='function'){
 const measureWriter=()=>{
  const height=Math.ceil(miniWriter.getBoundingClientRect().height);
  if(height>0){
   mini.style.setProperty('--sv-mini-writer-height',height+'px');
  }
 };
 new ResizeObserver(measureWriter).observe(miniWriter);
 measureWriter();
}
favoritesToggle?.addEventListener('click',toggleFavorites);
sourcesToggle?.addEventListener('click',()=>toggleSources());
sourcesClose?.addEventListener('click',()=>toggleSources(false));
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||location.hash!=='#sayvi-music')return;
 if(!collection.hidden||!sourcesPanel?.hidden){
  hidePanels();sourcesToggle?.focus({preventScroll:true});
 }else minimizeMusic();
});
function syncMusicRoute(){
 const current=location.hash||'#home';
 const inside=current==='#sayvi-music';
 if(inside&&musicPreviousRoute!=='#sayvi-music'){
  // Direct #hash navigation from the library, calendar or a saved task
  // reaches Music without calling open(). Preserve that valid origin too.
  musicReturnRoute=MUSIC_RETURN_ROUTES.has(musicPreviousRoute)
   ?musicPreviousRoute:'#home';
 }
 musicPreviousRoute=current;
 document.documentElement.classList.toggle('sv-music-screen',inside);
 if(!inside){savePosition(true);hidePanels()}
 else syncQueueToggle();
 syncResume();
}
window.addEventListener('hashchange',syncMusicRoute);
// Main navigation also uses history.pushState(), which does NOT fire hashchange.
// Always clear the music-only screen class when the user opens Sayvi chat.
window.addEventListener('seyveo:route-changed',syncMusicRoute);
importBtn.addEventListener('click',()=>fileInput.click());
player.addEventListener('click',play);
previous.addEventListener('click',()=>navigateTrack(-1));
next.addEventListener('click',()=>navigateTrack(1));
fileInput.addEventListener('change',()=>{ingest(fileInput.files);fileInput.value=''});
function commitSeek(){
 clearTimeout(seekTimer);seekTimer=0;
 if(seekPreview===null)return;
 const target=seekPreview;seekPreview=null;
 if(!isRadio()&&Number.isFinite(audio.duration)&&audio.duration>0)try{audio.currentTime=Math.min(target,Math.max(0,audio.duration-.05))}catch{}
 updateTime();
}
seek.addEventListener('input',()=>{
 if(remoteDevice()){seek.style.setProperty('--music-progress',(Number(seek.value)/10)+'%');remoteControl('seek',Number(seek.value)/1000);return;}
 const total=audio.duration;if(isRadio()||!Number.isFinite(total)||total<=0)return;
 if(seekPreview===null)mixCancel();
 seekPreview=Number(seek.value)/1000*total;updateTime();
 clearTimeout(seekTimer);seekTimer=setTimeout(commitSeek,180);
});
for(const event of ['change','touchend','pointerup','blur'])seek.addEventListener(event,commitSeek);
options.addEventListener('click',event=>{
 const btn=event.target.closest('[data-music-provider]');
 if(btn&&options.contains(btn))providerChoose(btn.dataset.musicProvider);
});
document.addEventListener('seyveo:audio-route',()=>{if(mix&&mix.graph&&!mixBridge()?.active?.())mixCancel()});
for(const event of ['connect','connecting'])audio.remote?.addEventListener?.(event,()=>{if(mix)mixCancel()});
audio.addEventListener('webkitcurrentplaybacktargetiswirelesschanged',()=>{if(mix&&mixRemoteActive())mixCancel()});
document.addEventListener('seyveo:output-changing',()=>{if(mix)mixCancel()});
for(const event of ['loadstart','playing','waiting','stalled','seeking','seeked','pause','ended','error'])audio.addEventListener(event,()=>traceAudio('main:'+event));
audio.addEventListener('timeupdate',()=>{chapterTick();updateTime();savePosition();mixMaybe()});
audio.addEventListener('seeking',()=>{cancelBeatTimer();chapterLastTime=-1;if(mix&&!['handoff','settling'].includes(mix.phase))mixCancel()});
audio.addEventListener('seeked',()=>{chapterLastTime=-1;paintChapter();updateTime();savePosition(true)});
audio.addEventListener('durationchange',updateTime);
audio.addEventListener('loadedmetadata',()=>{restorePosition();updateTime();loadChapters()});
audio.addEventListener('canplay',loadChapters);
audio.addEventListener('canplay',()=>{restorePosition();updateTime()});
audio.addEventListener('play',stopChapterScan);
audio.addEventListener('playing',()=>{queueFinished=false;mixPrimaryPlaying();stopChapterScan();homeMusicSession=true;const file=tracks[index];if(file&&!file.radio&&!catalogPreviewMeta.has(file)){recentFiles=[file,...recentFiles.filter(item=>item!==file)].slice(0,12);recentPlayedAt.set(file,Date.now());for(const item of recentPlayedAt.keys())if(!recentFiles.includes(item))recentPlayedAt.delete(item);rememberRecent()}updatePlay();sayviMessage('');qualifyDiscoveryListen()});
audio.addEventListener('pause',()=>{cancelBeatTimer();if(mix&&audio.paused&&!audio.ended&&!['handoff','settling'].includes(mix.phase))mixCancel();stopDiscoveryListen();savePosition(true);updatePlay();if(chapterBusy){chapterProgress='Продолжаю анализ сборника…';updateChapterStatus()}else scheduleChapterScan()});
audio.addEventListener('ended',()=>{stopDiscoveryListen();if(mixEngine()?.isPausing?.()){mixCancel();updatePlay();return}if(isRadio()){updatePlay();radioRecover('error');sayviMessage(radioWanted&&radioRetry<3?'Эфир прервался. Восстанавливаю…':'Эфир прервался. Нажмите Play для повторного подключения.');return}if(mixFinish())return;if(!navigateTrack(1,true)){queueFinished=true;savePosition(true);updatePlay();sayviMessage('Сэйви: музыка закончилась. Включить ещё раз?')}});
audio.addEventListener('error',()=>{mixCancel();stopDiscoveryListen();updatePlay();if(isRadio()){radioRecover('error');sayviMessage(radioWanted&&radioRetry<3?'Восстанавливаю эфир…':'Эфир недоступен. Попробуйте другую станцию.');return}if(index>=0)sayviMessage('Не смогла прочитать эту запись. Возможно, её формат не поддерживается.')});
/* Screen lock/background can dispatch lifecycle changes.
 * Never stop an actively playing track on pagehide: the OS decides if WebKit
 * can continue. A full browser termination remains outside PWA control. */
window.addEventListener('beforeunload',event=>{if(librarySaving){event.preventDefault();event.returnValue=''}});
window.addEventListener('pagehide',()=>{radioStopRecovery();mixCancel();savePosition(true);stopChapterScan()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){mixCancel();savePosition(true);stopChapterScan()}else scheduleChapterScan()});
// Keep object URLs intact in back-forward cache; document teardown frees them.
window.addEventListener('pageshow',event=>{
 if(event.persisted&&tracks.length&&index>=0&&!audio.getAttribute('src')){
  const saved=readPosition();switchTrack(index,false,false,saved?.id===favoriteId(tracks[index])?saved.seconds:0);
 }
});
$('sayviMusicFromComposer')?.addEventListener('click',()=>{
 $('hideInput')?.click();open();
});
previous.disabled=true;next.disabled=true;seek.disabled=true;
updateFavorite();
updatePlay();updateTime();collectionRender();syncMusicRoute();
/* The one global Search can ask for a title already loaded into this
   player. Return only local track metadata; never pretend a streaming
   subscription is connected or fetch arbitrary unlicensed media. */
const musicKey=value=>String(value||'').toLocaleLowerCase('ru-RU')
 .replace(/ё/g,'е').replace(/\.[a-z0-9]{2,5}$/iu,'')
 .trim().replace(/\s+/g,' ');
function searchTracks(query){
 if(remoteDevice()){const q=musicKey(query);return q?remoteDevice().library.filter(x=>musicKey(x.title+' '+x.artist+' '+x.album).includes(q)).slice(0,12).map(x=>({...x,score:80})):[];}
 const q=musicKey(query);
 if(!q||q.length<2)return [];
 const match=window.SEYVEO_SEARCH_MATCH?.prepare(query);
 return localTracks.map((file,i)=>{
  const info=infoFor(file);
  const name=musicKey(info.title),artist=musicKey(info.artist),filename=musicKey(file.name);
  const full=[name,artist,filename].join(' ');
  let score=0,artistScore=0;
  if(match){
   artistScore=match(info.artist);
   score=Math.max(match(info.title),Math.round(artistScore*.85),Math.round(match(full)*.7));
  }else if(name===q||filename===q)score=100;
  else if(name.startsWith(q))score=80;
  else if(name.includes(q))score=65;
  else if(artist===q)score=55;
  else if(full.includes(q))score=40;
  return {title:info.title||safeName(file),artist:info.artist||'',index:i,score,artistScore};
 }).filter(item=>item.score>0).sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,12);
}
function playIndexFromSearch(trackIndex){
 if(remoteDevice()){const row=remoteDevice().library[Number(trackIndex)];return !!row&&remoteControl('select',null,row.id);}
 const idx=Number(trackIndex);
 if(!Number.isSafeInteger(idx)||idx<0||idx>=localTracks.length)return false;
 tracks=localTracks;open();
 return switchTrack(idx,true);
}
function playCollection(ids,startId,reveal=true,playlistShuffle=null){
 if(remoteDevice()){if(typeof playlistShuffle==='boolean'&&ids?.length>1)return false;const id=startId||ids?.[0];return !!id&&remoteControl('select',null,id);}
 if(!Array.isArray(ids))return false;
 const byId=new Map(localTracks.map(file=>[favoriteId(file),file]));
 const order=[...new Set(ids.map(canonicalTrackId))].map(id=>byId.get(id)).filter(Boolean);
 if(!order.length)return false;
 const at=startId?order.findIndex(file=>favoriteId(file)===canonicalTrackId(startId)):playlistShuffle===true?Math.floor(Math.random()*order.length):0;
 if(at<0)return false;
 if(typeof playlistShuffle==='boolean'){shuffle=playlistShuffle&&order.length>1;persistModes()}
 tracks=order;if(reveal)open();const ok=switchTrack(at,true);if(typeof playlistShuffle==='boolean')syncModes();return ok;
}
function playFromSearch(query){
 const q=musicKey(query),hits=searchTracks(q);
 if(!hits.length){
  open();
  sayviMessage(tracks.length
   ?'Такой песни нет среди загруженных файлов. Добавьте запись или выберите трек из списка.'
   :'Пока нет загруженных песен. Добавьте свои аудиофайлы в «Моя музыка».');
  return {status:'missing',count:tracks.length};
 }
 if(hits.length>1){
  open();showQueue();
  sayviMessage('Нашла несколько песен. Выберите нужную из списка.');
  return {status:'multiple',matches:hits};
 }
 const target=remoteDevice();
 const ok=target?!!hits[0].id&&target.online&&remoteControl('select',null,hits[0].id):playIndexFromSearch(hits[0].index);
 return {status:ok?(target?'requested':'started'):'unavailable',track:hits[0]};
}
let localBeforeRadio=null;
function playRadio(stations,id){
 if(isCatalogPreview())closeCatalogPreview();
 if(remoteDevice()){sayviMessage('Для выбора радиостанции переключись на это устройство.');return false;}
 const available=stations.filter(station=>station.radio&&(/^https:\/\//.test(station.stream||'')||(station.id==='krd107'&&['127.0.0.1:8790','localhost:8790'].includes(location.host)&&/^\/api\/seyveo-radio-107\?quality=(256|128)$/.test(station.stream||''))));
 const selected=available.findIndex(station=>station.id===id);if(selected<0)return false;
 if(isRadio()&&tracks[index].id===id){if(audio.paused||audio.ended||audio.error||window.SEYVEO_ADAPTIVE_SOUND?.isPausing?.())play();return true;}
 if(!isRadio()&&tracks[index]&&!tracks[index].radio){savePosition(true);localBeforeRadio={file:tracks[index],order:queueOrder().slice(),seconds:audio.ended?0:Math.max(0,positionPending??audio.currentTime??0)};}
 tracks=available;miniDismissed=false;return switchTrack(selected,true);
}
// Restore the previous local session without changing the route or creating a second player.
function resumeLocalMusic(){
 if(isCatalogPreview())closeCatalogPreview();
 if(remoteDevice()){if(remoteDevice().state?.loaded){if(!remoteDevice().state.playing)remoteControl('play');return true}return false;}
 if(!isRadio()&&tracks[index]&&!tracks[index].radio){if(audio.error)return switchTrack(index,true,true);if(audio.paused||audio.ended||window.SEYVEO_ADAPTIVE_SOUND?.isPausing?.())play();return true}
 if(!localTracks.length)return false;
 const snapshot=localBeforeRadio,saved=readPosition();
 const current=snapshot&&localTracks.includes(snapshot.file)?snapshot.file:saved?localTracks.find(f=>favoriteId(f)===canonicalTrackId(saved.id)):null;
 const file=current||recentFiles.find(f=>localTracks.includes(f));if(!file)return false;
 const seconds=current===snapshot?.file?snapshot.seconds:current&&saved? saved.seconds:0;
 const order=snapshot&&current===snapshot.file?snapshot.order.filter(f=>localTracks.includes(f)):null;
 const restored=order?.includes(file)?{order,at:order.indexOf(file)}:restoreQueueOrder(saved);
 if(restored&&restored.order[restored.at]===file){tracks=restored.order;shuffleOrder=tracks.slice();shufflePosition=restored.at;return switchTrack(restored.at,true,true,seconds)}
 tracks=localTracks;return switchTrack(tracks.indexOf(file),true,false,seconds);
}
// Demo-only entry for the licensed catalog fixture. Local-file behavior
// and storage are unchanged. Only memory-backed synthetic test WAVs are
// accepted here; production streaming requires a protected media gateway.
function studioPreviewCatalog(file,record){
 if(!catalogDemoHost()||remoteDevice()||libraryLoading||!(file instanceof File)||file.size<=0||file.size>128*1024*1024||file.type!=='audio/wav'||!record?.id||typeof record.title!=='string')return false;
 if(!isCatalogPreview()){
  catalogPreviewBefore={tracks:tracks.slice(),file:tracks[index]||null,seconds:Number.isFinite(audio.currentTime)?audio.currentTime:0,shuffleOrder:shuffleOrder.slice(),shufflePosition,homeMusicSession,hasPlayed,miniDismissed};
 }
 catalogPreviewMeta.set(file,{id:record.id});
 const performer=Array.isArray(record.artists)?record.artists.join(', '):'SEYVEO Music';
 trackDescriptions.set(file,{title:record.title,artist:performer,display:performer+' — '+record.title,album:record.album||'SEYVEO Music'});
 hidePanels();tracks=[file];index=0;shuffleOrder=[];shufflePosition=0;
 const ok=switchTrack(0,true);
 if(!ok){closeCatalogPreview();return false}
 return true;
}
function closeCatalogPreview(){
 const before=catalogPreviewBefore;catalogPreviewBefore=null;
 if(!isCatalogPreview())return false;
 stopDiscoveryListen();mixCancel();audio.pause();
 const old=tracks[index];const order=(before?.tracks||[]).filter(f=>f.radio||localTracks.includes(f));
 tracks=order;index=before?.file?tracks.indexOf(before.file):-1;
 if(index<0&&tracks.length)index=0;
 if(index>=0){
  shuffleOrder=(before?.shuffleOrder||[]).filter(f=>tracks.includes(f));shufflePosition=before?.shufflePosition??index;
  switchTrack(index,false,true,before?.file===tracks[index]?before.seconds:0);
 }else{
  ++selectVersion;audio.removeAttribute('src');audio.load();safeRelease();resetChapters(null);positionFile=null;positionSource='';positionPending=null;
  setPlayerTitle('Музыка');artist.textContent='Выберите композицию';previous.disabled=next.disabled=true;updateFavorite();
 }
 trackDescriptions.delete(old);homeMusicSession=before?.homeMusicSession??false;hasPlayed=before?.hasPlayed??false;miniDismissed=before?.miniDismissed??false;updatePlay();syncResume();return true;
}
// Shared transport API for the studio; no independent playback session.
function studioSelect(file,autoplay=true){if(!file)return false;if(!isRadio()&&tracks[index]===file){if(autoplay){miniDismissed=false;syncResume();if(audio.paused)smoothPlay()?.catch?.(()=>{})}return true}let at=tracks.indexOf(file);if(isRadio()||at<0){at=localTracks.indexOf(file);if(at<0)return false;tracks=localTracks}return switchTrack(at,autoplay)}
function studioSeek(fraction){
 if(remoteDevice())return remoteControl('seek',fraction);
 if(isRadio()||index<0||!Number.isFinite(fraction)||!Number.isFinite(audio.duration)||audio.duration<=0)return false;
 mixCancel();clearTimeout(seekTimer);seekTimer=0;seekPreview=null;
 try{audio.currentTime=Math.max(0,Math.min(1,fraction))*audio.duration;updateTime();savePosition(true);return true}catch{return false}
}
function restartCurrentQueue(){
 if(remoteDevice())return false;
 if(!tracks.length||isRadio()||!queueFinished)return false;
 const order=queueOrder();if(!order.length)return false;
 const first=tracks.indexOf(order[0]);if(first<0)return false;
 if(shuffle){shuffleOrder=order;shufflePosition=0}
 const started=switchTrack(first,true,true);
 if(!started){queueFinished=true;updatePlay()}
 return started;
}
function ambientTrack(){const file=tracks[index];if(!file)return null;const info=infoFor(file);const art=file.radio?file.artwork:(trackThumbnails.get(file)||coverDataURL);return {title:info.title||file.name||'',artist:info.artist||'',artwork:typeof art==='string'?art:null,favorite:!file.radio&&isFavorite(file),canNavigate:tracks.length>1||chapterRows.length>1,radio:!!file.radio};}
const localMusic={
 studioPreviewCatalog,closeCatalogPreview,
 restartCurrentQueue,ambientTrack,hideMiniRemote,studioSelect,studioSeek,studioImport:ingest,studioToggle:play,studioNavigate:direction=>navigateTrack(direction,false),toggleCurrentFavorite:toggleFavorite,setCurrentFavorite,studioShuffle:()=>shuffleButton?.click(),studioRepeat:()=>repeatButton?.click(),studioQueue:()=>!isRadio()&&tracks.length?queueOrder():localTracks.slice().reverse(),queueFileAction,queueCollection,queueSnapshot,removeNextFromQueue,closeTrackContext:()=>trackContextClose?.(),isFavoriteTrack:isFavorite,queueSelect,queueHeading,queueAutoplayButton,bindQueueGesture,bindQueueContext,openTrackContextById,renderCurrentMenu,toggleAutoplayNext,studioPlayCollection:(ids,startId)=>playCollection(ids,startId,false),
 playRadio,resumeLocalMusic,replaySummary,replayPortrait,enrichReplayPortrait,discoveryTaste,sharedGenreTaste,genreTasteTags,removeRecentHistory,removeFavoriteFromList,removeLibraryTracks,
 understand,open,minimize:minimizeMusic,openQueue:showQueue,toggleQueue,closePanels:hidePanels,
 searchTracks,playFromSearch,playIndexFromSearch,playCollection,canonicalTrackId,refreshMini:syncResume,prepareTrackPreview,
 // Read-only access to the selected local File for optional visual analysis.
 rhythmFile:()=>isRadio()?null:tracks[index]||null,
 diagnostics:()=>({title:index>=0?infoFor(tracks[index]).title:null,artist:index>=0?infoFor(tracks[index]).artist:null,mixPhase:mix?.phase||'idle',mixSkipReason,preload:nextPreload?nextPreload.deck.readyState>=3?'ready':'loading':mixPrep?mixPrep.buffer?'ready':'preparing':'idle',activeDecks:Number(!audio.paused&&!audio.ended)+Number(!!mix&&!mix.deck.paused&&!mix.deck.ended),radioRetry,radioFallback,beatMode:lastBeatMode,beatError:lastBeatError,harmony:lastHarmony,harmonyWindow:lastHarmonyWindow,counts:{...soundLabCounts},transitionTrace:transitionTrace.slice()}),
 recognitionLibrary:()=>localTracks.map(file=>{const info=infoFor(file);return {id:favoriteId(file),file,title:info.title||safeName(file),artist:info.artist||'Моя музыка',album:info.album||''}}),
 browseTracks:()=>localTracks.map((file,i)=>({index:i,artKey:favoriteId(file),moodProfile:(()=>{const p=window.SEYVEO_ADAPTIVE_SOUND?.profileFor?.(file);return p?{bpm:p.bpm,tempoConfidence:p.tempoConfidence,signal:p.moodSignal}:null})(),saved:savedTrackIds.has(favoriteId(file)),title:infoFor(file).title||safeName(file),artist:infoFor(file).artist||'Моя музыка',album:infoFor(file).album||'',genre:portraitGenre(infoFor(file).genre),genreTags:genreTasteTags(infoFor(file).genre),favorite:isFavorite(file),addedAt:libraryAddedAt.get(file)||0,playedAt:recentPlayedAt.get(file)||0,artwork:trackThumbnails.get(file)||null})),
 frequentTracks:()=>{const totals=new Map();for(const bucket of Object.values(replayMonths))for(const [key,row] of Object.entries(bucket.items||{}))if(key.startsWith('file:')){const id=canonicalTrackId(key.slice(5));totals.set(id,(totals.get(id)||0)+(Number(row.seconds)||0))}return window.SEYVEO_MUSIC.browseTracks().filter(row=>totals.has(row.artKey)).sort((a,b)=>totals.get(b.artKey)-totals.get(a.artKey)).map(row=>({...row,seconds:totals.get(row.artKey)}))},
 recentTracks:()=>recentFiles.filter(file=>localTracks.includes(file)).map(file=>({index:localTracks.indexOf(file),artKey:favoriteId(file),title:infoFor(file).title||safeName(file),artist:infoFor(file).artist||'Моя музыка',artwork:trackThumbnails.get(file)||null,playedAt:recentPlayedAt.get(file)||0})),
 state:()=>Object.freeze({
  libraryLoading,libraryCount:localTracks.length,librarySaving:librarySaving>0,savedCount:savedSongCount(),
  loaded:tracks.length,trackIndex:index,trackId:!isRadio()&&tracks[index]?favoriteId(tracks[index]):null,playing:!!tracks.length&&!audio.paused&&!audio.ended,shuffle,repeat,autoplayNext,autoMix,
  homeSession:homeMusicSession,queueFinished,
  source:isCatalogPreview()?'catalog-demo':isRadio()?'radio':'local-file',stationId:isRadio()?tracks[index].id:null,quality:isRadio()?(radioFallback?tracks[index].fallbackQuality:tracks[index].quality):null,connectedServices:0
 })
};
let devicePaintKey='',deviceQueueRows=null,deviceQueueMode='',deviceLibraryRows=null,deviceWasSelected=false;
function deviceMediaSession(){
 const target=remoteDevice();if(!target||!navigator.mediaSession)return;
 const s=target.state||{},ms=navigator.mediaSession;
 try{if(typeof MediaMetadata==='function')ms.metadata=new MediaMetadata({title:s.title||'SEYVEO Connect',artist:s.artist||'Компьютер',album:'SEYVEO Connect'});ms.playbackState=target.online&&s.playing?'playing':'paused'}catch{}
 for(const [name,fn] of Object.entries({play:()=>remoteControl('play'),pause:()=>remoteControl('pause'),previoustrack:()=>remoteControl('previous'),nexttrack:()=>remoteControl('next'),seekto:e=>{if(s.duration)remoteControl('seek',Math.min(1,Math.max(0,e.seekTime/s.duration)))}})){try{ms.setActionHandler(name,fn)}catch{}}
}
function renderDeviceQueue(){
 const t=remoteDevice();if(!t||!queueOpen)return;
 const rows=collectionMode==='favorites'?t.library.filter(x=>x.favorite):t.queue;
 collection.dataset.collectionMode=collectionMode;collection.hidden=false;collection.replaceChildren();
 const header=document.createElement('div');header.className='sv-collection-head';
 const title=document.createElement('h2');title.className='sv-music-collection-label';title.textContent=collectionMode==='favorites'?'Избранное · ПК':'Очередь · ПК';
 const close=document.createElement('button');close.type='button';close.className='sv-music-panel-close sv-queue-grabber';close.setAttribute('aria-label','Закрыть список');close.textContent='−';close.onclick=hidePanels;header.append(title,close);collection.append(header);
 if(collectionMode==='tracks')queueHeading(collection,'Далее','Очистить',()=>remoteControl('queue-clear'));
 const list=document.createElement('div');list.className='sv-collection-list';
 for(const item of rows){const row=document.createElement('div');row.className='sv-music-track-row';const b=document.createElement('button');b.type='button';b.className='sv-music-library-track';b.textContent=item.title+(item.artist?' · '+item.artist:'');b.disabled=!t.online;b.onclick=()=>remoteControl(collectionMode==='favorites'?'select':'queue-select',null,item.id);row.append(b);
 if(collectionMode==='tracks'&&item.id!==t.state?.trackId){const remove=document.createElement('button');remove.type='button';remove.textContent='−';remove.setAttribute('aria-label','Убрать из очереди');remove.disabled=!t.online;remove.onclick=()=>remoteControl('queue-remove',null,item.id);row.append(remove)}
 list.append(row)}
 if(!rows.length){const empty=document.createElement('p');empty.textContent=t.loading?'Загружаю музыку…':'Нет треков';list.append(empty)}
 collection.append(list);deviceQueueRows=t.queue;deviceQueueMode=collectionMode;syncQueueToggle();
}
function paintDevice(){
 const target=remoteDevice();if(!target)return;
 const s=target.state||{},loaded=!!s.loaded,playing=target.online&&!!s.playing;
 page.dataset.connectTarget='pc';
 const key=JSON.stringify([target.online,s.trackId,s.title,s.artist,loaded,playing,s.radio,s.favorite,s.canNavigate,target.loading,location.hash,page.dataset.musicView,miniDismissed]);
 const libraryChanged=deviceLibraryRows!==target.library,queueChanged=deviceQueueRows!==target.queue;
 if(key!==devicePaintKey||libraryChanged){
  devicePaintKey=key;deviceLibraryRows=target.library;
  clearArtwork();setPlayerTitle(s.title||'Компьютер',false);artist.textContent=!target.online?(target.loading?'Подключение…':'Нет связи с ПК'):[s.artist,'Компьютер'].filter(Boolean).join(' · ');
  page.classList.toggle('sv-music-playing',playing);page.classList.toggle('sv-music-empty',!loaded);page.classList.toggle('sv-music-radio-player',!!s.radio);
  player.disabled=!target.online;player.setAttribute('aria-pressed',String(playing));player.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');$('sayviMusicPlayIcon')?.setAttribute('d',playing?'M8 5v14M16 5v14':'M8 5.5 18 12 8 18.5z');
  previous.disabled=next.disabled=!target.online||!s.canNavigate;syncModes();updateFavorite();
  if(mini){const inline=miniOnMusicHome();if(inline){if(mini.parentNode!==miniHomeSlot)miniHomeSlot.append(mini)}else if(miniOrigin.parentNode&&mini.parentNode!==miniOrigin.parentNode)miniOrigin.parentNode.insertBefore(mini,miniOrigin.nextSibling);
   mini.classList.toggle('sv-music-mini-inline',inline);mini.classList.toggle('is-playing',playing);
   mini.hidden=true;if(miniTitle)miniTitle.textContent=s.title||'Компьютер';if(miniArtist)miniArtist.textContent=s.artist||'Компьютер';if(miniPlay){miniPlay.disabled=!target.online;miniPlay.setAttribute('aria-pressed',String(playing));miniPlay.setAttribute('aria-label',playing?'Пауза':'Воспроизвести')}if(miniNext)miniNext.disabled=next.disabled;miniIcon?.setAttribute('d',playing?'M8 6v12M16 6v12':'M8 5.5 18 12 8 18.5z');renderMiniCover(s.trackId||null,null)}
  deviceMediaSession();document.dispatchEvent(new CustomEvent('seyveo:music-state',{detail:{loaded,playing,hasPlayed:loaded}}));
 }
 if(queueOpen&&(queueChanged||libraryChanged||deviceQueueMode!==collectionMode))renderDeviceQueue();
 if(!queueOpen)deviceQueueRows=target.queue;
 updateTime();
}
function refreshDevice(){
 const target=remoteDevice();
 if(target){if(!deviceWasSelected){deviceWasSelected=true;miniDismissed=false;devicePaintKey='';hidePanels()}paintDevice();return}
 if(!deviceWasSelected)return;
 deviceWasSelected=false;devicePaintKey='';deviceQueueRows=null;deviceLibraryRows=null;delete page.dataset.connectTarget;hidePanels();
 player.disabled=false;if(miniPlay)miniPlay.disabled=false;const file=tracks[index];setPlayerTitle(file?infoFor(file).title:'Моя музыка',false);artist.textContent=file?infoFor(file).artist||'Моя музыка':'';clearArtwork();if(coverDataURL)showArtwork();updateFavorite();mediaSession();updatePlay();updateTime();
}
window.SEYVEO_MUSIC=Object.freeze({...localMusic,refreshDevice,deviceMessage:sayviMessage,
 state:()=>{const t=remoteDevice();if(!t)return localMusic.state();const s=t.state||{};return {...localMusic.state(),libraryLoading:t.loading,libraryCount:t.library.length,savedCount:0,loaded:s.loaded?1:0,trackIndex:s.loaded?0:-1,trackId:s.trackId||null,playing:t.online&&!!s.playing,homeSession:!!s.loaded,queueFinished:false,source:s.radio?'radio':'remote-pc',connectedServices:t.online?1:0}},
 ambientTrack:()=>{const t=remoteDevice();return t?(t.state?.loaded?{...t.state,artwork:null}:null):localMusic.ambientTrack()},
 diagnostics:()=>{const t=remoteDevice();return t?{title:t.state?.title||null,artist:t.state?.artist||null,activeDecks:0}:localMusic.diagnostics()},
 browseTracks:()=>remoteDevice()?.library||localMusic.browseTracks(),
 recentTracks:()=>remoteDevice()?[]:localMusic.recentTracks(),frequentTracks:()=>remoteDevice()?[]:localMusic.frequentTracks(),
 playbackPosition:()=>{const t=remoteDevice();return t?{position:t.state?.position||0,duration:t.state?.duration||0}: {position:audio.currentTime||0,duration:audio.duration||0}},
 playbackVolume:()=>{const t=remoteDevice();return t?{available:t.online&&!!t.state?.loaded,value:t.state?.volume??0}:{available:window.SEYVEO_ADAPTIVE_SOUND?.state?.().gainAvailable??true,value:audio.muted?0:window.SEYVEO_ADAPTIVE_SOUND?.baseVolume?.()??audio.volume}},
 setPlaybackVolume:value=>remoteDevice()?remoteControl('volume',value):window.SEYVEO_ADAPTIVE_SOUND?.setBaseVolume?.(value)??false,
 queueSnapshot:()=>{const t=remoteDevice();return t?{current:t.queue.find(x=>x.id===t.state?.trackId)||null,upcoming:t.queue.filter(x=>x.id!==t.state?.trackId)}:localMusic.queueSnapshot()},
 studioQueue:()=>remoteDevice()?.queue||localMusic.studioQueue(),
 rhythmFile:()=>{const t=remoteDevice();return t?t.queue.find(x=>x.id===t.state?.trackId)||null:localMusic.rhythmFile()},
 recognitionLibrary:()=>{const t=remoteDevice();return t?t.library.map(x=>({...x,file:t.queue.find(q=>q.id===x.id)||x})):localMusic.recognitionLibrary()},
 queueSelect:(file,autoplay=true)=>remoteDevice()?remoteControl('queue-select',null,file?.id):localMusic.queueSelect(file,autoplay),
 studioSelect:(file,autoplay=true)=>remoteDevice()?remoteControl('select',null,file?.id):localMusic.studioSelect(file,autoplay),
 queueFileAction:(file,action)=>remoteDevice()?remoteControl('queue-'+action,null,file?.id):localMusic.queueFileAction(file,action)
});
libraryQueue=restoreLibrary();
})();