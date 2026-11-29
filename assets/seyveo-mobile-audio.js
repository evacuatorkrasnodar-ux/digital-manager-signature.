/* SEYVEO mobile local-audio bridge.
 * Only devices without a writable media-element volume use this route.
 * The original audio element stays the public transport and the direct radio
 * player. Local blob URLs alone may enter the Web Audio graph.
 */
(function(w){
 'use strict';
 const d=w.document,host=d.getElementById('sayviMusicAudio');
 if(!host||w.SEYVEO_MOBILE_AUDIO)return;
 const C=w.AudioContext||w.webkitAudioContext;
 const ios=/iPhone|iPad|iPod/i.test(w.navigator.userAgent||'')||(w.navigator.platform==='MacIntel'&&w.navigator.maxTouchPoints>1);
 let nativeGain=false;try{const v=host.volume;host.volume=.5;nativeGain=Math.abs(host.volume-.5)<.01;host.volume=v}catch{}
 const needsGraph=ios||!nativeGain;
 if(!needsGraph||!C){w.SEYVEO_MOBILE_AUDIO=Object.freeze({needsGraph,available:false,active:()=>false});return}
 const proto=w.HTMLMediaElement.prototype;
 const keys=['src','currentSrc','currentTime','duration','paused','ended','error','readyState','seeking','playbackRate','buffered','seekable','networkState','muted','defaultPlaybackRate'];
 const descriptors=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(proto,k)]).filter(x=>x[1]?.get));
 const raw={play:host.play.bind(host),pause:host.pause.bind(host),load:host.load.bind(host),get:host.getAttribute.bind(host),remove:host.removeAttribute.bind(host)};
 const getRaw=k=>descriptors[k]?.get.call(host);
 const setRaw=(k,v)=>descriptors[k]?.set?.call(host,v);
 let ctx=null,local=null,node=null,gain=null,routed=false,gestureAt=0,watch=0;
 const events=['loadstart','loadedmetadata','loadeddata','durationchange','canplay','canplaythrough','play','playing','pause','ended','timeupdate','seeking','seeked','waiting','stalled','suspend','emptied','error','progress','ratechange','volumechange','abort'];
 const emit=()=>d.dispatchEvent(new w.CustomEvent('seyveo:audio-route'));
 const isLocal=src=>typeof src==='string'&&src.indexOf('blob:')===0;
 const stopWatch=()=>{w.clearTimeout(watch);watch=0};
 function dropLocal(){
  if(!local)return;
  try{local.pause();local.removeAttribute('src');local.load()}catch{}
 }
 function directFallback(){
  if(!routed)return;
  const src=local.getAttribute('src'),pos=local.currentTime,playing=!local.paused&&!local.ended;
  stopWatch();routed=false;dropLocal();
  if(src){if(pos>0)host.addEventListener('loadedmetadata',function restore(){try{setRaw('currentTime',Math.min(pos,Math.max(0,getRaw('duration')-.05)))}catch{}},{once:true});setRaw('src',src)}
  emit();
  if(playing&&src){try{Promise.resolve(raw.play()).catch(()=>{})}catch{}}
 }
 function wake(){
  if(!ctx||ctx.state==='running')return;
  try{Promise.resolve(ctx.resume()).catch(()=>{if(routed)directFallback()})}catch{if(routed)directFallback()}
  stopWatch();watch=w.setTimeout(()=>{if(routed&&ctx.state!=='running')directFallback()},1800);
 }
 function setup(){
  if(ctx&&local&&gain)return true;
  try{
   ctx=new C();local=new w.Audio();local.preload='metadata';
   gain=ctx.createGain();node=ctx.createMediaElementSource(local);node.connect(gain);gain.connect(ctx.destination);
   for(const name of events)local.addEventListener(name,()=>{if(routed)host.dispatchEvent(new w.Event(name))});
   ctx.addEventListener('statechange',()=>{if(!routed)return;if(ctx.state==='running'){stopWatch();return}if(!local.paused){if(d.hidden)directFallback();else wake()}});
   return true;
  }catch{try{ctx?.close()?.catch(()=>{})}catch{}ctx=null;local=null;node=null;gain=null;return false}
 }
 function prepare(){
  if(routed){wake();return true}
  const src=raw.get('src');
  const recent=Date.now()-gestureAt<900||w.navigator.userActivation?.isActive;
  if(!isLocal(src)||!recent||d.hidden)return false;
  if(!setup())return false;
  const pos=getRaw('currentTime')||0;
  routed=true;
  raw.pause();raw.remove('src');raw.load();
  if(pos>0)local.addEventListener('loadedmetadata',()=>{if(routed&&local.getAttribute('src')===src)try{local.currentTime=Math.min(pos,Math.max(0,local.duration-.05))}catch{}},{once:true});
  local.src=src;wake();emit();return routed;
 }
 function assign(src){
  if(routed&&isLocal(src)&&ctx?.state==='running'&&!d.hidden){local.src=src;return}
  if(routed){routed=false;stopWatch();dropLocal()}
  setRaw('src',src);emit();
 }
 const own={};
 for(const [k,descriptor] of Object.entries(descriptors)){
  own[k]={configurable:true,get:()=>routed?local[k]:getRaw(k)};
  if(descriptor.set)own[k].set=v=>{if(k==='src')assign(v);else if(routed)local[k]=v;else setRaw(k,v)};
 }
 Object.assign(own,{
  play:{configurable:true,value:function(){
   prepare();if(!routed)return raw.play();
   const selected=local.getAttribute('src');
   const retry=error=>{if(!routed||local.getAttribute('src')!==selected)throw error;directFallback();return raw.play()};
   try{return Promise.resolve(local.play()).catch(retry)}catch(error){return retry(error)}
  }},
  pause:{configurable:true,value:function(){return routed?local.pause():raw.pause()}},
  load:{configurable:true,value:function(){return routed?local.load():raw.load()}},
  getAttribute:{configurable:true,value:function(k){return routed&&String(k).toLowerCase()==='src'?local.getAttribute(k):raw.get(k)}},
  removeAttribute:{configurable:true,value:function(k){return routed&&String(k).toLowerCase()==='src'?local.removeAttribute(k):raw.remove(k)}}
 });
 try{Object.defineProperties(host,own)}catch{for(const k of Object.keys(own))try{delete host[k]}catch{}w.SEYVEO_MOBILE_AUDIO=Object.freeze({needsGraph,available:false,active:()=>false});return}
 for(const name of events)host.addEventListener(name,e=>{if(routed&&e.isTrusted)e.stopImmediatePropagation()},true);
 for(const name of ['pointerdown','touchend','click','keydown'])d.addEventListener(name,()=>{gestureAt=Date.now();if(routed&&ctx?.state!=='running')wake()},{capture:true,passive:true});
 d.addEventListener('visibilitychange',()=>{if(routed&&!d.hidden&&!local.paused)wake()});
 const secondary=new WeakMap();
 // Decode only the beginning of an MP3 for the short crossfade. This avoids
 // a second HTML media autoplay request and avoids decoding an entire album.
 let decodeBusy=false;
 async function prepareMixBuffer(file){
  if(decodeBusy||w.SEYVEO_ADAPTIVE_SOUND?.isAnalysisBusy?.()||!routed||ctx?.state!=='running'||!file||!/\.mp3$/i.test(file.name||''))return null;
  decodeBusy=true;
  const context=ctx;
  try{
   const header=new Uint8Array(await file.slice(0,10).arrayBuffer());
   let start=0;
   if(header.length===10&&header[0]===73&&header[1]===68&&header[2]===51){
    if(header.slice(6,10).some(v=>v>127))return null;
    start=10+((header[6]<<21)|(header[7]<<14)|(header[8]<<7)|header[9]);
    if(header[3]===4&&(header[5]&16))start+=10;
   }
   if(start>=file.size)return null;
   const bytes=await file.slice(start,Math.min(file.size,start+768*1024)).arrayBuffer();
   if(ctx!==context||!routed||d.hidden)return null;
   const buffer=await new Promise((resolve,reject)=>{
    try{const p=context.decodeAudioData(bytes,resolve,reject);if(p?.then)p.then(resolve,reject)}catch(e){reject(e)}
   });
   return ctx===context&&routed&&!d.hidden&&buffer&&buffer.duration>=12&&buffer.duration<=180?buffer:null;
  }catch{return null}finally{decodeBusy=false;d.dispatchEvent(new w.CustomEvent('seyveo:mix-buffer-ready'))}
 }
 function createBufferDeck(buffer){
  if(!routed||ctx?.state!=='running'||!buffer)return null;
  const context=ctx;
  let source=null,level=null,started=0,position=0,playing=false,ended=false;
  try{level=context.createGain();level.gain.value=0;level.connect(context.destination)}catch{return null}
  const elapsed=()=>Math.min(buffer.duration,playing?position+Math.max(0,context.currentTime-started):position);
  const deck={
   get currentTime(){return elapsed()},get duration(){return buffer.duration},
   get paused(){return !playing},get ended(){return ended||elapsed()>=buffer.duration},get readyState(){return 4},
   play(){
    if(playing)return Promise.resolve();
    try{source=context.createBufferSource();source.buffer=buffer;source.connect(level);
     secondary.set(deck,{source,level});started=context.currentTime;playing=true;ended=false;
     source.onended=()=>{if(playing){position=buffer.duration;playing=false;ended=true}};
     source.start(0,position);return Promise.resolve();
    }catch(error){playing=false;return Promise.reject(error)}
   },
   pause(){if(!playing)return;position=elapsed();playing=false;try{source.stop()}catch{}},
   addEventListener(){},removeAttribute(){},load(){}
  };
  secondary.set(deck,{source,level});
  return deck;
 }

 function createDeck(){
  if(!routed||ctx?.state!=='running')return null;
  let deck,source,level;
  try{deck=new w.Audio();deck.preload='auto';level=ctx.createGain();level.gain.value=0;source=ctx.createMediaElementSource(deck);source.connect(level);level.connect(ctx.destination);secondary.set(deck,{source,level});return deck}catch{try{source?.disconnect();level?.disconnect()}catch{}return null}
 }
 function deckGain(deck,value){const entry=secondary.get(deck);if(!entry||ctx?.state!=='running')return false;entry.level.gain.value=Math.min(1,Math.max(0,value));return true}
 function releaseDeck(deck){const entry=secondary.get(deck);if(!entry)return;secondary.delete(deck);try{entry.source?.disconnect()}catch{}try{entry.level.disconnect()}catch{}}
 w.SEYVEO_MOBILE_AUDIO=Object.freeze({needsGraph,available:true,active:()=>routed,ready:()=>routed&&ctx?.state==='running',diagnostics:()=>({sampleRate:routed?ctx?.sampleRate??null:null,contextState:routed?ctx?.state??null:null}),prepare,isDecoding:()=>decodeBusy,setGain(v,immediate=false){if(!routed||!gain)return false;const target=Math.min(1,Math.max(0,v)),param=gain.gain;try{const now=ctx.currentTime;param.cancelScheduledValues(now);if(immediate||ctx.state!=='running')param.setValueAtTime(target,now);else param.setTargetAtTime(target,now,.006)}catch{param.value=target}return true},createDeck,prepareMixBuffer,createBufferDeck,deckGain,releaseDeck});
})(window);
