/* SEYVEO Music · quiet smart actions. No uploads, new player or equalizer. */
(function(host,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(host)api.install(host);
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const syncsafe=(b,i)=>((b[i]&127)<<21)|((b[i+1]&127)<<14)|((b[i+2]&127)<<7)|(b[i+3]&127);
 const ascii=(b,i,n)=>String.fromCharCode(...b.subarray(i,i+n));
 const uint=(b,i)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(i);
 function takeText(b,pos,enc){
  const step=enc===1||enc===2?2:1;
  let end=pos;
  while(end+step<=b.length){
   if(b[end]===0&&(step===1||b[end+1]===0))break;
   end+=step;
  }
  let bytes=b.subarray(pos,end),label=enc===0?'windows-1252':enc===3?'utf-8':enc===2?'utf-16be':'utf-16le';
  if(enc===1&&bytes[0]===0xfe&&bytes[1]===0xff)label='utf-16be';
  let text='';try{text=new TextDecoder(label).decode(bytes).replace(/\u0000/g,'').trim()}catch{}
  return {text,next:Math.min(b.length,end+step)};
 }
 function embeddedLyrics(b){
  if(b.length<10||ascii(b,0,3)!=='ID3'||![3,4].includes(b[3])||(b[5]&0xc0))return null;
  const version=b[3],end=Math.min(b.length,10+syncsafe(b,6));let plain=null;
  for(let pos=10;pos+10<=end;){
   const id=ascii(b,pos,4),size=version===4?syncsafe(b,pos+4):uint(b,pos+4);
   if(!/^[A-Z0-9]{4}$/.test(id)||!size||pos+10+size>end)break;
   const flags=b[pos+9],f=b.subarray(pos+10,pos+10+size);pos+=10+size;
   if(flags||f.length<6||f[0]>3)continue;
   const enc=f[0];
   if(id==='SYLT'&&f[4]===2){
    let at=takeText(f,6,enc).next;const lines=[];
    while(at+4<f.length&&lines.length<3000){
     const t=takeText(f,at,enc);at=t.next;if(at+4>f.length)break;
     const time=uint(f,at)/1000;at+=4;
     if(t.text)lines.push({time,text:t.text});
    }
    if(lines.length)return {timed:true,lines:lines.sort((a,b)=>a.time-b.time)};
   }
   if(id==='USLT'){
    const start=takeText(f,4,enc).next;
    const t=takeText(f,start,enc).text;
    if(t)plain={timed:false,lines:t.split(/\r?\n/).map(text=>({text})).filter(x=>x.text.trim())};
   }
  }
  return plain;
 }
 async function readEmbedded(file){
  if(!file?.slice||!/\.mp3$/i.test(file.name))return null;
  const h=new Uint8Array(await file.slice(0,10).arrayBuffer());
  if(h.length!==10||ascii(h,0,3)!=='ID3')return null;
  const size=10+syncsafe(h,6);if(size>2000000||size>file.size)return null;
  return embeddedLyrics(new Uint8Array(await file.slice(0,size).arrayBuffer()));
 }
 function activeLine(lines,time){
  let low=0,high=lines.length-1,answer=-1;
  while(low<=high){const mid=(low+high)>>1;if(lines[mid].time<=time){answer=mid;low=mid+1}else high=mid-1}
  return answer;
 }
 function lyricWindow(lines,index,duration){
  const line=lines[index];if(!line)return null;
  const next=lines[index+1]?.time;
  const wordEnd=Array.isArray(line.words)?line.words.reduce((end,v)=>Number.isFinite(v?.end)?Math.max(end,v.end):end,0):0;
  let end=Number.isFinite(line.end)&&line.end>line.time?Math.max(line.end,wordEnd):wordEnd>line.time?wordEnd:Math.min(line.time+8,Number.isFinite(next)?next:Infinity);
  if(Number.isFinite(next)&&next>line.time)end=Math.min(end,next);
  if(Number.isFinite(duration)&&duration>line.time)end=Math.min(end,duration);
  return {start:line.time,end:Math.max(line.time+.1,end)};
 }
 function lyricGap(lines,time,duration,index=activeLine(lines,time)){
  if(index<0)return lines[0]?.time>time+1?'intro':'';
  const window=lyricWindow(lines,index,duration),next=lines[index+1]?.time;
  return window&&time>window.end+1.25&&(!Number.isFinite(next)||time<next-.15)?'gap':'';
 }
 function draftCoverage(data,duration){
  const lines=Array.isArray(data?.lines)?data.lines:[];
  const sorted=lines.filter(x=>Number.isFinite(x?.time)).slice().sort((a,b)=>a.time-b.time);
  let largest=0,cursor=0,covered=0;
  for(let i=0;i<sorted.length;i++){
   const line=sorted[i],end=lyricWindow(sorted,i,duration)?.end||line.time;
   largest=Math.max(largest,line.time-cursor);
   covered+=Math.max(0,end-Math.max(cursor,line.time));
   cursor=Math.max(cursor,end);
  }
  if(Number.isFinite(duration)&&duration>0)largest=Math.max(largest,duration-cursor);
  return {count:sorted.length,covered,largest};
 }
 function needsDraftReview(data,duration=data?.duration){
  if(!data?.draft||!data.timed||data.userEdited)return false;
  const c=draftCoverage(data,duration);
  return c.count<=2||c.largest>=45||(Number.isFinite(duration)&&duration>=90&&c.count<8)||(!Number.isFinite(duration)&&c.count<8);
 }
 function needsDraftUpgrade(data,target=2){
  return !!(data?.draft&&data.timed&&!data.userEdited&&(data.recognitionVersion||1)<target&&(data.autoReviewVersion||0)<target);
 }
 function preferDraft(old,candidate){
  if(!old?.lines?.length)return candidate;
  if(!old.draft||old.userEdited)return old;
  const duration=candidate?.duration||old.duration;
  const before=draftCoverage(old,duration),after=draftCoverage(candidate,duration);
  if(after.covered>=before.covered*.85&&(after.largest<=before.largest+10||after.count>=before.count*1.5))return candidate.vocalAttempted&&candidate.recognitionVersion!==3?{...candidate,autoReviewVersion:3}:candidate;
  return {...old,autoReviewVersion:candidate.vocalAttempted?3:candidate.recognitionVersion||2,...(Number.isFinite(duration)?{duration}:{})};
 }
 function adjustedLyricTime(time,offset){
  return Math.max(0,time+Math.max(-15,Math.min(15,Number(offset)||0)));
 }
 function sleepMinutes(q){
  const m=q.match(/^(?:выключи|останови|поставь на паузу)\s+музыку\s+через\s+(\d{1,3})\s*(?:минут[уы]?|мин\.?)$/i);
  if(!m)return null;const n=Number(m[1]);return n>=1&&n<=180?n:null;
 }
 function install(w){
  const d=w.document,$=id=>d.getElementById(id),audio=$('sayviMusicAudio'),page=$('sayviMusicPage');
  if(!audio||!page||w.SEYVEO_MUSIC_SMART)return;
  const music=()=>w.SEYVEO_MUSIC;
  const loaded=()=>!!music()?.state?.().loaded&&music().state().trackIndex>=0;
  let notifyTimer=0;
  const notify=t=>{const el=$('sayviMusicStatus');if(!el)return;w.clearTimeout(notifyTimer);el.textContent=t;el.hidden=false;notifyTimer=w.setTimeout(()=>{if(el.textContent===t){el.textContent='';el.hidden=true}},3500)};
  const dialog=$('svSmartMusicSheet'),body=$('svSmartMusicBody'),title=$('svSmartMusicTitle');
  const karaokePanel=$('svInlineKaraoke'),karaokeBody=$('svInlineKaraokeBody'),karaokeSettings=$('svInlineKaraokeSettings'),karaokeTools=$('svInlineKaraokeTools');
  let lyricAbort=null,lyricFile=null,lyricGeneration=0,lyricsActive=false,lyricOffset=0;
  let activeWords=[],lyricRows=[],lastLyricTime=-1,lyricScrollTarget=null,lyricScrollDeadline=0,lyricWatch=0,lastGap='',lyricDebug=false,lyricDebugAt=0;
  function cancelLyric(){lyricAbort?.abort();lyricAbort=null}
  const close=()=>{cancelRecognition();w.SEYVEO_SOUND_LAB?.restore?.();if(dialog?.open)dialog.close();++generation;mode=''};
  let generation=0,mode='',lyricData=null,current=-2,deadline=0,timer=0,originalVolume=null;
  function show(label,kind){
   if(!dialog||!body)return false;
   if(kind!=='recognize')cancelRecognition();
   w.SEYVEO_SOUND_LAB?.restore?.();
   ++generation;mode=kind;dialog.dataset.musicSheet=kind;title.textContent=label;body.replaceChildren();
   if(!dialog.open){try{dialog.showModal()}catch{return false}}return true;
  }
  function message(t){const p=d.createElement('p');p.className='sv-smart-music-message';p.textContent=t;body.append(p);return p}
  function action(label,fn){const b=d.createElement('button');b.type='button';b.className='sv-smart-music-choice';b.textContent=label;b.addEventListener('click',fn);body.append(b);return b}
  $('svSmartMusicClose')?.addEventListener('click',close);
  dialog?.addEventListener('close',()=>{if(dialog.open)return;w.SEYVEO_SOUND_LAB?.restore?.();++generation;mode='';delete dialog.dataset.musicSheet});
  dialog?.addEventListener('click',e=>{if(e.target===dialog)close()});
  d.addEventListener('seyveo:music-view',e=>{if(e.detail?.view!=='player'&&dialog?.open)close()});
  let recognitionCancel=null,recognitionApproved=false,recognitionSource='';
  const canCaptureDevice=()=>!!(w.isSecureContext&&w.navigator.mediaDevices?.getDisplayMedia&&w.MediaRecorder);
  function cancelRecognition(){const cancel=recognitionCancel;recognitionCancel=null;recognitionSource='';cancel?.()}
  dialog?.addEventListener('close',cancelRecognition);
  w.addEventListener('pagehide',cancelLyric);
  w.addEventListener('pagehide',cancelRecognition);
  d.addEventListener('visibilitychange',()=>{if(d.hidden&&mode==='recognize'&&recognitionSource!=='device'){cancelRecognition();close()}});
  // One lightweight, reusable vector button. No second microphone or audio graph.
  const recognitionOrbMarkup='<svg class="sv-recognition-orb" viewBox="0 0 200 200" aria-hidden="true" focusable="false"><circle class="sv-recognition-ring" cx="100" cy="100" r="95" opacity=".22"/><circle class="sv-recognition-ring" cx="100" cy="100" r="81" opacity=".34"/><circle class="sv-recognition-ring" cx="100" cy="100" r="66" opacity=".50"/><circle class="sv-recognition-ring" cx="100" cy="100" r="51" opacity=".68"/><circle class="sv-recognition-core" cx="100" cy="100" r="44"/><g class="sv-recognition-wave"><path d="M69 89v22M79 78v44M89 69v62M100 60v80M111 74v52M121 84v32M131 92v16"/></g></svg>';
  function recognitionOrbButton(id,label,hint,fn,listening=false){
   const b=d.createElement('button');b.type='button';b.id=id;b.className='sv-recognition-orb-button';
   if(listening)b.classList.add('is-listening');
   b.setAttribute('aria-label',listening?'Отменить распознавание':'Начать распознавание');
   b.innerHTML=recognitionOrbMarkup;
   const title=d.createElement('strong');title.textContent=label;
   b.append(title);if(hint){const sub=d.createElement('small');sub.textContent=hint;b.append(sub);}
   b.addEventListener('click',fn);body.append(b);return b;
  }
  function recognitionIdle(version,notice=''){
   if(version!==generation||mode!=='recognize'||!dialog?.open)return;
   body.replaceChildren();
   const start=recognitionOrbButton('svRecognitionStart','Распознать музыку','',()=>{recognitionApproved=true;recordRecognition(version,canCaptureDevice()?'device':'microphone')});
   if(canCaptureDevice())start.setAttribute('aria-description','Сначала доступный звук устройства, затем микрофон при необходимости. При отмене выбора источника запись не начинается.');
   if(notice){
    const toast=d.createElement('p');toast.className='sv-recognition-toast';toast.setAttribute('role','status');
    body.append(toast);toast.textContent=notice;
    w.setTimeout(()=>{if(toast.isConnected)toast.remove()},6000);
   }
  }
  function recognitionSheet(quick=false){
   cancelRecognition();
   if(!show('Распознать музыку','recognize'))return;
   recognitionIdle(generation);
   w.SEYVEO_MUSIC_FINGERPRINT?.schedule();
  }
  async function recordRecognition(version,source='microphone'){
   if(version!==generation||mode!=='recognize')return;
   cancelRecognition();body.replaceChildren();
   const engine=w.SEYVEO_MUSIC_FINGERPRINT;
   const device=source==='device';
   if(!w.isSecureContext||!w.MediaRecorder||(device?!canCaptureDevice():!w.navigator.mediaDevices?.getUserMedia)){recognitionIdle(version,device?'Звук устройства недоступен в этом браузере':'Микрофон недоступен в этом браузере');return}
   if(!engine?.state().supported){recognitionIdle(version,'Распознавание пока недоступно');return}
   engine.setListening(true);recognitionSource=source;
   const valid=()=>version===generation&&mode==='recognize'&&dialog?.open&&!cancelled;
   let stream=null,recorder=null,timer=0,cancelled=false;
   const controller=new AbortController();
   function release(){if(timer){w.clearTimeout(timer);timer=0}stream?.getTracks().forEach(t=>t.stop());stream=null}
   recognitionCancel=()=>{cancelled=true;controller.abort();if(recorder&&recorder.state!=='inactive'){try{recorder.stop()}catch{}}release();engine.setListening(false)};
   // Explicit start also stops our own audio, so the microphone can hear
   // the external source. Never automatically resume or restart the mic.
   if(!device&&!audio.paused)audio.pause();
   const listeningButton=recognitionOrbButton('svRecognitionStop','Сэйви слушает','',()=>{cancelRecognition();close()});
   listeningButton.setAttribute('aria-label','Отменить распознавание');
   try{
    stream=await (device?w.navigator.mediaDevices.getDisplayMedia({video:true,audio:true,systemAudio:'include'}):w.navigator.mediaDevices.getUserMedia({audio:true,video:false}));
    if(!valid()){release();return}
    if(!stream.getAudioTracks().length){
     cancelRecognition();
     if(device&&!d.hidden&&w.navigator.mediaDevices?.getUserMedia){void recordRecognition(version,'microphone');return}
     recognitionIdle(version,'Звук недоступен. Попробуйте ещё раз.');return
    }
    const audioOnly=new w.MediaStream(stream.getAudioTracks());
    const options=['audio/mp4','audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/webm'].find(t=>w.MediaRecorder.isTypeSupported?.(t));
    recorder=new w.MediaRecorder(audioOnly,options?{mimeType:options}:undefined);
    const chunks=[];let size=0;
    recorder.ondataavailable=e=>{if(e.data.size){size+=e.data.size;if(size<=2*1024*1024)chunks.push(e.data)}};
    recorder.onerror=()=>{if(!valid())return;cancelRecognition();recognitionIdle(version,'Не удалось записать звук');};
    recorder.onstop=async()=>{
     release();
     if(!valid())return;
     listeningButton.classList.remove('is-listening');
     listeningButton.querySelector('strong').textContent='Сэйви слушает';
     try{
      const blob=new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type||'audio/webm'});
      if(!blob.size||size>2*1024*1024)throw Error('clip');
      const data={result:await engine.recognize(blob,{signal:controller.signal})};if(!valid())return;
      if(!data.result){
       if(device&&!d.hidden&&w.navigator.mediaDevices?.getUserMedia){void recordRecognition(version,'microphone');return}
       recognitionIdle(version,'Не нашёл песню в медиатеке');return
      }
      body.replaceChildren();
      {
       const name=d.createElement('strong');name.className='sv-adaptive-tagline';name.textContent=data.result.title;body.append(name);message(data.result.artist);
       if(data.result.album)message(data.result.album);
       action('Включить песню',()=>{const items=music()?.recognitionLibrary?.()||[];const i=items.findIndex(x=>x.id===data.result.id);if(i<0){message('Песня удалена из медиатеки.');return}close();music()?.playIndexFromSearch?.(i)});
       const save=action('В блокнот',()=>{
        const text=[data.result.title,data.result.artist].filter(Boolean).join(' — ');
        const saved=w.SEYVEO_MUSIC_NOTE?.save(text,'music-recognition');
        if(saved?.ok){save.disabled=true;save.querySelector('span').textContent='Записано в блокнот';}
        else {feedback.hidden=false;feedback.textContent='Не удалось сохранить запись.';}
       });
       save.classList.add('sv-recognition-result-action');
       save.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M8 3v18M3 7h4M3 12h4M3 17h4M11 8h6M11 12h6"/></svg><span>В блокнот</span>';
       const feedback=message('');feedback.hidden=true;feedback.setAttribute('role','status');
       const copy=action('Копировать название',async()=>{try{await w.navigator.clipboard.writeText([data.result.artist,data.result.title].filter(Boolean).join(' — '));copy.querySelector('span').textContent='Скопировано';}catch{feedback.hidden=false;feedback.textContent='Не удалось скопировать.';}});
       copy.classList.add('sv-recognition-result-action');
       copy.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12"/></svg><span>Копировать название</span>';
      }
      action('Распознать ещё',recognitionSheet);
     }catch{if(valid())recognitionIdle(version,'Не удалось распознать звук')}
     finally{if(valid()){recognitionCancel=null;recognitionSource='';engine.setListening(false)}}
    };
    for(const track of stream.getAudioTracks())track.addEventListener('ended',()=>{if(recorder.state!=='inactive')recorder.stop()},{once:true});
    recorder.start();listeningButton.classList.add('is-listening');
    timer=w.setTimeout(()=>{if(recorder.state!=='inactive')recorder.stop();release()},10000);
   }catch(error){release();if(valid()){
    cancelRecognition();
    // An explicit cancellation or refusal of screen/audio sharing must not start another capture.
    if(device&&!d.hidden&&w.navigator.mediaDevices?.getUserMedia&&!['NotAllowedError','AbortError','PermissionDeniedError'].includes(error?.name)){void recordRecognition(version,'microphone');return}
    const notice=device?(error?.name==='NotAllowedError'||error?.name==='AbortError'?'Захват звука отменён':'Не удалось получить звук устройства'):
     error?.name==='NotAllowedError'||error?.name==='PermissionDeniedError'?'Разрешите доступ к микрофону':
     error?.name==='NotFoundError'||error?.name==='DevicesNotFoundError'?'Микрофон не найден':
     error?.name==='NotReadableError'?'Микрофон занят или недоступен':'Не удалось включить микрофон';
    recognitionIdle(version,notice);
   }}
  }
  $('svMusicRecognizeHome')?.addEventListener('click',recognitionSheet);
  $('svMusicRecognizeQuick')?.addEventListener('click',()=>recognitionSheet(true));
  $('svRadioRecognizeQuick')?.addEventListener('click',()=>recognitionSheet(true));
  function shareData(){
   if(!loaded())return null;
   const name=($('sayviMusicTrack')?.dataset.fullTitle||$('sayviMusicTrack')?.textContent)?.trim()||'Музыка';
   const artist=($('sayviMusicTrack')?.dataset.fullArtist??$('sayviMusicArtist')?.textContent??'').trim();
   return {title:name,text:[name,artist==='Моя музыка'?'':artist].filter(Boolean).join(' — ')+'\nSEYVEO Music'};
  }
  function share(){
   const data=shareData();if(!data){notify('Сначала включите песню или радио.');return false}
   if(!show('Поделиться музыкой','share'))return false;
   const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
   const row=d.createElement('div');row.className='sv-share-track';
   const art=d.createElement('div');art.className='sv-share-art';art.setAttribute('aria-hidden','true');
   const original=$('sayviMusicArtwork'),image=original&&!original.hidden?w.getComputedStyle(original).backgroundImage:'none';
   if(image&&image!=='none'&&image.startsWith('url('))art.style.backgroundImage=image;
   else art.innerHTML=glyph('<path d="M9 18V5l12-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2.4"/><ellipse cx="18" cy="16" rx="3" ry="2.4"/>');
   const meta=d.createElement('div');meta.className='sv-share-meta';
   const track=d.createElement('strong');track.textContent=data.title;meta.append(track);
   const artist=($('sayviMusicTrack')?.dataset.fullArtist??$('sayviMusicArtist')?.textContent??'').trim();if(artist&&artist!=='Моя музыка'){const el=d.createElement('span');el.textContent=artist;meta.append(el)}
   const brand=d.createElement('small');brand.textContent='SEYVEO Music';meta.append(brand);row.append(art,meta);body.append(row);
   const choice=(label,path,fn)=>{const button=action(label,fn);const span=d.createElement('span');span.textContent=label;button.innerHTML=glyph(path);button.append(span);return button};
   if(w.navigator.share)choice('Поделиться названием','<path d="M12 15V3m-4 4 4-4 4 4M7 10H5v11h14V10h-2"/>',async()=>{try{await w.navigator.share(data);close()}catch(e){if(e.name!=='AbortError')message('Не удалось открыть системное меню.')}});
   choice('Копировать название','<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/>',async()=>{try{await w.navigator.clipboard.writeText(data.text);close();notify('Название скопировано.')}catch{message('Не удалось скопировать. Выделите текст вручную.')}});
   const file=music()?.rhythmFile?.();let canShareFile=false;
   try{canShareFile=!!file&&!!w.navigator.share&&!!w.navigator.canShare?.({files:[file]})}catch{}
   if(canShareFile)choice('Отправить аудиофайл','<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V10l-7-7Zm0 0v7h7M12 16v-4l4-1v4"/><ellipse cx="10.5" cy="16.5" rx="1.5" ry="1.2"/><ellipse cx="14.5" cy="15.5" rx="1.5" ry="1.2"/>',async()=>{
    if(music()?.rhythmFile?.()!==file){message('Песня изменилась. Откройте меню заново.');return}
    try{await w.navigator.share({files:[file],title:data.title});close()}catch(e){if(e.name!=='AbortError')message('Не удалось отправить файл.')}
   });
   message(canShareFile?'Отправляйте только файлы, которыми имеете право делиться.':'Отправка файла не поддерживается на этом устройстве. Название можно скопировать.');
   return true;
  }
  function restoreVolume(){w.SEYVEO_ADAPTIVE_SOUND?.setFade(1);if(originalVolume!==null){try{audio.volume=originalVolume}catch{}originalVolume=null}}
  function cancelSleep(){deadline=0;w.clearInterval(timer);timer=0;restoreVolume();syncSleep()}
  function syncSleep(){
   const remaining=deadline?Math.max(0,Math.ceil((deadline-Date.now())/1000)):0;
   const b=$('svSmartSleepLabel'),menu=$('svSmartSleep');
   const label=deadline?'Таймер сна · '+Math.max(1,Math.ceil(remaining/60))+' мин':'Таймер сна';
   if(b&&b.textContent!==label)b.textContent=label;
   if(menu){const active=String(!!deadline);if(menu.dataset.sleepActive!==active)menu.dataset.sleepActive=active}
   if(mode==='sleep'&&dialog?.open){
    const status=$('svSleepCountdown'),cancel=$('svSleepCancel');
    const text=deadline?'Осталось '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'Таймер выключен';
    if(status&&status.textContent!==text)status.textContent=text;
    if(cancel)cancel.hidden=!deadline;
   }
  }
  function tick(){
   if(!deadline)return;
   const left=deadline-Date.now();
   if(left<=0){audio.pause();cancelSleep();notify('Таймер сна: музыка остановлена.');return}
   // Safari may ignore software volume changes; pause still occurs.
   if(left<=5000&&!audio.paused){
    if(w.SEYVEO_ADAPTIVE_SOUND){w.SEYVEO_ADAPTIVE_SOUND.setFade(left/5000)}else{
     if(originalVolume===null)originalVolume=audio.volume;
     try{audio.volume=Math.max(0,originalVolume*left/5000)}catch{}
    }
   }
   syncSleep();
  }
  function setSleep(minutes){
   if(!Number.isFinite(minutes)||minutes<1||minutes>180)return false;
   cancelSleep();deadline=Date.now()+minutes*60000;timer=w.setInterval(tick,250);syncSleep();return true;
  }
  function sleepSheet(){
   if(!show('Таймер сна','sleep'))return;
   const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
   const summary=d.createElement('div');summary.className='sv-sleep-summary';
   const mark=d.createElement('div');mark.className='sv-sleep-mark';mark.innerHTML=glyph('<path d="M20.5 15.5A9 9 0 0 1 8.5 3.5a9.1 9.1 0 1 0 12 12Z"/><path d="M16 3v4m-2-2h4M20 8v3m-1.5-1.5h3"/>');
   const info=d.createElement('div');info.className='sv-sleep-info';
   const status=d.createElement('strong');status.id='svSleepCountdown';
   const sub=d.createElement('small');sub.textContent='Музыка остановится автоматически';
   info.append(status,sub);summary.append(mark,info);body.append(summary);
   for(const n of [15,30,45,60,90]){
    const button=action(n+' мин',()=>{setSleep(n);close();notify('Музыка остановится через '+n+' мин.')});
    button.innerHTML=glyph('<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>');
    const label=d.createElement('span');label.className='sv-sleep-time-label';label.textContent=String(n);
    const unit=d.createElement('span');unit.className='sv-sleep-unit';unit.textContent='мин';
    button.append(label,unit);button.setAttribute('aria-label',n+' минут');
   }
   const cancel=action('Отменить таймер',()=>{cancelSleep();close();notify('Таймер сна отключён.')});
   cancel.id='svSleepCancel';cancel.classList.add('sv-sleep-cancel');
   cancel.innerHTML=glyph('<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>')+'<span>Отменить таймер</span>';
   message('В фоне остановка музыки зависит от возможностей браузера.');
   syncSleep();
  }
  d.addEventListener('visibilitychange',tick);w.addEventListener('pageshow',tick);
  $('sayviMusicStopAndHide')?.addEventListener('click',cancelSleep);
  function setLyricSettings(open){
   if(!karaokeSettings||!lyricsActive)return;
   karaokeSettings.hidden=!open;karaokePanel?.classList.toggle('is-settings-open',open);karaokeTools?.setAttribute('aria-expanded',String(open));
   if(open){
    const options=$('svInlineKaraokeOptions');
    if(options){options.querySelectorAll('details').forEach(section=>{section.open=false});options.scrollTop=0;}
    $('svInlineKaraokeCloseSettings')?.focus({preventScroll:true});
   }
   karaokeBody.inert=open;
  }
  function exitKaraoke(){
   w.clearInterval(lyricWatch);lyricWatch=0;lastGap='';
   cancelLyric();++lyricGeneration;lyricsActive=false;lyricData=null;lyricFile=null;current=-2;
   stopLyricFrame();activeWords=[];lyricRows=[];lastLyricTime=-1;
   const modeChanged=page.classList.contains('sv-karaoke-active');
   page.classList.remove('sv-karaoke-active');if(karaokePanel){karaokePanel.classList.remove('is-settings-open');karaokePanel.inert=true;karaokePanel.hidden=true;}
   if(karaokeSettings)karaokeSettings.hidden=true;
   if(karaokeBody)karaokeBody.inert=false;
   karaokeTools?.setAttribute('aria-expanded','false');
   $('svNowKaraoke')?.setAttribute('aria-pressed','false');
   $('sayviMusicStage')?.setAttribute('aria-label','Обложка текущей песни');
   if(modeChanged)d.dispatchEvent(new CustomEvent('seyveo:music-player-mode',{detail:{lyrics:false}}));
   scheduleLibraryLyrics(1000);
  }
  function toggleKaraoke(){if(lyricsActive)exitKaraoke();else karaoke()}
  karaokeTools?.addEventListener('click',()=>setLyricSettings(karaokeSettings.hidden));
  $('svInlineKaraokeCloseSettings')?.addEventListener('click',()=>setLyricSettings(false));
  d.addEventListener('seyveo:music-view',e=>{if(e.detail?.view!=='player'&&lyricsActive)exitKaraoke()});
  page.addEventListener('keydown',e=>{if(e.key==='Escape'&&lyricsActive&&!dialog?.open){e.preventDefault();if(!karaokeSettings.hidden)setLyricSettings(false);else exitKaraoke()}});
  async function karaoke(){
   if(!karaokePanel||!karaokeBody||!karaokeSettings||page.dataset.musicView!=='player')return;
   if(page.classList.contains('sv-queue-inline'))music()?.closePanels?.();
   const file=music()?.rhythmFile?.();
   cancelLyric();++lyricGeneration;lyricsActive=true;lyricData=null;current=-2;lyricFile=file;
   stopLyricFrame();activeWords=[];lyricRows=[];lastLyricTime=-1;lastGap='';
   if(!lyricWatch)lyricWatch=w.setInterval(checkLyricClock,100);
   const modeChanged=!page.classList.contains('sv-karaoke-active');
   page.classList.add('sv-karaoke-active');karaokePanel.hidden=false;karaokePanel.inert=false;
   if(modeChanged)d.dispatchEvent(new CustomEvent('seyveo:music-player-mode',{detail:{lyrics:true}}));
   $('svNowKaraoke')?.setAttribute('aria-pressed','true');
   $('sayviMusicStage')?.setAttribute('aria-label','Текст текущей песни');
   setLyricSettings(false);
   const body=karaokeBody,settings=$('svInlineKaraokeOptions');
   body.dataset.lyricSize='normal';
   body.replaceChildren();settings.replaceChildren();body.classList.remove('has-timed-lyrics','is-lyric-gap');body.scrollTop=0;
   if(karaokeTools)karaokeTools.disabled=true;
   $('svInlineKaraokeLabel').textContent='ТЕКСТ ПЕСНИ';
   paintLyricDebug(true);
   const message=(t,target=body)=>{const p=d.createElement('p');p.className='sv-smart-music-message';p.textContent=t;target.append(p);return p};
   const action=(label,fn,target=body)=>{const b=d.createElement('button');b.type='button';b.className='sv-smart-music-choice';b.textContent=label;b.addEventListener('click',fn);target.append(b);return b};
   if(!file){message('Текст доступен для песен из медиатеки.');return}
   const version=lyricGeneration,valid=()=>version===lyricGeneration&&lyricsActive&&music()?.rhythmFile?.()===file;
   const engine=w.SEYVEO_LYRICS,id=music()?.recognitionLibrary?.().find(x=>x.file===file)?.id;
   lyricOffset=0;
   message('Ищем текст песни…');
   let result=null,attached=false;
   try{result=await engine?.get(id);attached=!!result;if(!result)result=await readEmbedded(file)}catch{}
   if(!valid())return;
   body.replaceChildren();
   const render=(data,imported,saved=true)=>{
    if(!valid())return;
    body.replaceChildren();settings.replaceChildren();setLyricSettings(false);current=-2;lyricData=null;activeWords=[];lyricRows=[];lastLyricTime=-1;stopLyricFrame();
    body.classList.toggle('has-timed-lyrics',!!data?.timed);body.classList.remove('is-lyric-gap');lastGap='';
    if(karaokeTools)karaokeTools.disabled=!data;
    $('svInlineKaraokeLabel').textContent=data?.draft?'ТЕКСТ · ЧЕРНОВИК':'ТЕКСТ ПЕСНИ';
    let autoStart=null;
    if(data){
     if(data.timed){
      const lines=data.lines.filter(line=>Number.isFinite(line?.time)&&line.time>=0).slice().sort((a,b)=>a.time-b.time);
      if(lines.length)data={...data,lines};else data={...data,timed:false};
     }
     lyricData={...data,file};lastGap='';
     const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+path+'</svg>';
     const decorate=(button,path)=>{const label=d.createElement('span');label.textContent=button.textContent;button.innerHTML=glyph(path);button.append(label);return button};
     let refine=null;
     if(data.draft&&data.timed&&engine&&id&&['localhost','127.0.0.1'].includes(w.location.hostname))
      refine=decorate(action('Уточнить текст',()=>{if(valid())render(null,false)},settings),'<path d="M20 11a8 8 0 1 0-2 6M20 5v6h-6"/>');
     if(refine)settings.prepend(refine);
     lyricDebug=false;paintLyricDebug(true);
     const save=d.createElement('button');save.type='button';save.className='sv-smart-music-choice';
     save.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="15" height="18" rx="2"/><path d="M8 3v18M3 7h4M3 12h4M3 17h4M11 8h6M11 12h6M11 16h4"/></svg><span>В блокнот</span>';
     settings.append(save);
     const feedback=d.createElement('p');feedback.className='sv-lyrics-feedback';feedback.setAttribute('role','status');feedback.hidden=true;settings.append(feedback);
     const copy=action('Копировать текст',async()=>{
      if(!valid())return;
      try{await w.navigator.clipboard.writeText(data.lines.map(line=>line.text).join('\n'));if(valid()){feedback.hidden=false;feedback.textContent='Текст скопирован.'}}
      catch{if(valid()){feedback.hidden=false;feedback.textContent='Не удалось скопировать текст.'}}
     },settings);
     copy.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3"/></svg><span>Копировать текст</span>';
     settings.insertBefore(copy,save);
     save.addEventListener('click',()=>{
      if(!valid())return;
      const title=$('sayviMusicTrack')?.textContent?.trim()||'Текст песни';
      const artist=$('sayviMusicArtist')?.textContent?.trim();
      const text=[title,artist&&artist!=='Моя музыка'?artist:'',data.lines.map(line=>line.text).join('\n')].filter(Boolean).join('\n\n');
      const saved=w.SEYVEO_MUSIC_NOTE?.save(text);
      feedback.hidden=false;
      feedback.textContent=saved?.ok?(saved.existing?'Этот текст уже есть в блокноте.':'Текст сохранён в блокноте. Музыка продолжает играть.'):(saved?.reason==='length'?'Текст длиннее лимита одной заметки (8000 символов).':saved?.reason==='limit'?'Блокнот заполнен. Освободите место для новой записи.':'Не удалось сохранить текст в блокноте.');
     });
     if(!saved){const warning=message('Текст доступен до закрытия страницы.',settings);warning.className='sv-lyric-warning'}
     const fragment=d.createDocumentFragment();
     data.lines.forEach((line,i)=>{
      const el=d.createElement(data.timed?'button':'p');el.className='sv-smart-lyric';
      const words=[];
      if(data.timed&&line.text?.trim()){
       const exact=wordTiming(line);
       const parts=exact?exact.map(v=>v.text):line.text.trim().split(/\s+/);
       const end=lyricWindow(data.lines,i,audio.duration)?.end||line.time+4;
       const length=parts.reduce((sum,v)=>sum+Math.max(1,v.length),0);let cursor=0;
       parts.forEach((part,j)=>{
        if(j)el.append(d.createTextNode(' '));
        const span=d.createElement('span');span.className='sv-lyric-word';span.textContent=part;el.append(span);
        const weight=Math.max(1,part.length);
        const start=exact?exact[j].start:line.time+(end-line.time)*cursor/length;
        cursor+=weight;
        const finish=exact?exact[j].end:line.time+(end-line.time)*cursor/length;
        words.push({span,start,end:finish,last:-1});
       });
      }else el.textContent=line.text||'♪';
      if(data.timed){el.type='button';el.addEventListener('click',()=>{if(valid()&&Number.isFinite(audio.duration))audio.currentTime=Math.max(0,Math.min(line.time-lyricOffset,audio.duration))})}
      fragment.append(el);lyricRows.push({el,words});
     });
     body.append(fragment);
    }else {
     const local=['localhost','127.0.0.1'].includes(w.location.hostname);
     if(file.size>25*1024*1024){message('Это большая запись. Добавьте готовый текст песни или выберите отдельную композицию.');}
     else if(local&&engine&&id){
      let status=null;
      function progress(text){if(!status){status=message(text);status.setAttribute('role','status')}else status.textContent=text;return status}
      const start=action('Повторить распознавание',async()=>{
       if(!valid()||lyricAbort)return;
       pauseLibraryLyrics();
       const ext=(file.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();
       const type=({mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/opus',aiff:'audio/aiff',aif:'audio/aiff'})[ext]||file.type;
       if(file.size>25*1024*1024){progress('Для автоматического анализа нужна песня до 25 МБ.');return}
       if(!type?.startsWith('audio/')){progress('Формат песни не поддерживается.');return}
       const controller=new AbortController();lyricAbort=controller;
       const job=Array.from(w.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
       let pollTimer=0,done=false;
       start.disabled=true;start.hidden=true;progress('Сэйви готовит текст песни…');
       const meter=d.createElement('progress');meter.className='sv-lyrics-progress';meter.max=100;meter.setAttribute('aria-label','Обработанная часть песни');status.after(meter);
       const showProgress=(phase,percent)=>{
        const labels={receiving:'Подготавливаю песню…',checking:'Проверяю аудиофайл…',loading:'Загружаю локальную модель…',separating:'Отделяю голос от музыки',decoding:'Разбираю вокал',finishing:'Подготавливаю текст…',complete:'Распознавание завершено'};
        if(Number.isFinite(percent)){meter.value=percent;progress((labels[phase]||'Анализ песни')+' · '+percent+'%')}else{meter.removeAttribute('value');progress(labels[phase]||'Сэйви готовит песню…')}
       };
       const poll=async()=>{
        if(done||!valid()||controller.signal.aborted)return;
        try{const response=await w.fetch('/api/seyveo-music-lyrics-status?job='+job,{cache:'no-store',signal:controller.signal});const data=await response.json();if(!done&&valid()&&!controller.signal.aborted&&response.ok&&data.progress)showProgress(data.progress.phase,data.progress.percent)}catch{}
        if(!done&&valid()&&!controller.signal.aborted)pollTimer=w.setTimeout(poll,1000);
       };
       const cancel=action('Отменить анализ',()=>controller.abort());
       try{
        const upgrade='Запущена старая версия сервера. Обновите проект из GitHub, остановите сервер (Ctrl+C) и снова запустите server/start-real-seyveo.cmd. Затем обновите страницу.';
        // A previous song may still be releasing the single local Whisper worker.
        for(let attempt=0;;attempt++){
         if(!valid()||controller.signal.aborted)return;
         const check=await w.fetch('/api/seyveo-music-lyrics-status',{cache:'no-store',signal:controller.signal});
         if(check.status===404)throw Error(upgrade);
         const readiness=await check.json().catch(()=>null);
         if(!check.ok||readiness?.protocol!==2)throw Error(upgrade);
         if(!readiness.pythonConfigured)throw Error('Локальный Whisper не установлен. Запустите server/install-note-transcription.cmd, затем перезапустите SEYVEO.');
         if(!readiness.busy)break;
         if(attempt>=9)throw Error('Локальный движок занят другой записью. Повторите позже.');
         progress('Освобождаю локальный движок…');
         await new Promise(resolve=>w.setTimeout(resolve,700));
        }
        if(!valid()||controller.signal.aborted)return;
        showProgress('receiving',null);pollTimer=w.setTimeout(poll,500);
        const response=await w.fetch('/api/seyveo-music-lyrics',{method:'POST',headers:{'content-type':type,'x-seyveo-lyric-job':job},body:file,signal:controller.signal});
        if(response.status===404)throw Error(upgrade);
        const data=await response.json().catch(()=>({}));if(!valid()||controller.signal.aborted)return;
        if(!response.ok||!data.lines?.length)throw Error(data.error||'Текст не определён.');
        done=true;showProgress('complete',100);
        const old=await engine.get(id);
        const previous=old?.draft?draftCoverage(old,audio.duration):null;
        const candidate=draftCoverage(data,audio.duration);
        if(previous&&candidate.covered<previous.covered*.85){
         if(valid())render(old,true);return;
        }
        if(data.vocalAttempted&&data.recognitionVersion!==3)data.autoReviewVersion=3;
        const saved=await engine.put(id,data);
        lyricReview.delete(id);lyricReady.delete(id);
        if(needsDraftReview(data,audio.duration))lyricReview.add(id);else lyricReady.add(id);
        if(valid()&&!controller.signal.aborted)render(data,true,saved);
       }catch(error){if(valid())status.textContent=controller.signal.aborted?'Анализ отменён.':String(error.message||'Анализ недоступен.')}
       finally{done=true;w.clearTimeout(pollTimer);meter.remove();if(lyricAbort===controller)lyricAbort=null;if(valid()){start.disabled=false;start.hidden=false;cancel.remove()}}
      });
      start.hidden=true;autoStart=start;
     }else message('Автоматическое распознавание пока доступно в локальной версии на компьютере. Добавьте готовый текст песни.');
    }
    if(!data&&engine&&id){
     const input=d.createElement('input');input.type='file';input.accept='.lrc,.txt,text/plain';input.hidden=true;body.append(input);
     input.addEventListener('change',async()=>{
      const selected=input.files?.[0];if(!selected||!valid())return;
      try{
       const parsed=await engine.read(selected);if(!valid())return;
       if(!parsed){message('Не удалось прочитать текст. Выберите LRC или TXT до 128 КБ.');return}
       cancelLyric();
       const saved=await engine.put(id,parsed);if(valid())render(parsed,true,saved);
      }catch{if(valid())message('Не удалось загрузить текст.')}
     });
     const fileActions=body;
     const upload=action('Добавить текст песни',()=>input.click(),fileActions);
     const uploadLabel=upload.textContent;
     upload.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M12 17v-6m-3 3 3-3 3 3"/></svg><span></span>';upload.querySelector('span').textContent=uploadLabel;
    }
    if(data?.timed){
     // Use actual viewport height for the final lines, even in compact players.
     body.style.setProperty('--sv-lyric-tail',Math.ceil(body.clientHeight*.65)+'px');
     w.requestAnimationFrame(()=>{if(valid()&&lyricData)updateLine(true)});
    }
    updateLine(true);paintLyricDebug(true);scheduleLibraryLyrics(1500);
    if(autoStart&&valid()&&!lyricAbort){autoStart.click();if(!lyricAbort)autoStart.hidden=false}
   };
   render(result,attached);
  }
  function wordTiming(line){
   const words=line.words;
   if(!Array.isArray(words)||!words.length)return null;
   const norm=s=>String(s||'').replace(/\s+/g,'');
   if(words.some(v=>!v?.text||!Number.isFinite(v.start)||!Number.isFinite(v.end)||v.end<=v.start)||norm(words.map(v=>v.text).join(''))!==norm(line.text))return null;
   return words;
  }
  function stopLyricFrame(){lyricScrollTarget=null;lyricScrollDeadline=0}
  function alignLyric(row,instant){
   const height=karaokeBody.clientHeight;
   if(!row||!height)return;
   const viewport=karaokeBody.getBoundingClientRect(),rect=row.getBoundingClientRect();
   const top=Math.max(0,Math.min(karaokeBody.scrollHeight-height,karaokeBody.scrollTop+rect.top-viewport.top+rect.height/2-height*.43));
   lyricScrollTarget=Math.round(top);
   lyricScrollDeadline=w.performance.now()+700;
   if(instant||w.matchMedia?.('(prefers-reduced-motion: reduce)').matches||audio.paused||!karaokeBody.scrollTo){
    karaokeBody.scrollTop=lyricScrollTarget;lyricScrollDeadline=0;
   }else karaokeBody.scrollTo({top:lyricScrollTarget,behavior:'smooth'});
  }
  function paintLyricDebug(force=false){
   const el=$('svInlineKaraokeDebug');if(!el)return;
   el.hidden=!lyricDebug;
   if(!lyricDebug)return;
   const now=w.performance.now();if(!force&&now-lyricDebugAt<500)return;lyricDebugAt=now;
   const fmt=n=>Number.isFinite(n)?n.toFixed(1):'—';
   const lines=lyricData?.lines||[],line=lines[current],next=lines[current+1];
   el.textContent='V31 · ASR '+(lyricData?.draft?String(lyricData.recognitionVersion||1):'—')+(lyricData?.vocalMode==='separated'?' · вокал':'')+' · сдвиг '+fmt(lyricOffset)+' с · аудио '+fmt(audio.currentTime)+' с · '+(audio.paused?'пауза':'играет')+' · '+(lyricData?.timed?'строка '+(current+1)+'/'+lines.length:'нет меток')+' · метки '+fmt(line?.time)+' → '+fmt(next?.time)+' с · прокрутка '+Math.round(karaokeBody.scrollTop)+'/'+(lyricScrollTarget??'—')+(lastGap?' · разрыв меток':'');
  }
  function checkLyricClock(){
   if(!lyricsActive)return;
   if(music()?.rhythmFile?.()!==lyricFile){void karaoke();return}
   if(lyricData?.timed){
    updateLine();
    if(lyricScrollTarget!==null&&lyricScrollDeadline&&w.performance.now()>=lyricScrollDeadline){
     if(Math.abs(karaokeBody.scrollTop-lyricScrollTarget)>3)karaokeBody.scrollTop=lyricScrollTarget;
     lyricScrollDeadline=0;
    }
   }
   paintLyricDebug();
  }
  function updateLine(immediate=false){
   if(!lyricsActive||!lyricData?.timed||!karaokeBody||music()?.rhythmFile?.()!==lyricData.file)return;
   const time=adjustedLyricTime(audio.currentTime,lyricOffset);if(!Number.isFinite(time))return;
   const seek=immediate===true||Math.abs(time-lastLyricTime)>1.2;
   lastLyricTime=time;
   const next=activeLine(lyricData.lines,time);
   const gap=lyricGap(lyricData.lines,time,audio.duration,next);
   if(gap!==lastGap){
    lastGap=gap;
    $('svInlineKaraokeLabel').textContent=gap==='intro'?'ОЖИДАНИЕ ТЕКСТА':gap==='gap'?'ПАУЗА В ТЕКСТЕ':lyricData.draft?'ТЕКСТ · ЧЕРНОВИК':'ТЕКСТ ПЕСНИ';
    karaokeBody.classList.toggle('is-lyric-gap',!!gap);
   }
   if(next!==current||seek){
    const previous=current;current=next;
    const paintRow=i=>{
     const row=lyricRows[i];if(!row)return;
     const {el,words}=row;
     el.classList.toggle('is-current',i===next);
     el.classList.toggle('is-past',i<next);
     if(i!==next)words.forEach(v=>{v.last=-1;v.span.style.removeProperty('--sv-sung')});
     if(i===next)el.setAttribute('aria-current','true');else el.removeAttribute('aria-current');
    };
    if(seek||previous<0||Math.abs(next-previous)>1)lyricRows.forEach((_,i)=>paintRow(i));
    else{paintRow(previous);paintRow(next)}
    activeWords=lyricRows[next]?.words||[];
    const row=lyricRows[next]?.el;
    if(row)alignLyric(row,seek);
    else if(seek){stopLyricFrame();karaokeBody.scrollTop=0;}
   }
   for(const v of activeWords){
    const percent=Math.round(Math.max(0,Math.min(1,(time-v.start)/Math.max(.05,v.end-v.start)))*10)*10;
    if(v.last!==percent){v.last=percent;v.span.style.setProperty('--sv-sung',percent+'%')}
   }
  }
  // One timer drives the lyric animation. Media events only force alignment
  // on discontinuities; no competing per-frame scroll writer.
  audio.addEventListener('seeking',()=>updateLine(true));
  audio.addEventListener('play',()=>updateLine(true));
  audio.addEventListener('playing',()=>updateLine(true));
  audio.addEventListener('seeked',()=>updateLine(true));
  audio.addEventListener('loadedmetadata',()=>updateLine(true));
  d.addEventListener('visibilitychange',()=>{if(!d.hidden)checkLyricClock()});
  audio.addEventListener('pause',()=>updateLine(true));
  audio.addEventListener('ended',()=>updateLine());
  w.addEventListener('resize',()=>{if(lyricsActive&&lyricData?.timed){karaokeBody.style.setProperty('--sv-lyric-tail',Math.ceil(karaokeBody.clientHeight*.65)+'px');updateLine(true)}});
  d.addEventListener('seyveo:music-state',()=>{if(lyricsActive&&music()?.rhythmFile?.()!==lyricFile)void karaoke()});

  // One local worker. Prepare missing lyrics and upgrade old automatic drafts once.
  const libraryLyricsLocal=['localhost','127.0.0.1'].includes(w.location.hostname);
  const libraryLyricStatus=$('svMusicLyricsQueueStatus');
  let libraryLyricTimer=0,libraryLyricJob=null,libraryLyricRunning=false,libraryLyricClosed=false;
  const lyricReady=new Set(),lyricSkipped=new Set(),lyricFailures=new Map(),lyricReview=new Set();
  const queueStatus=text=>{
   if(!libraryLyricStatus)return;
   libraryLyricStatus.hidden=!text;
   if(libraryLyricStatus.textContent!==text)libraryLyricStatus.textContent=text;
   const row=$('svMusicLyricsStatusRow'),bar=$('svMusicLyricsLibraryProgress');
   if(row)row.hidden=!text;
   if(bar){
    const m=text.match(/Караоке · (\d+) из (\d+) готово/);
    const total=m?Number(m[2]):0,ready=m?Number(m[1]):0;
    bar.hidden=!total||ready>=total;
    if(total){bar.max=total;bar.value=Math.min(total,ready)}
   }
  };
  function pauseLibraryLyrics(){
   w.clearTimeout(libraryLyricTimer);libraryLyricTimer=0;
   libraryLyricJob?.abort();
  }
  function scheduleLibraryLyrics(delay=1000){
   if(!libraryLyricsLocal||libraryLyricClosed||libraryLyricTimer||libraryLyricRunning)return;
   libraryLyricTimer=w.setTimeout(()=>{libraryLyricTimer=0;void prepareLibraryLyrics()},delay);
  }
  async function prepareLibraryLyrics(){
   if(libraryLyricRunning||libraryLyricClosed)return;
   const player=music(),engine=w.SEYVEO_LYRICS;
   if(!player||!engine||player.state?.().libraryLoading){scheduleLibraryLyrics(2500);return}
   if(lyricAbort||(lyricsActive&&!lyricData)){scheduleLibraryLyrics(3000);return}
   const items=player.recognitionLibrary?.()||[];
   if(!items.length){queueStatus('');return}
   const current=player.rhythmFile?.();
   const ordered=items.slice().sort((a,b)=>Number(b.file===current)-Number(a.file===current));
   const summary=()=> 'Караоке · '+items.filter(x=>lyricReady.has(x.id)).length+' из '+items.length+' готово'+(items.some(x=>lyricReview.has(x.id))?' · уточнить: '+items.filter(x=>lyricReview.has(x.id)).length:'');
   libraryLyricRunning=true;
   const controller=new AbortController();libraryLyricJob=controller;
   let nextDelay=1600,deadline=0,pollTimer=0,item=null,expired=false,finished=false,upgrade=false;
   const failItem=()=>{
    if(!item)return;
    const count=(lyricFailures.get(item.id)||0)+1;
    lyricFailures.set(item.id,count);
    if(count>=2)lyricSkipped.add(item.id);
    queueStatus(summary()+' · '+(count>=2?'пропущена песня, продолжаю':'повторю позже'));
   };
   try{
    deadline=w.setTimeout(()=>controller.abort(),15000);
    const capability=await w.fetch('/api/seyveo-music-lyrics-status',{cache:'no-store',signal:controller.signal});
    const config=await capability.json().catch(()=>null);
    w.clearTimeout(deadline);deadline=0;
    if(!capability.ok||config?.protocol!==2||!config.pythonConfigured){queueStatus(summary()+' · ожидает локальный движок');nextDelay=30000;return}
    const target=config.vocalConfigured?3:2;
    for(const entry of ordered){
     if(controller.signal.aborted)return;
     if(!entry.id||lyricReady.has(entry.id)||lyricSkipped.has(entry.id)||lyricReview.has(entry.id))continue;
     const existing=await engine.get(entry.id);
     if(controller.signal.aborted)return;
     if(existing?.lines?.length){
      if(needsDraftUpgrade(existing,target)){item=entry;upgrade=true;break}
      if(needsDraftReview(existing))lyricReview.add(entry.id);else lyricReady.add(entry.id);continue
     }
     let embedded=null;try{embedded=await readEmbedded(entry.file)}catch{}
     if(controller.signal.aborted)return;
     if(embedded?.lines?.length){if(!(await engine.get(entry.id)))await engine.put(entry.id,embedded);lyricReady.add(entry.id);continue}
     item=entry;break;
    }
    if(!item){
     const count=items.filter(x=>lyricSkipped.has(x.id)).length;
     queueStatus(summary()+(count?' · не удалось: '+count:''));
     nextDelay=0;return;
    }
    if(!audio.paused&&!audio.ended){queueStatus(summary()+' · продолжу на паузе');nextDelay=0;return}
    const ext=(item.file.name.match(/\.([^.]+)$/)||[])[1]?.toLowerCase();
    const type=({mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',flac:'audio/flac',ogg:'audio/ogg',opus:'audio/opus',aiff:'audio/aiff',aif:'audio/aiff'})[ext]||item.file.type;
    if(item.file.size>25*1024*1024||!type?.startsWith('audio/')){lyricSkipped.add(item.id);return}
    deadline=w.setTimeout(()=>{expired=true;controller.abort()},20000);
    const check=await w.fetch('/api/seyveo-music-lyrics-status',{cache:'no-store',signal:controller.signal});
    const readiness=await check.json().catch(()=>null);
    if(!check.ok||readiness?.protocol!==2||!readiness.pythonConfigured){queueStatus(summary()+' · ожидает локальный движок');nextDelay=30000;return}
    w.clearTimeout(deadline);deadline=0;
    if(readiness.busy){queueStatus(summary()+' · ожидаю освобождения движка');nextDelay=5000;return}
    if(controller.signal.aborted||lyricAbort||(lyricsActive&&!lyricData)||(!audio.paused&&!audio.ended))return;
    queueStatus(summary()+(upgrade?' · уточняю старый текст':' · анализ песни'));
    const job=Array.from(w.crypto.getRandomValues(new Uint8Array(16)),v=>v.toString(16).padStart(2,'0')).join('');
    deadline=w.setTimeout(()=>{expired=true;controller.abort()},target===3?1260000:660000);
    const poll=async()=>{
     if(finished||controller.signal.aborted)return;
     // A separate short-lived request must not keep the main queue waiting.
     const statusController=new AbortController();
     const limit=w.setTimeout(()=>statusController.abort(),5000);
     try{
      const res=await w.fetch('/api/seyveo-music-lyrics-status?job='+job,{cache:'no-store',signal:statusController.signal});
      const info=await res.json();
      if(!finished&&!controller.signal.aborted&&res.ok&&info.progress){
       const p=info.progress;
       const labels={receiving:'подготовка',checking:'проверка файла',loading:'загрузка модели',separating:'отделение вокала',decoding:'распознавание',finishing:'сохранение',complete:'готово'};
       queueStatus(summary()+' · '+(labels[p.phase]||'анализ')+(Number.isFinite(p.percent)?' '+p.percent+'%':''));
      }
     }catch{}finally{w.clearTimeout(limit)}
     if(!finished&&!controller.signal.aborted)pollTimer=w.setTimeout(poll,2500);
    };
    pollTimer=w.setTimeout(poll,1000);
    const response=await w.fetch('/api/seyveo-music-lyrics',{method:'POST',headers:{'content-type':type,'x-seyveo-lyric-job':job},body:item.file,signal:controller.signal});
    const data=await response.json().catch(()=>null);
    if(controller.signal.aborted)return;
    if(!response.ok||!data?.lines?.length){
     if(response.status===409||response.status===429){nextDelay=10000;return}
     if(response.status>=500){failItem();nextDelay=8000;return}
     lyricSkipped.add(item.id);return;
    }
    if(!(music()?.recognitionLibrary?.()||[]).some(x=>x.id===item.id))return;
    const existing=await engine.get(item.id);
    if(controller.signal.aborted)return;
    if(![2,3].includes(data.recognitionVersion)){
     queueStatus(summary()+' · обновите и перезапустите локальный сервер');
     nextDelay=30000;return;
    }
    const candidate=data.vocalAttempted&&data.recognitionVersion!==3?{...data,autoReviewVersion:3}:data;
    const selected=!existing?candidate:needsDraftUpgrade(existing,target)?preferDraft(existing,candidate):existing;
    if(selected!==existing)await engine.put(item.id,selected);
    if(needsDraftReview(selected))lyricReview.add(item.id);else lyricReady.add(item.id);
    lyricFailures.delete(item.id);
    if(lyricsActive&&music()?.rhythmFile?.()===item.file&&selected!==existing&&!lyricAbort&&!karaokeBody.inert)void karaoke();
    queueStatus(summary());
   }catch(error){
    if(expired){failItem();nextDelay=8000}
    else if(!controller.signal.aborted){queueStatus(summary()+' · очередь ожидает соединение');nextDelay=15000}
   }finally{
    finished=true;w.clearTimeout(deadline);w.clearTimeout(pollTimer);
    libraryLyricRunning=false;if(libraryLyricJob===controller)libraryLyricJob=null;
    if(nextDelay)scheduleLibraryLyrics(nextDelay);
   }
  }
  audio.addEventListener('play',()=>{
   pauseLibraryLyrics();
   if(libraryLyricStatus&&!libraryLyricStatus.hidden)
    queueStatus(libraryLyricStatus.textContent.split(' · ').slice(0,2).join(' · ')+' · продолжу на паузе');
  });
  audio.addEventListener('pause',()=>scheduleLibraryLyrics(2000));
  audio.addEventListener('ended',()=>scheduleLibraryLyrics(2000));
  d.addEventListener('seyveo:music-library',()=>scheduleLibraryLyrics(1500));
  w.addEventListener('pagehide',()=>{libraryLyricClosed=true;pauseLibraryLyrics()});
  w.addEventListener('pageshow',()=>{libraryLyricClosed=false;scheduleLibraryLyrics(1500)});
  w.addEventListener('online',()=>scheduleLibraryLyrics(1000));
  scheduleLibraryLyrics(2000);
  // Source quality, never a claim about the Bluetooth/DAC/output chain.
  const sourceCache=new WeakMap();
  let qualityFile=null,qualityResult=null,qualityVersion=0,qualityRadio='',qualityPending=false;
  function paintQuality(){
   const chip=$('sayviMusicQuality'),detail=$('svAdaptiveSourceQuality');
   const q=qualityResult;
   const label=q?(q.hiRes?'Hi-Res':q.lossless?'Lossless':q.format):qualityRadio?'RADIO':qualityFile?(qualityPending?'…':'Аудио'):'';
   if(chip){chip.hidden=!label;chip.textContent=label;chip.title=q?'Параметры исходного файла: '+q.format+' · '+q.detail:qualityRadio?'Заявленное качество радиостанции: '+qualityRadio:qualityPending?'Анализ исходного файла':'Параметры качества не определены';chip.dataset.quality=q?.hiRes?'hires':q?'file':qualityRadio?'radio':'unknown'}
   refreshQuick();
   if(detail){
    detail.replaceChildren();
    const top=d.createElement('strong');top.textContent=q?(label===q.format?label:label+' · '+q.format):qualityRadio?'Радио':qualityPending?'Анализ исходного файла…':'Качество файла не определено';detail.append(top);
    if(q||qualityRadio){const sub=d.createElement('small');sub.textContent=q?(q.lossless?q.bits+' бит · '+q.sampleRate/1000+' кГц':q.bitrateKbps+' кбит/с (первый кадр) · '+q.sampleRate/1000+' кГц'):'Заявлено станцией: '+qualityRadio;detail.append(sub)}
    const note=d.createElement('small');note.textContent='Параметры источника, не качество выхода Bluetooth или ЦАП.';detail.append(note);
   }
  }
  async function syncQuality(){
   const musicState=music()?.state?.(),file=music()?.rhythmFile?.()||null;
   const radio=musicState?.source==='radio'?String(musicState.quality||'Прямой эфир'):'';
   if(file===qualityFile&&radio===qualityRadio){paintQuality();return}
   qualityFile=file;qualityRadio=radio;qualityResult=null;qualityPending=!!file;
   const version=++qualityVersion;paintQuality();
   if(!file)return;
   let info=sourceCache.get(file);
   if(info===undefined){
    try{info=await w.SEYVA_MUSIC_SOURCE_QUALITY?.detect(file)||null}catch{info=null}
    sourceCache.set(file,info);
   }
   if(version!==qualityVersion||music()?.rhythmFile?.()!==file)return;
   qualityPending=false;qualityResult=info;paintQuality();
  }
  d.addEventListener('seyveo:music-state',syncQuality);
  audio.addEventListener('loadedmetadata',syncQuality);
  d.addEventListener('seyveo:music-view',syncQuality);
  d.addEventListener('seyveo:music-library',syncQuality);
  function soundSheet(){
   if(!show('Звучание','sound'))return;
   const mark=d.createElement('div');mark.className='sv-adaptive-mark';mark.setAttribute('aria-hidden','true');
   mark.innerHTML='<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><circle cx="32" cy="32" r="29" stroke-width=".8"/><circle cx="32" cy="32" r="23" stroke-width=".6" opacity=".5"/><path d="M14 29v6m6-12v18m6-22v26m6-31v36m6-27v18m6-15v12m6-9v6" stroke-width="1.7" stroke-linecap="round"/></svg>';
   body.append(mark);
   const tagline=d.createElement('strong');tagline.className='sv-adaptive-tagline';tagline.textContent='Интеллект в каждой ноте.';body.append(tagline);
   message('Выберите режим звучания.');
   const statusLine=d.createElement('p');statusLine.className='sv-adaptive-status';statusLine.setAttribute('aria-live','polite');body.append(statusLine);
   const sourceLine=d.createElement('div');sourceLine.id='svAdaptiveSourceQuality';body.append(sourceLine);paintQuality();
   const modes=d.createElement('div');modes.id='svAdaptiveModes';modes.setAttribute('role','group');modes.setAttribute('aria-label','Режим звучания обычного плеера');
   for(const [id,label,pure] of [['svModePure','Pure Sound',true],['svModeAdaptive','Adaptive Sound',false]]){
    const button=d.createElement('button');button.type='button';button.id=id;button.textContent=label;button.setAttribute('aria-pressed','false');
    button.addEventListener('click',()=>{const engine=w.SEYVEO_ADAPTIVE_SOUND;if(engine){engine.setPure(pure,'music');updateSound()}});modes.append(button);
   }
   body.append(modes);
   message('Pure Sound — оригинальная громкость без коррекции Adaptive Sound. Adaptive Sound — мягкая коррекция громкости и защита по измеренным пикам. Adaptive Mix работает независимо в обоих режимах, если аудиотракт поддерживает переходы.');
   message('При активном Sound Lab действует отдельная настройка студии. Радио и неподдерживаемые записи не корректируются.');
   const studioEntry=$('svNowSoundLab');
   if(studioEntry){
    const studio=action('Студия звука',()=>{close();studioEntry.click()});
    studio.classList.add('sv-sound-lab-link');
    studio.innerHTML='<svg class="sv-studio-volume-glyph" viewBox="0 0 48 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round"><path stroke-width="2.7" d="M7.5 2.5a21 21 0 0 0 0 27M40.5 2.5a21 21 0 0 1 0 27M12.5 6.5a15 15 0 0 0 0 19M35.5 6.5a15 15 0 0 1 0 19M17.5 11a8 8 0 0 0 0 10M30.5 11a8 8 0 0 1 0 10"/><circle cx="24" cy="16" r="2.55" fill="currentColor" stroke="none"/></svg><span>Студия звука</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
   }
   if(w.SEYVEO_SOUND_LAB?.mountInPlayer){
    const lab=action('Диагностика звука',()=>{
     if(!show('Sound Lab','soundlab'))return;
     w.SEYVEO_SOUND_LAB.mountInPlayer(body);
     body.scrollTop=0;
    });
    lab.classList.add('sv-sound-lab-link');
    lab.replaceChildren();
    lab.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/></svg><span>Диагностика звука</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
   }
   updateSound();
  }
  // Cinematic status only: reveal on real changes, never on every tap/timeupdate.
  const quickGroup=$('svAdaptiveQuickGroup'),quickButton=$('svAdaptiveQuick'),quickInfo=$('svAdaptiveQuickInfo');
  const quickAnchor=d.createComment('Adaptive Sound status');
  quickGroup?.before(quickAnchor);
  const homeStage=$('homePage')?.querySelector('#stage'),root=d.documentElement;
  const homePlayer=()=>!!homeStage&&root.matches('.s30-home[data-s30-scene="song"]');
  let quickTimer=0,quickStage='hidden',quickSignature='',quickTrack=null;
  const inPlayer=()=>!d.hidden&&!!music()?.rhythmFile?.()&&(homePlayer()||(page.dataset.musicView==='player'&&!page.hidden));
  const canReveal=()=>inPlayer()&&!dialog?.open&&$('svNowMenu')?.hidden!==false;
  function paintQuick(){
   if(!quickGroup||!quickButton)return;
   quickGroup.dataset.reveal=quickStage;
   quickGroup.classList.toggle('is-collapsed',quickStage!=='expanded');
   quickGroup.setAttribute('aria-hidden',String(quickStage==='hidden'));
   quickButton.tabIndex=quickStage==='expanded'?0:-1;
   if(quickInfo)quickInfo.tabIndex=quickButton.tabIndex;
   quickButton.setAttribute('aria-expanded',String(quickStage==='expanded'));
   const name=$('svAdaptiveQuickName')?.textContent||'Adaptive Sound';
   const quality=$('svAdaptiveQuickQuality')?.textContent||'';
   const state=$('svAdaptiveQuickState')?.textContent||'';
   quickButton.title=[name,quality,state].filter(Boolean).join(' · ');
   quickButton.setAttribute('aria-label',quickButton.title+'. Сведения о звучании');
  }
  function stopQuickTimer(){if(quickTimer){w.clearTimeout(quickTimer);quickTimer=0}}
  function setQuickStage(stage){quickStage=stage;paintQuick()}
  function hideQuick(){stopQuickTimer();setQuickStage('hidden')}
  function holdQuick(){
   stopQuickTimer();
   quickTimer=w.setTimeout(()=>{
    if(!inPlayer()){hideQuick();return}
    if(quickButton?.matches(':focus-visible')){holdQuick();return}
    setQuickStage('closing');
    quickTimer=w.setTimeout(()=>{quickTimer=0;setQuickStage('hidden')},300);
   },3800);
  }
  function revealQuick(){
   if(!canReveal())return;
   stopQuickTimer();
   if(quickStage==='expanded'){holdQuick();return}
   setQuickStage('symbol');
   quickTimer=w.setTimeout(()=>{
    if(!canReveal()){hideQuick();return}
    setQuickStage('expanded');holdQuick();
   },130);
  }
  function quickQualityText(){
   const q=qualityResult;
   if(q){
    const rate=(q.sampleRate/1000).toLocaleString('en-US',{maximumFractionDigits:2})+' kHz';
    if(q.format==='MP3')return 'MP3 · '+q.bitrateKbps+' kbps · '+rate;
    return (q.hiRes?'Hi-Res ': '')+q.format+' · '+q.bits+' bit · '+rate;
   }
   if(!qualityFile)return '';
   const ext=String(qualityFile.name||'').split('.').pop().toUpperCase();
   const format=/^(MP3|M4A|AAC|WAV|FLAC|ALAC|OGG|OPUS|AIFF|AIF|MP4)$/.test(ext)?ext:'Аудио';
   return format+(qualityPending?' · анализ…':'');
  }
  function refreshQuick(force=false){
   const q=$('svAdaptiveQuickQuality');if(q){q.textContent=quickQualityText();q.title=qualityResult?.format==='MP3'?'Битрейт первого кадра · '+qualityResult.detail:q.textContent}
   paintQuick();
   const file=music()?.rhythmFile?.()||null;
   const signature=[$('svAdaptiveQuickName')?.textContent,$('svAdaptiveQuickState')?.textContent,q?.textContent].join('|');
   const changed=file!==quickTrack||signature!==quickSignature;
   quickTrack=file;quickSignature=signature;
   if(!inPlayer()){hideQuick();return}
   if(force||changed)revealQuick();
  }
  function mountQuick(){
   if(!quickGroup)return;
   if(homePlayer()&&quickGroup.parentNode!==homeStage){
    homeStage.append(quickGroup);
    refreshQuick(true);
   }else if(!homePlayer()&&quickGroup.parentNode===homeStage&&quickAnchor.isConnected){
    quickAnchor.after(quickGroup);
    refreshQuick(true);
   }
  }
  new w.MutationObserver(mountQuick).observe(root,{attributes:true,attributeFilter:['class','data-s30-scene']});
  d.addEventListener('seyveo:music-view',e=>{if(e.detail?.view==='player'||homePlayer())refreshQuick(true);else hideQuick()});
  d.addEventListener('seyveo:music-state',()=>refreshQuick());
  d.addEventListener('visibilitychange',()=>{if(d.hidden)hideQuick();else refreshQuick(true)});
  dialog?.addEventListener('close',()=>refreshQuick(true));
  hideQuick();
  function updateSound(){
   const s=w.SEYVEO_ADAPTIVE_SOUND?.state();
   const phase=s?.phase||'unsupported';
   const correcting=phase==='active'&&s.attenuationDb<0;
   const indicator=correcting?'correcting':phase==='analysing'?'analysing':['pure','limited','unsupported'].includes(phase)?'inactive':'ready';
   const quick=$('svAdaptiveQuick'),name=$('svAdaptiveQuickName'),sub=$('svAdaptiveQuickState');
   if(quick&&name&&sub){
    name.textContent=s?.scope==='studio'?'Sound Lab Signature':s?.pure?'Pure Sound':'Adaptive Sound';
    const states={active:correcting?'Коррекция '+s.attenuationDb+' дБ':'Коррекция не нужна',analysing:'Анализ записи…',waiting:'Ожидание записи',idle:'Готов к музыке',limited:'Запись без коррекции',unsupported:'Недоступно на устройстве',pure:'Оригинальное звучание'};
    sub.textContent=s?.scope==='studio'?(s.pure?'Студия · нормализация выключена':states[phase]||'Студия · нормализация'):(states[phase]||'Автоматический режим');
    quick.dataset.soundPhase=phase;
    quick.dataset.soundIndicator=indicator;
    quick.removeAttribute('aria-pressed');
    const menuState=$('svNowAdaptiveSoundState');if(menuState)menuState.textContent=s?.scope==='studio'?'Профиль студии':s?.pure?'Pure Sound':!s||phase==='unsupported'?'Недоступно':'Adaptive Sound';
    refreshQuick();
    quick.disabled=!s;
   }
   if(mode!=='sound'||!dialog?.open)return;
   dialog.dataset.soundPhase=phase;
   dialog.dataset.soundIndicator=indicator;
   const el=body.querySelector('.sv-adaptive-status'),pureButton=$('svModePure'),adaptiveButton=$('svModeAdaptive');
   if(!el||!pureButton||!adaptiveButton)return;
   const labels={pure:'Pure Sound · оригинал',active:s?.attenuationDb<0?'Adaptive Sound · коррекция '+s.attenuationDb+' дБ':'Adaptive Sound · коррекция не требуется',waiting:'Ожидание данных записи',analysing:'Анализ записи…',limited:'Без коррекции · формат или размер записи',unsupported:'Без коррекции · ограничение устройства',idle:'Готов к локальной музыке'};
   el.replaceChildren();
   const headline=d.createElement('strong');headline.textContent=s?.scope==='studio'?(s.pure?'Sound Lab · нормализация выключена':'Sound Lab · '+(labels[s.phase]||'Ожидание')):s?.phase==='active'&&s.attenuationDb<0?'Звучание адаптировано':(!s?'Движок недоступен':labels[s.phase]||'Готов к локальной музыке');el.append(headline);
   if(s?.phase==='active'&&s.attenuationDb<0){const db=d.createElement('small');db.textContent='Коррекция '+s.attenuationDb+' дБ'+(s.sampled?' · выборочная оценка сборника':'');el.append(db)}
   if(s?.method==='gated-lufs'&&Number.isFinite(s.lufs)){const metric=d.createElement('small');metric.textContent='Громкость '+s.lufs.toFixed(1)+' LUFS · пик '+s.peakDb.toFixed(1)+' dBFS';el.append(metric)}
   const musicPure=!!(s?.musicPure??s?.pure);pureButton.setAttribute('aria-pressed',String(!!s&&musicPure));adaptiveButton.setAttribute('aria-pressed',String(!!s&&!musicPure));pureButton.disabled=adaptiveButton.disabled=!s;
  }
  d.addEventListener('seyveo:adaptive-sound',updateSound);
  $('svAdaptiveSoundOpen')?.addEventListener('click',soundSheet);
  function openHomeSound(){
   if(!homePlayer()||!dialog)return false;
   dialog.dataset.homeAdaptive='';
   soundSheet();
   if(!dialog.open)delete dialog.dataset.homeAdaptive;
   return dialog.open;
  }
  const openQuickSound=()=>{hideQuick();if(homePlayer())openHomeSound();else soundSheet()};
  quickButton?.addEventListener('click',openQuickSound);
  $('svNowAdaptiveSound')?.addEventListener('click',soundSheet);
  // One output sheet for Music and Sound Lab. OS pairing stays with the OS.
  const output=$('svNowOutput'),mediaDevices=w.navigator.mediaDevices;
  const ua=w.navigator.userAgent||'',apple=/iPhone|iPad|iPod|Macintosh/i.test(ua)||w.navigator.platform==='MacIntel',android=/Android/i.test(ua);
  const mobileApple=/iPhone|iPad|iPod/i.test(ua)||(apple&&w.navigator.maxTouchPoints>1);
  const icons={
   monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/>',
   tv:'<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="m8 2 4 4 4-4"/>',
   headphones:'<path d="M3 14v-3a9 9 0 0 1 18 0v3M3 13h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5Zm18 0h-3a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-5Z"/>',
   output:'<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3M7 17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1"/><path d="m12 13-7 8h14Z"/>',
   speaker:'<rect x="6" y="2.5" width="12" height="19" rx="3"/><circle cx="12" cy="8" r="1.7"/><circle cx="12" cy="15.5" r="3"/>',
   bluetooth:'<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
   wifi:'<path d="M3 9a14 14 0 0 1 18 0M6 13a9 9 0 0 1 12 0m-9 4a4 4 0 0 1 6 0M12 21h.01"/>',
   check:'<path d="m5 12 4 4L19 6"/>',
   close:'<path d="m7 7 10 10M17 7 7 17"/>',
   arrow:'<path d="m9 6 6 6-6 6"/>',
   sound:'<path d="M4 10v4m4-8v12m4-15v18m4-15v12m4-8v4"/>'
  };
  const glyph=key=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[key]+'</svg>';
  const graphOutput=()=>!!w.SEYVEO_MOBILE_AUDIO?.active?.();
  const studioRequested=()=>!!w.SEYVEO_MOBILE_AUDIO?.studioMode?.()||!!w.SEYVEO_MOBILE_AUDIO?.needsGraph;
  const remoteActive=()=>audio.remote?.state==='connected'||audio.webkitCurrentPlaybackTargetIsWireless===true;
  const canSink=()=>!graphOutput()&&!studioRequested()&&!remoteActive()&&typeof audio.setSinkId==='function'&&!!mediaDevices;
  const outputKind=()=>{
   if(graphOutput()||studioRequested()||audio.disableRemotePlayback)return null;
   if(apple&&typeof audio.webkitShowPlaybackTargetPicker==='function')return 'airplay';
   if(!apple&&typeof audio.remote?.prompt==='function')return 'cast';
   return null;
  };
  const setOutputSink=id=>{d.dispatchEvent(new w.CustomEvent('seyveo:output-changing'));return audio.setSinkId(id)};
  function paintOutput(){
   if(output){output.hidden=false;const svg=output.querySelector('svg');if(svg&&output.dataset.outputKind!=='shared'){svg.innerHTML=icons.output;output.dataset.outputKind='shared'}output.title='Выход звука';output.setAttribute('aria-label','Выход звука')}
   if(routeDialog?.open&&routeSignature!==routeKey())renderRoute();
  }
  function outputHelp(){
   if(mobileApple)return 'Пункт управления → карточка воспроизведения → выбор аудиовыхода. Для нового устройства: Настройки → Bluetooth.';
   if(android)return 'Панель быстрых настроек → вывод мультимедиа. Для нового устройства откройте настройки Bluetooth.';
   if(/Windows/i.test(ua))return 'Windows: значок громкости на панели задач → выбор устройства вывода. Для сопряжения откройте «Bluetooth и устройства».';
   return 'Выберите динамики, наушники или совместимое устройство в системных настройках звука.';
  }
  let routeDialog=null,routeBody=null,routeStatus=null,routeGeneration=0,routeBusy=false,routeNotice='',routeOpener=null,routeOptions={},routeSignature='';
  const routeKey=()=>JSON.stringify([w.SEYVEO_MUSIC_CONNECT?.selectedDevice?.(),w.SEYVEO_MUSIC_CONNECT?.receiverActive?.(),audio.sinkId||'',remoteActive(),graphOutput(),!!w.SEYVEO_MOBILE_AUDIO?.studioActive?.(),outputKind(),canSink()]);
  function ensureRouteDialog(){
   if(routeDialog)return;
   routeDialog=d.createElement('dialog');routeDialog.id='svSharedAudioOutput';routeDialog.setAttribute('aria-labelledby','svSharedAudioOutputTitle');
   routeDialog.innerHTML='<div class="sv-route-sheet"><header><button type="button" class="sv-route-grip" aria-label="Закрыть меню"><span aria-hidden="true"></span></button><h2 id="svSharedAudioOutputTitle">Выход звука</h2></header><div class="sv-route-body"></div><p class="sv-route-status" role="status" aria-live="polite"></p></div>';
   const style=d.createElement('style');style.textContent=`
   /* Same matte material as the approved playlist context menu. Device routes and consent stay untouched. */
   html:root body :is(#svSharedAudioOutput,.sv-mconnect-dialog){
    --sv-output-ink:#123b34;--sv-output-soft:#4d6862;--sv-output-jade:#076352;--sv-output-rule:rgba(22,96,77,.13);
    --sv-output-reflection:#ffffffb0;--sv-output-shadow:#075e493b;--sv-output-grip:#7caaa0;
    position:fixed!important;inset:auto 16px 16px auto!important;margin:0!important;padding:0!important;width:min(410px,calc(100% - 32px))!important;max-width:none!important;max-height:calc(100% - 32px)!important;
    border:1px solid var(--sv-frost-line,#bfd2cd)!important;border-radius:26px!important;background:var(--sv-frost-menu,#edf5f2)!important;color:var(--sv-output-ink)!important;
    -webkit-backdrop-filter:var(--sv-frost-filter,none);backdrop-filter:var(--sv-frost-filter,none);
    box-shadow:0 12px 30px #173a3025,inset 0 1px 0 #ffffff66!important;overflow:hidden!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;box-sizing:border-box!important;z-index:2147483647;
   }
   html:root[data-theme=dark] body :is(#svSharedAudioOutput,.sv-mconnect-dialog){
    --sv-output-ink:#e7f6f1;--sv-output-soft:#a8c9c0;--sv-output-jade:#9be2c8;--sv-output-rule:rgba(177,234,216,.15);
    --sv-output-reflection:#b2f6d955;--sv-output-shadow:#001f1e88;--sv-output-grip:#578d80;
    box-shadow:0 12px 30px #00191955,inset 0 1px 0 #d9ffef22!important;
   }
   #svSharedAudioOutput:not([open]){display:none!important}
   #svSharedAudioOutput::backdrop,.sv-mconnect-dialog::backdrop{background:rgba(12,48,42,.14)}
   #svSharedAudioOutput .sv-route-sheet{display:flex;flex-direction:column;max-height:min(78vh,650px);max-height:min(78dvh,650px);min-height:0;padding:9px 16px 14px;box-sizing:border-box}
   #svSharedAudioOutput header{position:relative!important;display:grid!important;grid-template-columns:1fr!important;align-items:center!important;gap:0!important;padding:27px 0 7px!important;min-height:44px!important;box-sizing:border-box!important;background:transparent!important;box-shadow:none!important;border:0!important;flex:0 0 auto}
   #svSharedAudioOutput .sv-route-grip{position:absolute;top:-9px;left:calc(50% - 44px);width:88px;height:36px;padding:0!important;display:grid!important;place-items:center;touch-action:none;-webkit-tap-highlight-color:transparent}
   #svSharedAudioOutput .sv-route-grip>span,.sv-mconnect-dialog .sv-mconnect-grip>span{display:block;width:32px;height:4px;border-radius:9px;background:var(--sv-output-grip)!important;pointer-events:none}
   #svSharedAudioOutput h2{margin:0!important;padding:0 5px!important;font-size:19px!important;line-height:1.3!important;letter-spacing:-.025em;font-weight:650!important;color:var(--sv-output-ink)!important}
   #svSharedAudioOutput button{font:inherit!important;cursor:pointer!important;box-sizing:border-box!important;border:0!important;border-radius:13px!important;background:transparent!important;background-image:none!important;box-shadow:none!important;transform:none!important;color:var(--sv-output-ink)!important}
   #svSharedAudioOutput :is(button,summary):focus-visible{outline:2px solid var(--sv-output-jade)!important;outline-offset:-2px;border-radius:8px}
   #svSharedAudioOutput button:disabled{opacity:.5!important;cursor:default!important}
   #svSharedAudioOutput svg{width:21px!important;height:21px!important;flex:0 0 21px}
   #svSharedAudioOutput .sv-route-body{overflow-y:auto;min-height:0;overscroll-behavior:contain;scrollbar-width:none}
   #svSharedAudioOutput .sv-route-body::-webkit-scrollbar{display:none}
   #svSharedAudioOutput .sv-route-caption{font-size:12px!important;line-height:1.45!important;color:var(--sv-output-soft)!important;margin:8px 5px 5px!important}
   #svSharedAudioOutput .sv-route-label{font-size:12px!important;font-weight:550!important;color:var(--sv-output-soft)!important;margin:15px 5px 3px!important}
   #svSharedAudioOutput .sv-route-row{display:flex!important;align-items:center!important;gap:11px!important;width:100%!important;min-height:52px!important;padding:8px 5px!important;margin:0!important;text-align:left!important;border-bottom:0!important;border-radius:0!important;box-sizing:border-box!important}
   #svSharedAudioOutput .sv-route-row+.sv-route-row{border-top:1px solid var(--sv-output-rule)!important}
   #svSharedAudioOutput button.sv-route-row:active{background:var(--sv-output-rule)!important;border-radius:10px!important}
   #svSharedAudioOutput .sv-route-row>svg{color:var(--sv-output-jade)!important;filter:drop-shadow(0 -.65px .2px var(--sv-output-reflection)) drop-shadow(0 1.2px .65px var(--sv-output-shadow))}
   #svSharedAudioOutput .sv-route-copy{flex:1;min-width:0;display:grid;gap:3px}
   #svSharedAudioOutput .sv-route-copy strong{font-size:14px!important;font-weight:550!important;color:var(--sv-output-ink)!important;overflow-wrap:anywhere;line-height:1.3!important}
   #svSharedAudioOutput .sv-route-copy small{font-size:12px!important;color:var(--sv-output-soft)!important;line-height:1.35!important}
   #svSharedAudioOutput .sv-route-end{color:var(--sv-output-jade);display:grid;place-items:center;flex:none}
   #svSharedAudioOutput .sv-route-end svg{width:17px!important;height:17px!important;filter:drop-shadow(0 -.5px .2px var(--sv-output-reflection)) drop-shadow(0 1px .5px var(--sv-output-shadow))}
   #svSharedAudioOutput .sv-connect-switch{position:relative;display:block;flex:none;width:43px;height:25px;box-sizing:border-box;border:0;border-radius:999px;background:linear-gradient(180deg,#d9d5d0,#f0ede8);box-shadow:inset 0 1px 2px #00231a24,inset 0 -1px 1px #ffffffb0;transition:background .18s ease}
   #svSharedAudioOutput .sv-connect-switch::before{content:'';position:absolute;top:2px;left:2px;width:21px;height:21px;border-radius:50%;background:radial-gradient(circle at 34% 22%,#fff,#fcfcfa 44%,#e8e9e3 96%);box-shadow:inset 0 1px 1px #fff,0 1px 3px #00251c53;transition:transform .18s cubic-bezier(.2,.7,.2,1)}
   html[data-theme=dark] #svSharedAudioOutput .sv-connect-switch{background:linear-gradient(180deg,#314a51,#496068)}
   #svSharedAudioOutput [role=switch][aria-checked=true] .sv-connect-switch{background:linear-gradient(180deg,#20a789,#079877 27%,#04765b 68%,#05654d);box-shadow:inset 0 1px 1px #b7ffe6a0,inset 0 -1px 1px #004a3470}
   #svSharedAudioOutput [role=switch][aria-checked=true] .sv-connect-switch::before{transform:translateX(18px)}
   #svSharedAudioOutput .sv-route-status{color:var(--sv-output-jade)!important;font-size:12px!important;line-height:1.4;margin:8px 5px 0!important;max-height:5.6em;overflow:auto}
   #svSharedAudioOutput .sv-route-status:empty{display:none}
   #svSharedAudioOutput .sv-route-help{margin:10px 5px 0;color:var(--sv-output-soft);font-size:12px;line-height:1.45}
   #svSharedAudioOutput .sv-route-help summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px;list-style:none;padding:6px 0;box-sizing:border-box;color:var(--sv-output-jade)}
   #svSharedAudioOutput .sv-route-help summary::-webkit-details-marker{display:none}
   #svSharedAudioOutput .sv-route-help summary::before{content:"";width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);margin:0 3px 0 2px}
   #svSharedAudioOutput .sv-route-help[open] summary::before{transform:rotate(45deg)}
   #svSharedAudioOutput .sv-route-help p{margin:3px 0 9px}
   html:root body .sv-mconnect-dialog .sv-mconnect-body{padding:9px 21px 18px;gap:14px}
   html:root body .sv-mconnect-dialog :is(.sv-mconnect-detail,.sv-mconnect-status){color:var(--sv-output-soft)}
   html:root body .sv-mconnect-dialog .sv-mconnect-primary{background:linear-gradient(180deg,#159e78,#087e61 23%,#00513d 72%,#0b9970)!important;color:#fff!important;border:1px solid #65d0af70!important;border-radius:24px!important;box-shadow:inset 0 1px 1px #b8ffdfaa,0 3px 8px #002d202d!important}
   @media(max-width:600px){html:root body :is(#svSharedAudioOutput,.sv-mconnect-dialog){inset:auto 6px max(6px,env(safe-area-inset-bottom)) 6px!important;width:auto!important;margin:0!important;max-height:calc(100% - 20px)!important}}
   @media(forced-colors:active){html:root body :is(#svSharedAudioOutput,.sv-mconnect-dialog){--sv-output-ink:CanvasText;--sv-output-soft:CanvasText;--sv-output-jade:LinkText;--sv-output-rule:CanvasText;--sv-output-grip:CanvasText;box-shadow:none!important}#svSharedAudioOutput svg{filter:none!important}#svSharedAudioOutput .sv-connect-switch{border:1px solid ButtonText;background:Canvas!important}#svSharedAudioOutput .sv-connect-switch::before{background:ButtonText!important}html:root body .sv-mconnect-dialog .sv-mconnect-primary{background:ButtonFace!important;color:ButtonText!important;border:1px solid ButtonText!important}}
   @media(prefers-reduced-motion:no-preference){#svSharedAudioOutput[open]{animation:svRouteAppear .24s cubic-bezier(.2,.8,.25,1) both}@keyframes svRouteAppear{from{opacity:0;translate:0 12px}to{opacity:1;translate:0 0}}}
   `;
   d.head.append(style);d.body.append(routeDialog);routeBody=routeDialog.querySelector('.sv-route-body');routeStatus=routeDialog.querySelector('.sv-route-status');
   const grip=routeDialog.querySelector('.sv-route-grip');let start=null;
   grip.onclick=()=>{if(routeDialog.open)routeDialog.close()};
   grip.addEventListener('pointerdown',e=>{if(!e.isPrimary||e.button!==0)return;start={id:e.pointerId,x:e.clientX,y:e.clientY};try{grip.setPointerCapture(e.pointerId)}catch{}});
   grip.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;const down=e.clientY-start.y,side=Math.abs(e.clientX-start.x);start=null;if(down>32&&down>side&&routeDialog.open)routeDialog.close()});
   grip.addEventListener('pointercancel',()=>{start=null});
   routeDialog.addEventListener('click',e=>{if(e.target===routeDialog)routeDialog.close()});
   routeDialog.addEventListener('close',()=>{++routeGeneration;routeOpener?.focus?.({preventScroll:true});routeOpener=null;routeOptions={}});
  }
  function routeMessage(value){routeNotice=value;if(routeStatus)routeStatus.textContent=value}
  function routeRow(icon,label,sub,fn,checked=false){
   const el=d.createElement(fn?'button':'div');if(fn){el.type='button';el.onclick=fn;el.disabled=routeBusy}el.className='sv-route-row';
   el.innerHTML=glyph(icon);const copy=d.createElement('span');copy.className='sv-route-copy';const name=d.createElement('strong');name.textContent=label;copy.append(name);
   if(sub){const small=d.createElement('small');small.textContent=sub;copy.append(small)}el.append(copy);
   if(checked||fn){const end=d.createElement('span');end.className='sv-route-end';end.innerHTML=glyph(checked?'check':'arrow');el.append(end)}routeBody.append(el);return el;
  }
  function routeText(value,label=false){const el=d.createElement('p');el.className=label?'sv-route-label':'sv-route-caption';el.textContent=value;routeBody.append(el)}
  async function pickSink(id){
   if(routeBusy||!canSink())return;routeBusy=true;routeMessage('Выбираю аудиовыход…');
   try{
    if(id===undefined){const device=await mediaDevices.selectAudioOutput();id=device?.deviceId;if(!id)throw Error('No device')}
    if(!canSink())throw Error('Audio route changed');
    await setOutputSink(id);routeMessage('Выход выбран браузером. Проверьте, где звучит музыка.');
   }catch(e){routeMessage(e?.name==='NotAllowedError'||e?.name==='AbortError'?'Выбор отменён или не разрешён.':'Не удалось переключить выход. Используйте настройки системы.')}
   finally{routeBusy=false;if(routeDialog?.open)renderRoute()}
  }
  function renderRoute(){
   if(!routeDialog?.open)return;routeSignature=routeKey();const epoch=++routeGeneration,graph=graphOutput(),studio=!!w.SEYVEO_MOBILE_AUDIO?.studioActive?.();
   const oldScroll=routeBody.scrollTop;routeBody.replaceChildren();routeStatus.textContent=routeNotice;
   const connect=w.SEYVEO_MUSIC_CONNECT,selected=connect?.selectedDevice?.()==='pc';
   if(connect?.open){
    routeText('Мои устройства',true);
    if(connect.isLocalReceiver?.()){
     routeRow('output','Компьютер · SEYVEO',connect.receiverActive()?'Управление разрешено':'Настроить доступ',()=>{
      const opener=routeOpener;
      routeDialog.addEventListener('close',()=>connect.open({opener}),{once:true});
      routeDialog.close();
     });
    }else{
     const choose=routeRow('output','Компьютер · SEYVEO',selected?'Подключён':'Проверяю подключение…',async()=>{
      if(connect.selectedDevice?.()==='pc'){routeMessage('');connect.selectDevice('local');return}
      if(routeBusy)return;routeBusy=true;choose.disabled=true;routeMessage('');
      try{const state=await connect.deviceState();if(!routeDialog.open||epoch!==routeGeneration)return;if(!state.online){routeMessage('Компьютер не подключён.');return}
       connect.selectDevice('pc',state);
      }catch{routeMessage('Компьютер недоступен.')}finally{routeBusy=false;if(routeDialog.open)renderRoute()}
     },selected);
     choose.setAttribute('role','switch');choose.setAttribute('aria-checked',String(selected));choose.setAttribute('aria-label','Управление компьютером');
     choose.querySelector('.sv-route-end').className='sv-connect-switch';choose.querySelector('.sv-connect-switch').replaceChildren();choose.querySelector('.sv-connect-switch').setAttribute('aria-hidden','true');
     if(selected)choose.disabled=false;
     connect.deviceState().then(state=>{if(epoch!==routeGeneration||!routeDialog.open)return;const label=choose.querySelector('small');if(label)label.textContent=state.online?(selected?'Подключён':'Доступен'):(selected?'Нет связи · можно отключить':'Не в сети');}).catch(()=>{if(epoch===routeGeneration&&routeDialog.open){const label=choose.querySelector('small');if(label)label.textContent=selected?'Нет связи · можно отключить':'Не в сети'}});

    }
   }
   const id=audio.sinkId||'',explicit=!!id&&id!=='default'&&!graph,remote=remoteActive();
   if(studio)routeText('Sound Lab · обработка активна');
   routeText('Подключить устройство',true);
   routeRow('headphones','Колонки и наушники','Bluetooth · настройки устройства',()=>routeMessage(outputHelp()));
   const kind=outputKind();
   routeRow('tv','Телевизоры и Wi-Fi колонки',kind?(apple?'AirPlay':'Беспроводная трансляция'):'Через системный аудиовыход',()=>{
    if(!outputKind()){routeMessage(outputHelp());return}
    try{if(kind==='airplay')audio.webkitShowPlaybackTargetPicker();else Promise.resolve(audio.remote.prompt()).catch(()=>routeMessage('Трансляция не выбрана. '+outputHelp()))}catch{routeMessage(outputHelp())}
   });
   if(canSink()){
    routeText('Доступные аудиовыходы',true);
    if(typeof mediaDevices.selectAudioOutput==='function')routeRow('output','Выбрать устройство','Системный диалог браузера',()=>pickSink());
    routeRow('speaker','По умолчанию','Следовать настройкам системы',()=>pickSink(''),!explicit);
    if(typeof mediaDevices.enumerateDevices==='function')mediaDevices.enumerateDevices().then(devices=>{
     if(epoch!==routeGeneration||!routeDialog.open||!canSink())return;
     const seen=new Set();for(const device of devices){if(device.kind!=='audiooutput'||!device.deviceId||device.deviceId==='default'||device.deviceId==='communications'||!device.label||seen.has(device.deviceId))continue;seen.add(device.deviceId);routeRow('speaker',device.label,'Устройство доступно браузеру',()=>pickSink(device.deviceId),id===device.deviceId)}
     routeBody.scrollTop=oldScroll;
    }).catch(()=>{});
   }else{if(!graph&&!remote&&explicit&&typeof audio.setSinkId==='function')routeRow('speaker','Вернуться к системному выходу','Для использования обработки Sound Lab',async()=>{if(routeBusy)return;routeBusy=true;try{await setOutputSink('');routeMessage('Системный выход выбран. При необходимости перезапустите воспроизведение для активации DSP.')}catch{routeMessage('Не удалось вернуть системный выход.')}finally{routeBusy=false;renderRoute()}});/* Technical route details are available in the expandable help below. */}
   if(routeOptions.profile){routeText('Настройки звучания',true);routeRow('sound','Моя коллекция звука','Применить сохранённый профиль вручную',()=>{const fn=routeOptions.profile;routeDialog.close();fn()})}
   const help=d.createElement('details');help.className='sv-route-help';
   const summary=d.createElement('summary');summary.textContent='Помощь с подключением';help.append(summary);
   const instructions=d.createElement('p');instructions.textContent=outputHelp();help.append(instructions);
   const note=d.createElement('p');note.textContent='Для сохранения обработки Sound Lab выбирайте аудиовыход в настройках системы. SEYVEO не обнаруживает автоматически все Bluetooth и Wi-Fi устройства.';help.append(note);
   routeBody.append(help);
   routeBody.scrollTop=oldScroll;
  }
  function outputSheet(options={}){
   ensureRouteDialog();if(routeDialog.open)return true;routeOptions=options;routeOpener=options.opener||d.activeElement;routeNotice='';routeDialog.querySelector('#svSharedAudioOutputTitle').textContent=w.SEYVEO_MUSIC_CONNECT?'SEYVEO Connect':options.title==='Sound Connect'?'Sound Connect':'Выход звука';try{routeDialog.showModal()}catch{return false}renderRoute();return true;
  }
  output?.addEventListener('click',()=>outputSheet());
  w.SEYVEO_AUDIO_OUTPUT=Object.freeze({open:outputSheet});
  // Only react to a positively identified, explicitly selected output loss.
  // Never auto-resume after a physical device change or OS interruption.
  let outputEpoch=0;
  mediaDevices?.addEventListener?.('devicechange',async()=>{
   const selected=audio.sinkId,epoch=++outputEpoch;
   if(!selected||selected==='default'||graphOutput()||typeof mediaDevices.enumerateDevices!=='function')return;
   try{
    const devices=(await mediaDevices.enumerateDevices()).filter(x=>x.kind==='audiooutput');
    if(epoch!==outputEpoch||audio.sinkId!==selected||!devices.some(x=>x.deviceId&&x.label))return;
    if(devices.some(x=>x.deviceId===selected))return;
    d.dispatchEvent(new w.CustomEvent('seyveo:output-changing'));
    audio.pause();
    const status=$('sayviMusicStatus');if(status)status.textContent='Устройство звука отключено. Нажмите Play для продолжения.';
   }catch{}
  });
  d.addEventListener('seyveo:audio-route',paintOutput);d.addEventListener('seyveo:music-view',paintOutput);d.addEventListener('seyveo:connect-state',paintOutput);paintOutput();

  quickInfo?.addEventListener('click',openQuickSound);
  dialog?.addEventListener('close',()=>{delete dialog.dataset.soundPhase;delete dialog.dataset.soundIndicator;delete dialog.dataset.homeAdaptive});
  updateSound();syncQuality();
  $('svSmartShare')?.addEventListener('click',share);
  $('svSmartSleep')?.addEventListener('click',sleepSheet);
  $('svNowKaraoke')?.addEventListener('click',toggleKaraoke);
  function handle(q){
   const pure=/^(?:включи|верни) (?:pure sound|пьюр саунд|чистый звук|оригинальное звучание)$/.test(q);
   const adaptive=/^(?:включи|верни) (?:adaptive sound|адаптив саунд|адаптивный звук|автоматический звук)$/.test(q);
   if(pure||adaptive){const engine=w.SEYVEO_ADAPTIVE_SOUND;if(!engine)return {status:'unsupported',message:'Режим звука недоступен.'};engine.setPure(pure,'music');updateSound();return {status:'changed',message:engine.state().scope==='studio'?'Настройка обычного плеера сохранена. Сейчас используется отдельный профиль Sound Lab.':pure?'Pure Sound. Без дополнительной коррекции.':'Adaptive Sound. Автоматическая коррекция для поддерживаемых записей.'}}
   const minutes=sleepMinutes(q);
   if(minutes!==null){setSleep(minutes);return {status:'scheduled',message:'Музыка остановится через '+minutes+' мин. Если браузер не приостановит работу приложения.'}}
   if(/^(?:отмени|отключи)\s+таймер сна$/.test(q)){cancelSleep();return {status:'changed',message:'Таймер сна отключён.'}}
   if(/^(?:что (?:сейчас )?играет|какая песня играет)$/.test(q)){const data=shareData();return {status:data?'found':'missing',message:data?data.text.split('\n')[0]:'Сейчас песня не выбрана.'}}
   if(/^(?:поделись (?:этой )?(?:песней|музыкой)|поделиться (?:песней|музыкой))$/.test(q)){const opened=share();return {status:opened?'requested':'missing',message:opened?'Выберите, как поделиться песней.':'Сначала включите песню.'}}
   return null;
  }
  w.SEYVEO_MUSIC_SMART=Object.freeze({handle,share,sleepMinutes,sleepSheet,karaoke,closeKaraoke:()=>{if(lyricsActive)exitKaraoke()},soundSheet,openHomeSound,recognitionSheet,sourceQuality:()=>({file:qualityFile===music()?.rhythmFile?.()?qualityResult:null,pending:qualityPending,radio:qualityRadio})});
 }
 return {embeddedLyrics,activeLine,lyricWindow,lyricGap,draftCoverage,needsDraftReview,needsDraftUpgrade,preferDraft,adjustedLyricTime,sleepMinutes,install};
});
