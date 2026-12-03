/* Move one inset highlight across the real dock. Do not alter navigation. */
(()=>{'use strict';
function init(){
 const dock=document.querySelector('footer.dock.sv-shared-dock');
 if(!dock||window.SEYVEO_DOCK_ACTIVE_GLASS)return;
 const tabs=[
  {id:'navHome',accent:'home'},
  {id:'navTasks',accent:'tasks'},
  {id:'navPicture',accent:'world'},
  {id:'assistantButton',accent:'sayvi'}
 ].map(tab=>({...tab,element:document.getElementById(tab.id)}));
 const indicator=document.createElement('span');
 indicator.className='sv-dock-active-indicator';
 indicator.setAttribute('aria-hidden','true');
 dock.appendChild(indicator);
 let queued=false;
 const standard=()=>!dock.matches('.seyveo-music-dock,.seyveo-browser-dock,.sv-music-navigation-only');
 function normal(){
  // One circular inset across standard, Music and Browser dock modes.
  // Health owns an independent two-tab dock; conversation owns its composer.
  return ['light','dark'].includes(document.documentElement.dataset.theme)&&
   !document.documentElement.classList.contains('seyveo-conversation')&&
   dock.closest('dialog')?.dataset.space!=='health';
 }
 function selected(){
  return tabs.slice(0,3).find(tab=>tab.element?.classList.contains('active')&&!tab.element.hidden);
 }
 function draw(tab){
  if(!tab?.element)return false;
  const r=tab.element.getBoundingClientRect(),outer=dock.getBoundingClientRect();
  if(r.width<20||r.height<20||outer.width<100)return false;
  // The inset must be a true circle, not a wide oval when tracks resize.
  // Size from the dock height and available track, then center on the icon.
  const diameter=Math.max(40,Math.min(52,r.width-8,outer.height-8));
  const x=r.left-outer.left+(r.width-diameter)/2;
  const size=diameter.toFixed(2)+'px',left=x.toFixed(2)+'px';
  if(indicator.style.getPropertyValue('--sv-indicator-size')!==size)indicator.style.setProperty('--sv-indicator-size',size);
  if(indicator.style.getPropertyValue('--sv-indicator-x')!==left)indicator.style.setProperty('--sv-indicator-x',left);
  if(indicator.dataset.accent!==tab.accent)indicator.dataset.accent=tab.accent;
  return true;
 }
 function refresh(){
  queued=false;
  // The standard dock owns its static inset in CSS. No moving highlight,
  // measurement, pointer bookkeeping or release timer is needed there.
  if(!normal()||standard()){
   for(const name of ['sv-dock-selection-ready','sv-dock-indicator-pressing'])if(dock.classList.contains(name))dock.classList.remove(name);
   return;
  }
  dock.classList.toggle('sv-dock-selection-ready',draw(selected()));
 }
 function schedule(){
  if(queued)return;
  queued=true;
  requestAnimationFrame(refresh);
 }
 const changes=new MutationObserver(schedule);
 for(const tab of tabs)if(tab.element)changes.observe(tab.element,{
  attributes:true,attributeFilter:['class','hidden']
 });
 changes.observe(dock,{attributes:true,attributeFilter:['class']});
 if('ResizeObserver'in window){
  const resize=new ResizeObserver(()=>{if(!standard())schedule()});
  resize.observe(dock);
  tabs.forEach(tab=>{if(tab.element)resize.observe(tab.element)});
 }
 window.addEventListener('resize',schedule,{passive:true});
 window.addEventListener('hashchange',schedule);
 window.addEventListener('seyveo:route-changed',schedule);
 document.addEventListener('seyveo:browser-dock-exit',schedule);
 document.addEventListener('seyveo:music-dock-exit',schedule);
 window.SEYVEO_DOCK_ACTIVE_GLASS=Object.freeze({refresh:schedule});
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
else init();
})();
