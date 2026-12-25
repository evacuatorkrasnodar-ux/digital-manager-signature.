/* SEYVEO Signature R162: one shared WebGL engine, presentation-only canvases. No legacy visual fallback. */
(()=>{'use strict';
if(window.SEYVEO_SIGNATURE)return;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let voicePhase='',voiceUntil=0;
function presence(p){if(['listening','thinking','speaking'].includes(p)){voicePhase=p;voiceUntil=performance.now()+72000;}else if(['end','stop','listening-end'].includes(p)){voicePhase='';voiceUntil=0;}else if(p==='ack'||p==='text')pulse();wake();}

const noop=()=>{};
const ownScript=document.currentScript;
const engineURL=new URL('../seyveo-3d-test.html?embed=signature&v=20261225-dock-contour-v12',ownScript.src).href;
const SEYVEO_POLISH_MODE=false; // Home uses normal breathing, turns and audio reactions.
const surfaceCap=matchMedia('(pointer:coarse)').matches?1024:1440;
function surfaceDensity(w,h,dpr){return Math.min(Math.max(1,dpr||1),surfaceCap/Math.max(1,w,h));}
const isEmbeddedChat=window.parent!==window&&new URLSearchParams(location.search).get('embed')==='player';
function qualityContext(c){return c.getContext('2d',{alpha:true});}
const mountedCanvasCache=new WeakMap();
function mount(parent,kind){
 if(!parent)return null;
 let c=mountedCanvasCache.get(parent);
 if(c?.parentNode===parent&&c.hasAttribute('data-seyveo-signature'))return c;
 c=Array.from(parent.children).find(n=>n.matches?.('canvas[data-seyveo-signature]'));
 if(!c){c=parent.ownerDocument.createElement('canvas');c.width=c.height=64;c.dataset.seyveoSignature=kind;c.setAttribute('aria-hidden','true');parent.append(c);}
 mountedCanvasCache.set(parent,c);
 return c;
}
if(isEmbeddedChat){
 let childCanvas=null,connected=false,childTimer=0,childPhase='';
 function parentEngine(){try{return parent.location.origin===location.origin?parent.SEYVEO_SIGNATURE:null}catch{return null}}
 function connect(){
  clearTimeout(childTimer);childTimer=0;
  childCanvas=mount(document.getElementById('sayviTopActions'),'chat');
  const p=parentEngine();
  if(p?.attachChat&&childCanvas){connected=p.attachChat(childCanvas)!==false;if(connected&&childPhase)p.chatPresence(childCanvas,childPhase);}
  if(!connected&&!document.hidden)childTimer=setTimeout(connect,250);
 }
 function relay(p){childPhase=['listening','thinking','speaking'].includes(p)?p:'';if(connected)parentEngine()?.chatPresence?.(childCanvas,p);}
 function detach(){clearTimeout(childTimer);childTimer=0;parentEngine()?.detachChat?.(childCanvas);connected=false;}
 // This branch must never construct its own WebGL iframe.
 window.SEYVEO_SIGNATURE=Object.freeze({presence:relay,pulse:()=>relay('ack'),wake:connect,mount,paint:()=>false,paintLab:()=>true,hdrPaint:noop,qualityContext,getGraphicsInfo:()=>({mode:'r162-embedded-chat',scenes:0,connected})});
 document.documentElement.dataset.signatureEngine='r162-embedded-chat';
 document.addEventListener('seyveo:assistant-presence',e=>relay(e.detail?.phase));
 window.addEventListener('pagehide',detach);window.addEventListener('pageshow',connect);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)detach();else connect();});
 connect();return;
}
document.addEventListener('seyveo:assistant-presence',e=>presence(e.detail?.phase));
 // R145: opt-in, same-origin live test link. Only normalized levels and
 // existing presence states leave this tab; never audio, transcripts or text.
 // No extra analyser or AudioContext, and no timer until a lab subscribes.
 (()=>{if(typeof BroadcastChannel!=='function')return;
  let channel;try{channel=new BroadcastChannel('seyveo-signature-live-v1')}catch{return}
  const subscribers=new Map(),sampleBands=new Float32Array(8);
  let timer=0,serial=0;
  const sourceId=globalThis.crypto?.randomUUID?.()||String(Math.random());
  function scheduleSend(delay){clearTimeout(timer);timer=setTimeout(send,delay)}
  function send(){
   const now=performance.now();
   for(const [id,until] of subscribers)if(now>until)subscribers.delete(id);
   if(!subscribers.size){clearTimeout(timer);timer=0;return;}
   const audio=document.getElementById('sayviMusicAudio');
   let musicState;try{musicState=window.SEYVEO_MUSIC?.state?.()}catch{}
   const playing=!!(musicState?.playing||(audio&&!audio.paused&&!audio.ended&&!audio.error));
   const phase=voiceUntil>now&&['listening','thinking','speaking'].includes(voicePhase)?voicePhase:'';
   let spectrum=false,energy=0,peak=0;
   if(playing){try{
    sampleBands.fill(0);
    spectrum=!!window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(sampleBands);
    if(spectrum){
     const values=Array.from(sampleBands,v=>Number.isFinite(v)?clamp(v,0,1):0);
     energy=clamp(Math.sqrt(values.reduce((sum,v)=>sum+v*v,0)/values.length),0,1);
     peak=values[0];
    }
   }catch{}}
   const state=phase||(playing?'music':'idle');
   const voice=phase==='speaking'?.82:phase==='listening'?.72:phase==='thinking'?.56:0;
   const packet={type:'sample',sourceId,serial:++serial,state,voice,music:state==='music'?energy:0,peak:state==='music'?peak:0,playing,spectrum};
   for(const id of subscribers.keys())channel.postMessage({...packet,to:id});
   scheduleSend(state==='idle'?1000:100);
  }
  channel.onmessage=e=>{
   const m=e.data;if(!m||typeof m.id!=='string'||m.id.length>120)return;
   if(m.type==='hello'){subscribers.set(m.id,performance.now()+12000);if(!timer)send();}
   else if(m.type==='bye'){subscribers.delete(m.id);if(!subscribers.size&&timer){clearTimeout(timer);timer=0;}}
  };
  document.addEventListener('seyveo:assistant-presence',()=>{if(subscribers.size)send()});
  document.addEventListener('seyveo:music-state',()=>{if(subscribers.size)send()});
  window.addEventListener('pagehide',()=>{if(timer)clearTimeout(timer);timer=0;subscribers.clear()});
 })();
