/* Five reusable sleeves: browsing selects a record without touching the
   transport. The actual playback and Ocean artwork remain independent. */
(() => {
 'use strict';
 const root=document.documentElement;
 const button=document.querySelector('#svVinyl .vin-covers');
 const page=document.getElementById('sayviMusicPage');
 if(!page||!button||button.hasAttribute('data-turntable'))return;
 const ocean=document.querySelector('#orbCluster .s30-ocean');
 const full=document.getElementById('sayviMusicArtwork');
 const thumb=document.getElementById('sayviMusicMiniArtwork');
 const audio=document.getElementById('sayviMusicAudio');
 const less=window.matchMedia('(prefers-reduced-motion: reduce)');
 const music=()=>window.SEYVEO_MUSIC;
 const gallery=window.SEYVEO_MUSIC_GALLERY;
 const prints=gallery?.prints||['lake','ocean','aurora','coast','peaks','moon','dunes','city','forest'];
 const index=n=>(n%prints.length+prints.length)%prints.length;
 const element=(parent,cls)=>{
  const el=document.createElement('span');
  el.className=cls;el.setAttribute('aria-hidden','true');parent.append(el);return el;
 };
 const stage=element(button,'vin-crate');
 const slots=[0,1,2,-1,3].map(offset=>{
  const el=element(stage,'vin-slot');
  const disc=element(el,'vin-record');
  const face=element(el,'vin-jacket');
  return {el,face,disc,offset};
 });
 const hero=ocean&&element(ocean,'vin-landscape');
 const views=new Map();
 for(const target of [...slots.map(s=>s.face),hero].filter(Boolean)){
  views.set(target,{layers:[element(target,'vin-print'),element(target,'vin-print')],which:0,name:'',art:''});
 }
 function show(target,name,art='',cut=false,darkPrint=''){
  const view=views.get(target);
  if(!view||view.name===name&&view.art===art&&view.darkPrint===darkPrint)return;
  const old=view.layers[view.which],next=view.layers[1-view.which];
  next.dataset.print=name;gallery?.apply(next,name);
  if(darkPrint)next.dataset.darkPrint=darkPrint;
  if(art)next.style.setProperty('--sleeve-image',art);
  else next.style.removeProperty('--sleeve-image');
  next.toggleAttribute('data-cut',cut||!view.name||(!darkPrint&&(!!view.art||!!art)));
  next.toggleAttribute('data-current',true);
  old.toggleAttribute('data-current',false);
  if(view.art){
   old.style.removeProperty('--sleeve-image');delete old.dataset.print;
  }
  view.name=name;view.art=art;view.darkPrint=darkPrint;view.which=1-view.which;
 }
 function safeImage(src){
  return src&&src.length<=2450000&&/^url\("data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}"\)$/i.test(src)?src:'';
 }
 function safeSurface(node){return node&&!node.hidden?safeImage(node.style.backgroundImage):''}
 let approved='',preview='',identity='',lastFile=null,scene=0,emptyScene=3,hasTrack=false,real='',playing=false,canSkip=false;
 // The dark Signature scene alternates only on actual track changes.
 // It never replaces the gallery or an embedded cover elsewhere.
 let darkPrint='ocean';
 let local=false,selected=null,selectedScene=0,selectedMeta=null;
 let drag=null,settling=null,suppressUntil=0,travel=0;
 const browsing=()=>!document.hidden&&!page.hidden&&page.dataset.musicView==='home'&&location.hash==='#sayvi-music';
 const expanded=()=>!document.hidden&&root.classList.contains('s30-home')&&root.dataset.s30Scene==='song'&&root.hasAttribute('data-s30-ocean');

 // Use the same public queue and file references as Studio. The player
 // remains independently updatable, including installations with local edits.
 function sleeveWindow(player,state,chosen=null,filesOnly=false){
  if(state.source==='remote-pc'||state.source==='radio')return [];
  const current=chosen||player?.rhythmFile?.();
  if(!current||current.radio)return [];
  const order=player.studioQueue?.()||[];
  const at=order.indexOf(current);
  const label=document.getElementById('sayviMusicArtist')?.textContent||'';
  const parts=!chosen&&!filesOnly&&/^Сборник · (\d+) из (\d+)$/.exec(label);
  const chapter=parts?Number(parts[1])-1:0,chapters=parts?Number(parts[2]):1;
  return [-1,0,1,2,3].map(offset=>{
   if(!offset)return current;
   if(chapters>1){
    if(order.length===1||chapter+offset>=0&&chapter+offset<chapters)return current;
    if(offset>0)offset-=chapters-1-chapter;
   }
   if(order.length<2||at<0)return null;
   const pos=at+offset;
   return state.shuffle?order[pos]||null:order[(pos+order.length)%order.length];
  });
 }
 async function sleeveCover(file){
  const blob=(await window.SEYVEO_MUSIC_METADATA?.readId3?.(file))?.artwork;
  if(!availableCover(file)||!blob||!['image/jpeg','image/png'].includes(blob.type)||blob.size>1800000)return '';
  return new Promise(resolve=>{
   const reader=new FileReader();
   reader.onerror=reader.onabort=()=>resolve('');
   reader.onload=()=>{
    const value=reader.result;
    if(!availableCover(file)||typeof value!=='string'||!/^data:image\/(?:png|jpeg);base64,/i.test(value)){resolve('');return}
    const probe=new Image();
    probe.decoding='async';
    probe.onerror=()=>resolve('');
    probe.onload=()=>{
     const w=probe.naturalWidth,h=probe.naturalHeight,side=Math.min(w,h);
     if(!side||!availableCover(file)){resolve('');return}
     if(Math.max(w,h)<=900){resolve(value);return}
     try{
      const size=Math.min(side,900),canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(probe,(w-side)/2,(h-side)/2,side,side,0,0,size,size);
      resolve(canvas.toDataURL('image/jpeg',.96));
     }catch{resolve('')}
    };
    probe.src=value;
   };
   reader.readAsDataURL(blob);
  });
 }
 // Load one original at a time, only for the small visible queue window.
 // A slow decode from an old queue cannot repaint another file.
 const covers=new Map();
 let files=[],reading=false;
 const actualCover=()=>local&&hasTrack?music()?.rhythmFile?.():null;
 const availableCover=file=>files.includes(file)||file===actualCover();
 function syncWindow(player,state){
  files=local?sleeveWindow(player,state,selected,true):[];
  for(const file of covers.keys())if(!availableCover(file))covers.delete(file);
  warm();
 }
 async function warm(ready=false){
  if(reading||drag||settling||!files.length)return;
  const priority=browsing()?[1,2,0,3,4]:expanded()?[1]:[];
  const file=[...priority.map(i=>files[i]),...(priority.length?[actualCover()]:[])].find(f=>f&&!covers.has(f));
  if(!file)return;
  reading=true;
  if(!ready&&file!==files[1]&&window.requestIdleCallback){
   window.requestIdleCallback(()=>{reading=false;warm(true)},{timeout:600});
   return;
  }
  let src='';
  try{
   const value=await sleeveCover(file);
   if(value)src=safeImage('url("'+value+'")');
  }catch{}
  reading=false;
  if(availableCover(file)){
   covers.set(file,src);
   if(src||file===files[1])paint();
  }
  warm();
 }
 function paint(cut=false){
  const actual=music()?.rhythmFile?.();
  real=local&&hasTrack?(approved||covers.get(actual)||preview):'';
  if(drag||settling)return;
  const actualName=real?(approved?'album':'small'):hasTrack?prints[scene]:'ocean';
  const base=selected?selectedScene:hasTrack?scene:emptyScene;
  const selectedArt=selected?covers.get(selected)||'':'';
  const frontArt=selected?selectedArt:real;
  const name=selected?(selectedArt?'album':prints[base]):hasTrack?actualName:prints[base];
  const tone=['moon','aurora','city'].includes(name)?'cool':name==='forest'?'green':'warm';
  if(stage.dataset.floorTone!==tone)stage.dataset.floorTone=tone;
  for(const {face,offset} of slots){
   const art=covers.get(files[offset+1])||'';
   if(!offset)show(face,name,frontArt,cut);
   else show(face,art?'album':prints[index(base+offset)],art,cut);
  }
  show(hero,actualName,real,false,hasTrack?darkPrint:'ocean');
  if(thumb?.classList.contains('sv-track-fallback')&&hasTrack)gallery?.apply(thumb,prints[scene]);
 }
 function updateVisibility(){
  const home=browsing();
  if((!home||less.matches)&&(drag||settling))finish();
  if(!home&&clearSelection(false)){syncWindow(music(),music()?.state?.()||{});paint(true);selectionEvent()}
  const recordPlaying=!!(home&&playing&&hasTrack&&!selected);
  button.toggleAttribute('data-record-playing',recordPlaying);
  button.toggleAttribute('data-spinning',recordPlaying&&!less.matches);
  warm();
 }
 const selectionEvent=()=>document.dispatchEvent(new Event('seyveo:vinyl-selection'));
 const orderFor=(player,state)=>state.source==='radio'?[]:player?.studioQueue?.()||[];
 const resolveFile=(list,file)=>list.includes(file)?file:file?.id?list.find(f=>f.id===file.id)||null:null;
 function artFor(file){
  const player=music(),s=player?.state?.()||{},order=orderFor(player,s);
  const target=resolveFile(order,file),actual=resolveFile(order,player?.rhythmFile?.());
  const at=order.indexOf(target),current=order.indexOf(actual);
  if(at<0)return null;
  return prints[index(current<0?at:scene+at-current)];
 }
 function selection(){
  if(!selected)return null;
  const player=music(),state=player?.state?.()||{};
  const file=selected;
  const favorite=state.source==='remote-pc'?!!file.favorite:!!player?.isFavoriteTrack?.(file);
  return {file,title:selectedMeta?.title||file.title||file.name||'Моя музыка',artist:selectedMeta?.artist||file.artist||'Моя музыка',favorite};
 }
 function clearSelection(notify=true){
  if(!selected)return false;
  selected=null;selectedMeta=null;
  if(notify)selectionEvent();
  return true;
 }
 function choose(direction){
  const player=music(),state=player?.state?.()||{},order=orderFor(player,state);
  const actual=resolveFile(order,player?.rhythmFile?.()),current=resolveFile(order,selected)||actual;
  if(!order.length||(!selected&&order.length<2&&actual))return false;
  const i=order.indexOf(current),next=i<0?(direction>0?0:order.length-1):i+direction;
  if(state.shuffle&&i>=0&&(next<0||next>=order.length))return false;
  const file=order[(next+order.length)%order.length];
  if(!file||file===current)return false;
  const diagnostics=player?.diagnostics?.(),handoff=['overlap','handoff','settling'].includes(diagnostics?.mixPhase)&&diagnostics?.activeDecks>0;
  const keepPlaying=!window.SEYVEO_ADAPTIVE_SOUND?.isPausing?.()&&(!!state.playing||!!handoff);
  const base=selected?selectedScene:hasTrack?scene:emptyScene;
  if(file===actual)clearSelection(false);
  else{
   selected=file;selectedScene=index(base+direction);
   selectedMeta=state.source==='remote-pc'?file:player?.recognitionLibrary?.().find(row=>row.file===file)||null;
  }
  local=state.source!=='radio'&&state.source!=='remote-pc';
  syncWindow(player,state);selectionEvent();updateVisibility();
  // Commit one native transition only for a completed horizontal gesture
  // while playback is active. Paused gestures remain visual selections.
  // The pending sleeve is set first so the synchronous player event can
  // match its artwork and keep the physical sleeve animation intact.
  if(keepPlaying&&file!==actual&&!playSelection()){
   clearSelection(false);refresh();return false;
  }
  return true;
 }
 function playSelection(){
  if(!selected)return false;
  const player=music(),state=player?.state?.()||{},file=resolveFile(orderFor(player,state),selected);
  if(!file){clearSelection();refresh();return false}
  // Queue selection preserves the real shuffled/custom order. A restored
  // library without a loaded queue uses the existing Studio selection.
  return (state.loaded?player.queueSelect?.(file,true):player.studioSelect?.(file,true))===true;
 }
 function refresh(){
  const player=music(),s=player?.state?.()||{},track=player?.ambientTrack?.();
  const live=s.source==='radio'||track?.radio,remote=s.source==='remote-pc'||page.dataset.connectTarget==='pc';
  hasTrack=!!s.loaded&&!!track;
  const order=orderFor(player,s),actual=resolveFile(order,player?.rhythmFile?.());
  const previousSelection=selected,matchedSelection=!!selected&&!!actual&&resolveFile(order,selected)===actual;
  if(selected){selected=resolveFile(order,selected);if(live||selected===actual||!selected||remote&&!s.connectedServices){selected=null;selectedMeta=null}}
  local=!!(hasTrack||selected)&&!live&&!remote;
  const id=hasTrack?s.source+':'+(s.trackId||s.stationId||track.title):'';
  if(id!==identity){
   if(id&&identity)darkPrint=darkPrint==='ocean'?'lake':'ocean';
   else if(!id)darkPrint='ocean';
   if(matchedSelection&&id)scene=selectedScene;
   else if(gallery&&id&&actual){
    const from=order.indexOf(resolveFile(order,lastFile)),to=order.indexOf(actual);
    if(!identity)scene=index(Math.max(0,to));
    else if(from>=0&&to>=0&&from!==to){
     const delta=to-from;
     scene=index(scene+(from===order.length-1&&to===0?1:from===0&&to===order.length-1?-1:delta));
    }else if(identity!==id)scene=index(scene+1);
   }else if(identity&&id)scene=index(scene+1);
   identity=id;lastFile=actual;
   readSurfaces();
   if(drag)finish();
  }
  const offline=remote&&!s.connectedServices;
  canSkip=!!(!live&&!offline&&(order.length>1||order.length===1&&!actual));
  playing=!!s.playing&&!offline;
  syncWindow(player,s);paint();updateVisibility();
  if(previousSelection!==selected)selectionEvent();
  const help=canSkip?(playing?'Смахните влево или вправо, чтобы переключить песню':'Смахните влево или вправо для выбора, нажмите Play для воспроизведения'):!hasTrack&&!real?'Смахните, чтобы сменить пейзаж':'';
  button.setAttribute('aria-label','Открыть плеер'+(help?'. '+help:''));
 }
 function readSurfaces(){
  approved=safeSurface(full);
  preview=thumb?.classList.contains('sv-track-cover')?safeSurface(thumb):'';
 }
 function readArtwork(){readSurfaces();refresh()}

 // Fixed oversampled planes. Only transforms and opacity change while
 // scrubbing. The vinyl keeps its rotation phase as its sleeve moves.
 // Positions: centre x, rise, scale, tilt, shear, yaw, opacity.
 const poses=[
  [-29,1,.51,-9,-4,-55,0],
  [30.5,0,.58,-1.7,-11,-25,1],
  [48.3,0,.525,-1,-14,-26,1],
  [66.4,0,.46,1,-17,-27,1],
  [79,0,.37,4,-18,-45,0]
 ];
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 function layout(progress){
  travel=progress;
  // Subtle projected reflection follows the same gesture, not a timer.
  const shift=less.matches?0:Math.sin(Math.PI*clamp(progress,-1,1));
  stage.style.setProperty('--vin-shadow-x',(-shift*4).toFixed(2)+'%');
  stage.style.setProperty('--vin-light-x',(-shift*7).toFixed(2)+'%');
  stage.style.setProperty('--vin-floor-scale',(1-Math.abs(shift)*.07).toFixed(3));
  stage.style.setProperty('--vin-floor-opacity',(1-Math.abs(shift)*.16).toFixed(3));
  for(const {el,offset} of slots){
   const pos=clamp(offset-progress,-1,3);
   const i=Math.min(3,Math.floor(pos+1)),t=pos+1-i;
   const mix=k=>poses[i][k]+(poses[i+1][k]-poses[i][k])*t;
   const depth=pos<0?Math.sin(t*Math.PI)*.035:0;
   const opacity=pos<0?Math.min(1,t*2.35):mix(6);
   const move='translate3d('+mix(0)+'%,'+mix(1)+'%,0) perspective(var(--distance)) '+
    'rotateZ('+mix(3)+'deg) skewX('+mix(4)+'deg) rotateY('+mix(5)+'deg) scale('+(mix(2)-depth)+') translate(-50%,-50%)';
   el.style.setProperty('transform',move);
   el.style.setProperty('opacity',String(opacity));
  }
 }
 function rest(){
  for(const s of slots){
   s.el.className='vin-slot vin-'+['previous','front','middle','back','tail'][s.offset+1];
   s.el.style.setProperty('z-index',String(4-s.offset));
  }
  layout(0);
 }
 function finish(){
  if(settling?.frame)window.cancelAnimationFrame(settling.frame);
  const direction=settling?.direction||0;
  if(direction)for(const slot of slots)slot.offset=((slot.offset-direction+6)%5)-1;
  settling=null;drag=null;
  rest();paint(true);warm();updateVisibility();
 }
 function settle(direction,speed=0){
  const from=travel;
  drag=null;
  const job=settling={direction};
  if(direction){
   if(canSkip){
    if(!choose(direction))job.direction=0;
   }else if(!hasTrack&&!real){
    emptyScene=index(emptyScene+direction);
   }else job.direction=0;
  }
  if(settling!==job)return;
  const target=job.direction;
  if(less.matches||!window.requestAnimationFrame||Math.abs(target-from)<.002){finish();return}
  const duration=clamp(170+Math.abs(target-from)*235-Math.abs(speed)*52,160,410);
  const start=performance.now();
  function frame(now){
   if(settling!==job)return;
   const t=clamp((now-start)/duration,0,1);
   if(t===1){finish();return}
   layout(target+(from-target)*Math.pow(1-t,3));
   job.frame=window.requestAnimationFrame(frame);
  }
  job.frame=window.requestAnimationFrame(frame);
 }
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||drag)return;
  if(settling)finish();
  suppressUntil=0;
  const width=stage.getBoundingClientRect?.().width||340;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,at:performance.now(),width,speed:0};
  button.setPointerCapture?.(e.pointerId);
 });
 function cancel(e){
  if(drag?.id!==e.pointerId)return;
  suppressUntil=performance.now()+550;settle(0);
 }
 button.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.horizontal){
   if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){cancel(e);return}
   if(Math.abs(dx)<6||Math.abs(dx)<1.25*Math.abs(dy))return;
   drag.horizontal=true;
  }
  const now=performance.now(),dt=now-drag.at;
  if(dt>=5){
   drag.speed=(e.clientX-drag.last)/dt;
   drag.at=now;drag.last=e.clientX;
  }
  if(!less.matches){
   const p=-dx/(drag.width*.61);
   layout(canSkip||!real?clamp(p,-1,1):Math.tanh(p)*.12);
  }
 });
 button.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  const speed=performance.now()-drag.at<95?drag.speed:0;
  const horizontal=Math.abs(dx)>1.25*Math.abs(dy);
  const flick=Math.abs(dx)>=19&&speed*Math.sign(dx)>.48;
  const commit=horizontal&&(Math.abs(dx)>=clamp(drag.width*.16,34,72)||flick);
  if(drag.horizontal||commit||Math.abs(dy)>9)suppressUntil=performance.now()+550;
  settle(commit?(dx<0?1:-1):0,speed);
 });
 for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,cancel);
 button.addEventListener('click',e=>{
  if(e.detail&&performance.now()<suppressUntil){
   suppressUntil=0;e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
 button.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();if(e.repeat||drag)return;
  if(settling)finish();
  settle(e.key==='ArrowRight'?1:-1);
 });
 const artObserver=new MutationObserver(readArtwork);
 for(const el of [full,thumb])if(el)artObserver.observe(el,{attributes:true,attributeFilter:['hidden','style','class']});
 new MutationObserver(updateVisibility).observe(root,{attributes:true,attributeFilter:['class','data-s30-scene','data-s30-ocean']});
 new MutationObserver(updateVisibility).observe(page,{attributes:true,attributeFilter:['hidden','data-music-view']});
 window.addEventListener('hashchange',updateVisibility);
 for(const type of ['seyveo:music-view','seyveo:music-state','seyveo:connect-state','visibilitychange'])document.addEventListener(type,refresh);
 for(const type of ['playing','pause','ended','emptied'])audio?.addEventListener(type,refresh);
 window.addEventListener('pagehide',()=>{
  button.removeAttribute('data-spinning');button.removeAttribute('data-record-playing');finish();
 });
 window.addEventListener('pageshow',readArtwork);
 if(less.addEventListener)less.addEventListener('change',updateVisibility);
 else less.addListener?.(updateVisibility);
 window.SEYVEO_MUSIC_SLEEVES=Object.freeze({selection,playSelection,artFor});
 rest();readArtwork();
 button.setAttribute('data-turntable','');
 if(ocean)ocean.setAttribute('data-prints','');
})();
