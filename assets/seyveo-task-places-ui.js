/* SEYVEO · Verified meeting location card in the smart-first New screen.
 * Not an address autocomplete: one lookup after the user commits the phrase. */
(()=>{
 'use strict';
 const places=window.SEYVEO_TASK_PLACES;
 const search=window.SEYVEO_SEARCH_HUB;
 const dialog=document.getElementById('personalTaskDialog');
 const title=document.getElementById('personalTaskTitle');
 const panel=document.getElementById('svNewTaskPlacePanel');
 const meetingTime=document.getElementById('personalTaskTime');
 const meetingDate=document.getElementById('personalTaskDue');
 if(!places||!dialog||!title||!panel)return;
 let previewObserver=null,photoViewer=null,previousPlace=null;
 let proposal=null,place=null,confirmed=false,choices=[],choicesExpanded=false,choicesNearby=false,query='',sourceQuery='',status='idle',request=0,searchTimer=0,refining=false,refineText='',cityEditing=false,mapViewer=null,mapCleanup=null;
 function phraseForPlace(){
  // In multi-task input use only the meeting, never the following errands.
  const drafts=window.SEYVEO_TASK_SCREEN?.draftsForSave?.()||[];
  const meeting=drafts.find(item=>/(?:встреча|встретиться|кафе|ресторан|совещание|приём)/iu.test(item.title||''));
  return meeting?.title||title.value;
 }
 const node=(tag,cls,text)=>{
  const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;
  return el;
 };
 // Use the actual destination category/name, never invent a venue type.
 function placeMarker(target,cls){
  const name=String(target?.name||'');
  const kind=String(target?.kind||'').toLocaleLowerCase('ru-RU');
  const typed=kind||((proposal?.venueName&&name.toLocaleLowerCase('ru-RU').includes(proposal.venueName.toLocaleLowerCase('ru-RU')))?proposal.kind:'');
  let icon='pin';
  if(typed==='трц'||/(?:^|\s)(?:ТРЦ|ТЦ)(?:\s|$)|торговый центр/iu.test(name))icon='mall';
  else if(/кофей|кофе|coffee/iu.test(typed+' '+name))icon='coffee';
  else if(/ресторан|restaurant|кафе|cafe|пиццер|бистро/iu.test(typed+' '+name))icon='food';
  const marker=node('span',cls);marker.setAttribute('aria-hidden','true');
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');
  svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.8');
  svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');
  svg.innerHTML={
   mall:'<path d="M3 9h18l-2-5H5L3 9Zm1 0v11h16V9M9 20v-6h6v6M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
   coffee:'<path d="M4 8h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Zm12 1h2a3 3 0 0 1 0 6h-2M3 21h18M8 3v2m4-2v2"/>',
   food:'<path d="M5 3v6a3 3 0 0 0 6 0V3M8 3v18M19 3c-4 3-4 8-4 11h4m0-11v18"/>',
   pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.5"/>'
  }[icon];
  marker.append(svg);marker.dataset.placeIcon=icon;return marker;
 }
 function viewerIcon(name){
  const icons={
   down:'<path d="m6 9 6 6 6-6"/>',
   close:'<path d="m6 6 12 12M18 6 6 18"/>',
   back:'<path d="m15 5-7 7 7 7"/>',
   plus:'<path d="M12 5v14M5 12h14"/>',
   minus:'<path d="M5 12h14"/>',
   center:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
  };
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  svg.setAttribute('aria-hidden','true');
  svg.innerHTML=icons[name]||'';
  return svg;
 }
 // Serve only the already verified, bundled photograph. Do not fetch
 // arbitrary venue pictures or replace an unavailable image with a lookalike.
 function bundledVenuePhoto(target){
  const src=places.photoURL(target,960);
  if(src!=='assets/seyveo-krasnaya-ploshchad-entrance-2024.jpg')return null;
  const info=places.photoInfo(target);
  return info?{src,info}:null;
 }
 function closePhotoViewer(){
  const view=photoViewer;if(!view)return;
  photoViewer=null;if(view.open)view.close();view.remove();
 }
 function openPhotoViewer(photo){
  closeMapViewer();closePhotoViewer();
  const view=node('dialog','sv-place-photo-lightbox');
  view.setAttribute('aria-label',photo.info.label);
  const frame=node('div','sv-place-photo-viewer');
  const close=node('button','sv-place-photo-close');close.type='button';
  close.setAttribute('aria-label','Закрыть фотографию');close.append(viewerIcon('close'));
  close.addEventListener('click',closePhotoViewer);
  const image=node('img','sv-place-photo-large');image.src=photo.src;image.alt=photo.info.label;
  const caption=node('div','sv-place-photo-caption');
  caption.append(node('strong','',photo.info.label));
  const details=node('details','sv-place-photo-source');
  details.append(node('summary','','Источник фото'));
  const credit=node('div','sv-place-photo-attribution');
  const author=node('a','','Фото: '+photo.info.author);
  author.href=photo.info.sourceURL;author.target='_blank';author.rel='noopener noreferrer';
  const license=node('a','',photo.info.license);
  license.href=photo.info.licenseURL;license.target='_blank';license.rel='noopener noreferrer';
  credit.append(author,license,node('span','sv-place-photo-change','Уменьшенная версия.'));details.append(credit);
  caption.append(details);
  frame.append(close,image,caption);view.append(frame);
  view.addEventListener('click',event=>{if(event.target===view)closePhotoViewer()});
  view.addEventListener('cancel',event=>{event.preventDefault();closePhotoViewer()});
  image.addEventListener('error',()=>{
   image.remove();caption.prepend(node('p','sv-place-photo-unavailable','Фото временно недоступно.'));
  },{once:true});
  photoViewer=view;dialog.append(view);view.showModal();close.focus?.({preventScroll:true});
 }
 function mapAttribution(cls){
  const credit=node('a',cls,'© OpenStreetMap');
  credit.href='https://www.openstreetmap.org/copyright';
  credit.target='_blank';credit.rel='noopener noreferrer';
  credit.setAttribute('aria-label','OpenStreetMap: авторство и лицензия карты');
  return credit;
 }
 // The map is a separate modal shared by the draft and saved task views.
 // The editor stays open underneath, with its input, scroll and selection intact.
 function closeMapViewer(){
  const view=mapViewer;
  if(!view)return;
  mapViewer=null;
  const cleanup=mapCleanup;mapCleanup=null;
  try{cleanup?.()}finally{
   if(view.open)view.close();
   view.remove();
  }
 }
 function openMapViewer(value){
  const target=places.cleanPlace(value);if(!target)return;
  closePhotoViewer();closeMapViewer();
  const shade=node('dialog','sv-place-map-overlay');shade.id='svTaskPlaceViewer';
  shade.setAttribute('aria-label','Карта места встречи');
  const sheet=node('div','sv-place-map-sheet');sheet.addEventListener('click',event=>event.stopPropagation());
  const header=node('div','sv-place-map-header');
  const headline=node('div','sv-place-map-headline');
  headline.append(node('strong','',target.name),node('span','',target.address));
  const close=node('button','sv-place-map-close');close.type='button';close.append(viewerIcon('back'));
  close.setAttribute('aria-label','Вернуться к делу');close.addEventListener('click',closeMapViewer);
  const mapTitle=node('strong','sv-place-map-title','Карта');
  const spacer=node('span','sv-place-map-header-spacer');spacer.setAttribute('aria-hidden','true');
  header.append(close,mapTitle,spacer);
  const viewport=node('div','sv-place-map-viewport');viewport.setAttribute('aria-label','Интерактивная карта: перетаскивай, увеличивай двумя пальцами или кнопками');
  const tilesLayer=node('div','sv-place-map-layer');
  const pin=placeMarker(target,'sv-place-map-marker sv-place-jade-pin');
  const controls=node('div','sv-place-map-controls');
  const zoomIn=node('button','sv-place-map-zoom');zoomIn.type='button';zoomIn.append(viewerIcon('plus'));zoomIn.setAttribute('aria-label','Приблизить карту');
  const zoomOut=node('button','sv-place-map-zoom');zoomOut.type='button';zoomOut.append(viewerIcon('minus'));zoomOut.setAttribute('aria-label','Отдалить карту');
  const centerButton=node('button','sv-place-map-center');centerButton.type='button';centerButton.append(viewerIcon('center'));centerButton.setAttribute('aria-label','Вернуться к месту встречи');
  controls.append(centerButton,zoomIn,zoomOut);
  const attribution=mapAttribution('sv-place-map-credit');
  viewport.append(tilesLayer,pin,controls,attribution);
  const footer=node('div','sv-place-map-footer');
  const destinationCard=node('div','sv-place-map-destination');
  const brand=node('span','sv-place-map-brand','SEYVEO');
  headline.prepend(brand);
  destinationCard.append(headline);
  footer.append(destinationCard);
  sheet.append(header,viewport,footer);shade.append(sheet);
  shade.addEventListener('click',event=>{if(event.target===shade)closeMapViewer()});
  shade.addEventListener('cancel',event=>{event.preventDefault();closeMapViewer()});
  shade.addEventListener('close',()=>{if(mapViewer===shade)closeMapViewer()});
  // Provider branding remains in place. Only our explicit licence link may open a tab.
  const keepInside=event=>{
   const path=event.composedPath();
   if(path.includes(attribution))return;
   if(path.some(el=>el.matches?.('a[href],area[href]'))){
    event.preventDefault();event.stopImmediatePropagation();
   }
  };
  for(const name of ['click','auxclick','contextmenu','dragstart'])shade.addEventListener(name,keepInside,true);
  // A downward swipe from the sheet header dismisses it. Map gestures stay
  // independent so dragging the streets never accidentally closes the panel.
  let dismissGesture=null;
  const startDismiss=event=>{
   if(event.target.closest?.('button,a'))return;
   header.setPointerCapture?.(event.pointerId);
   dismissGesture={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY};
  };
  const endDismiss=event=>{
   if(!dismissGesture||dismissGesture.pointerId!==event.pointerId)return;
   const {startX,startY}=dismissGesture;dismissGesture=null;
   if(event.clientY-startY>90&&Math.abs(event.clientX-startX)<110)closeMapViewer();
  };
  header.addEventListener('pointerdown',startDismiss);
  header.addEventListener('pointerup',endDismiss);
  header.addEventListener('pointercancel',()=>{dismissGesture=null});
  mapViewer=shade;document.body.append(shade);shade.showModal();
  let centerLat=target.lat,centerLon=target.lon,zoom=16;
  const activePointers=new Map(),tileNodes=new Map();let pinchDistance=0,nativeMap=null,pendingMap=false;
  const nativeHost=node('div','sv-yandex-map-host');nativeHost.hidden=true;viewport.prepend(nativeHost);
  const mapStatus=node('div','sv-place-map-status');mapStatus.hidden=true;
  const message=node('span');message.setAttribute('role','status');
  const retry=node('button','','Повторить');retry.type='button';
  retry.addEventListener('click',()=>openMapViewer(target));
  mapStatus.append(message,retry);viewport.append(mapStatus);
  function showStatus(value,canRetry=false){
   message.textContent=value;retry.hidden=!canRetry;mapStatus.hidden=!value;
  }
  function checkTiles(){
   if(mapViewer!==shade||nativeMap||pendingMap||target.source==='yandex')return;
   const failed=![...tileNodes.values()].some(img=>!img.complete||img.naturalWidth>0);
   pin.hidden=failed;controls.hidden=failed;attribution.hidden=failed;
   if(failed)showStatus('Карта временно недоступна',true);
   else if(!mapStatus.hidden)showStatus('');
  }
  function world(lat,lon){
   const size=256*2**zoom,radians=Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180;
   return {x:(lon+180)/360*size,y:(1-Math.log(Math.tan(radians)+1/Math.cos(radians))/Math.PI)/2*size};
  }
  function pan(dx,dy){
   const size=256*2**zoom,old=world(centerLat,centerLon);
   const x=old.x-dx,y=Math.max(0,Math.min(size,old.y-dy));
   centerLon=((x/size*360)%360+540)%360-180;
   centerLat=(2*Math.atan(Math.exp(Math.PI*(1-2*y/size)))-Math.PI/2)*180/Math.PI;
  }
  function draw(){
   if(mapViewer!==shade||nativeMap||pendingMap||target.source==='yandex')return;
   const width=viewport.clientWidth||Math.min(window.innerWidth||390,440);
   const height=viewport.clientHeight||Math.min((window.innerHeight||820)*.59,530);
   const tiles=places.mapTiles({...target,lat:centerLat,lon:centerLon},width,height,zoom);
   const used=new Set();
   for(const tile of tiles){
    let img=tileNodes.get(tile.url);
    if(!img){
     img=node('img','sv-place-map-tile');img.alt='';img.draggable=false;
     img.addEventListener('error',()=>{img.hidden=true;checkTiles()});img.addEventListener('load',checkTiles);
     img.setAttribute('aria-hidden','true');img.decoding='async';img.referrerPolicy='strict-origin-when-cross-origin';
     tileNodes.set(tile.url,img);img.src=tile.url;tilesLayer.append(img);
    }
    img.style.left=tile.left+'px';img.style.top=tile.top+'px';used.add(tile.url);
   }
   for(const [url,img] of tileNodes){if(!used.has(url)){img.remove();tileNodes.delete(url)}}
   checkTiles();
   const point=world(target.lat,target.lon),origin=world(centerLat,centerLon);
   pin.style.left='calc(50% + '+(point.x-origin.x)+'px)';
   pin.style.top='calc(50% + '+(point.y-origin.y)+'px)';
   zoomIn.disabled=zoom>=18;zoomOut.disabled=zoom<=3;
  }
  function changeZoom(delta){if(nativeMap){nativeMap.zoom(delta);return}if(pendingMap||target.source==='yandex')return;zoom=Math.max(3,Math.min(18,zoom+delta));draw()}
  zoomIn.addEventListener('click',()=>changeZoom(1));zoomOut.addEventListener('click',()=>changeZoom(-1));
  centerButton.addEventListener('click',()=>{if(nativeMap){nativeMap.center();return}if(pendingMap||target.source==='yandex')return;centerLat=target.lat;centerLon=target.lon;zoom=16;draw()});
  viewport.addEventListener('pointerdown',event=>{
   if(nativeMap||pendingMap||target.source==='yandex'||event.target.closest?.('button,a'))return;
   activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
   viewport.setPointerCapture?.(event.pointerId);
   if(activePointers.size===2){const [a,b]=[...activePointers.values()];pinchDistance=Math.hypot(a.x-b.x,a.y-b.y)}
  });
  viewport.addEventListener('pointermove',event=>{
   const last=activePointers.get(event.pointerId);if(!last)return;
   activePointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
   if(activePointers.size===1){pan(event.clientX-last.x,event.clientY-last.y);draw()}
   else if(activePointers.size===2){
    const [a,b]=[...activePointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);
    if(pinchDistance>0&&distance/pinchDistance>1.4){changeZoom(1);pinchDistance=distance}
    else if(pinchDistance>0&&distance/pinchDistance<.72){changeZoom(-1);pinchDistance=distance}
   }
  });
  const pointerEnd=event=>{activePointers.delete(event.pointerId);pinchDistance=0};
  viewport.addEventListener('pointerup',pointerEnd);viewport.addEventListener('pointercancel',pointerEnd);
  viewport.addEventListener('lostpointercapture',pointerEnd);
  viewport.addEventListener('wheel',event=>{if(nativeMap||pendingMap||target.source==='yandex')return;event.preventDefault();changeZoom(event.deltaY<0?1:-1)},{passive:false});
  const onResize=()=>draw();
  window.addEventListener('resize',onResize);
  window.addEventListener('hashchange',closeMapViewer);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(onResize):null;
  observer?.observe(viewport);
  mapCleanup=()=>{observer?.disconnect();window.removeEventListener('resize',onResize);
   window.removeEventListener('hashchange',closeMapViewer);nativeMap?.destroy();nativeMap=null};
  function fallback(){
   pendingMap=false;nativeHost.hidden=true;nativeHost.replaceChildren();
   if(target.source==='yandex'){
    pin.hidden=true;attribution.hidden=true;controls.hidden=true;
    showStatus('Карта временно недоступна',true);return;
   }
   pin.hidden=false;attribution.hidden=false;controls.hidden=false;showStatus('');
   draw();
  }
  if(target.source==='yandex'&&window.SEYVEO_YANDEX_MAPS?.enabled()){
   pendingMap=true;nativeHost.hidden=false;pin.hidden=true;attribution.hidden=true;controls.hidden=true;
   showStatus('Загрузка карты…');
   const mapOptions={isActive:()=>mapViewer===shade,onZoom:value=>{zoomIn.disabled=value>=18;zoomOut.disabled=value<=3},premium:true};
   window.SEYVEO_YANDEX_MAPS.mount(nativeHost,target,mapOptions).catch(error=>{
    if(mapViewer!==shade||window.SEYVEO_YANDEX_MAPS.status()!=='map-init-error')throw error;
    nativeHost.replaceChildren();
    return window.SEYVEO_YANDEX_MAPS.mount(nativeHost,target,{...mapOptions,styled:false});
   }).then(controller=>{
    if(mapViewer!==shade){controller?.destroy();return}
    if(!controller){fallback();return}
    nativeMap=controller;pendingMap=false;controls.hidden=false;showStatus('');
   }).catch(()=>{if(mapViewer===shade)fallback()});
  }else fallback();
  close.focus?.({preventScroll:true});
 }
 function reset(){
  clearTimeout(searchTimer);
  previewObserver?.disconnect();previewObserver=null;
  closePhotoViewer();closeMapViewer();
  request++;proposal=null;place=null;confirmed=false;previousPlace=null;choices=[];choicesExpanded=false;choicesNearby=false;query='';sourceQuery='';status='idle';refining=false;refineText='';cityEditing=false;
  panel.replaceChildren();panel.hidden=true;
 }
 function load(saved){
  closePhotoViewer();closeMapViewer();
  place=places.cleanPlace(saved);confirmed=Boolean(place);previousPlace=null;choices=[];choicesExpanded=false;choicesNearby=false;proposal=places.extract(phraseForPlace());
  query=proposal?.query||'';sourceQuery=query;status=place?'found':'idle';request++;render();
 }
 function placeForSave(){return places.cleanPlace(confirmed?place:previousPlace)}
 // Preview separates the recognized venue while choosing a place.
 // Saving still preserves unconfirmed addresses; never remove people or extra instructions.
 function compactTitle(value,forSave=false){
  if(!proposal?.venueName||(forSave&&(!place||!confirmed)))return value;
  const raw=String(value||'');
  // Only shorten an exact, trailing named destination. Keep extra directions.
  const escape=value=>Array.from(String(value)).map(c=>'\\^$.*+?()[]{}|'.includes(c)?'\\'+c:c).join('');
  const venue=escape(proposal.venueName).replace(/\s*[—–-]\s*/g,'\\s*(?:[—–-]\\s*)?\\s*');
  const city=proposal.city?'(?:\\s*,\\s*'+escape(proposal.city)+')?':'';
  const suffix=new RegExp('\\s+(?:в|во|на|у)\\s+(?:трц|тц|торговом\\s+центре|кафе|кофейне|ресторане|баре|пиццерии|отеле|гостинице|музее|кинотеатре)\\s+[«"“]?'+venue+'[»"”]?'+city+'\\s*[.]?$','iu');
  const shortened=raw.replace(suffix,'').trim();
  if(shortened!==raw&&shortened.length>=4)return shortened;
  if(place?.source!=='known-address')return value;
  const branch=/^встреча\s+(?:в кафе\s+[«"]?вкусно\s*(?:[—–-]\s*)?и\s+точка[»"]?\s*,\s*(?:краснодар\s*,\s*)?(?:трц|тц)\s+[«"]?красная площадь[»"]?(?:\s*,\s*(?:ул\.?\s*)?дзержинского\s*,?\s*100)?|на красной площади\s+кафе\s+[«"]?вкусно\s*(?:[—–-]\s*)?и\s+точка[»"]?)\s*[.]?$/iu;
  return branch.test(raw)?'Встреча в кафе «Вкусно — и точка»':value;
 }
 // A place suggested for a date or business meeting still needs the person's
 // explicit confirmation before it can become a task destination.
 function suggest(candidate){
  const next=places.cleanPlace(candidate);if(!next||!dialog.open||places.extract(phraseForPlace())||place)return false;
  request++;clearTimeout(searchTimer);closeMapViewer();
  place=next;confirmed=false;choices=[];choicesExpanded=false;choicesNearby=false;
  proposal=null;query='';sourceQuery='';status='found';refining=false;refineText='';cityEditing=false;
  render();window.dispatchEvent(new Event('seyveo:task-place-updated'));
  return true;
 }
 // Compare simple published clock ranges only. Complex/day-specific hours stay unknown.
 function hoursAtTime(hours,time){
  const m=String(hours||'').trim().match(/^([01]\d|2[0-3]):([0-5]\d)\s*[-–—]\s*([01]\d|2[0-3]):([0-5]\d)$/u);
  if(!m||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))return null;
  const start=Number(m[1])*60+Number(m[2]),end=Number(m[3])*60+Number(m[4]);
  if(start===end)return null;
  const [h,n]=time.split(':').map(Number),at=h*60+n;
  return start<end?at>=start&&at<end:at>=start||at<end;
 }
 function refreshHoursStatus(){
  const status=panel.querySelector('.sv-place-hours-status');
  if(!status)return;
  const hours=place?places.venueInfo?.(place)?.hours:'';
  const result=meetingDate?.value?hoursAtTime(hours,meetingTime?.value):null;
  status.hidden=result===null;
  status.classList.toggle('is-closed',result===false);
  status.textContent=result===null?'':result?'В '+meetingTime.value+' открыто':'В '+meetingTime.value+' закрыто';
  status.title=result===null?'':'По опубликованному графику; возможны изменения.';
 }
 function makeSearchField(input){
  const field=node('div','sv-place-refine-field');
  const searchIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  searchIcon.setAttribute('viewBox','0 0 24 24');searchIcon.setAttribute('aria-hidden','true');
  searchIcon.setAttribute('focusable','false');searchIcon.setAttribute('class','sv-place-refine-search');
  searchIcon.innerHTML='<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.2 4.2"/>';

  field.append(searchIcon,input);return field;
 }
 function render(){
  if(!dialog.open)return;
  previewObserver?.disconnect();previewObserver=null;
  // Reveal the place card only once a place is actually mentioned or loaded.
  panel.hidden=!place&&!proposal;panel.replaceChildren();
  if(panel.hidden)return;
  const heading=node('div','sv-place-heading');
  heading.append(node('strong','','Место'));
  if(place)heading.append(node('span',confirmed?'':'sv-place-suggestion-source',confirmed?'Место выбрано':'Сэйви предлагает это место'));
  else if(proposal){
   if(proposal.explicitCity)heading.append(node('span','','Поиск: '+proposal.city));
   else{
    const city=node('button','sv-place-city-trigger',proposal.city?proposal.city+' · изменить':'Указать город');city.type='button';
    city.setAttribute('aria-label',proposal.city?'Изменить город поиска: '+proposal.city:'Указать город поиска');
    city.addEventListener('click',()=>{cityEditing=!cityEditing;if(cityEditing)refining=false;render()});heading.append(city);
   }
  }
  panel.append(heading);
  const card=node('div','sv-place-card');panel.append(card);
  if(!place&&!proposal){
   card.classList.add('is-empty');
   const action=node('button','sv-place-empty-action');action.type='button';
   action.append(node('strong','','Добавить место'),node('small','','Напиши название места или адрес в поле выше'));
   action.addEventListener('click',()=>title.focus({preventScroll:true}));
   card.append(action);
  }else if(place){
   const copy=node('div','sv-place-copy');
   copy.append(node('strong','sv-place-name',place.name));
   copy.append(node('p','sv-place-address',place.address));
   card.append(copy);
   const visual=node('div','sv-place-visual');
   const photo=bundledVenuePhoto(place);
   if(photo){
    card.classList.add('sv-place-card-has-photo');
    visual.classList.add('sv-place-visual-has-photo');
    const thumbnail=node('button','sv-place-photo-link');thumbnail.type='button';
    thumbnail.setAttribute('aria-label',photo.info.label+' — увеличить');
    thumbnail.setAttribute('aria-haspopup','dialog');
    const image=node('img');image.src=photo.src;image.alt='';image.loading='lazy';image.decoding='async';
    image.addEventListener('error',()=>{
     thumbnail.remove();
     visual.classList.remove('sv-place-visual-has-photo');
     card.classList.remove('sv-place-card-has-photo');card.classList.add('sv-place-card-map-only');
    },{once:true});
    thumbnail.append(image,node('span','sv-place-photo-label','Вход в ТРЦ'));
    thumbnail.addEventListener('click',()=>openPhotoViewer(photo));visual.append(thumbnail);
   }else card.classList.add('sv-place-card-map-only');
   const link=node('button','sv-place-map');link.type='button';
   link.setAttribute('aria-label','Посмотреть на карте внутри SEYVEO · '+place.name);
   link.setAttribute('aria-haspopup','dialog');
   const destination=place;
   link.addEventListener('click',()=>openMapViewer(destination));
   visual.append(link);card.append(visual);
   const label=node('span','sv-place-map-label','Посмотреть на карте');
   if(place.source==='yandex'){
    // Directory results stay on their original map provider.
    link.classList.add('sv-place-map-yandex');
   }else{
    const layer=node('span','sv-place-preview-layer');link.append(layer);
    let dimensions='';
    function drawPreview(){
     const w=link.clientWidth,h=link.clientHeight;
     if(!w||!h||dimensions===w+'x'+h)return;
     dimensions=w+'x'+h;
     const tiles=places.mapTiles(destination,w,h,15);
     layer.replaceChildren();link.classList.toggle('is-unavailable',!tiles.length);
     let errors=0;
     for(const tile of tiles){
      const img=node('img','sv-place-map-tile');img.loading='lazy';img.draggable=false;
      img.alt='';img.setAttribute('aria-hidden','true');img.decoding='async';
      img.referrerPolicy='strict-origin-when-cross-origin';
      img.addEventListener('error',()=>{
       if(!img.isConnected)return;
       img.remove();
       if(++errors===tiles.length)link.classList.add('is-unavailable');
      },{once:true});
      img.style.left=tile.left+'px';img.style.top=tile.top+'px';img.src=tile.url;layer.append(img);
     }
    }
    drawPreview();
    if(typeof ResizeObserver==='function'){
     previewObserver=new ResizeObserver(drawPreview);
     previewObserver.observe(link);
    }
    visual.append(mapAttribution('sv-place-preview-credit'));
   }
   link.append(placeMarker(place,'sv-place-map-pin'),label);
   if(!confirmed){
    const actions=node('div','sv-place-confirm-actions');
    const accept=node('button','sv-place-confirm','Выбрать это место');accept.type='button';
    accept.addEventListener('click',()=>{
     const focused=document.activeElement===accept;
     confirmed=true;previousPlace=null;refining=false;refineText='';render();
     if(focused)panel.querySelector('.sv-place-edit-selected')?.focus({preventScroll:true});
     window.dispatchEvent(new Event('seyveo:task-place-updated'));
    });
    const change=node('button','sv-place-refine-trigger',refining?'Свернуть поиск':'Другое место');change.type='button';
    change.setAttribute('aria-expanded',String(refining));
    change.addEventListener('click',()=>{
     if(!proposal){reset();window.SEYVEO_MEETING_PLACE_PICKER?.reset();window.dispatchEvent(new Event('seyveo:task-place-updated'));return}
     refining=!refining;if(refining)cityEditing=false;render();
    });
    actions.append(accept,change);panel.append(actions);
   }
   if(confirmed){
    const actions=node('div','sv-place-selected-actions');
    const change=node('button','sv-place-edit-selected',refining?'Отменить замену':'Изменить место');change.type='button';
    change.setAttribute('aria-expanded',String(refining));
    change.addEventListener('click',()=>{
     refining=!refining;refineText='';if(refining)cityEditing=false;
     render();
     panel.querySelector(refining?'.sv-place-refine-input':'.sv-place-edit-selected')?.focus({preventScroll:true});
    });
    actions.append(change);panel.append(actions);
   }
   const details=places.venueInfo?.(place);
   if(details){
    const strip=node('div','sv-place-venue-details');
    const addRow=(label,value,body,showHours=false)=>{
     const row=node('div','sv-place-info-row');
     const toggle=node('button','sv-place-info-toggle');toggle.type='button';
     const id='sv-place-info-'+strip.children.length;
     toggle.setAttribute('aria-expanded','false');toggle.setAttribute('aria-controls',id);
     const chevron=node('span','sv-place-info-chevron');chevron.setAttribute('aria-hidden','true');chevron.append(viewerIcon('down'));
     const labels=node('span','sv-place-info-label-stack');
     labels.append(node('span','sv-place-info-label',label));
     if(showHours){const status=node('span','sv-place-hours-status');status.hidden=true;labels.append(status);}
     toggle.append(labels,node('strong','sv-place-info-value',value),chevron);
     const content=node('div','sv-place-info-content');content.id=id;
     const setExpanded=open=>{
      row.classList.toggle('is-expanded',open);
      content.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
      if(open)content.style.removeProperty('display');else content.style.setProperty('display','none','important');
     };
     setExpanded(false);
     toggle.addEventListener('click',()=>setExpanded(toggle.getAttribute('aria-expanded')!=='true'));
     body(content);row.append(toggle,content);strip.append(row);
    };
    if(details.hours)addRow('Часы работы',details.hours,content=>{
     if(details.hoursNote)content.append(node('p','sv-place-info-note',details.hoursNote));
    },true);
    if(details.menuPreview?.length){
     addRow('Меню и цены','Посмотреть',content=>{
      for(const item of details.menuPreview||[]){
       const line=node('div','sv-place-price-row');
       line.append(node('span','',item.name),node('strong','',item.price));content.append(line);
      }
      if(details.menuNote)content.append(node('p','sv-place-info-note',details.menuNote));
     });
    }
    panel.append(strip);
    if(details.hours)refreshHoursStatus();
   }
   if(!details?.hours){
    const unknown=node('p','sv-place-hours-unknown','Часы работы не уточнены');
    copy.append(unknown);
   }
  }else if(choices.length){
   card.classList.add('sv-place-choices');
   card.append(node('p','sv-place-choice-intro',choicesNearby?
    'Сначала ближайшие'+(proposal?.city?' в городе '+proposal.city:' к тебе')+'. Выбери нужное:':
    proposal?.city?'Нашла места в городе '+proposal.city+'. Выбери нужное:':'Нашла несколько похожих мест. Выбери нужное:'));
   for(const candidate of (choicesExpanded?choices:choices.slice(0,5))){
    const option=node('button','sv-place-choice');option.type='button';
    option.append(node('strong','',candidate.name),node('small','',candidate.address));
    option.addEventListener('click',()=>{place=candidate;confirmed=false;choices=[];choicesExpanded=false;status='found';render();window.dispatchEvent(new Event('seyveo:task-place-updated'))});
    card.append(option);
   }
   if(!choicesExpanded&&choices.length>5){
    const more=node('button','sv-place-refine-trigger','Показать ещё');more.type='button';
    more.addEventListener('click',()=>{choicesExpanded=true;render()});card.append(more);
   }
   const other=node('button','sv-place-refine-trigger',refining?'Отмена':'Другой адрес');other.type='button';
   other.setAttribute('aria-expanded',String(refining));
   other.addEventListener('click',()=>{refining=!refining;if(refining)cityEditing=false;render()});card.append(other);
  }else{
   const copy=node('div','sv-place-copy');
   const headline=proposal?.label||'Место пока не указано';
   copy.append(node('strong','sv-place-name',headline));
   const text=status==='loading'?'Ищу адрес и точку на карте…':
    status==='city'?'Укажи город — Сэйви найдёт место рядом, а не по всей России.':
    status==='not-found'?(proposal?.city?'Точный адрес не найден. Уточни название места.':'Точный адрес не найден. Уточни название места или город.'):
    status==='restart'?'Сервер SEYVEO работает в старой версии. Перезапусти его для поиска мест.':
    status==='error'?'Не удалось связаться с картой. Можно проверить адрес вручную.':
    status==='permission'?'Для поиска адреса нужно разрешение.':
    proposal?'Сэйви проверит адрес, когда закончишь ввод.':'Добавь название кафе или адрес — Сэйви найдёт место.';
   copy.append(node('p','sv-place-address',text));card.append(copy);
   if(proposal&&status!=='loading'&&status!=='restart'&&status!=='city'){
    const retry=node('button','sv-place-retry',status==='idle'?'Найти на карте':'Проверить снова');
    retry.type='button';retry.addEventListener('click',lookup);card.append(retry);
   }
  }
  if(cityEditing&&proposal&&!proposal.explicitCity){
   const row=node('div','sv-place-refine-row');
   const input=node('input','sv-place-refine-input');input.type='text';input.maxLength=60;
   input.value=proposal.city||'';input.placeholder='Город';input.setAttribute('aria-label','Город поиска');
   const apply=node('button','sv-place-refine-apply','Найти');apply.type='button';
   apply.addEventListener('click',()=>{
    const city=input.value.replace(/\s+/gu,' ').trim();
    if(!places.setPreferredCity(city))return;
    proposal=places.extract(phraseForPlace(),{city});query=proposal?.query||'';sourceQuery=query;
    request++;place=null;confirmed=false;choices=[];choicesExpanded=false;choicesNearby=false;status='idle';cityEditing=false;refining=false;
    render();void lookup();
   });
   input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();apply.click()}});
   row.append(makeSearchField(input),apply);panel.append(row);
  }
  if(previousPlace){
   const row=node('div','sv-place-pending-switch');
   row.append(node('span','','Текущее место сохранится, пока не выберешь новое.'));
   const cancel=node('button','sv-place-edit-selected','Отменить замену');cancel.type='button';
   cancel.addEventListener('click',()=>{
    request++;place=previousPlace;previousPlace=null;confirmed=true;choices=[];choicesExpanded=false;choicesNearby=false;
    refining=false;refineText='';cityEditing=false;status='found';
    proposal=places.extract(phraseForPlace());query=proposal?.query||'';sourceQuery=query;
    render();panel.querySelector('.sv-place-edit-selected')?.focus({preventScroll:true});
    window.dispatchEvent(new Event('seyveo:task-place-updated'));
   });
   row.append(cancel);panel.append(row);
  }
  if(refining){
   const row=node('div','sv-place-refine-row');
   const input=node('input','sv-place-refine-input');input.type='text';input.maxLength=140;
   input.value=refineText;input.addEventListener('input',()=>{refineText=input.value});
   input.placeholder='Улица или точный адрес';input.setAttribute('aria-label','Уточнить место встречи');
   const apply=node('button','sv-place-refine-apply','Найти');apply.type='button';
   apply.addEventListener('click',()=>{
    const detail=input.value.replace(/\s+/gu,' ').trim();
    if(detail.length<4)return;
    const current=proposal||{};
    const base=current.kind&&current.venueName?current.kind+' '+current.venueName+', '+detail:detail;
    if(confirmed&&place)previousPlace=place;
    proposal={...current,label:current.label||detail,query:[base,current.city].filter(Boolean).join(', ').slice(0,140),
     explicitAddress:Boolean(!current.kind),locationHint:detail};
    query=proposal.query;place=null;confirmed=false;choices=[];choicesExpanded=false;choicesNearby=false;status='idle';refining=false;refineText='';
    void lookup();
   });
   input.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();apply.click()}});
   row.append(makeSearchField(input),apply);
   // Keep address refinement next to its trigger, before opening hours/menu.
   const strip=panel.querySelector('.sv-place-venue-details');
   if(strip)panel.insertBefore(row,strip);
   else panel.append(row);
  }
 }
 function sync(){
  clearTimeout(searchTimer);
  closeMapViewer();
  const next=places.extract(phraseForPlace());
  const nextQuery=next?.query||'';
  if(nextQuery!==sourceQuery){
   request++;place=null;confirmed=false;previousPlace=null;choices=[];choicesExpanded=false;choicesNearby=false;status='idle';query=nextQuery;sourceQuery=nextQuery;refining=false;refineText='';cityEditing=false;
   proposal=next;
  }
  if(!proposal)proposal=next;
  render();
  if(proposal&&status==='idle'&&search?.hasPlaceConsent?.())searchTimer=setTimeout(()=>{
   if(dialog.open&&status==='idle')void lookup();
  },950);
 }
 async function lookup(){
  if(!proposal||!dialog.open||status==='loading')return;
  const sequence=++request,requestedQuery=query;
  status='loading';render();
  try{
   const result=await (search?.findPlace(proposal)||places.lookup(proposal));
   if(sequence!==request||requestedQuery!==query||!dialog.open)return;
   if(result?.consentRequired){status='permission';choices=[];place=null;confirmed=false}
   else if(result?.cityRequired){status='city';choices=[];place=null;confirmed=false;cityEditing=true}
   else if(result?.ambiguous&&Array.isArray(result.candidates)){
    choices=result.candidates.map(places.cleanPlace).filter(Boolean);
    choicesExpanded=false;choicesNearby=Boolean(result.nearby);
    place=null;confirmed=false;status=choices.length?'choose':'not-found';
   }else{place=places.cleanPlace(result);confirmed=Boolean(place&&proposal?.explicitAddress&&!previousPlace);choices=[];status=place?'found':'not-found'}
  }catch(error){
   if(sequence!==request||requestedQuery!==query||!dialog.open)return;
   status=error?.message==='seyveo-place-server-restart-needed'?'restart':'error';
  }
  render();
  window.dispatchEvent(new Event('seyveo:task-place-updated'));
 }
 meetingTime?.addEventListener('change',refreshHoursStatus);
 meetingDate?.addEventListener('change',refreshHoursStatus);
 title.addEventListener('input',sync);
 title.addEventListener('blur',()=>{if(proposal&&status==='idle'&&search?.hasPlaceConsent?.())void lookup()});
 const openObserver=new MutationObserver(()=>{if(dialog.open)sync()});
 openObserver.observe(dialog,{attributes:true,attributeFilter:['open']});
 dialog.addEventListener('close',reset);
 window.SEYVEO_TASK_PLACE_EDITOR=Object.freeze({reset,load,suggest,openMapViewer,placeForSave,compactTitle,lookup,sync,hasPlace:()=>Boolean(place)});
})();
