/* Local live document camera. Frames never leave this browser, and all
   camera tracks are released on capture, cancellation, or navigation. */
(function(root){
 'use strict';
 function stableCorners(previous,current,limit=.026){
  return Array.isArray(previous)&&Array.isArray(current)&&previous.length===4&&current.length===4&&current.every((p,i)=>
   Number.isFinite(p.x)&&Number.isFinite(p.y)&&Math.hypot(p.x-previous[i].x,p.y-previous[i].y)<=limit);
 }
 function smoothCorners(previous,current){
  if(!previous||!current||!stableCorners(previous,current,.12))return current;
  return current.map((p,i)=>({x:previous[i].x*.24+p.x*.76,y:previous[i].y*.24+p.y*.76}));
 }
 // The displayed, sampled and captured frame always shares one aspect ratio.
 function fitFrame(width,height,maxWidth,maxHeight){
  if(!(width>0&&height>0&&maxWidth>0&&maxHeight>0))return null;
  const scale=Math.min(maxWidth/width,maxHeight/height);
  return {width:width*scale,height:height*scale};
 }
 // Some Android cameras return a horizontal stream on an upright phone.
 // Use the center portrait region, not stretched pixels. Detection, quality
 // checks, overlay and captured JPEG all use exactly this visible region.
 function centerFrame(width,height,ratio){
  const w=Math.min(width,height*ratio),h=Math.min(height,width/ratio);
  return {x:(width-w)/2,y:(height-h)/2,width:w,height:h,cropped:w<width-.5||h<height-.5};
 }
 function visibleFrame(width,height,upright){
  if(!(width>0&&height>0))return null;
  if(upright&&width>height)return centerFrame(width,height,3/4);
  return {x:0,y:0,width,height,cropped:false};
 }
 const available=()=>!!(root.isSecureContext&&navigator.mediaDevices?.getUserMedia);
 function create({dialog,onCapture,onNative,onGallery,getAuto,setAuto}){
  const stage=document.createElement('section');stage.id='svLiveScanCamera';stage.hidden=true;stage.setAttribute('aria-label','Живая камера сканера');
  stage.innerHTML=`<div class="sv-live-scan-view"><video autoplay muted playsinline aria-label="Предпросмотр камеры"></video><svg class="sv-live-scan-outline" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><rect x="10" y="10" width="80" height="80" rx="3"/><polygon hidden/><path class="sv-live-scan-corners" hidden/></svg><p class="sv-live-scan-status" role="status" aria-live="polite">Открываем камеру…</p></div><div class="sv-live-scan-controls"><button type="button" data-sv-live-auto aria-pressed="true" aria-label="Автосъёмка">Авто</button><button type="button" data-sv-live-shutter aria-label="Снять документ" disabled><span aria-hidden="true"><svg class="sv-scan-shutter-camera" viewBox="0 0 32 32" aria-hidden="true"><defs><linearGradient id="svScanJadeRelief" x1="3" y1="6" x2="27" y2="27" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#378b74"/><stop offset=".48" stop-color="#0e6552"/><stop offset="1" stop-color="#08483b"/></linearGradient></defs><path d="M5.2 9.5h5.1l1.9-3h7.6l1.9 3h5.1a2.8 2.8 0 0 1 2.8 2.8v11a2.8 2.8 0 0 1-2.8 2.8H5.2a2.8 2.8 0 0 1-2.8-2.8v-11a2.8 2.8 0 0 1 2.8-2.8Z"/><circle cx="16" cy="17.6" r="6.1"/><circle cx="16" cy="17.6" r="3.9"/><path d="M24.1 12.5h1.7"/></svg></span></button><button type="button" data-sv-live-torch aria-label="Фонарик" aria-pressed="false" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v4l-4 5v8h-4v-8L6 7zM6 7h12M12 14v2"/></svg></button><button type="button" data-sv-live-gallery aria-label="Из галереи"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.1" r="1.5"/><path d="m4.5 17 5.1-5.1 3.2 3.2 4.3-5.3 2.4 3"/></svg><span>Галерея</span></button></div><div class="sv-live-scan-fallback" hidden><button type="button" data-sv-live-retry>Повторить подключение</button><button type="button" data-sv-live-native>Камера телефона</button></div>`;
  dialog.append(stage);
  const video=stage.querySelector('video'),svg=stage.querySelector('svg.sv-live-scan-outline'),outline=svg.querySelector('polygon'),markers=svg.querySelector('.sv-live-scan-corners'),frame=svg.querySelector('rect'),status=stage.querySelector('[role=status]'),auto=stage.querySelector('[data-sv-live-auto]'),shutter=stage.querySelector('[data-sv-live-shutter]'),torch=stage.querySelector('[data-sv-live-torch]'),fallback=stage.querySelector('.sv-live-scan-fallback');
  // The torch belongs in the shared header, not a second row under the
  // symmetric shutter dock. Status sits outside the image so it never
  // covers a document corner. Both original controls retain their handlers.
  const view=stage.querySelector('.sv-live-scan-view');
  let previewArea=null,fitPending=0;
  if(dialog.id==='noteScanDialog'){
   torch.id='svScanTorch';dialog.insertBefore(torch,stage);
   previewArea=document.createElement('div');previewArea.className='sv-live-scan-preview-area';
   stage.insertBefore(previewArea,view);previewArea.append(view,status);
  }
  function fitPreview(){
   if(!previewArea||stage.hidden)return;
   const box=previewArea.getBoundingClientRect();
   const hint=status.getBoundingClientRect();
   const portrait=root.matchMedia?.('(orientation: portrait)')?.matches===true;
   const source=visibleFrame(video.videoWidth||(portrait?3:4),video.videoHeight||(portrait?4:3),portrait);
   const fit=fitFrame(source.width,source.height,box.width,Math.max(1,box.height-hint.height-12));
   stage.dataset.frameCrop=source.cropped?'center':'full';
   if(!fit)return;
   view.style.setProperty('--sv-camera-frame-w',fit.width.toFixed(2)+'px');
   view.style.setProperty('--sv-camera-frame-h',fit.height.toFixed(2)+'px');
  }
  function scheduleFit(){
   if(!previewArea||fitPending)return;
   fitPending=requestAnimationFrame(()=>{fitPending=0;fitPreview()});
  }
  if(previewArea&&root.ResizeObserver){
   const observer=new ResizeObserver(scheduleFit);observer.observe(previewArea);observer.observe(status);
  }
  video.addEventListener('loadedmetadata',scheduleFit);video.addEventListener('resize',scheduleFit);root.addEventListener('resize',scheduleFit);

  const sample=document.createElement('canvas'),ctx=sample.getContext('2d',{willReadFrequently:true});
  const qualityFrame=document.createElement('canvas'),qualityCtx=qualityFrame.getContext('2d',{willReadFrequently:true});
  let stream=null,epoch=0,timer=0,capturing=false,last=null,stable=0,stableSince=0,torchOn=false,active=false,shown=null,observed=null,observedAt=0,lastVideoTime=-1,frameKey='';
  const currentFrame=()=>visibleFrame(video.videoWidth,video.videoHeight,root.matchMedia?.('(orientation: portrait)')?.matches===true);
  const keyOf=f=>[video.videoWidth,video.videoHeight,f.x,f.y,f.width,f.height].join(':');
  const say=value=>{if(status.textContent!==value)status.textContent=value};
  function resetStability(){last=null;stable=0;stableSince=0}
  function release(candidate){for(const track of candidate?.getTracks?.()||[])try{track.stop()}catch{}}
  function stop(hide=true){
   delete stage.dataset.shutterFlash;delete stage.dataset.shutterPressed;
   ++epoch;clearTimeout(timer);timer=0;capturing=false;resetStability();shown=observed=null;observedAt=0;lastVideoTime=-1;frameKey='';
   release(stream);stream=null;video.srcObject=null;shutter.disabled=true;
   torchOn=false;torch.hidden=true;torch.setAttribute('aria-pressed','false');
   outline.setAttribute('hidden','');markers.setAttribute('hidden','');frame.removeAttribute('hidden');stage.removeAttribute('data-detected');stage.removeAttribute('data-quality');stage.removeAttribute('data-tracking');
   if(hide){active=false;stage.hidden=true;}
  }
  function failed(reason){
   stop(false);fallback.hidden=false;say(reason);stage.dataset.cameraState='unavailable';
  }
  function updateAuto(){const enabled=getAuto()!==false;auto.setAttribute('aria-pressed',String(enabled));auto.textContent=enabled?'Авто':'Вручную';resetStability()}
  auto.addEventListener('click',()=>{setAuto(getAuto()===false);updateAuto()});
  // A real still photo can contain much more detail than the live stream.
  // Never reuse live-frame coordinates for a still exposure: its field of
  // view, EXIF orientation and aspect ratio may differ.
  async function highResolutionStill(track,fallbackCanvas,hasLiveBounds,current,source,liveBounds){
   if(source?.cropped&&!liveBounds)return null;
   if(typeof root.ImageCapture!=='function'||!track||track.readyState!=='live')return null;
   let timeout=0,bitmap=null;
   try{
    const camera=new root.ImageCapture(track);
    const photo=await Promise.race([camera.takePhoto(),new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),1800)})]);
    clearTimeout(timeout);
    if(!current()||!photo?.size||photo.size>15*1024*1024||!/^image\/(jpeg|png|webp)$/i.test(photo.type))return null;
    bitmap=await createImageBitmap(photo,{imageOrientation:'from-image'});
    if(!current())return null;
    // In a portrait crop, accept only an independently detected matching page
    // inside its own center crop; otherwise use the exact live JPEG.
    let stillSource=bitmap,stillPhoto=photo;
    if(source?.cropped){
     const roi=centerFrame(bitmap.width,bitmap.height,source.width/source.height);
     if(roi.width*roi.height<fallbackCanvas.width*fallbackCanvas.height*1.15)return null;
     const scale=Math.min(1,2800/Math.max(roi.width,roi.height),Math.sqrt(5_600_000/(roi.width*roi.height)));
     const cropped=document.createElement('canvas');cropped.width=Math.max(1,Math.round(roi.width*scale));cropped.height=Math.max(1,Math.round(roi.height*scale));
     cropped.getContext('2d').drawImage(bitmap,roi.x,roi.y,roi.width,roi.height,0,0,cropped.width,cropped.height);
     stillSource=cropped;
     stillPhoto=await new Promise(resolve=>cropped.toBlob(resolve,'image/jpeg',.95));if(!current()||!stillPhoto)return null;
    }else if(bitmap.width*bitmap.height<fallbackCanvas.width*fallbackCanvas.height*1.15)return null;
    const boundaries=root.SEYVEO_SCAN_AUTO?.estimate?.(stillSource,480)||null;
    if(source?.cropped&&!stableCorners(liveBounds,boundaries,.12))return null;
    if(hasLiveBounds&&!boundaries)return null;
    // Do not exchange a sharp video frame for a blurred/dark still.
    if(root.SEYVEO_SCAN_QUALITY){
     const f=Math.min(1,640/Math.max(stillSource.width,stillSource.height)),c=document.createElement('canvas');
     c.width=Math.round(stillSource.width*f);c.height=Math.round(stillSource.height*f);
     const cx=c.getContext('2d',{willReadFrequently:true});cx.drawImage(stillSource,0,0,c.width,c.height);
     const q=root.SEYVEO_SCAN_QUALITY.measure(cx.getImageData(0,0,c.width,c.height).data,c.width,c.height,boundaries);
     if(!q.ok&&q.reason!=='unknown')return null;
    }
    return {photo:stillPhoto,boundaries};
   }catch{return null;}finally{clearTimeout(timeout);bitmap?.close?.();}
  }
  async function take(manual=false){
   if(capturing||!active||!stream||!video.videoWidth||!video.videoHeight)return;
   const source=currentFrame();if(!source)return;
   capturing=true;const flashStarted=performance.now();if(manual)stage.dataset.shutterFlash='true';shutter.disabled=true;const token=epoch,bounds=frameKey===keyOf(source)&&observed&&stable>=2&&performance.now()-observedAt<220?observed.map(p=>({...p})):null;if(bounds&&observed?.edgeFit)bounds.edgeFit=true;say('Снимаем документ…');
   try{
    const factor=Math.min(1,2800/Math.max(source.width,source.height),Math.sqrt(5_600_000/(source.width*source.height))),canvas=document.createElement('canvas');
     canvas.width=Math.max(1,Math.round(source.width*factor));canvas.height=Math.max(1,Math.round(source.height*factor));
     canvas.getContext('2d').drawImage(video,source.x,source.y,source.width,source.height,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.95));
    if(token!==epoch||!active||!dialog.open)return;
    if(!blob){capturing=false;delete stage.dataset.shutterFlash;shutter.disabled=false;resetStability();say('Не удалось снять. Попробуйте ещё раз.');return}
    const current=()=>token===epoch&&active&&dialog.open;
    // Keep the visual acknowledgement perceptible on fast devices. Capture
    // occurs immediately above; only the transition may wait a few frames.
    const finish=async(file,corners)=>{if(manual){const remaining=220-(performance.now()-flashStarted);if(remaining>0)await new Promise(resolve=>setTimeout(resolve,remaining));}if(!current())return;stop();onCapture(file,corners);};
    const still=await highResolutionStill(stream?.getVideoTracks()[0],canvas,!!bounds,current,source,bounds);
    if(!current())return;
    if(still){const ext=still.photo.type==='image/png'?'png':still.photo.type==='image/webp'?'webp':'jpg';
     const file=new File([still.photo],'scan-'+Date.now()+'.'+ext,{type:still.photo.type});
     await finish(file,still.boundaries);return;
    }
    const file=new File([blob],'scan-'+Date.now()+'.jpg',{type:'image/jpeg'});
    await finish(file,bounds);
   }catch{
    if(token===epoch&&active){capturing=false;delete stage.dataset.shutterFlash;shutter.disabled=false;resetStability();say('Не удалось снять. Попробуйте ещё раз.');}
   }
  }
  function detectFrame(){
   if(!active||!stream||capturing||!dialog.open)return;
   const source=currentFrame();
   if(!source||video.readyState<2){shutter.disabled=true;return}
   const key=keyOf(source);if(key!==frameKey){frameKey=key;shown=observed=null;observedAt=0;lastVideoTime=-1;resetStability();outline.setAttribute('hidden','');markers.setAttribute('hidden','');frame.removeAttribute('hidden');scheduleFit();}
   const W=source.width,H=source.height;
   shutter.disabled=false;
   if(video.currentTime===lastVideoTime){if(performance.now()-observedAt>350)resetStability();return;}lastVideoTime=video.currentTime;
   const factor=Math.min(1,300/Math.max(W,H)),w=Math.max(40,Math.round(W*factor)),h=Math.max(40,Math.round(H*factor));
   if(sample.width!==w||sample.height!==h){sample.width=w;sample.height=h;shown=observed=null;resetStability();}
   try{
    ctx.drawImage(video,source.x,source.y,W,H,0,0,w,h);
    svg.setAttribute('viewBox','0 0 '+w+' '+h);
    // The waiting guide is a paper outline, not the sensor's aspect ratio.
    // In particular a horizontal Android stream on an upright phone must
    // show an upright A4 guide. Actual detected bounds remain unrestricted.
    const upright=root.matchMedia?.('(orientation: portrait)')?.matches===true;
    const guide=fitFrame(upright?210:297,upright?297:210,w*.86,h*.86);
    frame.setAttribute('x',(w-guide.width)/2);frame.setAttribute('y',(h-guide.height)/2);
    frame.setAttribute('width',guide.width);frame.setAttribute('height',guide.height);
    const corners=root.SEYVEO_SCAN_AUTO?.detect?.(ctx.getImageData(0,0,w,h).data,w,h);
    const now=performance.now();
    if(!corners){
     observed=null;resetStability();
     // One briefly missed frame does not make the outline flicker. It is
     // visibly dimmed and never used for automatic capture.
     if(shown&&now-observedAt<240){stage.dataset.tracking='hold';say('Удерживайте лист в кадре');return;}
     shown=null;outline.setAttribute('hidden','');markers.setAttribute('hidden','');frame.removeAttribute('hidden');stage.removeAttribute('data-detected');stage.removeAttribute('data-quality');stage.removeAttribute('data-tracking');
     say('Поместите документ целиком в кадр');return;
    }
    const normalized=corners.map(p=>({x:p.x/(w-1),y:p.y/(h-1)}));
    if(corners.edgeFit)normalized.edgeFit=true;
    observed=normalized;observedAt=now;shown=smoothCorners(shown,normalized);
    const painted=shown.map(p=>({x:p.x*(w-1),y:p.y*(h-1)}));
    outline.setAttribute('points',painted.map(p=>p.x+','+p.y).join(' '));outline.removeAttribute('hidden');
    const mix=(p,q)=>({x:p.x+(q.x-p.x)*.18,y:p.y+(q.y-p.y)*.18});
    markers.setAttribute('d',painted.map((p,i)=>{const a=mix(p,painted[(i+3)%4]),b=mix(p,painted[(i+1)%4]);return 'M'+a.x+' '+a.y+' L'+p.x+' '+p.y+' L'+b.x+' '+b.y}).join(' '));markers.removeAttribute('hidden');
    frame.setAttribute('hidden','');stage.dataset.detected='true';stage.dataset.tracking='live';
    let quality={ok:true,reason:'ready'};
    if(root.SEYVEO_SCAN_QUALITY&&qualityCtx){
     const f=Math.min(1,640/Math.max(W,H));
     const qw=Math.max(40,Math.round(W*f)),qh=Math.max(40,Math.round(H*f));if(qualityFrame.width!==qw||qualityFrame.height!==qh){qualityFrame.width=qw;qualityFrame.height=qh;}
     qualityCtx.drawImage(video,source.x,source.y,W,H,0,0,qualityFrame.width,qualityFrame.height);
     quality=root.SEYVEO_SCAN_QUALITY.measure(qualityCtx.getImageData(0,0,qualityFrame.width,qualityFrame.height).data,qualityFrame.width,qualityFrame.height,normalized);
    }
    stage.dataset.quality=quality.reason;
    if(!quality.ok&&quality.reason!=='unknown'){
     resetStability();say(root.SEYVEO_SCAN_QUALITY.message(quality.reason));return;
    }
    if(stableCorners(last,normalized,.018)){stable++;}else{last=normalized;stable=1;stableSince=now;}
    if(getAuto()!==false){
     say('Документ в фокусе. Не двигайте телефон.');
     if(stable>=4&&now-stableSince>=620)void take();
    }else say('Границы найдены. Нажмите кнопку съёмки.');
   }catch{shown=observed=null;outline.setAttribute('hidden','');markers.setAttribute('hidden','');frame.removeAttribute('hidden');stage.removeAttribute('data-detected');stage.removeAttribute('data-tracking');resetStability();say('Наведите камеру на документ.')}
  }
  function schedule(token){
   if(token!==epoch||!active||!stream)return;
   const start=performance.now();detectFrame();
   if(token===epoch&&active&&stream)timer=setTimeout(()=>schedule(token),Math.max(45,125-(performance.now()-start)));
  }
  async function start(){
   stop(false);active=true;stage.hidden=false;fallback.hidden=true;stage.dataset.cameraState='loading';updateAuto();say('Открываем камеру…');scheduleFit();
   const token=epoch;
   if(!available()){failed('Живая рамка недоступна без защищённого подключения. Можно снять обычное фото или выбрать из галереи.');return}
   try{
    const portrait=root.matchMedia?.('(orientation: portrait)')?.matches===true;
    const candidate=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:portrait?1920:2560},height:{ideal:portrait?2560:1920},aspectRatio:{ideal:portrait ? .75 : 4/3}},audio:false});
    if(token!==epoch||!active||!dialog.open){release(candidate);return}
    stream=candidate;video.srcObject=stream;await video.play();
    if(token!==epoch||!active)return;
    const track=stream.getVideoTracks()[0],caps=track?.getCapabilities?.()||{};torch.hidden=!caps.torch;
    stage.dataset.cameraState='live';say('Поместите документ целиком в кадр');scheduleFit();
    schedule(token);
    // Overlay detection starts as soon as the video is playing. Autofocus
    // is a best-effort camera constraint, never a blocker for the viewfinder.
    if(caps.focusMode?.includes?.('continuous'))try{void track.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})}catch{}
   }catch(error){
    if(token!==epoch||!active)return;
    failed(error?.name==='NotAllowedError'?'Нет доступа к камере. Откройте камеру телефона или галерею.':'Камера не найдена. Можно выбрать фото из галереи.');
   }
  }
  // Touch browsers do not always apply :active for a camera button.
  // Show the white light from actual contact, and carry it through capture.
  shutter.addEventListener('pointerdown',event=>{if(!shutter.disabled&&event.isPrimary&&event.button===0)stage.dataset.shutterPressed='true';});
  for(const name of ['pointerup','pointercancel','pointerleave','lostpointercapture'])shutter.addEventListener(name,()=>{delete stage.dataset.shutterPressed;});
  shutter.addEventListener('click',()=>{delete stage.dataset.shutterPressed;void take(true);});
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
 root.SEYVEO_SCAN_CAMERA=Object.freeze({available,stableCorners,smoothCorners,fitFrame,visibleFrame,create});
})(window);
