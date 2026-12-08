/* SEYVEO · Quiet Home / decision room. Existing live cards keep their handlers. */
(()=>{
 'use strict';
 const home=document.getElementById('homePage');
 const stage=document.getElementById('stage');
 if(!home||!stage)return;
 const ids=['seyveoLivingMoment','dynamic','svcpWorkHomePreview','workTimeline','svSmartStartHome'];
 const original=new Map();
 const greetingSubline=document.getElementById('subline');
 // V650: a single vector badge, rendered independently of dock glass and icon ink.
 const tasksButton=document.getElementById('navTasks');
 const dock=tasksButton?.closest('footer.dock');
 const countBadge=tasksButton?document.createElement('span'):null;
 if(countBadge){
  countBadge.className='sv-review-vector-badge';countBadge.hidden=true;
  countBadge.setAttribute('aria-hidden','true');
  countBadge.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" focusable="false"><rect x="0" y="0" width="18" height="18" rx="9" fill="#FF3B30" stroke="none"/><text x="9" y="9" text-anchor="middle" dominant-baseline="central" fill="#fff" stroke="none"></text></svg>';
  tasksButton.append(countBadge);
 }

 const room=document.createElement('section');
 room.id='svReviewRoom';room.className='sv-review-room';room.hidden=true;
 room.setAttribute('role','main');room.setAttribute('aria-label','Разобрать дела');
 room.innerHTML='<header class="sv-review-header"><button type="button" id="svReviewBack" aria-label="Вернуться назад"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg></button><h2>Разобрать дела</h2><span id="svReviewProgress"></span></header><div class="sv-review-content" id="svReviewContent"></div>';
 document.body.append(room);
 const content=room.querySelector('#svReviewContent');
 const backgroundApp=document.querySelector('body > .app');
 let wasAppInert=false,wasDockInert=false;
 let open=false;
 let lastCount=-1,returnFocus=null,emptyExitTimer=0,entranceTimer=0;
 function sources(){return ids.map(id=>document.getElementById(id)).filter(Boolean)}
 // The Home CSS deliberately masks cards, so count logical visibility,
 // not computed display (which is none until the room opens).
 function active(element){return !element.hidden}
 function count(){
  const living=document.getElementById('seyveoLivingMoment');
  const tiles=document.getElementById('seyveoLivingTiles');
  const pendingPreview=Number(window.SEYVEO_LIVING_MOMENT?.reviewCount?.())||0;
  const livingCount=pendingPreview>0?pendingPreview:
   (living&&active(living)?Math.max(1,tiles?.querySelectorAll('.lm-field').length||0):0);
  const dynamic=document.getElementById('dynamic');
  const decisions=dynamic&&!dynamic.hidden?Array.from(dynamic.children).filter(el=>!el.hidden).length:0;
  const others=['svcpWorkHomePreview','workTimeline','svSmartStartHome'].filter(id=>{
   const item=document.getElementById(id);return item&&active(item);
  }).length;
  const today=document.querySelector('.sv-sayvi-handoff-today');
  return livingCount+decisions+others+(today&&active(today)?1:0);
 }
 function update(){
  const total=count();
  if(tasksButton){
   const nextCount=total>99?'99+':String(total);
   if(total>0){if(tasksButton.getAttribute('data-sv-review-count')!==nextCount)tasksButton.setAttribute('data-sv-review-count',nextCount);}
   else if(tasksButton.hasAttribute('data-sv-review-count'))tasksButton.removeAttribute('data-sv-review-count');
   const label=total?'Открыть дела · '+total+' для разбора':'Открыть дела';
   if(tasksButton.getAttribute('aria-label')!==label)tasksButton.setAttribute('aria-label',label);
  }
  if(countBadge){
   const label=total>99?'99+':String(total),width=label.length===1?18:label.length===2?24:30;
   if(countBadge.hidden!==(total===0))countBadge.hidden=total===0;
   const svg=countBadge.firstElementChild,rect=svg.firstElementChild,digit=svg.lastElementChild;
   if(digit.textContent!==label){svg.setAttribute('width',String(width));svg.setAttribute('viewBox','0 0 '+width+' 18');rect.setAttribute('width',String(width));digit.setAttribute('x',String(width/2));digit.textContent=label;}
  }
  if(total!==lastCount){lastCount=total;window.dispatchEvent(new CustomEvent('seyveo:review-count',{detail:{count:total}}));}
  // The fixed Home reminder owns the card count; no second copy.
  if(greetingSubline&&greetingSubline.hidden!==(total>0))greetingSubline.hidden=total>0;
  const tail=total%10,teen=total%100>=11&&total%100<=14;
  const noun=!teen&&tail===1?'карточка':!teen&&tail>=2&&tail<=4?'карточки':'карточек';
  const progress=total?total+' '+noun:'Всё разобрано';
  if(document.getElementById('svReviewProgress').textContent!==progress)document.getElementById('svReviewProgress').textContent=progress;
  room.classList.toggle('sv-review-empty',!total);
  // When the final decision is resolved, return to Home rather than trapping
  // the user in an empty full-screen decision room.
  if(open&&total===0&&!emptyExitTimer)emptyExitTimer=setTimeout(()=>{emptyExitTimer=0;if(open&&count()===0)leave()},450);
  else if(total>0&&emptyExitTimer){clearTimeout(emptyExitTimer);emptyExitTimer=0;}
 }
 function moveIn(element){
  if(!element||original.has(element))return;
  original.set(element,{parent:element.parentNode,next:element.nextSibling});
  content.append(element);
 }
 function enter(){
  if(open)return;
  // Restore an unfinished demo before moving its real card into the room.
  window.SEYVEO_LIVING_MOMENT?.ensureReviewCards?.();
  window.SEYVEO_LIVING_MOMENT?.showReviewExamples?.();
  returnFocus=document.activeElement;
  open=true;
  sources().forEach(moveIn);
  moveIn(document.querySelector('.sv-sayvi-handoff-today'));
  // The original three cards enter in sequence each time this page opens.
  // Keep the page, header and dock coordinates fixed throughout the reveal.
  room.classList.add('sv-review-entering');
  room.hidden=false;
  // A previous review can retain its old scroll offset while hidden.
  // Reset before paint so the fixed navigation never appears to jump.
  content.scrollTop=0;
  clearTimeout(entranceTimer);
  entranceTimer=setTimeout(()=>{
   room.classList.remove('sv-review-entering');
   entranceTimer=0;
  },1500);
  document.documentElement.classList.add('sv-review-open');
  if(backgroundApp){wasAppInert=backgroundApp.inert;backgroundApp.inert=true}
  if(dock){wasDockInert=dock.inert;dock.inert=true}
  update();
  room.querySelector('#svReviewBack').focus({preventScroll:true});
 }
 function leave(){
  clearTimeout(emptyExitTimer);emptyExitTimer=0;
  clearTimeout(entranceTimer);entranceTimer=0;
  room.classList.remove('sv-review-entering');
  if(!open){room.hidden=true;document.documentElement.classList.remove('sv-review-open');return;}
  open=false;
  original.forEach((position,element)=>{
   if(position.next?.parentNode===position.parent)position.parent.insertBefore(element,position.next);
   else position.parent.append(element);
  });
  original.clear();
  document.documentElement.classList.remove('sv-review-open');
  if(backgroundApp)backgroundApp.inert=wasAppInert;
  if(dock)dock.inert=wasDockInert;
  room.hidden=true;
  window.dispatchEvent(new Event('seyveo:review-closed'));
  update();
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});
 }
 window.addEventListener('seyveo:open-card-review',enter);
 room.querySelector('#svReviewBack').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();leave()});
 window.addEventListener('keydown',event=>{if(open&&event.key==='Escape')leave()});
 window.addEventListener('hashchange',()=>{if(open&&location.hash&&location.hash!=='#home')leave()});
 let updateFrame=0;
 function queueUpdate(){
  if(document.hidden||updateFrame)return;
  updateFrame=requestAnimationFrame(()=>{updateFrame=0;update()});
 }
 const observer=new MutationObserver(queueUpdate);
 for(const element of sources())observer.observe(element,{childList:true,subtree:false,attributes:true,attributeFilter:['hidden','class']});
 observer.observe(home,{childList:true,subtree:false});
 ['seyveo:tasks-changed','seyveo:calendar-changed','seyveo:card-visibility-changed','seyveo:home-recommendation-changed'].forEach(name=>window.addEventListener(name,queueUpdate));
 // A script loaded after the first review-count event can read current state.
 window.SEYVEO_REVIEW_CARDS=Object.freeze({count});
 // Fallback for legacy producers that have no change event.
 setInterval(queueUpdate,3000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueUpdate();});
 update();
})();
