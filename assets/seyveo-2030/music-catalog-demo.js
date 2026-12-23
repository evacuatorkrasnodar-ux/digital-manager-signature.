/* Local catalogue smoke test only. Uses native SEYVEO transport and
 * authorized, temporary synthetic WAVs. No production client telemetry or
 * local media ingestion. Tokens never go into URLs or local storage. */
(()=>{
 'use strict';
 if(location.protocol!=='http:'||!['127.0.0.1:8790','localhost:8790'].includes(location.host))return;
 const audio=document.getElementById('sayviMusicAudio');
 if(!audio)return;
 const music=()=>window.SEYVEO_MUSIC,dock=()=>window.SEYVEO_MUSIC_DOCK;
 let dialog=null,list=null,notice=null,origin='',token='',active=null,starting=false,working=false;
 const el=(tag,label='',cls='')=>{const e=document.createElement(tag);if(label)e.textContent=label;if(cls)e.className=cls;return e};
 function show(text,error=false){if(notice){notice.textContent=text;notice.classList.toggle('is-error',error)}if(error)music()?.deviceMessage?.(text)}
 function endpoint(originValue){
  const u=new URL(String(originValue||'').trim());
  if(u.protocol!=='http:'||!['127.0.0.1','localhost'].includes(u.hostname)||u.port!=='8792'||u.username||u.password||u.pathname!=='/'||u.hash||u.search)throw Error('Введите адрес http://127.0.0.1:8792 из терминала.');
  return u.origin;
 }
 async function request(path,method='GET',body=null,session=null){
  const base=session?.origin||origin,secret=session?.token||token;
  const headers={Authorization:'Bearer '+secret};
  if(body!==null)headers['Content-Type']='application/json';
  const r=await fetch(base+path,{method,headers,cache:'no-store',credentials:'omit',body:body===null?undefined:JSON.stringify(body)});
  if(!r.ok){let detail;try{detail=(await r.json()).error}catch{}throw Error(detail||'Тестовый каталог недоступен.')}
  return r;
 }
 const json=async(...args)=>(await request(...args)).json();
 function open(){
  if(!dialog){
   dialog=el('dialog','','sv-catalog-demo');dialog.setAttribute('aria-label','Тестовый каталог SEYVEO');
   const head=el('div','','sv-catalog-demo-head'),title=el('h2','Тестовый каталог'),close=el('button','×');close.type='button';close.setAttribute('aria-label','Закрыть');close.onclick=()=>dialog.close();head.append(title,close);
   const desc=el('p','Закрытый тест. Используйте адрес и код слушателя из терминала. Только тестовые записи, без подписки и сохранения в медиатеку.');
   const form=el('form'),host=el('input'),key=el('input'),connect=el('button','Открыть каталог','sv-catalog-demo-action');
   host.type='url';host.placeholder='http://127.0.0.1:8792';host.required=true;host.setAttribute('aria-label','Адрес тестового сервера');
   key.type='password';key.placeholder='Код слушателя';key.required=true;key.autocomplete='off';key.setAttribute('aria-label','Код слушателя');connect.type='submit';form.append(host,key,connect);
   const stop=el('button','Завершить тест и вернуться к моей музыке','sv-catalog-demo-back');stop.type='button';stop.onclick=()=>finish(true);
   notice=el('p','','sv-catalog-demo-notice');notice.setAttribute('role','status');list=el('div','','sv-catalog-demo-list');dialog.append(head,desc,form,notice,list,stop);document.body.append(dialog);
   form.addEventListener('submit',async e=>{e.preventDefault();if(working)return;working=true;try{
    if(active)await finish(true);
    origin=endpoint(host.value);token=key.value.trim();if(!token)throw Error('Введите код слушателя.');
    const data=await json('/api/listener/catalog');if(!data.demo||!Array.isArray(data.tracks))throw Error('Это не тестовый каталог SEYVEO.');
    key.value='';show(data.tracks.length?'Доступно записей: '+data.tracks.length:'Нет опубликованных треков с действующими правами для тестового слушателя AM.');
    list.replaceChildren();for(const t of data.tracks){const b=el('button','','sv-catalog-demo-row');b.type='button';b.append(el('strong',t.title),el('small',(t.artists||[]).join(', ')));b.onclick=()=>start(t);list.append(b)}
   }catch(error){show(error.message,true)}finally{working=false}});
  }
  show(active?'Идёт тестовое воспроизведение.':'');dialog.showModal();
 }
 async function start(track){
  if(working)return;working=true;starting=true;
  let session=null;
  try{
   if(active)await finish(true);
   const result=await json('/api/listener/start','POST',{trackId:track.id});
   if(!result.demo||!result.sessionId)throw Error('Сессия не подтверждена.');
   session={origin,token,id:result.sessionId,track:result.track,observed:0,sent:0,sample:null,inflight:null,closing:false,lastCheck:0};
   const r=await request('/api/listener/sessions/'+session.id+'/audio','GET',null,session),bytes=await r.arrayBuffer();
   if(bytes.byteLength<=0||bytes.byteLength>128*1024*1024)throw Error('Некорректный тестовый аудиофайл.');
   const file=new File([bytes],'catalog-demo-'+track.id.replace(/[^a-zA-Z0-9_-]/g,'-')+'.wav',{type:'audio/wav',lastModified:0});
   active=session;
   if(!music()?.studioPreviewCatalog?.(file,result.track))throw Error('Не удалось открыть тестовую запись. Дождитесь загрузки медиатеки.');
   dialog.close();music()?.open?.();dock()?.openPlayer?.();music()?.deviceMessage?.('Тестовый каталог · '+result.track.title);
  }catch(error){if(session){if(active===session)await finish(true);else await json('/api/listener/sessions/'+session.id+'/close','POST',{},session).catch(()=>{})}show(error.message,true)}
  finally{starting=false;working=false}
 }
 function sample(force=false){
  const s=active;if(!s||s.closing)return;
  const now=performance.now(),pos=audio.currentTime,prior=s.sample;
  if(audio.seeking||audio.readyState<2||!Number.isFinite(pos)||(audio.paused&&!force)||(audio.ended&&!force)){s.sample=null;return}
  s.sample={now,pos};
  if(!prior)return;
  const elapsed=now-prior.now,advance=(pos-prior.pos)*1000,rate=Math.max(.1,audio.playbackRate||1);
  // Ignore seeks, stalls and large background jumps; no estimate for gaps.
  if(elapsed>0&&elapsed<=2500&&advance>0&&advance<=elapsed*rate+140){
   s.observed=Math.min(s.track.durationMs,s.observed+Math.min(elapsed,advance/rate));
  }
 }
 async function flush(s,checking=false){
  if(!s||s.inflight)return s?.inflight;
  const total=Math.floor(s.observed);
  if(total<=s.sent&&!checking)return;
  s.inflight=(async()=>{
   if(total>s.sent){
    const eventId=crypto.randomUUID(),path='/api/listener/sessions/'+s.id+'/progress';
    await json(path,'POST',{eventId,cumulativeMs:total},s);s.sent=total;
   }else if(checking)await json('/api/listener/sessions/'+s.id+'/check','POST',{},s);
  })();
  try{await s.inflight}catch(error){if(active===s&&!s.closing){void finish(true,error.message)}throw error}
  finally{s.inflight=null}
 }
 async function finish(restore,reason=''){
  const s=active;if(!s){if(restore)music()?.closeCatalogPreview?.();return}
  sample(true);active=null;s.closing=true;
  if(restore)music()?.closeCatalogPreview?.();
  try{if(s.inflight)await s.inflight;await flush(s)}catch{}
  await json('/api/listener/sessions/'+s.id+'/close','POST',{},s).catch(()=>{});
  if(reason)show(reason,true);else if(restore&&!starting)show('Тест завершён. Обычная медиатека не изменена.');
 }
 audio.addEventListener('playing',()=>{if(active)active.sample={now:performance.now(),pos:audio.currentTime}});
 audio.addEventListener('timeupdate',()=>sample());
 for(const event of ['seeking','seeked','waiting','stalled','emptied'])audio.addEventListener(event,()=>{if(active)active.sample=null});
 audio.addEventListener('pause',()=>{if(active){sample(true);active.sample=null;void flush(active).catch(()=>{})}});
 audio.addEventListener('ended',()=>{if(active)void finish(true)});
 audio.addEventListener('error',()=>{if(active&&!starting)void finish(true)});
 document.addEventListener('seyveo:music-state',()=>{if(active&&!starting&&music()?.state?.().source!=='catalog-demo')void finish(false)});
 setInterval(()=>{if(active&&!active.closing){sample();void flush(active,true).catch(()=>{})}},2000);
 window.addEventListener('pagehide',()=>{
  if(!active)return;const s=active;active=null;
  fetch(s.origin+'/api/listener/sessions/'+s.id+'/close',{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:'{}',keepalive:true,credentials:'omit'}).catch(()=>{});
 });
 window.SEYVEO_CATALOG_DEMO=Object.freeze({open});
})();
