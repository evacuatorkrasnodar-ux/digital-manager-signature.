/* SEYVEO Browser · reuse the original dock, as Music does. */
(()=>{'use strict';
function init(){
 const dock=document.querySelector('footer.dock');
 const outer=['navHome','navTasks','navPicture','navManage'].map(id=>document.getElementById(id));
 if(!dock||outer.some(x=>!x)||window.SEYVEO_BROWSER_DOCK)return;
 // Same 24-unit vector language as Home/Music. Identical optical
 // centering, rounded joins and light strokes; no browser-specific emoji/art.
 const icons={
 back:'<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
 forward:'<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
 bookmarks:'<path d="M6 4h12v16l-6-4-6 4z"/>',
 home:'<path d="M3.5 10.5 12 3.5l8.5 7V20h-6.5v-6h-4v6H3.5z"/>',
 tabs:'<rect x="7" y="7" width="13" height="13" rx="2"/><path d="M16 4H6a2 2 0 0 0-2 2v10"/>',
 menu:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
 reload:'<path d="M20 10.5a8 8 0 1 0-2.35 6"/><path d="M20 4v6.5h-6.5"/>'
 };
 let active=false;
 const extra=['tabs','menu'].map(action=>{const b=document.createElement('button');b.type='button';b.className='nav-item sv-browser-extra';return b});
 let saved=[];
 const matte=document.createElement('div');matte.className='sv-browser-matte';matte.setAttribute('aria-hidden','true');

 function setButton(b,action,label){
  b.innerHTML='<svg class="seyveo-browser-dock-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+icons[action]+'</svg><span>'+label+'</span>';
  b.dataset.svBrowserAction=action;
  b.removeAttribute('aria-current');b.classList.remove('active','sv-nav-feedback');
  b.setAttribute('aria-label',label);b.title=label;
 }
 function draw(){
  if(!active)return;
  setButton(outer[0],'back','Назад');
  setButton(outer[1],'forward','Вперёд');
  setButton(outer[2],'bookmarks','Закладки');
  setButton(extra[0],'tabs','Вкладки');
  setButton(extra[1],'menu','Меню');
  outer[3].dataset.svBrowserAction='search';
  outer[3].setAttribute('aria-label','Поиск или адрес сайта');
  outer[3].title='Поиск или адрес сайта';
  const s=window.SEYVEO_BROWSER?.state?.();
  outer[0].setAttribute('aria-disabled',String(!s?.canBack));
  outer[1].setAttribute('aria-disabled',String(!s?.canForward));
  outer[3].removeAttribute('aria-disabled');
  dock.setAttribute('aria-label','SEYVEO Browser · назад, вперёд, Главная SEYVEO, вкладки, меню и поиск');
 }
 function syncHeight(){document.body.style.setProperty('--seyveo-browser-dock-height',Math.ceil(dock.getBoundingClientRect().height)+'px')}
 function enter(){
  syncHeight();
  if(active){draw();return}
  saved=outer.map(b=>({html:b.innerHTML,label:b.getAttribute('aria-label'),title:b.getAttribute('title')}));
  active=true;dock.classList.add('seyveo-browser-dock');outer[3].before(...extra);dock.prepend(matte);draw();
 }
 function leave(){
  if(!active)return;
  active=false;dock.classList.remove('seyveo-browser-dock');document.body.style.removeProperty('--seyveo-browser-dock-height');
  extra.forEach(b=>b.remove());matte.remove();
  outer.forEach((b,i)=>{const a=saved[i];if(a){b.innerHTML=a.html;for(const [k,v] of [['aria-label',a.label],['title',a.title]]){if(v===null)b.removeAttribute(k);else b.setAttribute(k,v)}}});
  for(const b of outer){delete b.dataset.svBrowserAction;delete b.dataset.svFixedAction;b.removeAttribute('aria-disabled')}
  document.dispatchEvent(new Event('seyveo:browser-dock-exit'));
  window.SEYVEO_MAGNETIC_INK?.refresh?.();
 }
 function refresh(){if(window.SEYVEO_BROWSER?.state?.().open)enter();else leave()}
 // Capture actions at the actual dock, so standard route navigation doesn't fire.
 dock.addEventListener('click',event=>{
  if(!active)return;
  // The unchanged central sphere enters the original Feather Chat. No
  // duplicate Sayvi button or competing browser-specific conversation.
  const sayvi=event.target.closest?.('#assistantButton');
  if(sayvi&&dock.contains(sayvi)){
   event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
   // Pointer-up after a long press synthesizes a click on some iPhones:
   // let the single speech handler finish without opening a second chat.
   if(window.SEYVEO_DOCK_VOICE_CLICK_SUPPRESSED?.())return;
   window.SEYVEO_BROWSER?.askSayvi?.();
   return;
  }
  const b=event.target.closest?.('button[data-sv-browser-action]');
  if(!b||![...outer,...extra].includes(b))return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
  const action=b.dataset.svBrowserAction;
  if((action==='back'||action==='forward'||action==='reload')&&b.getAttribute('aria-disabled')==='true')return;
  window.SEYVEO_BROWSER?.[action==='menu'?'bookmarks':action]?.();
 },true);
 window.addEventListener('resize',()=>{if(active)syncHeight()});
 document.addEventListener('seyveo:browser-open',refresh);
 document.addEventListener('seyveo:browser-close',refresh);
 document.addEventListener('seyveo:browser-state',()=>{if(active)draw()});
 window.SEYVEO_BROWSER_DOCK=Object.freeze({refresh,isActive:()=>active});
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();