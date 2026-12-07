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
 if(!C){w.SEYVEO_MOBILE_AUDIO=Object.freeze({needsGraph,available:false,active:()=>false,diagnostics:()=>({reason:needsGraph?'no-context':'native-volume'})});return}
 const proto=w.HTMLMediaElement.prototype;
 const keys=['src','currentSrc','currentTime','duration','paused','ended','error','readyState','seeking','playbackRate','buffered','seekable','networkState','muted','defaultPlaybackRate'];
 const descriptors=Object.fromEntries(keys.map(k=>[k,Object.getOwnPropertyDescriptor(proto,k)]).filter(x=>x[1]?.get));
 const hostRaw={play:host.play.bind(host),pause:host.pause.bind(host),load:host.load.bind(host),get:host.getAttribute.bind(host),remove:host.removeAttribute.bind(host)};
 // Native desktop transport can retain a deck that is already playing.
 // Keep the original DOM element as the public event/transport facade.
 let nativeDeck=null;
 const raw={play:()=>nativeDeck?nativeDeck.play():hostRaw.play(),pause:()=>nativeDeck?nativeDeck.pause():hostRaw.pause(),load:()=>nativeDeck?nativeDeck.load():hostRaw.load(),get:k=>nativeDeck?nativeDeck.getAttribute(k):hostRaw.get(k),remove:k=>nativeDeck?nativeDeck.removeAttribute(k):hostRaw.remove(k)};
 const getRaw=k=>descriptors[k]?.get.call(nativeDeck||host);
 const setRaw=(k,v)=>descriptors[k]?.set?.call(nativeDeck||host,v);
 let studioRequested=false,studioBus=null,studioOutput=null,studioInput=null,studioDry=null,studioWet=null,studioMix=null,studioEnabled=false,studioPreview=false;let ctx=null,local=null,node=null,gain=null,transportGain=null,routed=false,gestureAt=0,watch=0,resuming=null,routeEpoch=0,reason='awaiting-gesture',fallbacks=0,backgroundTransfers=0,systemStarts=0,nativeRestore=null,returnJob=null,foregroundReturns=0,returnFailures=0;
 // Feature-detected; older iOS releases need no unsupported API calls.
 try{if(ios&&w.navigator.audioSession)w.navigator.audioSession.type='playback'}catch{}
 const events=['loadstart','loadedmetadata','loadeddata','durationchange','canplay','canplaythrough','play','playing','pause','ended','timeupdate','seeking','seeked','waiting','stalled','suspend','emptied','error','progress','ratechange','volumechange','abort'];
 const emit=()=>d.dispatchEvent(new w.CustomEvent('seyveo:audio-route'));
 const isLocal=src=>typeof src==='string'&&src.indexOf('blob:')===0;
 const stopWatch=()=>{w.clearTimeout(watch);watch=0};
 function cancelReturn(){if(!returnJob)return;returnJob=null;dropLocal()}
 function dropLocal(){
  if(!local)return;
  try{local.pause();local.removeAttribute('src');local.load()}catch{}
 }
 function directFallback(why='fallback',restorePlayback=true){
  if(!routed)return;
  reason=why;fallbacks++;++routeEpoch;resuming=null;
  const src=local.getAttribute('src'),pos=local.currentTime,playing=!local.paused&&!local.ended;
  stopWatch();routed=false;dropLocal();
  nativeRestore=null;
  if(src){
   const token={src,pos,epoch:routeEpoch};nativeRestore=token;
   const restore=()=>{if(nativeRestore!==token||routed||routeEpoch!==token.epoch||raw.get('src')!==src)return;
    const duration=getRaw('duration');if(!Number.isFinite(duration)||duration<=0)return;
    try{if(Math.abs(getRaw('currentTime')-pos)>.12)setRaw('currentTime',Math.min(pos,Math.max(0,duration-.05)))}catch{}
    nativeRestore=null;
   };
   host.addEventListener('loadedmetadata',restore,{once:true});setRaw('src',src);
   try{if(pos>0)setRaw('currentTime',pos)}catch{}
   if(getRaw('readyState')>=1)restore();
  }
  emit();
  if(restorePlayback&&playing&&src){try{Promise.resolve(raw.play()).catch(()=>{reason='background-play-rejected';emit()})}catch{reason='background-play-rejected';emit()}}
 }
 function wake(){
  if(!ctx)return;
  if(ctx.state==='running'){stopWatch();resuming=null;if(routed)reason='web-audio';return}
  if(resuming)return;
  const epoch=routeEpoch,context=ctx;
  let p;
  try{p=Promise.resolve(context.resume())}catch{if(routed)directFallback('resume-error');return}
  resuming=p;
  p.then(()=>{if(resuming===p)resuming=null;if(epoch===routeEpoch&&routed&&context.state==='running'){reason='web-audio';stopWatch();emit()}},()=>{if(resuming===p)resuming=null;if(epoch===routeEpoch&&routed)directFallback('resume-rejected')});
  if(!watch)watch=w.setTimeout(()=>{watch=0;if(epoch===routeEpoch&&routed&&context.state!=='running')directFallback('resume-timeout')},3500);
 }
 function bindLocalEvents(deck){for(const name of events)deck.addEventListener(name,()=>{if(routed&&local===deck)host.dispatchEvent(new w.Event(name))})}
 function setup(){
  if(ctx&&local&&gain)return true;
  try{
   ctx=new C();local=new w.Audio();local.preload='auto';local.playsInline=true;
   gain=ctx.createGain();transportGain=ctx.createGain();node=ctx.createMediaElementSource(local);node.connect(gain);gain.connect(transportGain);studioBus=ctx.createGain();studioDry=ctx.createGain();studioWet=ctx.createGain();studioMix=ctx.createGain();studioDry.gain.value=1;studioWet.gain.value=0;transportGain.connect(studioBus);studioBus.connect(studioDry);studioDry.connect(studioMix);studioWet.connect(studioMix);studioMix.connect(ctx.destination);if(!needsGraph)local.volume=1;
   // Give WebKit a document-owned media element for its media session.
   local.hidden=true;local.setAttribute('aria-hidden','true');local.setAttribute('playsinline','');host.parentNode.insertBefore(local,host.nextSibling);
   bindLocalEvents(local);
   ctx.addEventListener('statechange',()=>{if(!routed)return;if(ctx.state==='running'){reason='web-audio';stopWatch();return}if(!local.paused){if(d.hidden){backgroundTransfers++;directFallback('background-interruption')}else wake()}});
   return true;
  }catch{reason='setup-failed';try{ctx?.close()?.catch(()=>{})}catch{}try{local?.remove()}catch{}ctx=null;local=null;node=null;gain=null;transportGain=null;studioBus=null;studioDry=null;studioWet=null;studioMix=null;return false}
 }
 function prepare(){
  if(!needsGraph&&!studioRequested)return false;
  if(!needsGraph&&host.sinkId&&host.sinkId!=='default')return false;
  if(routed){wake();return true}
  cancelReturn();
  const src=raw.get('src');
  const recent=Date.now()-gestureAt<900||w.navigator.userActivation?.isActive;
  if(!isLocal(src)){reason='non-local';return false}if(d.hidden){reason='background';return false}if(!recent){if(!fallbacks)reason='awaiting-gesture';return false}
  if(!setup())return false;
  nativeRestore=null;
  const pos=getRaw('currentTime')||0;
  routed=true;++routeEpoch;reason='starting-context';
  // Resume inside the original trusted gesture before touching media sources.
  wake();if(!routed)return false;
  raw.pause();raw.remove('src');raw.load();
  if(pos>0)local.addEventListener('loadedmetadata',()=>{if(routed&&local.getAttribute('src')===src)try{local.currentTime=Math.min(pos,Math.max(0,local.duration-.05))}catch{}},{once:true});
  if(!needsGraph){local.volume=1;gain.gain.value=host.volume;transportGain.gain.value=1}local.src=src;emit();return routed;
 }
 function assign(src){
  cancelReturn();nativeRestore=null;
  if(routed&&isLocal(src)&&ctx?.state==='running'&&!d.hidden){local.src=src;return}
  if(routed){routed=false;++routeEpoch;resuming=null;stopWatch();dropLocal();reason=isLocal(src)?'context-not-ready':'non-local'}
  setRaw('src',src);emit();
 }
 function promoteNativeDeck(deck,src){
  if(needsGraph||routed||studioRequested||d.hidden||!deck||deck.paused||deck.ended||deck.seeking||deck.readyState<3||!isLocal(src)||deck.getAttribute('src')!==src||host.remote?.state==='connected'||host.remote?.state==='connecting'||host.webkitCurrentPlaybackTargetIsWireless||host.sinkId&&host.sinkId!=='default')return false;
  const previous=nativeDeck;
  try{
   deck.hidden=true;deck.playsInline=true;deck.setAttribute('aria-hidden','true');deck.setAttribute('playsinline','');
   if(!deck.parentNode)host.parentNode.insertBefore(deck,host.nextSibling);
   for(const name of events)deck.addEventListener(name,()=>{if(nativeDeck===deck&&!routed)host.dispatchEvent(new w.Event(name))});
   if(deck.remote?.addEventListener)for(const name of ['connecting','connect','disconnect'])deck.remote.addEventListener(name,()=>{if(nativeDeck===deck&&!routed)host.dispatchEvent(new w.Event('webkitcurrentplaybacktargetiswirelesschanged'))});
  }catch{return false}
  nativeDeck=deck;
  // Release only the outgoing media. No pause, seek, load or play on incoming deck.
  try{if(previous){previous.pause();previous.removeAttribute('src');previous.load();previous.remove()}else{hostRaw.pause();hostRaw.remove('src');hostRaw.load()}}catch{}
  return true;
 }
 const own={};
 for(const [k,descriptor] of Object.entries(descriptors)){
  own[k]={configurable:true,get:()=>routed?local[k]:getRaw(k)};
  if(descriptor.set)own[k].set=v=>{if(k==='src')assign(v);else if(routed)local[k]=v;else setRaw(k,v)};
 }
 const volumeDescriptor=Object.getOwnPropertyDescriptor(proto,'volume');
 if(volumeDescriptor?.get&&volumeDescriptor?.set)own.volume={configurable:true,get:()=>volumeDescriptor.get.call(nativeDeck||host),set:v=>volumeDescriptor.set.call(nativeDeck||host,v)};
 for(const key of ['sinkId','remote','webkitCurrentPlaybackTargetIsWireless']){
  const descriptor=Object.getOwnPropertyDescriptor(proto,key);
  if(descriptor?.get)own[key]={configurable:true,get:()=>descriptor.get.call(nativeDeck||host)};
 }
 const nativeSetSink=typeof host.setSinkId==='function'?host.setSinkId.bind(host):null;
 if(nativeSetSink)own.setSinkId={configurable:true,value:id=>nativeDeck?nativeDeck.setSinkId(id):nativeSetSink(id)};
 Object.assign(own,{
  play:{configurable:true,value:function(){
   prepare();if(!routed)return raw.play();
   const selected=local.getAttribute('src');
   const retry=error=>{if(!routed||local.getAttribute('src')!==selected)throw error;directFallback('local-play-rejected',false);return raw.play()};
   try{return Promise.resolve(local.play()).catch(retry)}catch(error){return retry(error)}
  }},
  pause:{configurable:true,value:function(){cancelReturn();return routed?local.pause():raw.pause()}},
  load:{configurable:true,value:function(){return routed?local.load():raw.load()}},
  getAttribute:{configurable:true,value:function(k){return routed&&String(k).toLowerCase()==='src'?local.getAttribute(k):raw.get(k)}},
  removeAttribute:{configurable:true,value:function(k){if(String(k).toLowerCase()==='src'){cancelReturn();nativeRestore=null}return routed&&String(k).toLowerCase()==='src'?local.removeAttribute(k):raw.remove(k)}}
 });
 try{Object.defineProperties(host,own)}catch{for(const k of Object.keys(own))try{delete host[k]}catch{}w.SEYVEO_MOBILE_AUDIO=Object.freeze({needsGraph,available:false,active:()=>false,diagnostics:()=>({reason:'bridge-install-failed'})});return}
 for(const name of events)host.addEventListener(name,e=>{if((routed||nativeDeck)&&e.isTrusted){e.stopImmediatePropagation()}},true);
 // Preserve the graph when iOS keeps it running. Switch only on actual
 // context interruption, not just because the display was locked.
 function enterBackground(){cancelReturn();if(!ios||!d.hidden||!routed||ctx?.state==='running')return;backgroundTransfers++;directFallback('background-native')}
 function recoverForeground(){
  if((!ios&&!studioRequested)||d.hidden||routed||returnJob||!ctx||!local||getRaw('paused')||getRaw('ended')||nativeRestore)return;
  if(!needsGraph&&host.sinkId&&host.sinkId!=='default')return;
  const src=raw.get('src');if(!isLocal(src))return;
  const job={src,epoch:routeEpoch};returnJob=job;
  const valid=()=>returnJob===job&&!routed&&!d.hidden&&routeEpoch===job.epoch&&raw.get('src')===src&&!getRaw('paused')&&!getRaw('ended');
  let watchdog=0;
  const fail=()=>{w.clearTimeout(watchdog);if(returnJob===job){returnFailures++;cancelReturn();emit()}};
  watchdog=w.setTimeout(fail,4000);
  // Keep the native stream audible while preparing a silent graph stream.
  const wait=(event,condition)=>new Promise((resolve,reject)=>{
   let timer=0;const done=ok=>{local.removeEventListener(event,check);w.clearTimeout(timer);ok?resolve():reject(Error('route not ready'))};
   const check=()=>{if(!valid())done(false);else if(condition())done(true)};
   local.addEventListener(event,check);timer=w.setTimeout(()=>done(false),1800);check();
  });
  try{const p=gain.gain;p.cancelScheduledValues(ctx.currentTime);p.setValueAtTime(0,ctx.currentTime);transportGain.gain.cancelScheduledValues(ctx.currentTime);transportGain.gain.setValueAtTime(1,ctx.currentTime);if(!needsGraph)local.volume=1;local.src=src;
   Promise.resolve(ctx.resume()).then(()=>wait('loadedmetadata',()=>local.readyState>=1)).then(()=>{
    if(!valid())throw Error('route changed');
    const pos=getRaw('currentTime');local.currentTime=Math.min(pos,Math.max(0,local.duration-.05));
    return Promise.resolve(local.play());
   }).then(()=>wait('seeked',()=>!local.seeking&&local.readyState>=3)).then(()=>{
    if(!valid()||ctx.state!=='running'||local.paused)throw Error('route changed');
    if(Math.abs(local.currentTime-getRaw('currentTime'))>.3)throw Error('route position mismatch');
    w.clearTimeout(watchdog);returnJob=null;routed=true;++routeEpoch;reason='web-audio';foregroundReturns++;
    raw.pause();raw.remove('src');raw.load();if(!needsGraph){local.volume=1;gain.gain.setValueAtTime(host.volume,ctx.currentTime)}emit();
   }).catch(fail);
  }catch{fail()}
 }
 for(const name of ['pointerdown','touchend','click','keydown'])d.addEventListener(name,()=>{gestureAt=Date.now();if(routed&&ctx?.state!=='running')wake();else if(!routed&&!d.hidden)recoverForeground()},{capture:true,passive:true});
 function systemPlay(){
  systemStarts++;
  if(ios&&routed&&ctx?.state!=='running'){
   if(routed)directFallback('system-native',false);
   return raw.play();
  }
  if(routed){wake();return local.play()}
  return raw.play();
 }
 d.addEventListener('visibilitychange',()=>{if(d.hidden)enterBackground();else if(routed&&!local.paused)wake();else if(!routed)recoverForeground()});
 w.addEventListener('pagehide',enterBackground);
 // Passive, lazy output spectrum tap. Never insert nodes into the audible path.
 let visualAnalyser=null,visualBins=null,visualPlan=null,visualContext=null;
 const visualEdges=[35,90,180,360,720,1440,2880,5760,16000];
 function readOutputSpectrum(target){
  if(!routed||ctx?.state!=='running'||local?.paused||local?.ended||!target||target.length!==8)return false;
  try{
   if(visualContext!==ctx||!visualAnalyser){
    visualAnalyser=ctx.createAnalyser();visualAnalyser.fftSize=4096;visualAnalyser.smoothingTimeConstant=.35;
    studioMix.connect(visualAnalyser);
    visualContext=ctx;visualBins=new Float32Array(visualAnalyser.frequencyBinCount);
    const step=ctx.sampleRate/visualAnalyser.fftSize;
    visualPlan=visualEdges.slice(0,8).map((lo,i)=>[Math.max(1,Math.ceil(lo/step)),Math.min(visualBins.length-1,Math.ceil(visualEdges[i+1]/step)-1)]);
   }
   visualAnalyser.getFloatFrequencyData(visualBins);
   for(let i=0;i<8;i++){
    const [lo,hi]=visualPlan[i];let peak=-Infinity;
    for(let k=lo;k<=hi;k++)if(Number.isFinite(visualBins[k]))peak=Math.max(peak,visualBins[k]);
    target[i]=Number.isFinite(peak)?Math.pow(Math.max(0,Math.min(1,(peak+82)/64)),1.15):0;
   }
   return true;
  }catch{return false}
 }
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
  try{level=context.createGain();level.gain.value=0;level.connect(studioBus)}catch{return null}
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
  let deck,source,level,transport;
  try{deck=new w.Audio();deck.preload='auto';deck.playsInline=true;if(!needsGraph)deck.volume=1;level=ctx.createGain();transport=ctx.createGain();level.gain.value=0;transport.gain.value=1;source=ctx.createMediaElementSource(deck);source.connect(level);level.connect(transport);transport.connect(studioBus);secondary.set(deck,{source,level,transport});return deck}catch{try{source?.disconnect();level?.disconnect();transport?.disconnect()}catch{}return null}
 }
 function setTransport(value){if(!routed||!transportGain)return false;const p=transportGain.gain,t=ctx.currentTime;try{p.cancelScheduledValues(t);p.setValueAtTime(Math.max(0,Math.min(1,value)),t);return true}catch{return false}}
 function rampTransport(from,to,ms){if(!routed||!transportGain||ctx?.state!=='running')return false;const p=transportGain.gain,t=ctx.currentTime;try{p.cancelScheduledValues(t);p.setValueAtTime(Math.max(0,Math.min(1,from)),t);p.linearRampToValueAtTime(Math.max(0,Math.min(1,to)),t+ms/1000);return true}catch{return false}}
 function promoteGraphDeck(deck,src){
  const entry=secondary.get(deck);
  if(ios||!routed||ctx?.state!=='running'||d.hidden||!entry?.transport||!isLocal(src)||deck.getAttribute('src')!==src||deck.paused||deck.ended||deck.seeking||deck.readyState<3)return false;
  const previous=local,previousNode=node,previousGain=gain,previousTransport=transportGain;
  try{deck.hidden=true;deck.setAttribute('aria-hidden','true');deck.setAttribute('playsinline','');if(!deck.parentNode)host.parentNode.insertBefore(deck,host.nextSibling);bindLocalEvents(deck)}catch{return false}
  // The incoming source, gain and transport are already connected to the studio bus.
  // Change only ownership. Do not pause, load, seek or reconnect the playing deck.
  secondary.delete(deck);local=deck;node=entry.source;gain=entry.level;transportGain=entry.transport;
  try{previous.pause();previous.removeAttribute('src');previous.load();previous.remove()}catch{}
  try{previousNode.disconnect();previousGain.disconnect();previousTransport.disconnect()}catch{}
  return true;
 }
 function deckGain(deck,value){const entry=secondary.get(deck);if(!entry||ctx?.state!=='running')return false;const param=entry.level.gain,t=ctx.currentTime,target=Math.min(1,Math.max(0,value));try{param.cancelScheduledValues(t);param.setTargetAtTime(target,t,.006)}catch{param.value=target}return true}
 function releaseDeck(deck){const entry=secondary.get(deck);if(!entry)return;secondary.delete(deck);try{entry.source?.disconnect()}catch{}try{entry.level.disconnect()}catch{}try{entry.transport?.disconnect()}catch{}}
 // V585: retry only an existing interrupted graph; never initiate transport.
 function recoverInterrupted(){
  if(d.hidden||!routed||!ctx||!local||local.paused||local.ended||local.seeking||local.error||local.muted||secondary.size||returnJob)return 'blocked';
  if(ctx.state==='running')return 'running';
  if(!['suspended','interrupted'].includes(ctx.state))return 'blocked';
  if(resuming||watch)return 'pending';
  wake();return routed?'requested':'fallback';
 }
 function requestStudio(){studioRequested=true;if(!setup())return false;if(!routed)recoverForeground();return true}
 function studioGraph(){return ctx&&studioBus?{context:ctx,input:studioBus}:null}
 function studioBlend(){
  if(!studioDry||!studioWet||!ctx)return;
  const wet=!!studioOutput&&(studioEnabled||studioPreview),t=ctx.currentTime;
  for(const [param,target] of [[studioDry.gain,wet?0:1],[studioWet.gain,wet?1:0]]){
   try{if(ctx.state!=='running'){param.cancelScheduledValues(t);param.setValueAtTime(target,t)}else{
    if(typeof param.cancelAndHoldAtTime==='function')param.cancelAndHoldAtTime(t);else{const from=param.value;param.cancelScheduledValues(t);param.setValueAtTime(from,t)}
    param.linearRampToValueAtTime(target,t+.18)
   }}catch{param.value=target}
  }
 }
 function setStudioEnabled(on){studioEnabled=!!on;studioBlend();emit()}
 function setStudioPreview(on){studioPreview=!!on;studioBlend();emit()}
 function attachStudio(input,output){if(!studioBus||!studioMix||!input||!output)return false;if(studioInput===input&&studioOutput===output)return true;if(studioInput)return false;try{studioBus.connect(input);output.connect(studioWet);studioInput=input;studioOutput=output;studioBlend();return true}catch{try{studioBus.disconnect(input)}catch{}try{output.disconnect(studioWet)}catch{}studioInput=studioOutput=null;try{studioBlend()}catch{}return false}}
 w.SEYVEO_MOBILE_AUDIO=Object.freeze({recoverInterrupted,requestStudio,studioGraph,attachStudio,setStudioEnabled,setStudioPreview,studioActive:()=>!!studioOutput&&(studioEnabled||studioPreview)&&routed&&ctx?.state==='running',studioMode:()=>!!(studioEnabled||studioPreview),needsGraph,available:true,active:()=>routed,ready:()=>routed&&ctx?.state==='running',diagnostics:()=>({sampleRate:routed?ctx?.sampleRate??null:null,contextState:ctx?.state??null,reason,fallbacks,backgroundTransfers,systemStarts,foregroundReturns,returnFailures}),ios,prepare,systemPlay,setTransport,rampTransport,readOutputSpectrum,isDecoding:()=>decodeBusy,setGain(v,immediate=false){if(!routed||!gain)return false;const target=Math.min(1,Math.max(0,v)),param=gain.gain;try{const now=ctx.currentTime;param.cancelScheduledValues(now);if(immediate||ctx.state!=='running')param.setValueAtTime(target,now);else param.setTargetAtTime(target,now,.006)}catch{param.value=target}return true},createDeck,prepareMixBuffer,createBufferDeck,deckGain,releaseDeck,promoteNativeDeck,promoteGraphDeck});
})(window);
