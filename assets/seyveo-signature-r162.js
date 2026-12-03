/* SEYVEO Signature R162: one shared WebGL engine, presentation-only canvases. No legacy visual fallback. */
(()=>{'use strict';
if(window.SEYVEO_SIGNATURE)return;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let voicePhase='',voiceUntil=0;
function presence(p){if(['listening','thinking','speaking'].includes(p)){voicePhase=p;voiceUntil=performance.now()+72000;}else if(['end','stop','listening-end'].includes(p)){voicePhase='';voiceUntil=0;}else if(p==='ack'||p==='text')pulse();wake();}

const noop=()=>{};
const ownScript=document.currentScript;
const engineURL=new URL('../seyveo-3d-test.html?embed=signature&v=162',ownScript.src).href;
const isEmbeddedChat=window.parent!==window&&new URLSearchParams(location.search).get('embed')==='player';
function qualityContext(c){return c.getContext('2d',{alpha:true});}
function mount(parent,kind){
 if(!parent)return null;
 let c=Array.from(parent.children).find(n=>n.matches?.('canvas[data-seyveo-signature]'));
 if(!c){c=parent.ownerDocument.createElement('canvas');c.width=c.height=64;c.dataset.seyveoSignature=kind;c.setAttribute('aria-hidden','true');parent.append(c);}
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
  function send(){
   const now=performance.now();
   for(const [id,until] of subscribers)if(now>until)subscribers.delete(id);
   if(!subscribers.size){clearInterval(timer);timer=0;return;}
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
  }
  channel.onmessage=e=>{
   const m=e.data;if(!m||typeof m.id!=='string'||m.id.length>120)return;
   if(m.type==='hello'){subscribers.set(m.id,performance.now()+12000);if(!timer)timer=setInterval(send,100);send();}
   else if(m.type==='bye'){subscribers.delete(m.id);if(!subscribers.size&&timer){clearInterval(timer);timer=0;}}
  };
  document.addEventListener('seyveo:assistant-presence',()=>{if(subscribers.size)send()});
  document.addEventListener('seyveo:music-state',()=>{if(subscribers.size)send()});
  window.addEventListener('pagehide',()=>{if(timer)clearInterval(timer);timer=0;subscribers.clear()});
 })();
let frame=null,ready=false,first=false,failed=false,retries=0,loadTimer=0,timer=0,queued=0,engineSize=0;
let snapshot=null,targets=[],lastInfo=null,lastSample=0,chatCanvas=null,chatPhase='',chatUntil=0;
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
function visible(el){
 if(!el?.isConnected||!el.getClientRects().length)return false;
 const w=el.ownerDocument.defaultView,b=el.getBoundingClientRect();
 if(b.width<2||b.height<2||b.bottom<=0||b.right<=0||b.top>=w.innerHeight||b.left>=w.innerWidth)return false;
 for(let n=el;n;){if(n.hidden)return false;const c=w.getComputedStyle(n);if(c.display==='none'||c.visibility==='hidden'||Number(c.opacity)===0)return false;const root=n.getRootNode();n=n.parentElement||(root.host||null);}
 return true;
}
function getLab(){const d=document.getElementById('svSoundLabDialog');return d?.querySelector('#svSoundLabFrame')?.shadowRoot||null;}
function mountAll(){
 mount(document.getElementById('orb'),'home');
 mount(document.querySelector('#sayviMusicStage .sv-now-fallback'),'player');
 mount(document.querySelector('#svMusicHome .sv-music-scene'),'music-home');
 mount(document.getElementById('assistantButton'),'dock');
 mount(document.getElementById('sayviTopActions'),'chat');
 const root=getLab();if(root){
  if(!root.querySelector('style[data-signature-r162]')){
   const style=document.createElement('style');style.dataset.signatureR162='';
   style.textContent='.sv-live-orb[data-signature-mounted]{position:relative!important;background:transparent!important;box-shadow:none!important;border:0!important;filter:none!important}.sv-live-orb[data-signature-mounted]::before,.sv-live-orb[data-signature-mounted]::after{content:none!important;display:none!important}.sv-live-orb>canvas[data-seyveo-signature]{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;pointer-events:none!important;object-fit:contain!important}';
   root.append(style);
  }
  for(const el of root.querySelectorAll('.sv-live-orb')){el.dataset.signatureMounted='1';mount(el,'lab-mini');}
 }
}
function collect(){
 mountAll();
 const labDialog=document.getElementById('svSoundLabDialog'),lab=getLab(),chatOpen=document.getElementById('seyveoPersistentChat')?.open;
 if(chatCanvas&&!chatCanvas.isConnected){chatCanvas=null;chatPhase='';chatUntil=0;}
 let canvases=[];
 if(chatOpen){if(chatCanvas)canvases.push(chatCanvas);}
 else if(labDialog?.open&&lab){canvases.push(...lab.querySelectorAll('canvas[data-seyveo-signature]'));const hero=lab.querySelector('canvas#orb');if(hero)canvases.push(hero);}
 else canvases.push(...document.querySelectorAll('canvas[data-seyveo-signature]'));
 return [...new Set(canvases)].filter(visible).map(c=>{
  const b=c.getBoundingClientRect(),dpr=Math.max(1,c.ownerDocument.defaultView.devicePixelRatio||1);
  const labHero=c.id==='orb'&&c.getRootNode()!==document;
  const w=Math.max(1,Math.min(4096,Math.round(b.width*dpr))),h=Math.max(1,Math.min(4096,Math.round(b.height*dpr)));
  // Restore the pre-transfer Sound Lab paintOrb/paintLab composition.
  // Its visible radius was min(width*.44,height*.43)*.95*.80,
  // centred at 50% width / 45% height. R162 retains the same 1.105 camera margin.
  const cssSide=labHero?2*Math.min(b.width*.44,b.height*.43)*.95*.80*1.105:Math.min(b.width,b.height);
  const side=Math.max(1,Math.min(w,h,Math.round(cssSide*dpr)));
  const x=Math.floor((w-side)/2),y=Math.round(h*(labHero ? .45 : .5)-side/2);
  return {c,w,h,side,cssSide,x,y};
 });
}
function drawTarget(t,source,serial){
 const {c,w,h,side,x,y}=t;
 if(!c.isConnected||!source?.width)return;
 const old=painted.get(c);if(old?.serial===serial&&old.w===w&&old.h===h&&old.side===side&&old.x===x&&old.y===y&&c.width===w&&c.height===h)return;
 if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
 const g=qualityContext(c);if(!g)return;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 // Integer backing-pixel placement avoids a fractional second filter on rectangular targets.
 g.drawImage(source,x,y,side,side);
 c.dataset.signatureBuild='162-shared';c.dataset.signaturePainted='1';
 painted.set(c,{serial,w,h,side,x,y});
}
function redraw(){if(snapshot)for(const t of targets)drawTarget(t,snapshot,paintSerial);}
function fail(reason){
 clearTimeout(loadTimer);loadTimer=0;ready=false;first=false;failed=true;
 frame?.remove();frame=null;engineSize=0;setMode(snapshot?'r162-recovering':'r162-error');
 console.warn('SEYVEO R162:',reason);
 if(retries<2){retries++;setTimeout(()=>{failed=false;wake()},1800);}
}
window.SEYVEO_SIGNATURE_FRAME=Object.freeze({
 ready(w){if(w!==frame?.contentWindow)return;ready=true;setMode('r162-ready');if(suspended){api()?.suspend(true);clearTimeout(loadTimer);loadTimer=0;}wake();},
 present(w,source,info){
  if(w!==frame?.contentWindow||!source?.width||document.hidden||suspended)return;
  try{
   if(!snapshot)snapshot=document.createElement('canvas');
   const n=Math.max(1,Math.min(source.width,largestPixels||source.width));
   if(snapshot.width!==n||snapshot.height!==n){snapshot.width=snapshot.height=n;}
   const g=qualityContext(snapshot);g.globalCompositeOperation='copy';g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(source,0,0,n,n);
   paintSerial++;lastInfo={...info,sourcePixels:source.width,snapshotPixels:n};
   // Each live surface gets at most one resampling from the engine frame.
   // The largest surface can reuse the exact-sized snapshot; smaller surfaces
   // must not be downsampled again from an already reduced snapshot.
   for(const t of targets)drawTarget(t,(t.side===n||(source.width===n&&source.height===n))?snapshot:source,paintSerial);
   if(!first){first=true;retries=0;clearTimeout(loadTimer);loadTimer=0;setMode('r162-shared');}
  }catch(error){fail(error.message);}
 },
 lost(w){if(w!==frame?.contentWindow)return;setMode('r162-recovering');clearTimeout(loadTimer);loadTimer=setTimeout(()=>fail('WebGL restore timeout'),15000);},
 restored(w){if(w!==frame?.contentWindow)return;clearTimeout(loadTimer);loadTimer=0;first=false;wake();},
 error(w,reason){if(w===frame?.contentWindow)fail(reason);}
});
function ensureEngine(size){
 if(!frame&&!failed){
  const f=document.createElement('iframe');f.title='SEYVEO Signature R162 shared engine';f.tabIndex=-1;f.setAttribute('aria-hidden','true');
  f.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none;border:0;margin:0;padding:0;z-index:-1;';
  f.style.width=f.style.height=size+'px';engineSize=size;frame=f;suspended=false;lastState='';lastSample=0;
  f.src=engineURL;document.body.append(f);setMode('r162-loading');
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
function schedule(delay){clearTimeout(timer);if(!document.hidden)timer=setTimeout(()=>{timer=0;tick()},delay);}
function tick(){
 if(document.hidden)return;
 const previousTargets=targets;
 targets=collect();largestPixels=Math.max(0,...targets.map(t=>t.side));
 const layoutChanged=targets.length!==previousTargets.length||targets.some(t=>!previousTargets.some(p=>p.c===t.c&&p.w===t.w&&p.h===t.h&&p.side===t.side&&p.x===t.x&&p.y===t.y));
 if(!targets.length){if(!suspended){api()?.suspend(true);suspended=true;}schedule(600);return;}
 // Match the largest visible surface at native CSS size, bounded by 4K
 // physical pixels; do not inflate to a 16px bucket and rescale AA output.
 const dpr=Math.max(1,window.devicePixelRatio||1);
 const size=Math.max(64,Math.min(Math.floor(4096/dpr),Math.ceil(Math.max(...targets.map(t=>t.cssSide)))));
 ensureEngine(size);
 const e=api();if(e&&suspended){suspended=false;e.suspend(false);lastState='';if(!first&&!loadTimer)loadTimer=setTimeout(()=>fail('Initial frame timeout'),35000);}
 redraw();
 // The cached frame is only a temporary resize/handoff preview. Ask for
 // a fresh native frame even if the largest surface did not change size.
 if(layoutChanged&&e&&ready&&!suspended)e.refresh?.();
 const packet=sample(),now=performance.now();
 if(e&&(packet.state!==lastState||now-lastSample>=100)){
  if(packet.state==='idle'){if(lastState!=='idle')e.idle();}
  else e.setActivity(packet);
  lastState=packet.state;lastSample=now;
 }
 if(e&&pulseUntil>now&&packet.state==='idle'&&e.pulse?.()){pulseUntil=0;lastPulse=now;}
 schedule(packet.state==='idle'&&ready?450:100);
}
function wake(){clearTimeout(timer);timer=0;if(!queued&&!document.hidden)queued=requestAnimationFrame(()=>{queued=0;tick()});}
function sleep(){clearTimeout(timer);timer=0;if(queued)cancelAnimationFrame(queued);queued=0;api()?.suspend(true);suspended=true;}
function pulse(){const now=performance.now();if(now-lastPulse>15000||!lastPulse)pulseUntil=now+1800;wake();}
window.SEYVEO_SIGNATURE=Object.freeze({presence,pulse,wake,mount,paint:()=>false,paintLab:()=>true,hdrPaint:noop,qualityContext,attachChat,detachChat,chatPresence,getGraphicsInfo:()=>({mode:'r162-shared',ready,first,failed,scenes:frame?1:0,surfaces:targets.map(t=>t.c.dataset.seyveoSignature||'lab-hero'),fps:Number(lastInfo?.fps)||0,info:lastInfo})});
for(const event of ['seyveo:music-state','seyveo:music-view','seyveo:route-changed','seyveo:assistant-presence'])document.addEventListener(event,wake);
for(const event of ['play','playing','pause','ended','emptied','error'])document.addEventListener(event,e=>{if(e.target?.id==='sayviMusicAudio')wake()},true);
for(const event of ['hashchange','popstate','pageshow','resize'])window.addEventListener(event,wake);
document.addEventListener('visibilitychange',()=>{if(document.hidden)sleep();else wake()});
window.addEventListener('pagehide',sleep);
new MutationObserver(records=>{if(records.some(r=>r.type==='attributes'&&r.target.tagName==='DIALOG'||r.type==='childList'&&[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&n.matches?.('dialog,#svSoundLabFrame'))))wake()}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
setMode('r162-loading');
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wake,{once:true});else wake();
})();
