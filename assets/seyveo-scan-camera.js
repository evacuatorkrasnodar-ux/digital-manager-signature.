/* Local live document camera. Frames never leave this browser, and all
   camera tracks are released on capture, cancellation, or navigation. */
(function(root){
 'use strict';
 function stableCorners(previous,current,limit=.026){
  return Array.isArray(previous)&&Array.isArray(current)&&previous.length===4&&current.length===4&&current.every((p,i)=>
   Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x-previous[i].x,p.y-previous[i].y)<=limit);
 }
 const available=()=>!!(root.isSecureContext&&navigator.mediaDevices?.getUserMedia);
 function create({dialog,onCapture,onNative,onGallery,getAuto,setAuto}){
  const stage=document.createElement('section');stage.id='svLiveScanCamera';stage.hidden=true;stage.setAttribute('aria-label','Живая камера сканера');
  stage.innerHTML=`<div class="sv-live-scan-view"><video autoplay muted playsinline aria-label="Предпросмотр камеры"></video><svg class="sv-live-scan-outline" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect x="10" y="10" width="80" height="80" rx="3"/><polygon hidden/></svg><p class="sv-live-scan-status" role="status" aria-live="polite">Открываем камеру…</p></div><div class="sv-live-scan-controls"><button type="button" data-sv-live-auto aria-pressed="true" aria-label="Автосъёмка">Авто</button><button type="button" data-sv-live-shutter aria-label="Снять документ" disabled><span aria-hidden="true"></span></button><button type="button" data-sv-live-torch aria-label="Фонарик" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h8l2 5-4 5v8h-4v-8L6 8zM6 8h12"/></svg></button><button type="button" data-sv-live-gallery aria-label="Из галереи"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.1" r="1.5"/><path d="m4.5 17 5.1-5.1 3.2 3.2 4.3-5.3 2.4 3"/></svg></button></div><div class="sv-live-scan-fallback" hidden><button type="button" data-sv-live-retry>Повторить подключение</button><button type="button" data-sv-live-native>Камера телефона</button></div>`;
  dialog.append(stage);
  const video=stage.querySelector('video'),svg=stage.querySelector('svg.sv-live-scan-outline'),outline=svg.querySelector('polygon'),frame=svg.querySelector('rect'),status=stage.querySelector('[role=status]'),auto=stage.querySelector('[data-sv-live-auto]'),shutter=stage.querySelector('[data-sv-live-shutter]'),torch=stage.querySelector('[data-sv-live-torch]'),fallback=stage.querySelector('.sv-live-scan-fallback');
  const sample=document.createElement('canvas'),ctx=sample.getContext('2d',{willReadFrequently:true});
  const qualityFrame=document.createElement('canvas'),qualityCtx=qualityFrame.getContext('2d',{willReadFrequently:true});
  let stream=null,epoch=0,timer=0,capturing=false,last=null,stable=0,stableSince=0,torchOn=false,active=false;
  const say=value=>{if(status.textContent!==value)status.textContent=value};
  function resetStability(){last=null;stable=0;stableSince=0}
  function release(candidate){for(const track of candidate?.getTracks?.()||[])try{track.stop()}catch{}}
  function stop(hide=true){
   ++epoch;clearInterval(timer);timer=0;capturing=false;resetStability();
   release(stream);stream=null;video.srcObject=null;shutter.disabled=true;
   torchOn=false;torch.hidden=true;torch.setAttribute('aria-pressed','false');
   outline.setAttribute('hidden','');frame.removeAttribute('hidden');stage.removeAttribute('data-detected');stage.removeAttribute('data-quality');
   if(hide){active=false;stage.hidden=true;}
  }
  function failed(reason){
   stop(false);fallback.hidden=false;say(reason);stage.dataset.cameraState='unavailable';
  }
  function updateAuto(){auto.setAttribute('aria-pressed',String(getAuto()!==false));resetStability()}
  auto.addEventListener('click',()=>{setAuto(getAuto()===false);updateAuto()});
  async function take(){
   if(capturing||!active||!stream||!video.videoWidth||!video.videoHeight)return;
   capturing=true;shutter.disabled=true;const token=epoch;say('Снимаем документ…');
   try{
    const factor=Math.min(1,2800/Math.max(video.videoWidth,video.videoHeight),Math.sqrt(5_600_000/(video.videoWidth*video.videoHeight))),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(video.videoWidth*factor));canvas.height=Math.max(1,Math.round(video.videoHeight*factor));
    canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
    if(token!==epoch||!active||!dialog.open)return;
    if(!blob){capturing=false;shutter.disabled=false;resetStability();say('Не удалось снять. Попробуйте ещё раз.');return}
    const file=new File([blob],'scan-'+Date.now()+'.jpg',{type:'image/jpeg'});
    stop();onCapture(file);
   }catch{
    if(token===epoch&&active){capturing=false;shutter.disabled=false;resetStability();say('Не удалось снять. Попробуйте ещё раз.');}
   }
  }
  function detectFrame(){
   if(!active||!stream||capturing||!dialog.open)return;
   const W=video.videoWidth,H=video.videoHeight;
   if(!W||!H||video.readyState<2){shutter.disabled=true;return}
   shutter.disabled=false;
   const factor=Math.min(1,240/Math.max(W,H)),w=Math.max(40,Math.round(W*factor)),h=Math.max(40,Math.round(H*factor));
   sample.width=w;sample.height=h;
   try{
    ctx.drawImage(video,0,0,w,h);
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    frame.setAttribute('x',w*.1);frame.setAttribute('y',h*.1);frame.setAttribute('width',w*.8);frame.setAttribute('height',h*.8);
    const corners=root.SEYVEO_SCAN_AUTO?.detect?.(ctx.getImageData(0,0,w,h).data,w,h);
    if(!corners){
     outline.setAttribute('hidden','');frame.removeAttribute('hidden');stage.removeAttribute('data-detected');stage.removeAttribute('data-quality');resetStability();
     say('Держите весь документ в кадре');return;
    }
    const normalized=corners.map(p=>({x:p.x/w,y:p.y/h}));
    outline.setAttribute('points',corners.map(p=>p.x+','+p.y).join(' '));outline.removeAttribute('hidden');frame.setAttribute('hidden','');stage.dataset.detected='true';
    let quality={ok:true,reason:'ready'};
    if(root.SEYVEO_SCAN_QUALITY&&qualityCtx){
     const f=Math.min(1,640/Math.max(W,H));
     qualityFrame.width=Math.max(40,Math.round(W*f));qualityFrame.height=Math.max(40,Math.round(H*f));
     qualityCtx.drawImage(video,0,0,qualityFrame.width,qualityFrame.height);
     quality=root.SEYVEO_SCAN_QUALITY.measure(qualityCtx.getImageData(0,0,qualityFrame.width,qualityFrame.height).data,qualityFrame.width,qualityFrame.height,normalized);
    }
    stage.dataset.quality=quality.reason;
    if(!quality.ok&&quality.reason!=='unknown'){
     resetStability();say(root.SEYVEO_SCAN_QUALITY.message(quality.reason));return;
    }
    const now=performance.now();
    if(stableCorners(last,normalized)){stable++;}else{last=normalized;stable=1;stableSince=now;}
    if(getAuto()!==false){
     say('Документ в фокусе. Не двигайте телефон.');
     if(stable>=4&&now-stableSince>=700)void take();
    }else say('Границы найдены. Нажмите кнопку съёмки.');
   }catch{outline.setAttribute('hidden','');frame.removeAttribute('hidden');resetStability();say('Наведите камеру на документ.')}
  }
  async function start(){
   stop(false);active=true;stage.hidden=false;fallback.hidden=true;stage.dataset.cameraState='loading';updateAuto();say('Открываем камеру…');
   const token=epoch;
   if(!available()){failed('Камера браузера недоступна. Откройте камеру телефона или галерею.');return}
   try{
    const candidate=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:2560},height:{ideal:1920}},audio:false});
    if(token!==epoch||!active||!dialog.open){release(candidate);return}
    stream=candidate;video.srcObject=stream;await video.play();
    if(token!==epoch||!active)return;
    const track=stream.getVideoTracks()[0],caps=track?.getCapabilities?.()||{};torch.hidden=!caps.torch;
    if(caps.focusMode?.includes?.('continuous'))try{await track.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch{}
    if(token!==epoch||!active)return;
    stage.dataset.cameraState='live';say('Держите весь документ в кадре');
    timer=setInterval(detectFrame,250);detectFrame();
   }catch(error){
    if(token!==epoch||!active)return;
    failed(error?.name==='NotAllowedError'?'Нет доступа к камере. Откройте камеру телефона или галерею.':'Камера не найдена. Можно выбрать фото из галереи.');
   }
  }
  shutter.addEventListener('click',()=>void take());
  stage.querySelector('[data-sv-live-retry]').addEventListener('click',()=>void start());
  stage.querySelector('[data-sv-live-native]').addEventListener('click',()=>{stop();onNative()});
  stage.querySelector('[data-sv-live-gallery]').addEventListener('click',()=>{stop();onGallery()});
  torch.addEventListener('click',async()=>{
   const track=stream?.getVideoTracks()[0];if(!track)return;
   const next=!torchOn;try{await track.applyConstraints({advanced:[{torch:next}]});if(stream?.getVideoTracks()[0]===track){torchOn=next;torch.setAttribute('aria-pressed',String(next));}}catch{say('Фонарик недоступен.')}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&active&&!stage.hidden)failed('Камера приостановлена. Продолжить можно кнопкой подключения.')});
  root.addEventListener('pagehide',()=>stop());
  dialog.addEventListener('close',()=>stop());
  return Object.freeze({start,stop,stage,updateAuto});
 }
 root.SEYVEO_SCAN_CAMERA=Object.freeze({available,stableCorners,create});
})(window);
