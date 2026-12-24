/* SEYVEO scan preview: inspection gestures never crop or resample the file.
   Rotation becomes a real edit only after the explicit Apply action. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SEYVEO_SCAN_VIEW=api;
})(typeof window==='object'?window:globalThis,function(){
 'use strict';
 const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
 const normalizeAngle=n=>((n+180)%360+360)%360-180;
 const rad=n=>n*Math.PI/180;
 const fresh=()=>({scale:1,x:0,y:0,rotation:0});
 function rotatePoint(x,y,a){const t=rad(a),c=Math.cos(t),s=Math.sin(t);return {x:x*c-y*s,y:x*s+y*c};}
 function anchored(start,scale,rotation,from,to){
  const local=rotatePoint((from.x-start.x)/start.scale,(from.y-start.y)/start.scale,-start.rotation);
  const next=rotatePoint(local.x*scale,local.y*scale,rotation);
  return {scale,rotation,x:to.x-next.x,y:to.y-next.y};
 }
 function effectiveScale(s,viewport,image){
  const a=rad(s.rotation),w=Math.abs(image.w*Math.cos(a))+Math.abs(image.h*Math.sin(a)),h=Math.abs(image.h*Math.cos(a))+Math.abs(image.w*Math.sin(a));
  return s.scale*Math.min(1,viewport.w/Math.max(1,w),viewport.h/Math.max(1,h));
 }
 function limits(s,viewport,image){
  const a=rad(s.rotation),scale=effectiveScale(s,viewport,image),w=scale*(Math.abs(image.w*Math.cos(a))+Math.abs(image.h*Math.sin(a))),h=scale*(Math.abs(image.h*Math.cos(a))+Math.abs(image.w*Math.sin(a)));
  return {x:Math.max(0,(w-viewport.w)/2),y:Math.max(0,(h-viewport.h)/2)};
 }
 function bounded(s,viewport,image){const caps=limits(s,viewport,image);return {...s,x:clamp(s.x,-caps.x,caps.x),y:clamp(s.y,-caps.y,caps.y)};}
 const pair=(a,b)=>({distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI,mid:{x:(a.x+b.x)/2,y:(a.y+b.y)/2}});
 function create({stage,image,enabled=()=>true,canCommit=()=>true,onDraft=()=>{},onApply=()=>{},onSwipe=()=>{}}){
  let state=fresh(),points=new Map(),gesture=null,lastTap=null,lastTouch=-Infinity,draft=false,frame=0,multi=false;
  const controls=document.createElement('div');controls.className='sv-scan-view-controls';controls.hidden=true;
  const resetButton=document.createElement('button');resetButton.type='button';resetButton.setAttribute('aria-label','Показать весь лист');resetButton.title='Показать весь лист';resetButton.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><path d="M8 12h8"/></svg>';
  const applyButton=document.createElement('button');applyButton.type='button';applyButton.setAttribute('aria-label','Применить поворот');applyButton.title='Применить поворот';applyButton.innerHTML='<span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>';
  controls.append(resetButton,applyButton);stage.append(controls);image.draggable=false;
  stage.setAttribute('aria-label','Просмотр скана. Свайп для листания, два пальца для приближения и поворота.');
  function local(e){const r=stage.getBoundingClientRect();return {x:e.clientX-r.left-r.width/2,y:e.clientY-r.top-r.height/2};}
  function dimensions(){
   const w=stage.clientWidth,h=stage.clientHeight,iw=image.naturalWidth,ih=image.naturalHeight,boxW=image.offsetWidth,boxH=image.offsetHeight;
   if(!w||!h||!iw||!ih||!boxW||!boxH)return null;
   const k=Math.min(boxW/iw,boxH/ih);return {viewport:{w,h},image:{w:iw*k,h:ih*k}};
  }
  function pending(){return canCommit()&&Math.abs(state.rotation)>=.8;}
  const active=()=>state.scale>1.015||Math.abs(state.rotation)>=.8||Math.abs(state.x)>1||Math.abs(state.y)>1;
  function paint(silent=false){
   const d=dimensions();if(d)state=bounded(state,d.viewport,d.image);
   if(active()){
    stage.dataset.svScanViewActive='true';
    const scale=d?effectiveScale(state,d.viewport,d.image):state.scale;
    image.style.setProperty('transform','translate('+state.x.toFixed(2)+'px,'+state.y.toFixed(2)+'px) rotate('+state.rotation.toFixed(2)+'deg) scale('+scale.toFixed(4)+')','important');
    image.style.setProperty('transform-origin','center','important');
   }else{delete stage.dataset.svScanViewActive;image.style.removeProperty('transform');image.style.removeProperty('transform-origin');}
   controls.hidden=!active()||!enabled();
   applyButton.hidden=!pending();applyButton.querySelector('span').textContent=(state.rotation>0?'+':'')+Math.round(state.rotation)+'°';
   const next=pending();if(next!==draft){draft=next;if(!silent)onDraft(next);}
  }
  function reset({silent=false}={}){state=fresh();points.clear();gesture=null;lastTap=null;multi=false;paint(silent);}
  function update(s){state={...s,scale:clamp(s.scale,1,5),rotation:normalizeAngle(s.rotation)};paint();}
  function anchorView(start,scale,rotation,from,to){
   const d=dimensions();
   if(!d)return anchored(start,scale,rotation,from,to);
   const fromScale=effectiveScale(start,d.viewport,d.image),toScale=effectiveScale({scale,rotation},d.viewport,d.image);
   return {...anchored({...start,scale:fromScale},toScale,rotation,from,to),scale};
  }
  function zoomAt(scale,point){update(anchorView(state,clamp(scale,1,5),state.rotation,point,point));}
  function begin(){
   const list=Array.from(points.values());
   if(list.length===2){gesture={kind:'pair',start:{...state},initial:pair(list[0],list[1]),twisting:false};}
   else if(list.length===1){gesture={kind:'pan',start:{...state},initial:{...list[0]},moved:false};}
   else gesture=null;
  }
  function down(e){
   if(!enabled()||e.target.closest?.('button')||e.target.closest?.('#svScanCornerOverlay')||e.pointerType==='mouse'&&e.button!==0)return;
   if(e.pointerType==='touch')lastTouch=performance.now();
   if(points.size>=2)return;
   e.preventDefault();try{stage.setPointerCapture(e.pointerId)}catch{}
   points.set(e.pointerId,local(e));if(points.size===2)multi=true;begin();
  }
  function move(e){
   if(!points.has(e.pointerId)||!gesture||!enabled())return;
   e.preventDefault();points.set(e.pointerId,local(e));
   const list=Array.from(points.values()),g=gesture;
   if(g.kind==='pair'&&list.length===2){
    const now=pair(list[0],list[1]),delta=normalizeAngle(now.angle-g.initial.angle);
    if(Math.abs(delta)>7)g.twisting=true;
    const angle=normalizeAngle(g.start.rotation+(g.twisting?delta:0)),scale=clamp(g.start.scale*now.distance/g.initial.distance,1,5);
    update(anchorView(g.start,scale,angle,g.initial.mid,now.mid));
   }else if(g.kind==='pan'&&list.length===1){
    const dx=list[0].x-g.initial.x,dy=list[0].y-g.initial.y;if(Math.hypot(dx,dy)>8)g.moved=true;
    if(active()||g.start.scale>1)update({...g.start,x:g.start.x+dx,y:g.start.y+dy});
   }
  }
  function up(e,cancelled=false){
   if(!points.has(e.pointerId))return;
   const g=gesture,where=local(e);points.delete(e.pointerId);
   if(cancelled){gesture=null;points.clear();multi=false;lastTap=null;return;}
   // Swipe at fit size only. Zoomed pages still pan and a two-finger gesture never turns a page.
   if(e.pointerType==='touch'&&!multi&&g?.kind==='pan'&&!active()&&!points.size){
    const dx=where.x-g.initial.x,dy=where.y-g.initial.y;
    if(Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.5){lastTap=null;gesture=null;onSwipe(dx<0?1:-1);return;}
   }
   if(e.pointerType==='touch'&&!multi&&g?.kind==='pan'&&!g.moved&&points.size===0){
    const time=performance.now();
    if(lastTap&&time-lastTap.time<320&&Math.hypot(where.x-lastTap.x,where.y-lastTap.y)<32){if(active())reset();else zoomAt(2.4,where);}
    else lastTap={...where,time};
   }else lastTap=null;
   if(!points.size)multi=false;begin();
  }
  stage.addEventListener('pointerdown',down);
  stage.addEventListener('pointermove',move);
  stage.addEventListener('pointerup',e=>up(e));
  stage.addEventListener('pointercancel',e=>up(e,true));
  stage.addEventListener('lostpointercapture',e=>{if(points.has(e.pointerId))up(e,true);});
  stage.addEventListener('wheel',e=>{if(!enabled()||e.target.closest?.('button'))return;e.preventDefault();zoomAt(state.scale*Math.exp(-e.deltaY*.0025),local(e));},{passive:false});
  stage.addEventListener('dblclick',e=>{if(!enabled()||e.target.closest?.('button')||performance.now()-lastTouch<450)return;e.preventDefault();if(active())reset();else zoomAt(2.4,local(e));});
  resetButton.addEventListener('click',()=>reset());
  applyButton.addEventListener('click',()=>{if(!enabled()||!pending())return;const angle=Math.round(state.rotation*10)/10;reset({silent:true});onApply(angle);});
  image.addEventListener('load',()=>{if(!enabled()||!active())return;paint(true);});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(!enabled()||!active()||frame)return;frame=requestAnimationFrame(()=>{frame=0;if(enabled())paint(true);});}).observe(stage);
  return Object.freeze({reset,pending,active,refresh:()=>{if(enabled()&&active())paint(true);},state:()=>({...state})});
 }
 return Object.freeze({create,anchored,bounded,limits,effectiveScale,normalizeAngle});
});