let frame=null,ready=false,first=false,failed=false,retries=0,loadTimer=0,timer=0,queued=0,engineSize=0;
let snapshot=null,spareSnapshot=null,largeSnapshot=null,largeSerial=0,targets=[],lastInfo=null,lastSample=0,chatCanvas=null,chatPhase='',chatUntil=0;
let carePresentation=false,closedCareFrame=null,stillWatchPresentation=false;
let garageHoldUntil=0,desktopLabLast=false;
function garageHoldDeadline(now,active,previous){return active?now+1200:previous;}
let lastState='',suspended=false,largestPixels=0,paintSerial=0,pulseUntil=0,lastPulse=0;
const painted=new WeakMap(),bands=new Float32Array(8);
const setMode=m=>{document.documentElement.dataset.signatureEngine=m;};
const api=()=>{try{return frame?.contentWindow?.SEYVEO_SIGNATURE_ENGINE||null}catch{return null}};
function attachChat(c){
 try{if(!c||c.ownerDocument.defaultView.parent!==window||c.ownerDocument.defaultView.location.origin!==location.origin)return false;}catch{return false;}
 if(chatCanvas!==c){chatCanvas=c;chatPhase='';chatUntil=0;}
 wake();return true;
}
function detachChat(c){if(c!==chatCanvas)return;chatCanvas=null;chatPhase='';chatUntil=0;wake();}
function chatPresence(c,p){if(c!==chatCanvas)return;
 if(['listening','thinking','speaking'].includes(p)){chatPhase=p;chatUntil=performance.now()+72000;}else if(['end','stop','listening-end'].includes(p)){chatPhase='';chatUntil=0;}else if(p==='ack'||p==='text')pulse();
 wake();
}
function visibleRect(el){
 if(!el?.isConnected||!el.getClientRects().length)return false;
 const w=el.ownerDocument.defaultView,b=el.getBoundingClientRect();
 if(b.width<2||b.height<2||b.bottom<=0||b.right<=0||b.top>=w.innerHeight||b.left>=w.innerWidth)return false;
 for(let n=el;n;){if(n.hidden)return false;const c=w.getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden'||(Number(c.opacity)===0&&!(n===el&&el.tagName==='CANVAS'&&(!el.hasAttribute('data-signature-painted')||el.dataset.seyveoSignature==='dock-live'))))return false;const root=n.getRootNode();n=n.parentElement||(root.host||null);}
 return b;
}
function getLab(){const d=document.getElementById('svSoundLabDialog');return d?.querySelector('#svSoundLabFrame')?.shadowRoot||null;}
function mountAll(){
 // The flight uses a frozen presentation; the live canvas keeps its layout.
 mount(document.getElementById('orb'),'home');
 mount(document.querySelector('#sayviMusicStage .sv-now-fallback'),'player');
 mount(document.querySelector('#svMusicHome .sv-music-scene'),'music-home');
 if(!parkedDockMini)mount(document.getElementById('assistantButton'),'dock');
 mount(document.getElementById('sayviTopActions'),'chat');
 const root=getLab();if(root){
  if(!root.querySelector('style[data-signature-r162]')){
   const style=document.createElement('style');style.dataset.signatureR162='';
   style.textContent='.sv-live-orb[data-signature-mounted]{position:relative!important;background:transparent!important;box-shadow:none!important;border:0!important;filter:none!important}.sv-live-orb[data-signature-mounted]::before,.sv-live-orb[data-signature-mounted]::after{content:none!important;display:none!important}.sv-live-orb>canvas[data-seyveo-signature]{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;pointer-events:none!important;object-fit:contain!important} :host canvas#orb{transition:none!important}:host .sv-live-orb>canvas[data-seyveo-signature]{transition:opacity .55s ease!important}:host canvas#orb:not([data-signature-painted]),:host .sv-live-orb>canvas[data-seyveo-signature]:not([data-signature-painted]){opacity:0!important}@media(prefers-reduced-motion:reduce){:host canvas#orb,:host .sv-live-orb>canvas[data-seyveo-signature]{transition:none!important}}';
   root.append(style);
  }
  for(const el of root.querySelectorAll('.sv-live-orb')){el.dataset.signatureMounted='1';mount(el,'lab-mini');}
 }
}

// The existing dock buttons remain the only controls. Mount a small 2D
// presentation canvas only on an actually visible Sayvi slot, fed by the
// single shared 3D engine. The original porcelain stays as a fallback.
const LIVE_DOCK_SELECTORS=['#svVinylNav [data-vkey=sayvi]','.vin-studio-dock .vin-studio-sayvi','#svCalSayvi','#svNotebookDockSayvi','#svAgendaFlatDock [data-agenda-dock-action=sayvi]','#svNewTaskVoice','#notePaperSayvi','.s30-nav>.s30-mini','#svMailSignatureDock [data-mail-dock=sayvi]'];
// The browser landing-page sphere is content, not a navigation icon.
const BROWSER_HERO_SELECTOR='#seyveoBrowser .browser-sayvi-avatar';
function mountVisibleDockTargets(){
 for(const button of document.querySelectorAll([...LIVE_DOCK_SELECTORS,BROWSER_HERO_SELECTOR].join(','))){
  const rect=visibleRect(button);if(!rect)continue;
  const existing=button.querySelector(':scope > canvas[data-seyveo-signature]');
  if(existing&&existing.dataset.seyveoSignature!=='dock-live')continue;
  button.dataset.svLiveDock='1';
  if(button.matches(BROWSER_HERO_SELECTOR)){
   const image=button.querySelector('.sv-sayvi-symbol'),b=image?.getBoundingClientRect();
   const measured=b&&b.width>=2&&b.height>=2?Math.min(b.width,b.height):Math.min(rect.width,rect.height);
   const side=Math.max(2,Math.min(measured,rect.width,rect.height));
   const value=side.toFixed(2)+'px';
   if(button.style.getPropertyValue('--sv-live-dock-side')!==value)button.style.setProperty('--sv-live-dock-side',value);
  }else{
   // Every navigation face uses the same CSS optical envelope, not the
   // route-specific button or image bounds (54px in the Music dock).
   if(!button.querySelector(':scope > .sv-mini-dock-porcelain')){
    const fallback=button.ownerDocument.createElement('span');
    fallback.className='sv-mini-dock-porcelain';fallback.setAttribute('aria-hidden','true');
    button.append(fallback);
   }
   button.dataset.svMiniDock='1';
   if(button.style.getPropertyValue('--sv-live-dock-side'))button.style.removeProperty('--sv-live-dock-side');
  }
  if(!existing)mount(button,'dock-live');
 }
}
function reconcileLiveDocks(active){
 const visible=new Set(active.filter(t=>t.c.dataset.seyveoSignature==='dock-live').map(t=>t.c.parentElement));
 for(const b of document.querySelectorAll('[data-sv-live-dock-ready]'))if(!visible.has(b))b.removeAttribute('data-sv-live-dock-ready');
}

/* Home continuity: the old navigation choreography, not the old artwork.
   Move the existing Home canvas as a single frozen, full-resolution layer. */
let homeMode=null,homeRect=null,dockRect=null,homeFlight=null,homeStyle=null,dockMotion=null,dockOwner=null,dockPresentation=null,parkedDockMini=null;
let homeWasPlain=false,awayRoute=false,pendingFlight=null,revealTimer=0;
const porcelainURL=new URL('seyveo-2030/sayvi-porcelain.webp?v=balanced-light-v6',ownScript.src).href;
const porcelainFrame=new Image();porcelainFrame.src=porcelainURL;
const dockMatteURL=new URL('seyveo-2030/sayvi-dock-matte.png?v=20261225-contour-v3',ownScript.src).href;
const dockGlossyURL=new URL('seyveo-2030/sayvi-dock-glossy.png?v=20261225-contour-v3',ownScript.src).href;
const dockFallbackURL=()=>document.documentElement.dataset.svDockMaterial==='matte'?dockMatteURL:dockGlossyURL;
function syncDockSceneMaterial(){
 const root=document.documentElement;
 const dark=root.dataset.theme==='dark'||root.matches('.s30-home[data-s30-scene=night]');
 const edge=getComputedStyle(root).getPropertyValue('--sv-route-edge').trim();
 const hex=edge.match(/^#([0-9a-f]{6})$/i),rgb=edge.match(/^rgba?\(\s*(\d+)\s*[, ]\s*(\d+)\s*[, ]\s*(\d+)/i);
 const channels=hex?[0,2,4].map(i=>parseInt(hex[1].slice(i,i+2),16)):rgb?rgb.slice(1,4).map(Number):null;
 // A warm pearl route has a slightly warmer red component. A mint,
 // white or dark canvas keeps the original glossy white ceramic.
 const warm=!!channels&&channels[0]>channels[1]+1&&channels[0]>channels[2]+1&&channels[1]>200;
 const material=dark?'dark':warm?'matte':'glossy';
 if(root.dataset.svDockMaterial!==material)root.dataset.svDockMaterial=material;
 return material;
}
// Physically remove the miniature from the document while Home owns the model.
// This cannot be undone by an opacity transition or a legacy dock style.
function parkDockMini(mini){if(!mini)return;parkedDockMini=mini;mini.remove();}
function restoreDockMini(button){if(!parkedDockMini)return;const mini=parkedDockMini;parkedDockMini=null;button.append(mini);}
const homeRoot=document.documentElement;
function installHomeContinuity(){
 if(homeStyle)return;
 homeStyle=document.createElement('style');homeStyle.id='sv-r162-home-continuity';
 homeStyle.textContent=`
/* Floor under the Home hero. Centre = 50% + half the canvas / 1.105.
   Leave the existing visibility rules in control during dock transitions. */
html:root[data-theme="light"][data-theme].sv-r162-home-active:not(.sv-home-care-active) body #homePage #orb#orb::after{
 top:86.8%!important;width:99%!important;height:16%!important;
 transform:translate(-50%,-50%)!important;border-radius:0!important;
 background:
 radial-gradient(ellipse 16% 12% at 50% 50%,rgba(5,27,27,.70),rgba(8,33,33,.28) 32%,rgba(12,40,39,.06) 70%,transparent 100%),
 radial-gradient(ellipse 28% 27% at 50% 51%,rgba(14,47,45,.48),rgba(24,60,57,.22) 46%,rgba(24,60,57,.04) 82%,transparent 100%),
 radial-gradient(ellipse 48% 49% at 51% 51%,rgba(37,76,73,.39),rgba(54,99,94,.24) 46%,rgba(70,113,108,.07) 77%,transparent 100%)!important;
}
html:root[data-theme="light"][data-theme].sv-r162-home-active.sv-music-ambient:not(.sv-home-care-active) body #homePage #orb#orb::after{
 top:83.85%!important;width:91%!important;height:14.7%!important;
}

html:root[data-theme][data-theme] body footer.dock.sv-shared-dock[data-r162-home-dock]:not(.seyveo-browser-dock):not(.seyveo-music-dock):not(.sv-music-navigation-only)::before{
 max-width:calc(var(--sv-feng-capsule,var(--sv-r162-dock-full,248px)) * var(--sv-r162-dock-ratio,1))!important;
 animation:none!important;transition:none!important;
}
html:root[data-theme][data-theme].sv-r162-home-active body footer.dock.sv-shared-dock[data-r162-home-dock]:not(.seyveo-browser-dock):not(.seyveo-music-dock):not(.sv-music-navigation-only)>#assistantButton#assistantButton{
 opacity:0!important;pointer-events:none!important;
}
html:root[data-theme][data-theme].sv-r162-home-docked:not(.sv-global-search-open):not(.seyveo-conversation) body footer.dock.sv-shared-dock[data-r162-home-dock]:not(.seyveo-browser-dock):not(.seyveo-music-dock):not(.sv-music-navigation-only)>#assistantButton#assistantButton:not([hidden]){
 opacity:1!important;visibility:visible!important;
}
html:root.sv-r162-home-flight body #homePage #orb#orb>canvas[data-seyveo-signature],
html:root.sv-r162-home-docked body #homePage #orb#orb>canvas[data-seyveo-signature]{
 visibility:hidden!important;opacity:0!important;
}
html:root.sv-r162-home-flight body #homePage #orb#orb::before,
html:root.sv-r162-home-flight body #homePage #orb#orb::after{
 visibility:hidden!important;opacity:0!important;transition:none!important;
}
/* Keep Home copy and shortcuts at their normal coordinates, but reveal only
   after the returning Signature has landed. Never hide the navigation dock. */
html:root[data-theme][data-theme].sv-home-empty-arriving body #homePage :is(#stage>.message,#svHomeLivingLine,#svSayviHomeWeather,#svHomeFavorites,#assistantQuickrail,.sv-sayvi-home-online){
 opacity:0!important;visibility:hidden!important;pointer-events:none!important;transition:none!important;
}
html:root[data-theme][data-theme].sv-home-empty-arrived body #homePage :is(#svHomeLivingLine,#svSayviHomeWeather,#svHomeFavorites,#assistantQuickrail,.sv-sayvi-home-online),
html:root[data-theme][data-theme].sv-home-empty-arrived:not(.sv-home-greeting-expired) body #homePage #stage>.message{
 transition:opacity .48s ease!important;
}
`;
 document.head.append(homeStyle);
}
/* Keep the actual dock button independent of a flight or a hidden Home.
   A workspace may reparent the original dock into a top-layer dialog. */
function syncDockPresentation(button,mini,normal,active){
 const permitted=normal&&!button.hidden&&!homeRoot.matches('.sv-global-search-open,.seyveo-conversation');
 // Departure to work never owns a flight; the real miniature is available immediately.
 const mode=permitted?(active?'home':'dock'):'native';
 if(dockPresentation&&(dockPresentation.button!==button||dockPresentation.mini!==mini||dockPresentation.mode!==mode)){
  for(const [el,key,val,priority] of dockPresentation.saved){if(val)el.style.setProperty(key,val,priority);else el.style.removeProperty(key);}
  dockPresentation=null;
 }
 if(button.dataset.r162DockState!==mode)button.dataset.r162DockState=mode;
 const restingImage=button.querySelector('.sv-r162-dock-porcelain');
 if(restingImage&&restingImage.src!==dockFallbackURL())restingImage.src=dockFallbackURL();
 const liveReady=first&&ready&&!failed&&mini.hasAttribute('data-signature-painted');
 // Porcelain is only the loading/recovery fallback, never an idle override.
 button.toggleAttribute('data-r162-porcelain-rest',mode==='dock'&&!liveReady&&!!restingImage?.complete&&restingImage.naturalWidth>0);
 if(mode==='native')return;
 // Route controllers can change the same inline properties after the first
 // handoff. Reconcile them on every pass without repeatedly saving overrides.
 const required=mode==='dock'?[
  [button,'display','flex'],[button,'opacity','1'],[button,'visibility','visible'],[button,'pointer-events','auto'],
  [mini,'display','block'],[mini,'visibility','visible'],[mini,'opacity','var(--sv-r162-dock-reveal,1)']
 ]:[[button,'opacity','0'],[button,'pointer-events','none'],[mini,'visibility','hidden'],[mini,'opacity','0']];
 if(!dockPresentation){
  const saved=required.map(([el,key])=>[el,key,el.style.getPropertyValue(key),el.style.getPropertyPriority(key)]);
  dockPresentation={button,mini,mode,saved};
 }
 for(const [el,key,value] of required){
  if(el.style.getPropertyValue(key)!==value||el.style.getPropertyPriority(key)!=='important')el.style.setProperty(key,value,'important');
 }
 if(mode==='dock'&&snapshot){
  const rect=rectFor(mini);
  if(rect){
   const t=homeTarget(mini,Math.min(rect.width,rect.height));
   drawTarget(t,snapshot,paintSerial);
  }
 }
}
function setDockProgress(dock,ratio,alpha=clamp((ratio-.75)/.25,0,1)){
 dock.style.setProperty('--sv-r162-dock-ratio',String(ratio));
 dock.style.setProperty('--sv-r162-dock-reveal',String(alpha));
}
function moveDock(dock,active,animate){
 if(!dock)return;
 const end=active?.75:1,begin=Number(dock.style.getPropertyValue('--sv-r162-dock-ratio'))||1;
 const storedAlpha=dock.style.getPropertyValue('--sv-r162-dock-reveal');
 const beginAlpha=storedAlpha===''?clamp((begin-.75)/.25,0,1):clamp(Number(storedAlpha),0,1);
 if(dockMotion)cancelAnimationFrame(dockMotion);dockMotion=null;
 dockOwner=dock;
 if(!animate||matchMedia('(prefers-reduced-motion: reduce)').matches){
  setDockProgress(dock,end,active?0:1);return;
 }
 if(Math.abs(begin-end)<.001&&(active||beginAlpha>=.999)){
  setDockProgress(dock,end,active?0:1);return;
 }
 // A single RAF clock, but two distinct phases: create space first,
 // then fade in the existing miniature, overlapping the shell's final motion.
 setDockProgress(dock,begin,active?0:beginAlpha);
 const start=performance.now();
 const shellMs=active?420:360;
 const revealDelay=160,revealMs=340;
 const duration=active?shellMs:Math.max(shellMs,revealDelay+revealMs);
 const smooth=t=>t*t*(3-2*t);
 function step(now){
  if(dockOwner!==dock)return;
  const elapsed=Math.max(0,now-start);
  const t=clamp(elapsed/shellMs,0,1);
  const ease=active?1-Math.pow(1-t,3):smooth(t);
  const ratio=begin+(end-begin)*ease;
  const reveal=smooth(clamp((elapsed-revealDelay)/revealMs,0,1));
  const alpha=active?0:beginAlpha+(1-beginAlpha)*reveal;
  setDockProgress(dock,ratio,alpha);
  if(elapsed<duration)dockMotion=requestAnimationFrame(step);
  else{setDockProgress(dock,end,active?0:1);dockMotion=null;if(!active)wake();}
 }
 dockMotion=requestAnimationFrame(step);
}
function rectFor(c){
 if(!c?.isConnected||!c.getClientRects().length)return null;
 const b=c.getBoundingClientRect();
 return b.width>=2&&b.height>=2&&b.bottom>0&&b.right>0&&b.top<innerHeight&&b.left<innerWidth?{left:b.left,top:b.top,width:b.width,height:b.height}:null;
}
function homeTarget(c,cssSide){
 const dpr=Math.max(1,window.devicePixelRatio||1),side=Math.max(1,Math.min(surfaceCap,Math.round(cssSide*dpr)));
 return {c,w:side,h:side,side,cssSide,x:0,y:0};
}
function markHomeArrived(){
 homeRoot.classList.remove('sv-home-empty-arriving');
 if(!homeMode||homeRoot.classList.contains('sv-home-empty-arrived'))return;
 homeRoot.classList.add('sv-home-empty-arrived');
 window.dispatchEvent(new CustomEvent('seyveo:home-sayvi-arrived',{detail:{firstLaunch:false,afterCards:false}}));
}
// The visible docking surface may belong to a real modern page rather than
// the legacy global footer. Resolve it from measured boxes, never a guess.
function visibleDockSlot(){
 const selectors=[...LIVE_DOCK_SELECTORS,'#assistantButton'];
 for(const selector of selectors){
  const button=document.querySelector(selector);
  if(!button||button.hidden)continue;
  // Do not animate behind a top-layer dialogue.
  if(button.closest('dialog[open]'))continue;
  let visible=true;
  for(let n=button;n;n=n.parentElement){const cs=getComputedStyle(n);if(n.hidden||cs.display==='none'||cs.visibility==='hidden'||(n!==button&&Number(cs.opacity)===0)){visible=false;break;}}
  if(!visible)continue;
  const image=button.querySelector('img,canvas[data-seyveo-signature],.sv-sayvi-symbol'),rect=rectFor(image)||rectFor(button);
  if(rect)return {button,rect};
 }
 return null;
}
function clearFlightGate(){
 delete homeRoot.dataset.svHomeFlight;
 homeRoot.classList.remove('sv-r162-home-flight');
 pendingFlight=null;
}
function revealHome(){
 if(!homeFlight&&!pendingFlight)clearFlightGate();
 if(!homeMode){homeRoot.classList.remove('sv-home-empty-arriving');return;}
 homeRoot.dataset.svHomeReveal='';
 clearTimeout(revealTimer);
 markHomeArrived();
 revealTimer=setTimeout(()=>delete homeRoot.dataset.svHomeReveal,380);
}
function finishHomeFlight(f,repaint=true,arrived=true){
 if(!f||homeFlight!==f)return;
 homeFlight=null;clearTimeout(f.timer);
 f.animation?.cancel();f.wrapper.remove();
 clearFlightGate();
 if(arrived&&homeMode)revealHome();else homeRoot.classList.remove('sv-home-empty-arriving');
 if(repaint&&!document.hidden)wake();
}
function beginHomeFlight(from,to,landing,direction,slot){
 if(!from||!to||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return false;
 const a=Math.min(from.width,from.height),b=Math.min(to.width,to.height),size=Math.max(a,b);
 if(a<2||b<2)return false;
 const fx=from.left+from.width/2,fy=from.top+from.height/2,tx=to.left+to.width/2,ty=to.top+to.height/2;
 if(Math.hypot(fx-tx,fy-ty)<2&&Math.abs(a-b)<2)return false;
 const wrapper=document.createElement('div');
 // Freeze the actual high-resolution painted Home pose when available.
 // A browser without WebGL uses the exact same porcelain already rendered
 // on Home and in the modern docks. No second visible hero or GPU context.
 let visual;
 if(landing?.hasAttribute('data-signature-painted')&&landing.width>=2&&landing.height>=2){
  visual=document.createElement('canvas');visual.width=landing.width;visual.height=landing.height;
  try{qualityContext(visual).drawImage(landing,0,0);}catch{visual=null;}
 }
 if(!visual){
  if(!porcelainFrame.complete||!porcelainFrame.naturalWidth)return false;
  visual=document.createElement('img');visual.src=porcelainURL;visual.alt='';
 }
 wrapper.setAttribute('aria-hidden','true');wrapper.dataset.seyveoHomeFlight=direction;
 wrapper.style.cssText='position:fixed;pointer-events:none;z-index:2147483200;left:'+(tx-size/2)+'px;top:'+(ty-size/2)+'px;width:'+size+'px;height:'+size+'px;transform-origin:center;will-change:transform;isolation:isolate;contain:paint;overflow:hidden;';
 visual.style.cssText='display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;';
 wrapper.append(visual);
 const duration=560;
 const f={wrapper,animation:null,timer:0,direction,slot,route:location.hash};
 pendingFlight=null;homeFlight=f;
 homeRoot.dataset.svHomeFlight=direction;homeRoot.classList.add('sv-r162-home-flight');
 document.body.append(wrapper);
 try{
  f.animation=wrapper.animate([
   {transform:'translate3d('+(fx-tx)+'px,'+(fy-ty)+'px,0) scale('+(a/size)+')'},
   {transform:'translate3d(0,0,0) scale('+(b/size)+')'}
  ],{duration,easing:'cubic-bezier(.36,.02,.16,1)',fill:'both'});
  f.timer=setTimeout(()=>finishHomeFlight(f),duration+180);
  f.animation.finished.then(()=>finishHomeFlight(f)).catch(()=>{if(homeFlight===f)finishHomeFlight(f);});
  return true;
 }catch{finishHomeFlight(f,false);return false;}
}
function plainHome(){return homeRoot.matches('.s30-home[data-s30-scene=hello]')&&!homeRoot.matches('.sv-home-care-active,.sv-home-music-wheel,[data-sv-shared-player-handoff]');}
function queueHomeFlight(direction,from){
 clearTimeout(revealTimer);delete homeRoot.dataset.svHomeReveal;
 if(!from||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches){if(direction==='in')revealHome();return;}
 pendingFlight={direction,from,route:location.hash,deadline:performance.now()+900};
 homeRoot.dataset.svHomeFlight=direction;
 if(direction==='in')homeRoot.classList.add('sv-home-empty-arriving');
}
function advanceHomeFlight(orb,modal){
 const p=pendingFlight;if(!p)return;
 if(modal||location.hash!==p.route||document.hidden||performance.now()>p.deadline){
  clearFlightGate();if(homeMode)revealHome();return;
 }
 const slot=p.direction==='out'?visibleDockSlot():null;
 // Scene layout is finalized by the same Home controller on the next frame.
 const target=p.direction==='in'?(plainHome()?rectFor(orb):null):slot?.rect;
 if(!target){wake();return;}
 if(p.direction==='out')dockRect=target;else homeRect=target;
 if(!beginHomeFlight(p.from,target,orb,p.direction,slot?.button)){
  clearFlightGate();if(homeMode)revealHome();
 }
}
function syncHomeContinuity(){
 const home=document.getElementById('homePage'),orb=home?.querySelector('#orb>canvas[data-seyveo-signature]'),button=document.getElementById('assistantButton'),mini=button?.querySelector('canvas[data-seyveo-signature]')||parkedDockMini;
 if(!home||!button||!mini)return;
 installHomeContinuity();
 if(!button.querySelector('.sv-r162-dock-porcelain')){
  const img=document.createElement('img');img.className='sv-r162-dock-porcelain';img.alt='';img.setAttribute('aria-hidden','true');img.src=dockFallbackURL();button.append(img);
 }
 const dock=button.closest('footer.dock.sv-shared-dock');
 const normalDock=!!(dock&&!dock.matches('.seyveo-browser-dock,.seyveo-music-dock,.sv-music-navigation-only')&&!dock.closest('dialog[data-space="health"]')&&dock.getClientRects().length);
 if(normalDock&&!dock.hasAttribute('data-r162-home-dock')){
  const full=parseFloat(getComputedStyle(dock,'::before').width);
  if(Number.isFinite(full)&&full>100)dock.style.setProperty('--sv-r162-dock-full',full+'px');
  dock.setAttribute('data-r162-home-dock','');
 }
 const modal=document.querySelector('dialog[open]:not(#svHomeFavoritesEditor)');
 const browserOpen=document.body.classList.contains('seyveo-browser-open');
 const active=!browserOpen&&!home.hidden&&getComputedStyle(home).display!=='none'&&(!location.hash||location.hash==='#home')&&
  !homeRoot.matches('.seyveo-conversation,.sv-broadcast-onboarding,.sv-broadcast-sheet-open')&&!modal;
 const routeAway=browserOpen||!!location.hash&&location.hash!=='#home',previous=homeMode;
 const toPlayer=active&&homeRoot.matches('[data-sv-shared-player-handoff],.sv-home-music-wheel');
 // Rapid Back starts at the *current* moving sphere, not an already hidden
 // endpoint. A route or top-layer change always releases the old paint gate.
 if(previous!==active){
  const interrupted=homeFlight?rectFor(homeFlight.wrapper):pendingFlight?.from||null;
  const wasPlain=homeWasPlain,wasAway=awayRoute;
  const from=interrupted||(active?dockRect:homeRect);
  if(homeFlight)finishHomeFlight(homeFlight,false,false);
  if(pendingFlight)clearFlightGate();
  homeMode=active;
  homeRoot.classList.add('sv-sayvi-handoff-demo','sv-sayvi-handoff-docked');
  homeRoot.classList.toggle('sv-r162-home-active',active);
  homeRoot.classList.toggle('sv-r162-home-docked',!active);
  homeRoot.classList.toggle('sv-home-empty-sphere',active);
  homeRoot.classList.toggle('sv-home-empty-arrived',active&&previous===null);
  homeRoot.classList.toggle('sv-home-empty-arriving',active&&previous===false&&!toPlayer);
  if(!active)homeRoot.classList.remove('sv-home-empty-at-launch','sv-home-launch-pending');
  const cluster=home.querySelector('#orbCluster');
  if(cluster){cluster.inert=!active;cluster.setAttribute('aria-hidden',String(!active));}
  if(normalDock)moveDock(dock,active,previous!==null&&!toPlayer);
  if(!active){restoreDockMini(button);syncDockPresentation(button,mini,normalDock,false);}
  else if(normalDock){syncDockPresentation(button,mini,normalDock,true);parkDockMini(mini);}
  if(!modal&&previous===true&&!active&&routeAway&&wasPlain)queueHomeFlight('out',from);
  else if(!modal&&previous===false&&active&&wasAway&&!toPlayer)queueHomeFlight('in',from);
  else if(active&&previous!==null){if(toPlayer){clearFlightGate();delete homeRoot.dataset.svHomeReveal;markHomeArrived();}else revealHome();}
 }else{
  if(homeFlight&&(modal||location.hash!==homeFlight.route))finishHomeFlight(homeFlight,false,active);
  if(!active||!normalDock)restoreDockMini(button);
  syncDockPresentation(button,mini,normalDock,active);
  if(active&&normalDock&&mini.isConnected)parkDockMini(mini);
  if(normalDock&&(dockOwner!==dock||!dock.style.getPropertyValue('--sv-r162-dock-ratio')))moveDock(dock,active,false);
 }
 if(toPlayer&&(homeFlight||pendingFlight||homeRoot.hasAttribute('data-sv-home-flight'))){
  if(homeFlight)finishHomeFlight(homeFlight,false,false);
  clearFlightGate();delete homeRoot.dataset.svHomeReveal;markHomeArrived();
 }
 // Measure only the actual sphere positions. The weather artwork and Ocean
 // player are separate full-screen compositions, never treated as Home.
 if(active&&plainHome()){homeWasPlain=true;homeRect=rectFor(orb)||homeRect;}
 else if(active&&(homeRoot.matches('.sv-home-care-active,.sv-home-music-wheel')||['day','night','song'].includes(homeRoot.dataset.s30Scene)))homeWasPlain=false;
 if(!active){const slot=visibleDockSlot();if(slot)dockRect=slot.rect;else if(routeAway&&!homeFlight&&!pendingFlight)dockRect=null;}
 // A hash change can precede the DOM visibility update. Keep the last real
 // dock bounds and away intent until Home itself is active.
 if(routeAway)awayRoute=true;else if(active)awayRoute=false;
 advanceHomeFlight(orb,modal);
}

function collect(){
 syncDockSceneMaterial();
 mountAll();
 syncHomeContinuity();
 mountVisibleDockTargets();
 const labDialog=document.getElementById('svSoundLabDialog'),lab=getLab(),chatOpen=document.getElementById('seyveoPersistentChat')?.open;
 if(chatCanvas&&!chatCanvas.isConnected){chatCanvas=null;chatPhase='';chatUntil=0;}
 let canvases=[];
 const watchCanvas=document.querySelector('#svWatchGallery[open] .sw-stage > canvas.sw-native-signature');
 if(watchCanvas)canvases.push(watchCanvas);
 else if(chatOpen){if(chatCanvas)canvases.push(chatCanvas);}
 else if(labDialog?.open&&lab){canvases.push(...lab.querySelectorAll('canvas[data-seyveo-signature]'));const hero=lab.querySelector('canvas#orb');if(hero)canvases.push(hero);}
 else canvases.push(...document.querySelectorAll('canvas[data-seyveo-signature]'));
 // The dock is its own presentation target even when the route owns a separate dialog.
 const dockMini=dockPresentation?.mode==='dock'?dockPresentation.mini:null;
 if(dockMini)canvases.push(dockMini);
 const result=[];
 for(const c of new Set(canvases)){
  if(c===homeFlight?.c||(homeMode&&c.dataset.seyveoSignature==='dock'))continue;
  const b=visibleRect(c);if(!b)continue;
  const dpr=surfaceDensity(b.width,b.height,c.ownerDocument.defaultView.devicePixelRatio);
  const labHero=c.id==='orb'&&c.getRootNode()!==document;
  const w=Math.max(1,Math.min(surfaceCap,Math.round(b.width*dpr))),h=Math.max(1,Math.min(surfaceCap,Math.round(b.height*dpr)));
  // Restore the pre-transfer Sound Lab paintOrb/paintLab composition.
  // Its visible radius was min(width*.44,height*.43)*.95*.80,
  // centred at 50% width / 45% height. R162 retains the same 1.105 camera margin.
  const compactShowroom=labHero&&lab?.host?.dataset.svLabLayout==='phone'&&lab.querySelector('main')?.dataset.environment!=='studio';
  const cssSide=labHero?2*Math.min(b.width*.44,b.height*.43)*.95*.80*1.105*(compactShowroom?1.15:1):Math.min(b.width,b.height);
  const side=Math.max(1,Math.min(w,h,Math.round(cssSide*dpr)));
  // Same floating hero composition as Auto in every Sound Lab environment.
  const x=Math.floor((w-side)/2),y=Math.round(h*(labHero ? (compactShowroom ? .45 : .38) : .5)-side/2);
  result.push({c,w,h,side,cssSide,x,y});
 }
 return result;
}
function drawTarget(t,source,serial){
 const {c,w,h,side,x,y}=t;
 // A flight is compositor-only: never update the pixels of the moving canvas.
 if(c===homeFlight?.c||!c.isConnected||!source?.width)return;
 // Do not copy a cached frame into a lab canvas that still has startup geometry.
 if(c.id==='orb'&&c.getRootNode()!==document){
  const host=c.getRootNode().host;if(host?.hasAttribute('data-sv-initializing'))return;
  const b=c.getBoundingClientRect(),dpr=surfaceDensity(b.width,b.height,c.ownerDocument.defaultView.devicePixelRatio);
  if(w!==Math.max(1,Math.min(surfaceCap,Math.round(b.width*dpr)))||h!==Math.max(1,Math.min(surfaceCap,Math.round(b.height*dpr))))return;
 }
 // Never enlarge a dock-sized or motion-reduced source onto a hero canvas.
 // Retain the last sharp frame until the engine delivers native pixels.
 const old=painted.get(c),sourceSide=Math.min(source.width,source.height);
 // The native iOS watch surface may receive a slightly undersized AA frame.
 // Show the real pose immediately rather than leaving the whole face blank;
 // never replace an already sharper same-size watch frame with a smaller one.
 const adaptiveFrame=lastInfo?.moving&&Number(lastInfo?.adaptiveScale)<1;
 if(side>=160&&sourceSide<side&&!adaptiveFrame&&(!c.classList.contains('sw-native-signature')||(c.hasAttribute('data-signature-painted')&&old?.w===w&&old?.h===h&&old?.sourceSide>sourceSide)))return;
 if(c.hasAttribute('data-signature-painted')&&old?.serial===serial&&old.w===w&&old.h===h&&old.side===side&&old.x===x&&old.y===y&&c.width===w&&c.height===h){
  if(c.dataset.seyveoSignature==='dock-live'&&ready&&!failed&&!carePresentation)c.parentElement?.setAttribute('data-sv-live-dock-ready','');
  return;
 }
 if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
 const g=qualityContext(c);if(!g)return;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.imageSmoothingEnabled=source.width!==side||source.height!==side;g.imageSmoothingQuality='high';
 // Integer backing-pixel placement avoids a fractional second filter on rectangular targets.
 g.drawImage(source,x,y,side,side);
 if(!c.hasAttribute('data-signature-painted')){
  // The actual native frame is already on the canvas. Resolve its initial
  // opacity before revealing it, so there is no shadow-only or blank flash.
  c.ownerDocument.defaultView.getComputedStyle(c).opacity;
  if(c.dataset.seyveoSignature==='dock'&&dockPresentation?.mode==='dock'&&dockPresentation.mini===c){
   c.dataset.signatureInitialReveal='1';
   // Set a real starting opacity before the dock's normal reveal takes over.
   c.style.setProperty('opacity','0','important');
   c.ownerDocument.defaultView.getComputedStyle(c).opacity;
   requestAnimationFrame(()=>{
    if(c.isConnected&&dockPresentation?.mode==='dock')c.style.setProperty('opacity','var(--sv-r162-dock-reveal,1)','important');
    setTimeout(()=>delete c.dataset.signatureInitialReveal,600);
   });
  }
  c.dataset.signatureBuild='162-shared';c.dataset.signaturePainted='1';
  if(c.dataset.seyveoSignature==='home'&&c.parentElement?.id==='orb')c.parentElement.dataset.signatureFrameReady='1';
 }
 painted.set(c,{serial,w,h,side,x,y,sourceSide});
 if(c.dataset.seyveoSignature==='dock-live'&&ready&&!failed&&!carePresentation)c.parentElement?.setAttribute('data-sv-live-dock-ready','');
}
function redraw(){if(snapshot)for(const t of targets){const useLarge=t.side>=160&&snapshot.width<t.side&&largeSnapshot?.width>=t.side;drawTarget(t,useLarge?largeSnapshot:snapshot,useLarge?largeSerial:paintSerial);}}
function fail(reason){
 clearTimeout(loadTimer);loadTimer=0;ready=false;first=false;failed=true;reconcileLiveDocks([]);
 frame?.remove();frame=null;engineSize=0;setMode(snapshot?'r162-recovering':'r162-error');
 console.warn('SEYVEO R162:',reason);
 if(retries<1){retries++;setTimeout(()=>{failed=false;wake()},5000);}
}
window.SEYVEO_SIGNATURE_FRAME=Object.freeze({
 ready(w){if(w!==frame?.contentWindow)return;ready=true;setMode('r162-ready');if(suspended){api()?.suspend(true);clearTimeout(loadTimer);loadTimer=0;}wake();},
 present(w,source,info){
  if(w!==frame?.contentWindow||!source?.width||document.hidden||suspended||!!info?.care!==carePresentation)return;
  if(stillWatchPresentation!==(info?.careMode==='watch-still'))return;
  try{
   if(!snapshot||snapshot===largeSnapshot){snapshot=spareSnapshot||document.createElement('canvas');spareSnapshot=null;}
   // Cache the actual incoming frame at its native resolution. Never shrink it
   // to the current dock thumbnail before painting a larger destination.
   // The presentation cache needs native display pixels, not a second supersampled framebuffer.
   const n=Math.max(1,Math.min(source.width,Math.max(1,largestPixels),surfaceCap));
   if(snapshot.width!==n||snapshot.height!==n){snapshot.width=snapshot.height=n;}
   const g=qualityContext(snapshot);g.globalCompositeOperation='copy';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(source,0,0,n,n);
   paintSerial++;lastInfo={...info,sourcePixels:source.width,snapshotPixels:n};
   // Retain only a fully closed, verified Care pose; never the open Home orb.
   if(info?.care && info.careClose>=.999 && info.careAmount<=.001 && source.width>=64 && (!closedCareFrame||closedCareFrame.width<Math.min(192,source.width))){
    const side=Math.min(192,source.width,source.height);const c=document.createElement('canvas');c.width=c.height=side;const cg=qualityContext(c);cg.drawImage(source,0,0,side,side);if(cg.getImageData(0,0,side,side).data.some((v,i)=>i%4===3&&v>0))closedCareFrame=c;
   }
   if(n>=160&&!info?.moving&&(!largeSnapshot||n>=largeSnapshot.width||targets.some(t=>t.side===n&&t.side>=160))){
    /* Keep the native still frame by reference; detach before the next write. */
    if(largeSnapshot&&largeSnapshot!==snapshot)spareSnapshot=largeSnapshot;
    largeSnapshot=snapshot;largeSerial=paintSerial;
   }
   // Each live surface gets at most one resampling from the engine frame.
   // The largest surface can reuse the exact-sized snapshot; smaller surfaces
   // must not be downsampled again from an already reduced snapshot.
   for(const t of targets)drawTarget(t,snapshot,paintSerial);
   if(info?.careMode==='assemble'&&info.careClose>=.999&&info.careAmount<=.001){const cluster=targets.find(t=>t.c.dataset.seyveoSignature==='home')?.c.closest('#orbCluster[data-home-care]');if(cluster&&cluster.dataset.homeCare==='closing'){cluster.dataset.homeCare='closed';window.dispatchEvent(new Event('seyveo:home-care-closed'));}}
   if(info?.careReleased&&info.careClose<=.001){const cluster=targets.find(t=>t.c.dataset.seyveoSignature==='home')?.c.closest('#orbCluster[data-home-care="releasing"]');if(cluster){cluster.dataset.homeCare='released';window.dispatchEvent(new Event('seyveo:home-care-released'));}}
   if(!first){first=true;retries=0;clearTimeout(loadTimer);loadTimer=0;setMode('r162-shared');homeRoot.classList.remove('sv-home-launch-pending');}
  }catch(error){fail(error.message);}
 },
 lost(w){if(w!==frame?.contentWindow)return;first=false;reconcileLiveDocks([]);setMode('r162-recovering');clearTimeout(loadTimer);loadTimer=setTimeout(()=>fail('WebGL restore timeout'),15000);},
 restored(w){if(w!==frame?.contentWindow)return;clearTimeout(loadTimer);loadTimer=0;first=false;wake();},
 error(w,reason){if(w===frame?.contentWindow)fail(reason);}
});
function referenceSize(size){
 // The old standalone stage was min(viewport minus 32px, 680px, 70svh).
 // Preserve that optical sampling density on large surfaces, not on the dock.
 return size;
}
function ensureEngine(size,reference){
 if(!frame&&!failed){
  const f=document.createElement('iframe');f.title='SEYVEO Signature R162 shared engine';f.tabIndex=-1;f.setAttribute('aria-hidden','true');
  f.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none;border:0;margin:0;padding:0;z-index:-1;';
  f.style.width=f.style.height=size+'px';engineSize=size;frame=f;suspended=false;lastState='';lastSample=0;
  const url=new URL(engineURL);url.searchParams.set('reference',String(reference));
  url.searchParams.set('pixels',String(Math.max(1,largestPixels)));
  f.src=url.href;document.body.append(f);setMode('r162-loading');
  loadTimer=setTimeout(()=>fail('Initial frame timeout'),35000);
 }else if(frame&&engineSize!==size){frame.style.width=frame.style.height=size+'px';engineSize=size;}
}
function sample(){
 const now=performance.now();if(now>voiceUntil)voicePhase='';if(now>chatUntil)chatPhase='';
 const audio=document.getElementById('sayviMusicAudio');let musicState;try{musicState=window.SEYVEO_MUSIC?.state?.()}catch{}
 const playing=!!(musicState?.playing||(audio&&!audio.paused&&!audio.ended&&!audio.error));
 const phase=(chatCanvas&&chatPhase)||voicePhase;
 const state=phase||(playing?'music':'idle');
 let energy=0,peak=0,spectrum=false;
 if(state==='music'){try{bands.fill(0);spectrum=!!window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(bands);if(spectrum){let sum=0;for(const b of bands){const v=Number.isFinite(b)?clamp(b,0,1):0;sum+=v*v;}energy=Math.sqrt(sum/bands.length);peak=clamp(bands[0]||0,0,1);}}catch{}}
 // Keep the approved calm flow even on devices without analyser access.
 if(state==='music'&&!spectrum)energy=.35;
 return {state,voice:state==='speaking'?.82:state==='listening'?.72:state==='thinking'?.56:0,music:energy,peak};
}
function schedule(delay,callback=tick){clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>{timer=0;callback()},delay);}
// Keep the 100 ms audio cadence separate from layout discovery. A route,
// resize or presence event still wakes a full tick on the next frame.
let layoutDeadline=0;
function sampleHome(){
 if(document.hidden)return;
 const e=api(),now=performance.now();
 if(!e||!ready||suspended||!homeMode||homeFlight||carePresentation||
    now>=layoutDeadline||homeNode?.hidden||!targets[0]?.c.isConnected||
    document.getElementById('orbCluster')?.hasAttribute('data-home-care'))return tick();
 const packet=sample();
 if(packet.state!==lastState)return tick();
 e.setActivity(packet);lastSample=now;
 schedule(100,sampleHome);
}
function tick(){
 if(document.hidden)return;
 // Ambient only renders the original watch's visible living Signature.
 // Other ambient faces and the covered Home scene do not own GPU time.
 const ambient=homeRoot.classList.contains('sv-listening-ambient');
 const ambientStage=ambient?document.querySelector('#svWatchGallery.is-power-saver[open] .sw-stage'):null;
 const ambientCanvas=ambientStage&&['live','harmony'].includes(ambientStage.dataset.face)?ambientStage.querySelector('canvas[data-seyveo-signature="care"]'):null;
 if(ambient&&!ambientCanvas){targets=[];reconcileLiveDocks([]);if(!suspended){api()?.suspend(true);suspended=true;}clearTimeout(loadTimer);loadTimer=0;return;}
 const previousTargets=targets;
 targets=collect();
 if(ambient)targets=targets.filter(t=>t.c===ambientCanvas);
 // The same renderer supplies Care, never a second WebGL scene. A modal-specific
 // palette must not be copied to the dock, chat or home canvases.
 const careTarget=targets.find(t=>t.c.dataset.seyveoSignature==='care'&&t.c.closest('dialog[open][data-space="care"],#svWatchGallery[open]')&&!t.c.closest('#pwCare')?.classList.contains('is-focused'));
 const homeCareTarget=!careTarget&&targets.find(t=>t.c.dataset.seyveoSignature==='home'&&t.c.closest('#orbCluster[data-home-care]'));
 const homeCareActive=!!homeCareTarget;
 const presentationTarget=careTarget||homeCareTarget;
 targets=presentationTarget?[presentationTarget]:targets.filter(t=>t.c.dataset.seyveoSignature!=='care');
 reconcileLiveDocks(targets);
 if(carePresentation!==!!presentationTarget){carePresentation=!!presentationTarget;snapshot=spareSnapshot=largeSnapshot=null;lastState='';
  // Preserve the last visible Home frame while the shared engine closes;
  // modal Care still starts with its normal initial reveal.
  if(careTarget){careTarget.c.width=careTarget.c.width;careTarget.c.removeAttribute('data-signature-painted');painted.delete(careTarget.c);}
 }
 const flower=careTarget?.c.closest('.pw-harmony-flower');
 const careMode=homeCareActive?(homeCareTarget.c.closest('#orbCluster').dataset.homeCare.match(/^(releasing|released)$/)?'home-release':'assemble'):careTarget?((flower?.classList.contains('is-intro')||flower?.classList.contains('is-picking'))?'intro':flower?.classList.contains('is-assembling')?'assemble':flower?.classList.contains('is-live-face')?(flower.closest('#svWatchGallery')?'watch-still':'watch'):flower?.classList.contains('is-complete')?'open':'closed'):'';
 const stillWatch=careMode==='watch-still';
 if(stillWatch!==stillWatchPresentation){stillWatchPresentation=stillWatch;snapshot=spareSnapshot=largeSnapshot=null;lastState='';if(careTarget){careTarget.c.width=careTarget.c.width;careTarget.c.removeAttribute('data-signature-painted');painted.delete(careTarget.c);}}
 largestPixels=Math.max(0,...targets.map(t=>t.side));
 const layoutChanged=targets.length!==previousTargets.length||targets.some(t=>!previousTargets.some(p=>p.c===t.c&&p.w===t.w&&p.h===t.h&&p.side===t.side&&p.x===t.x&&p.y===t.y));
 if(!targets.length){if(!suspended){api()?.suspend(true);suspended=true;}clearTimeout(loadTimer);loadTimer=0;schedule(600);return;}
 // Match the largest visible surface at native CSS size, bounded by 4K
 // physical pixels; do not inflate to a 16px bucket and rescale AA output.
 const dpr=Math.max(1,window.devicePixelRatio||1);
 const size=Math.max(64,Math.min(surfaceCap/dpr,largestPixels/dpr));
 const reference=referenceSize(size);
 ensureEngine(size,reference);
 if(frame&&!first&&!loadTimer)loadTimer=setTimeout(()=>fail('Initial frame timeout'),35000);
 const e=api();const studio=getLab(),labOpen=document.getElementById('svSoundLabDialog')?.open,desktop=matchMedia('(pointer: fine)').matches,budget=Number(studio?.host?.dataset.svVisualBudget)||33;
 const dockOnly=targets.length>0&&targets.every(t=>{
  const kind=t.c.dataset.seyveoSignature;
  return kind==='dock'||(kind==='dock-live'&&t.c.parentElement?.hasAttribute('data-sv-mini-dock'));
 });
 e?.setDockGeometry?.(dockOnly&&!carePresentation&&!homeCareActive);
 e?.setDockPorcelain?.(dockOnly&&document.documentElement.dataset.svDockMaterial==='matte');

 const desktopLab=!!(labOpen&&desktop),nowClock=performance.now();
 if(desktopLab!==desktopLabLast){desktopLabLast=desktopLab;garageHoldUntil=0;}
 garageHoldUntil=desktopLab?garageHoldDeadline(nowClock,studio?.host?.dataset.svGaragePriority==='true',garageHoldUntil):0;
 // V376: keep calm automatic gestures on desktop too, except while the garage
 // owns the GPU or the measured visual budget indicates heavy load.
 const polish=SEYVEO_POLISH_MODE&&!ambient&&!carePresentation&&!homeCareActive&&!labOpen&&targets.some(t=>t.c.dataset.seyveoSignature==='home');
 e?.setAutoMotion?.(!polish&&!carePresentation&&!homeCareActive&&(!desktopLab||(nowClock>=garageHoldUntil&&budget<66)));
 if(e&&first&&snapshot&&desktopLab&&nowClock<garageHoldUntil&&!document.getElementById('seyveoPersistentChat')?.open){
  // V97: keep the full-quality cached image for the complete garage motion,
  // including a short recovery window; never oscillate based on transient FPS.
  if(!suspended){e.suspend(true);suspended=true;}clearTimeout(loadTimer);loadTimer=0;redraw();schedule(150);return;
 }
 const packet=sample(),now=performance.now();
 // Gentle idle breathing/turns do not need a full 60 GPU frames per second.
 // Keep 60 FPS for music and voice; retain the existing studio budget cap.
 const presentationRate=ambient?20:packet.state==='idle'&&!desktop&&!carePresentation?20:carePresentation||packet.state==='idle'||labOpen&&desktop&&budget>=66?30:60;
 e?.setPresentationFrameRate?.(presentationRate);e?.setPresentationReference?.(reference);e?.setPresentationPixels?.(Math.max(1,largestPixels));if(e&&suspended){suspended=false;e.suspend(false);lastState='';if(!first&&!loadTimer)loadTimer=setTimeout(()=>fail('Initial frame timeout'),35000);}
 e?.setCareMode?.(careMode);
 e?.setPolishMode?.(polish);
 redraw();
 // The cached frame is only a temporary resize/handoff preview. Ask for
 // a fresh native frame even if the largest surface did not change size.
 if(layoutChanged&&e&&ready&&!suspended)e.refresh?.();
 if(carePresentation||homeCareActive){lastState='';schedule(ambient?1000:120);return;}
 if(polish){pulseUntil=0;lastState='idle';schedule(1000);return;}
 if(e&&(packet.state!==lastState||now-lastSample>=100)){
  if(packet.state==='idle'){if(lastState!=='idle')e.idle();}
  else e.setActivity(packet);
  lastState=packet.state;lastSample=now;
 }
 if(e&&pulseUntil>now&&packet.state==='idle'&&e.pulse?.()){pulseUntil=0;lastPulse=now;}
 if(homeMode&&ready&&first&&!homeFlight&&targets.length===1&&targets[0].c.dataset.seyveoSignature==='home'&&packet.state!=='idle'){
  layoutDeadline=now+1000;schedule(100,sampleHome);
 }else schedule(packet.state==='idle'&&ready?1000:100);
}
function wake(){clearTimeout(timer);timer=0;if(!queued&&!document.hidden)queued=requestAnimationFrame(()=>{queued=0;tick()});}
function sleep(){clearTimeout(loadTimer);loadTimer=0;if(dockMotion)cancelAnimationFrame(dockMotion);dockMotion=null;if(dockOwner)setDockProgress(dockOwner,homeMode ? .75 : 1);if(homeFlight)finishHomeFlight(homeFlight,false);if(pendingFlight||homeRoot.dataset.svHomeFlight){clearFlightGate();if(homeMode)revealHome();}clearTimeout(timer);timer=0;if(queued)cancelAnimationFrame(queued);queued=0;api()?.suspend(true);suspended=true;}
function pulse(){const now=performance.now();if(now-lastPulse>15000||!lastPulse)pulseUntil=now+1800;wake();}
window.SEYVEO_SIGNATURE=Object.freeze({presence,pulse,wake,mount,paint:()=>false,paintLab:()=>true,hdrPaint:noop,qualityContext,attachChat,detachChat,chatPresence,getClosedCareFrame:()=>closedCareFrame,getGraphicsInfo:()=>({mode:'r162-shared',ready,first,failed,scenes:frame?1:0,surfaces:targets.map(t=>t.c.dataset.seyveoSignature||'lab-hero'),fps:Number(lastInfo?.fps)||0,info:lastInfo})});
for(const event of ['seyveo:music-state','seyveo:music-view','seyveo:route-changed','seyveo:assistant-presence','seyveo:ambient-state','seyveo:browser-open','seyveo:browser-close'])document.addEventListener(event,wake);
for(const event of ['play','playing','pause','ended','emptied','error'])document.addEventListener(event,e=>{if(e.target?.id==='sayviMusicAudio')wake()},true);
// Capture the actual source on the user's Home tap, including after a
// viewport resize that hasn't reached the next renderer sampling tick.
function rememberHomeOrigin(){
 if(!plainHome()||document.body.classList.contains('seyveo-browser-open')||document.getElementById('homePage')?.hidden)return;
 const rect=rectFor(document.querySelector('#homePage #orb>canvas[data-seyveo-signature]'));
 if(rect){homeRect=rect;homeWasPlain=true;}
}
document.addEventListener('pointerdown',rememberHomeOrigin,true);
document.addEventListener('click',rememberHomeOrigin,true);
// Gate the incoming Home before the first paint of the route, not only
// after the renderer's next layout tick.
function earlyHomeReturnGate(){
 if(homeMode!==false||!awayRoute||document.hidden||document.body.classList.contains('seyveo-browser-open')||
    (location.hash&&location.hash!=='#home')||homeRoot.matches('.sv-home-music-wheel,[data-sv-shared-player-handoff]')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 homeRoot.dataset.svHomeFlight='in';
 setTimeout(()=>{if(!homeFlight&&!pendingFlight&&homeRoot.dataset.svHomeFlight==='in')clearFlightGate();},1100);
}
window.addEventListener('hashchange',earlyHomeReturnGate);
document.addEventListener('seyveo:browser-close',earlyHomeReturnGate);
for(const event of ['hashchange','popstate','pageshow','seyveo:route-changed','seyveo:broadcast-setup-complete'])window.addEventListener(event,wake);
window.addEventListener('resize',wake);
let homeFlags='';
new MutationObserver(()=>{const next=['seyveo-conversation','sv-broadcast-onboarding','sv-broadcast-sheet-open','sv-global-search-open','sv-music-screen'].map(k=>homeRoot.classList.contains(k)).join(',');if(next!==homeFlags){homeFlags=next;wake();}}).observe(homeRoot,{attributes:true,attributeFilter:['class']});
new MutationObserver(wake).observe(homeRoot,{attributes:true,attributeFilter:['data-s30-scene']});
// Route visibility can change without hashchange, and the original dock is
// physically moved into workspaces. Reconcile these real elements promptly.
const homeNode=document.getElementById('homePage'),dockNode=document.getElementById('assistantButton')?.closest('footer.dock');
const routeObserver=new MutationObserver(wake);
if(homeNode)routeObserver.observe(homeNode,{attributes:true,attributeFilter:['hidden','class']});
if(dockNode)routeObserver.observe(dockNode,{attributes:true,attributeFilter:['class','hidden']});
const assistantNode=document.getElementById('assistantButton');
if(assistantNode)routeObserver.observe(assistantNode,{attributes:true,attributeFilter:['hidden','style']});
document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else wake()});
window.addEventListener('pagehide',sleep);
new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&r.target.tagName==='DIALOG'||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&n.matches?.('dialog,#svSoundLabFrame'))))wake()}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
setMode('r162-loading');
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wake,{once:true});else wake();
})();
