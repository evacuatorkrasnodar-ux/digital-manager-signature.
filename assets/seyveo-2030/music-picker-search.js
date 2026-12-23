/* The existing dock magnifier becomes contextual only during song selection.
   Native query and selection handlers remain responsible for their drafts. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),collection=d.getElementById('sayviMusicCollection');
 if(!page||!collection)return;
 const selector='#svVinylNav [data-vkey="search"],.s30-nav .s30-nav-search';
 const controls=new Map(),attrs=['aria-label','aria-controls','aria-expanded'];
 let active=null,origin=null;
 function findField(){
  if(!collection.hidden&&collection.dataset.vq==='picker'&&collection.getClientRects().length){
   return collection.querySelector('.sv-queue-picker-panel .sv-queue-picker-field');
  }
  if(!page.hidden&&page.dataset.musicView==='library'&&page.classList.contains('sv-pl-picker-open')&&page.getClientRects().length){
   return page.querySelector('#svMusicLibraryTracks .sv-queue-picker-field');
  }
  return null;
 }
 function restoreControls(){
  for(const [button,old] of controls)for(const attr of attrs){
   if(old[attr]===null)button.removeAttribute(attr);else button.setAttribute(attr,old[attr]);
  }
  controls.clear();
 }
 function paintControls(){
  if(!active)return;
  for(const button of d.querySelectorAll(selector)){
   if(!controls.has(button))controls.set(button,Object.fromEntries(attrs.map(attr=>[attr,button.getAttribute(attr)])));
   const values={'aria-label':'Поиск в медиатеке','aria-controls':active.id,'aria-expanded':String(!active.hidden)};
   for(const attr of attrs)if(button.getAttribute(attr)!==values[attr])button.setAttribute(attr,values[attr]);
  }
 }
 function closeSearch({clear=true,focus=false}={}){
  if(!active)return;
  const input=active.querySelector('input[type="search"]');
  if(clear&&input?.value){input.value='';input.dispatchEvent(new Event('input',{bubbles:true}))}
  active.hidden=true;active.removeAttribute('data-picker-search-open');
  if(input===d.activeElement)input.blur();
  paintControls();
  if(focus)origin?.focus({preventScroll:true});
 }
 function sync(){
  const field=findField();
  if(field!==active){
   if(active){closeSearch({clear:false});active.removeAttribute('id')}
   restoreControls();origin=null;active=field;
   if(active){
    active.id='svMusicPickerSearchField';active.hidden=true;
    active.removeAttribute('data-picker-search-open');
   }
  }
  paintControls();
 }
 function toggle(button){
  sync();if(!active)return false;
  origin=button;
  if(!active.hidden){closeSearch({focus:true});return true}
  active.hidden=false;active.setAttribute('data-picker-search-open','');paintControls();
  active.querySelector('input[type="search"]')?.focus({preventScroll:true});
  return true;
 }
 // Capture only known dock magnifiers. Everything else still opens the
 // original smart search, including ordinary Music and Home routes.
 d.addEventListener('click',event=>{
  const button=event.target?.closest?.(selector);
  if(!button||!toggle(button))return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 d.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!active||active.hidden||!active.contains(event.target))return;
  event.preventDefault();event.stopImmediatePropagation();closeSearch({focus:true});
 },true);
 new MutationObserver(sync).observe(collection,{childList:true,attributes:true,attributeFilter:['hidden','data-vq','data-collection-mode']});
 const library=d.getElementById('svMusicLibraryTracks');
 if(library)new MutationObserver(sync).observe(library,{childList:true});
 new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:['class','hidden','data-music-view']});
 for(const type of ['seyveo:music-view','visibilitychange'])d.addEventListener(type,sync);
 window.addEventListener('hashchange',sync);window.addEventListener('pageshow',sync);
 sync();
})();
