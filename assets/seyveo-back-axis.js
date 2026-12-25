/* One mobile page-Back axis. Retain the original controls, hit targets and
   local layouts; only their painted position is adapted to the viewport.
   Full-size desktop panels and secondary in-panel arrows are independent. */
(()=>{
 'use strict';
 const mobile=matchMedia('(max-width:699px) and (orientation:portrait)');
 const selector=[
  '#lifePage #lifeBack','#manageThemeScreen #manageThemeBack',
  // Mail's three-cell titlebar owns its own complete alignment. Moving only Back breaks the axis.
  '#sayviSurfacePage:not([data-sv-subject="mail"][data-sv-mail-mode="overview"]) #sayviSurfaceBack','#picturePage #pictureBackToBusiness',
  '#sayviAnswerPage #sayviAnswerBack','#sayviVideoPage #sayviVideoBack',
  '#sayviMusicPage:not([data-music-view="player"]) > .sv-music-head #sayviMusicMinimize',
  // The song player now owns the common Music header axis (music-headers.css).
  '#svTaskPlaceViewer .sv-place-map-header .sv-place-map-close',
  '#calendarSpaceDialog[data-space="care"] > button.sv-nav-arrow'
 ].join(',');
 const original=new Map();
 const point=document.createElement('span');
 point.setAttribute('aria-hidden','true');
 point.style.cssText='position:fixed;top:calc(env(safe-area-inset-top,0px) + var(--sv-page-nav-top-gap,8px));left:max(var(--sv-chrome-side,16px),env(safe-area-inset-left,0px));width:0;height:0;visibility:hidden;pointer-events:none';
 document.body.append(point);
 // Management already uses a viewport-positioned header; it can share the
 // axis directly rather than compensating after its own header settles.
 const style=document.createElement('style');
 style.textContent='@media(max-width:699px) and (orientation:portrait){html:root[data-theme][data-theme] body #managePage #manageBack#manageBack:not([hidden]){position:fixed!important;top:calc(env(safe-area-inset-top,0px) + var(--sv-page-nav-top-gap,8px))!important;left:max(var(--sv-chrome-side,16px),env(safe-area-inset-left,0px))!important;right:auto!important;bottom:auto!important;transform:none!important;translate:none!important;margin:0!important;transition:none!important}}';
 style.textContent+=`
 @media(max-width:699px) and (orientation:portrait){
  @layer city2030{
   html.s30-home:is([data-s30-scene=day],[data-s30-scene=night]) body > .s30-weather-back{display:grid!important}
  }
  html.s30-home:is([data-s30-scene=day],[data-s30-scene=night]) body > .s30-weather-back{
   position:fixed;top:calc(env(safe-area-inset-top,0px) + var(--sv-page-nav-top-gap,8px));left:max(var(--sv-chrome-side,16px),env(safe-area-inset-left,0px));
   display:grid!important;place-items:center;box-sizing:border-box;width:44px;height:44px;padding:0;
   color:var(--leaf30,#075841);background:none;border:0;border-radius:4px;
   cursor:pointer;touch-action:manipulation;z-index:91;
  }
  html.s30-home:is([data-s30-scene=day],[data-s30-scene=night]) body > .s30-weather-back > svg{
   width:24px;height:24px;
  }
  html.s30-home body > .s30-weather-back:focus-visible{outline:2px solid currentColor;outline-offset:2px}
 }
 @media(max-width:699px) and (orientation:portrait) and (forced-colors:none){
  html.s30-home body > .s30-weather-back > svg{
   stroke:url("#sv-dock-glass-ink") currentColor;
   filter:drop-shadow(0 -.65px .15px var(--sv-dock-glyph-reflection,#fffc))
    drop-shadow(0 1.2px .65px var(--sv-dock-glyph-shadow,#07382b3d));
  }
 }`;
 document.head.append(style);
 let weatherButton=null,weatherSlot=null;
 function placeWeatherBack(){
  if(!weatherButton){
   weatherButton=document.querySelector('#stage .s30-weather-back');
   if(weatherButton){weatherSlot=document.createComment('weather-back');weatherButton.before(weatherSlot);}
  }
  if(!weatherButton||!weatherSlot?.isConnected)return;
  // The hero grid has animated geometry. Keep its narrow-screen Back
  // outside that grid, but return the same button on wider canvases.
  if(mobile.matches){if(weatherButton.parentElement!==document.body)document.body.append(weatherButton);}
  else if(weatherButton.previousSibling!==weatherSlot)weatherSlot.after(weatherButton);
 }
 let frame=0;
 const measured=new Set();
 const sizes=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;
 const shown=typeof IntersectionObserver==='function'?new IntersectionObserver(queue):null;
 function restore(button,saved){
  for(const name of ['translate','transition-property']){
   const base=saved[name];
   if(base[0])button.style.setProperty(name,base[0],base[1]);
   else button.style.removeProperty(name);
  }
 }
 function update(){
  frame=0;
  placeWeatherBack();
  for(const [button,saved] of original)restore(button,saved);
  original.clear();
  for(const button of measured)if(!button.isConnected||!mobile.matches){sizes?.unobserve(button);shown?.unobserve(button);measured.delete(button);}
  if(!mobile.matches)return;
  const target=point.getBoundingClientRect();
  const work=document.querySelector('#svWorkShell > seyveo-work-head');
  const buttons=[...document.querySelectorAll(selector),work?.shadowRoot?.querySelector('button.back')].filter(Boolean);
  const moves=[];
  for(const button of buttons){
   if(!measured.has(button)){sizes?.observe(button);shown?.observe(button);measured.add(button);}
   if(!button.getClientRects().length||getComputedStyle(button).visibility!=='visible')continue;
   const box=button.getBoundingClientRect();
   if(box.width<20||box.height<20)continue;
   const dx=target.x+22-box.x-box.width/2,dy=target.y+22-box.y-box.height/2;
   if(Math.abs(dx)<.3&&Math.abs(dy)<.3)continue;
   const base=getComputedStyle(button).translate;
   const [x,y]=base==='none'?[0,0]:base.split(' ').map(value=>parseFloat(value)||0);
   moves.push([button,dx+x,dy+(y||0)]);
  }
  for(const [button,x,y] of moves){
   const saved={};
   for(const name of ['translate','transition-property'])
    saved[name]=[button.style.getPropertyValue(name),button.style.getPropertyPriority(name)];
   original.set(button,saved);
   button.style.setProperty('transition-property','none','important');
   button.style.setProperty('translate',x.toFixed(2)+'px '+y.toFixed(2)+'px','important');
  }
 }
 function queue(){if(!frame)frame=requestAnimationFrame(update);}
 mobile.addEventListener('change',queue);
 for(const name of ['resize','orientationchange'])window.addEventListener(name,queue,{passive:true});
 let settle=0;
 function route(){
  queue();if(!mobile.matches)return;
  requestAnimationFrame(queue);clearTimeout(settle);settle=setTimeout(queue,120);
 }
 for(const name of ['hashchange','popstate','pageshow','seyveo:route-changed','seyveo:home-forecast-shown','seyveo:music-view'])window.addEventListener(name,route,{passive:true});
 // Weather and the Home mini-player can reveal their Back control after
 // the page's appearance phase, without changing the URL.
 document.addEventListener('transitionend',event=>{
  if(event.target instanceof Element&&event.target.matches('#homePage,#stage,#managePage,#manageThemeScreen,#lifePage,seyveo-work-head'))queue();
 },true);
 const surfaces=new MutationObserver(records=>{
  if(records.some(record=>record.type==='childList'?
    [...record.addedNodes].some(node=>node.nodeType===1&&(node.matches('dialog,seyveo-work-head,.s30-weather-back')||node.matches(selector))):
    record.target.matches('html,body,dialog,main,seyveo-work-head,#homePage,#lifePage,#manageThemeScreen,#sayviSurfacePage,#sayviMusicPage')))queue();
 });
 surfaces.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden','open','data-s30-scene','data-music-view','data-sv-subject','data-sv-mail-mode','data-agenda']});
 document.fonts?.ready.then(queue);
 queue();
})();
