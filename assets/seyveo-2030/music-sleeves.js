/* A single set of covers for Music and the full player. No network lookups.
   The player owns transport, artwork validation, shuffle order and the seek dial. */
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
 const prints=['lake','ocean','aurora','coast','dunes','city','peaks','forest','moon'];
 const interval=40000;
 const element=(parent,cls)=>{
  const el=document.createElement('span');
  el.className=cls;el.setAttribute('aria-hidden','true');parent.append(el);return el;
 };
 const stage=element(button,'vin-crate');
 const faces=['front','middle','back'].map((name,i)=>{
  const slot=element(stage,'vin-slot vin-'+name);
  if(i<2)element(slot,'vin-record');
  return element(slot,'vin-jacket');
 });
 const hero=ocean&&element(ocean,'vin-landscape');
 const views=new Map();
 for(const target of [...faces,hero].filter(Boolean)){
  views.set(target,{layers:[element(target,'vin-print'),element(target,'vin-print')],which:0,name:'',art:''});
 }
 // Swap complete local illustrations, never stretch a small thumbnail across
 // the full display. The golden progress dial remains above both layers.
 function show(target,name,art=''){
  const view=views.get(target);
  if(!view||view.name===name&&view.art===art)return;
  const old=view.layers[view.which],next=view.layers[1-view.which];
  next.dataset.print=name;
  if(art)next.style.setProperty('--sleeve-image',art);
  else next.style.removeProperty('--sleeve-image');
  next.toggleAttribute('data-cut',!!view.art||!!art);
  next.toggleAttribute('data-current',true);
  old.toggleAttribute('data-current',false);
  if(view.art){
   // Do not retain the last track's embedded image in an off-screen layer.
   old.style.removeProperty('--sleeve-image');delete old.dataset.print;
  }
  view.name=name;view.art=art;view.which=1-view.which;
 }
 function safeSurface(node){
  if(!node||node.hidden)return '';
  const src=node.style.backgroundImage;
  if(!src||src.length>2450000)return '';
  return /^url\("data:image\/(?:jpeg|png);base64,[A-Za-z0-9+/]+={0,2}"\)$/i.test(src)?src:'';
 }
 let approved='',preview='',identity='',scene=0,hasTrack=false,real='',playing=false,canSkip=false;
 let running=false,timer=null,remaining=interval,started=0;
 const index=n=>(n%prints.length+prints.length)%prints.length;
 function paint(){
  const name=real?(approved?'album':'small'):hasTrack?prints[scene]:'coast';
  const rear=hasTrack?[prints[index(scene+1)],prints[index(scene+2)]]:['peaks','moon'];
  show(faces[0],name,real);show(faces[1],rear[0]);show(faces[2],rear[1]);
  show(hero,hasTrack?name:'ocean',real);
 }
 function stopClock(reset=false){
  if(timer!==null){
   clearTimeout(timer);timer=null;
   remaining=Math.max(0,remaining-(performance.now()-started));
  }
  if(reset)remaining=interval;
 }
 function updateClock(){
  const rotate=running&&!real&&!less.matches;
  if(!rotate){stopClock();return}
  if(timer!==null)return;
  started=performance.now();
  timer=setTimeout(()=>{
   timer=null;remaining=interval;
   if(document.hidden)return;
   if(!real&&playing&&running&&!less.matches){scene=index(scene+1);paint()}
   updateClock();
  },remaining);
 }
 function updateVisibility(){
  const browsing=!document.hidden&&!page.hidden&&page.dataset.musicView==='home'&&location.hash==='#sayvi-music';
  const expanded=!document.hidden&&root.classList.contains('s30-home')&&root.dataset.s30Scene==='song'&&root.hasAttribute('data-s30-ocean');
  running=hasTrack&&playing&&(browsing||expanded);
  button.toggleAttribute('data-spinning',!!(browsing&&playing&&hasTrack&&!less.matches));
  updateClock();
 }
 function refresh(){
  const player=music(),s=player?.state?.()||{},track=player?.ambientTrack?.();
  const live=s.source==='radio'||track?.radio,remote=s.source==='remote-pc'||page.dataset.connectTarget==='pc';
  hasTrack=!!s.loaded&&!!track;
  const id=hasTrack?s.source+':'+(s.trackId||s.stationId||track.title):'';
  if(id!==identity){
   if(identity&&id)scene=index(scene+1);
   identity=id;stopClock(true);
   // The engine clears the previous surfaces during a track switch.
   // A music-state event can arrive before the mutation observer fires.
   readSurfaces();
  }
  const offline=remote&&!s.connectedServices;
  canSkip=!!(hasTrack&&!offline&&track.canNavigate);
  playing=!!s.playing&&!offline;
  real=hasTrack&&!live&&!remote?(approved||preview):'';
  const help=canSkip?'Смахните влево или вправо, чтобы сменить трек':!real&&hasTrack?'Смахните, чтобы сменить пейзаж':'';
  button.setAttribute('aria-label','Открыть плеер'+(help?'. '+help:''));
  paint();updateVisibility();
 }
 function readSurfaces(){
  // These two surfaces are populated by the existing local decoder after
  // its source/version checks. Do not fetch a URL from a tag or radio logo.
  approved=safeSurface(full);
  preview=thumb?.classList.contains('sv-track-cover')?safeSurface(thumb):'';
 }
 function readArtwork(){readSurfaces();refresh()}
 const artObserver=new MutationObserver(readArtwork);
 for(const el of [full,thumb])if(el)artObserver.observe(el,{attributes:true,attributeFilter:['hidden','style','class']});
 new MutationObserver(updateVisibility).observe(root,{attributes:true,attributeFilter:['class','data-s30-scene','data-s30-ocean']});
 new MutationObserver(updateVisibility).observe(page,{attributes:true,attributeFilter:['hidden','data-music-view']});
 window.addEventListener('hashchange',updateVisibility);
 for(const type of ['seyveo:music-view','seyveo:music-state','seyveo:connect-state','visibilitychange'])document.addEventListener(type,refresh);
 for(const type of ['playing','pause','ended','emptied'])audio?.addEventListener(type,refresh);
 window.addEventListener('pagehide',()=>{running=false;button.removeAttribute('data-spinning');stopClock()});
 window.addEventListener('pageshow',readArtwork);
 if(less.addEventListener)less.addEventListener('change',updateVisibility);
 else less.addListener?.(updateVisibility);

 function change(direction){
  if(canSkip){
   const player=music();
   if(player)player.studioNavigate(direction);
  }else if(hasTrack&&!real){
   scene=index(scene+direction);stopClock(true);paint();updateClock();
  }else return;
  if(!less.matches)stage.animate?.([
   {transform:'translateX('+(-direction*5)+'%) rotate('+(-direction*2)+'deg)'},
   {transform:'translateX(0) rotate(0)'}
  ],{duration:480,easing:'cubic-bezier(.15,.83,.3,1)'});
 }
 // Native tap still opens the shared player. Vertical pans scroll the page.
 let drag=null,suppressUntil=0;
 button.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  suppressUntil=0;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  button.setPointerCapture?.(e.pointerId);
 });
 function cancel(e){
  if(drag?.id!==e.pointerId)return;
  drag=null;stage.style.removeProperty('--drag');
 }
 button.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)){cancel(e);return}
  if(Math.abs(dx)>8&&!less.matches)stage.style.setProperty('--drag',Math.max(-24,Math.min(24,dx*.32))+'px');
 });
 button.addEventListener('pointerup',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  cancel(e);
  if(Math.abs(dx)<34||Math.abs(dx)<1.4*Math.abs(dy))return;
  suppressUntil=performance.now()+550;change(dx<0?1:-1);
 });
 for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,cancel);
 button.addEventListener('click',e=>{
  if(e.detail&&performance.now()<suppressUntil){
   suppressUntil=0;e.preventDefault();e.stopImmediatePropagation();
  }
 },true);
 button.addEventListener('keydown',e=>{
  if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
  e.preventDefault();if(!e.repeat)change(e.key==='ArrowRight'?1:-1);
 });
 readArtwork();
 button.setAttribute('data-turntable','');
 if(ocean)ocean.setAttribute('data-prints','');
})();
