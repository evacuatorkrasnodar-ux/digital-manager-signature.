/* SEYVEO Adaptive Sound v2: local, attenuation-only loudness matching.
 * Local Web Audio gain on restricted mobile devices; radio remains direct.
 * Full bounded K-weighted loudness and estimated true peak when possible;
 * RMS is a clearly identified fallback. */
(function(host,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 if(host)api.install(host);
})(typeof window!=='undefined'?window:null,function(){
 'use strict';
 const clamp=(n,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
 const MAX_BYTES=12*1024*1024,MAX_SECONDS=600,TARGET=-18,MIN_DB=-9;
 function estimate(buffer){
  if(!buffer||!Number.isFinite(buffer.duration)||buffer.duration<=0||buffer.duration>MAX_SECONDS||buffer.numberOfChannels<1||buffer.numberOfChannels>2)return null;
  let sum=0,count=0;
  for(let c=0;c<buffer.numberOfChannels;c++){
   const data=buffer.getChannelData(c),stride=Math.max(1,Math.floor(data.length/180000));
   for(let i=0;i<data.length;i+=stride){const x=data[i];if(Number.isFinite(x)){sum+=x*x;count++}}
  }
  if(!count||sum<=0)return null;
  const rmsDb=10*Math.log10(sum/count);
  // Never amplify quiet tracks or introduce clipping. Preserve musical dynamics.
  return {rmsDb,gain:10**(clamp(TARGET-rmsDb,MIN_DB,0)/20),method:'rms'};
 }
 function devicePolicy(mobile,memory){
  let tier=mobile?'economy':'desktop',passes=0,cooldown=0;
  const limit=()=>tier==='studio'?240:tier==='balanced'?180:tier==='economy'?30:memory<=2?90:memory<=4?180:300;
  function observe(ms,maxSlice,full,overload=false){
   const before=tier;
   if(!mobile)return false;
   if(overload||ms>9000||maxSlice>30){tier=tier==='studio'?'balanced':'economy';passes=0;cooldown=3;return before!==tier}
   if(cooldown>0){cooldown--;return false}
   if(memory>0&&memory<=2)return false;
   if(tier==='economy'){passes=ms<=1600&&maxSlice<=12?passes+1:0;if(passes>=2){tier='balanced';passes=0}}
   else if(tier==='balanced'&&full){passes=ms<=4200&&maxSlice<=15?passes+1:0;if(passes>=3){tier='studio';passes=0}}
   return before!==tier;
  }
  return {tier:()=>tier,limit,observe,passes:()=>passes};
 }
 function install(w){
  const d=w.document,audio=d.getElementById('sayviMusicAudio');
  if(!audio||w.SEYVEO_ADAPTIVE_SOUND)return;
  const key='seyveo-adaptive-sound-v1';
  const ios=/iPhone|iPad|iPod/i.test(w.navigator.userAgent||'')||(w.navigator.platform==='MacIntel'&&w.navigator.maxTouchPoints>1);
  const Offline=w.OfflineAudioContext||w.webkitOfflineAudioContext;
  const bridge=w.SEYVEO_MOBILE_AUDIO;
  const graphRequired=!!(ios||bridge?.needsGraph);
  const graphActive=()=>!!bridge?.active?.();
  const gainAvailable=()=>graphRequired?!!bridge?.active?.():true;
  const studioKey='seyveo-soundlab-source-normalization-v1';
  let musicPure=false,studioPure=true;try{musicPure=w.localStorage.getItem(key)==='pure';studioPure=w.localStorage.getItem(studioKey)!=='adaptive'}catch{}
  const scope=()=>bridge?.studioMode?.()?'studio':'music';let activeScope=scope(),pure=activeScope==='studio'?studioPure:musicPure;
  let base=audio.volume,fade=1,factor=1,expected=audio.volume,lastFile=null,phase='idle',result=null,generation=0,busy=false,pending=false,ramp=0;
  let transport=1,transportRamp=0,transportEpoch=0,pausing=false,startPending=false,graphEnvelope=false,fadeStarts=0,fadePauses=0;
  let voiceDuck=1,voiceRamp=0,mixGain=1,handoff=false,mixOverlap=false,lastStartAt=-Infinity;
  const startupDelay=ios?8000:3000;
  const startupBusy=()=>audio.paused||handoff||now()-lastStartAt<startupDelay;
  const cache=new WeakMap(),profiles=new WeakMap(),observed=new WeakSet(),observedFull=new WeakSet();
  const analysis=w.SEYVEO_AUDIO_ANALYSIS;
  const memory=w.navigator.deviceMemory||4;
  const mobile=ios||/Android/i.test(w.navigator.userAgent||'');
  // Start mobile playback conservatively; promote on measured performance.
  const policy=devicePolicy(mobile,memory);
  const canFull=duration=>!!analysis&&Number.isFinite(duration)&&duration>=.4&&duration<=policy.limit();
  const needsUpgrade=(data,duration)=>!!data&&data.analysisMode==='duration-unknown'&&canFull(duration);
  let profileBusy=false,analysisStage='idle';
  const perf={completed:0,cancelled:0,profileErrors:0,cacheHits:0,yields:0,maxSliceMs:0,lastMs:null,qualityChanges:0,qualityFallbacks:0};
  const abortAnalysis=()=>{const error=new Error('Analysis superseded');error.name='AbortError';throw error};
  const now=()=>w.performance?.now?.()??Date.now();
  const budgetMs=mobile||memory<=4?5:8;
  let waitingEpoch=0;
  audio.addEventListener('waiting',()=>{if(!audio.paused&&!audio.seeking&&audio.currentTime>1)waitingEpoch++});
  function makeCheckpoint(valid,stats){let start=now();return ()=>{
   if(!valid())abortAnalysis();const elapsed=now()-start;if(elapsed<budgetMs)return;
   stats.maxSlice=Math.max(stats.maxSlice,elapsed);stats.active+=elapsed;
   perf.maxSliceMs=Math.max(perf.maxSliceMs,elapsed);perf.yields++;
   if(mobile&&stats.full&&(stats.active>3500||now()-stats.started>9000||waitingEpoch!==stats.waiting)){const e=new Error('Analysis budget exceeded');e.name='QualityBudget';throw e}
   return new Promise(resolve=>w.setTimeout(resolve,0)).then(()=>{if(!valid())abortAnalysis();start=now()})
  }};
  function profileFor(file){return profiles.get(file)||null}
  // The next deck must use exactly the same correction as the main player.
  // Music preserves source loudness; studio keeps its existing calibrated normalization.
  // Measured peak protection takes precedence over the gentle 1.5 dB correction limit.
  function playbackGain(data){if(!Number.isFinite(data?.gain))return 1;if(activeScope==='studio')return data.gain;const peak=Number.isFinite(data.truePeakDb)?data.truePeakDb:data.peakDb;const ceiling=Number.isFinite(peak)?10**(Math.min(0,-1-peak)/20):1;return Math.min(1,ceiling,Math.max(10**(-1.5/20),data.gain));}
  function gainFor(selected){if(pure)return 1;const data=selected&&cache.get(selected);return Number.isFinite(data?.gain)?playbackGain(data):null}
  function peakFor(selected){const data=selected&&cache.get(selected);return !pure&&Number.isFinite(data?.truePeakDb)?10**(data.truePeakDb/20)*playbackGain(data):null}
  async function decodeAnalysis(selected,duration,valid,onLoudness){
   const started=now();if(!valid())abortAnalysis();analysisStage='decode';
   const fastMobile=policy.tier()==='economy';
   const full=canFull(duration)&&!d.hidden;
   const stats={full,started,active:0,maxSlice:0,waiting:waitingEpoch};
   const context=full?new Offline(2,1,48000):new Offline(1,1,16000);
   const bytes=await selected.arrayBuffer();if(!valid())abortAnalysis();
   const decoded=await new Promise((resolve,reject)=>{
    try{const p=context.decodeAudioData(bytes,resolve,reject);if(p?.then)p.then(resolve,reject)}catch(e){reject(e)}
   });
   if(!valid())abortAnalysis();const checkpoint=makeCheckpoint(valid,stats);analysisStage='loudness';
   let data=mobile||!full?estimate(decoded):null,budgetHit=false;
   if(mobile&&data&&valid())onLoudness?.({...data,analysisMode:'mobile-fast'});
   try{
   if(full)data=(await (analysis.measureAsync?analysis.measureAsync(decoded,checkpoint):analysis.measure(decoded)))||data||estimate(decoded);
   if(full&&Number.isFinite(data?.peakDb)&&analysis.truePeak&&analysis.protect){
    analysisStage='peak';try{const peak=await analysis.truePeak(decoded,data.peakDb,checkpoint);data=analysis.protect(data,peak)}catch(error){if(error?.name==='AbortError'||error?.name==='QualityBudget')throw error}
   }
   if(data)data={...data,analysisMode:data.method==='gated-lufs'?'full':!Number.isFinite(duration)?'duration-unknown':full?'measurement-fallback':fastMobile?'mobile-fast':'duration-limit'};
   if(analysis&&!d.hidden&&!profiles.has(selected)){analysisStage='profile';try{const p=await (analysis.profileAsync?analysis.profileAsync(decoded,checkpoint,{lightweight:fastMobile}):analysis.profile(decoded,{lightweight:fastMobile}));if(!valid())abortAnalysis();profiles.set(selected,p)}catch(error){if(error?.name==='AbortError'||error?.name==='QualityBudget')throw error;perf.profileErrors++}}
   }catch(error){if(error?.name!=='QualityBudget')throw error;budgetHit=true;perf.qualityFallbacks++;if(data)data={...data,analysisMode:data.method==='gated-lufs'?'full':'quality-budget'}}
   if(!valid())abortAnalysis();perf.completed++;perf.lastMs=now()-started;
   // A low-rate preload and a subsequent full measurement are different
   // workloads. Count each class once per track; do not promote on cache hits.
   const seen=full?observedFull:observed;
   if(!seen.has(selected)||budgetHit){seen.add(selected);if(policy.observe(perf.lastMs,stats.maxSlice,full&&!budgetHit,budgetHit||waitingEpoch!==stats.waiting))perf.qualityChanges++}
   return data;
  }
  async function prepareProfile(selected,duration){
   if(startupBusy())return;
   if(pure||!gainAvailable()||!Offline||profileBusy||busy||bridge?.isDecoding?.()||d.hidden||!selected||(cache.has(selected)&&!needsUpgrade(cache.get(selected),duration))||selected.size>MAX_BYTES||(Number.isFinite(duration)&&duration>MAX_SECONDS))return;
   profileBusy=true;const version=generation;
   const valid=()=>!pure&&!d.hidden&&(generation===version||file()===selected);
   try{const data=await decodeAnalysis(selected,duration,valid);cache.set(selected,data)}
   catch(error){if(error?.name==='AbortError')perf.cancelled++;else cache.set(selected,null)}
   finally{profileBusy=false;analysisStage='idle';if(pending){pending=false;analyse()}}
  }
  const file=()=>w.SEYVEO_MUSIC?.rhythmFile?.()||null;
  const emit=()=>d.dispatchEvent(new w.CustomEvent('seyveo:adaptive-sound'));
  const state=()=>({pure,musicPure,studioPure,scope:activeScope,phase,gain:factor,attenuationDb:result?Math.round(20*Math.log10(playbackGain(result))*10)/10:null,sampled:!!result?.sampled,lufs:result?.lufs??null,rmsDb:result?.rmsDb??null,analysisMode:result?.analysisMode??null,peakDb:result?.peakDb??null,truePeakDb:result?.truePeakDb??null,truePeakCeiling:result?.truePeakCeiling??null,truePeakRate:result?.truePeakRate??null,truePeakExtraDb:result?.truePeakExtraDb??null,method:result?.method??null,supported:gainAvailable()&&!!Offline,gainAvailable:gainAvailable(),mixAvailable:gainAvailable()&&(!(graphRequired||graphActive())||!!bridge?.ready?.()),graph:!!bridge?.active?.()});
  function apply(){
   if(!gainAvailable())return false;
   const target=clamp(base*factor*fade*transport*voiceDuck*mixGain);
   if(graphActive()){if(!graphEnvelope)bridge.setTransport?.(transport);return bridge.setGain(clamp(base*factor*fade*voiceDuck*mixGain),audio.paused)}
   expected=target;
   try{audio.volume=target}catch{return false}
   if(Math.abs(audio.volume-target)>.025){expected=audio.volume;return false}return true;
  }
  function stopRamp(){if(ramp){w.clearInterval(ramp);ramp=0}}
  function changeGain(target,smooth=false){
   stopRamp();
   if(!smooth||audio.paused||Math.abs(target-factor)<.001){factor=target;return apply()}
   const start=factor,at=Date.now();
   ramp=w.setInterval(()=>{
    const progress=clamp((Date.now()-at)/1800),ease=progress*progress*(3-2*progress);factor=start+(target-start)*ease;
    if(!apply()||progress===1){stopRamp();if(progress!==1){phase='unsupported';factor=1;apply();emit()}}
   },50);return true;
  }
  function setMixGain(v){if(!Number.isFinite(v)||!gainAvailable())return false;mixGain=clamp(v);return apply()}
  function beginHandoff(){handoff=true;return setMixGain(0)}
  function endHandoff(){if(handoff)lastStartAt=now();handoff=false}
  // The secondary deck is still playing when the outgoing element reaches its end.
  function mixLevel(){return clamp(base*fade*voiceDuck*((handoff||mixOverlap)&&!pausing?1:transport))}
  function notifyBaseVolume(){d.dispatchEvent(new w.CustomEvent('seyveo:volume-state',{detail:{baseVolume:base}}))}
  function setBaseVolume(v){if(!Number.isFinite(v)||!gainAvailable())return false;const before=base;base=clamp(v);const ok=apply();if(base!==before)notifyBaseVolume();return ok}
  function setFade(v){if(!Number.isFinite(v)||!gainAvailable())return false;fade=clamp(v);return apply()}
  function setVoiceDuck(v){if(!Number.isFinite(v)||!gainAvailable())return false;if(voiceRamp)w.clearInterval(voiceRamp);voiceRamp=0;const target=clamp(v),from=voiceDuck,at=Date.now();if(d.hidden||audio.paused||Math.abs(from-target)<.001){voiceDuck=target;return apply()}voiceRamp=w.setInterval(()=>{const t=clamp((Date.now()-at)/220);voiceDuck=from+(target-from)*t;if(!apply()||t===1){w.clearInterval(voiceRamp);voiceRamp=0}},25);return true}
  // Independent, reversible transport envelope. Hold silence after pause;
  // never reopen the gain until actual playback resumes or the source changes.
  const clock=()=>w.performance?.now?.()??Date.now();
  function cancelTransport(){
   ++transportEpoch;if(transportRamp){w.clearInterval(transportRamp);transportRamp=0}
   pausing=false;startPending=false;graphEnvelope=false;bridge?.setTransport?.(transport);
  }
  function resetTransportForSource(){
   cancelTransport();transport=1;apply();
  }
  function rampTransport(target,ms,done){
   if(transportRamp){w.clearInterval(transportRamp);transportRamp=0}
   const version=++transportEpoch,from=transport,at=clock();
   graphEnvelope=false;
   if(!gainAvailable()||!apply()){transport=target;apply();done?.();return}
   if(Math.abs(from-target)<.0001){transport=target;apply();done?.();return}
   graphEnvelope=!!(graphActive()&&bridge?.rampTransport?.(from,target,ms));
   if(target===0)fadePauses++;else fadeStarts++;
   transportRamp=w.setInterval(()=>{
    if(version!==transportEpoch)return;
    const t=clamp((clock()-at)/ms),ease=graphEnvelope?t:t*t*(3-2*t);
    transport=from+(target-from)*ease;
    const ok=graphEnvelope?gainAvailable():apply();
    if(t===1||!ok){w.clearInterval(transportRamp);transportRamp=0;graphEnvelope=false;transport=target;apply();done?.()}
   },16);
  }
  function beginFadeIn(){
   if(!startPending||pausing||audio.paused||!gainAvailable())return;
   startPending=false;rampTransport(1,ios?650:440);
  }
  function playSmooth(){
   if(graphRequired)bridge?.prepare?.();
   if(!gainAvailable()){cancelTransport();transport=1;return audio.play()}
   const reversing=pausing&&!audio.paused&&!audio.ended;
   if(reversing){cancelTransport();rampTransport(1,340);return Promise.resolve()}
   if(!audio.paused&&!audio.ended)return Promise.resolve();
   cancelTransport();transport=0;
   if(!apply()){transport=1;apply();return audio.play()}
   startPending=true;
   const version=transportEpoch;
   try{
    const p=audio.play();
    if(p?.then)return p.then(value=>{if(version===transportEpoch&&audio.readyState>=3)beginFadeIn();return value},error=>{if(version===transportEpoch){cancelTransport();transport=1;apply()}throw error});
    return p;
   }catch(error){cancelTransport();transport=1;apply();throw error}
  }
  function pauseSmooth(done){
   if(pausing)return;
   if(audio.paused||audio.ended||!gainAvailable()||d.hidden){
    cancelTransport();audio.pause();transport=0;apply();done?.();return;
   }
   cancelTransport();pausing=true;
   rampTransport(0,ios?480:320,()=>{pausing=false;audio.pause();transport=0;apply();done?.()});
  }
  audio.addEventListener('playing',()=>{lastStartAt=now();beginFadeIn()});
  d.addEventListener('seyveo:mix-state',e=>{mixOverlap=!!e.detail?.active});
  audio.addEventListener('pause',()=>{
   // A natural end emits pause before ended. Do not mute a live crossfade.
   if(!audio.paused||handoff||(mixOverlap&&!pausing&&(audio.ended||(Number.isFinite(audio.duration)&&audio.duration-audio.currentTime<=.15))))return;
   cancelTransport();transport=0;apply();
  });
  for(const name of ['ended','error'])audio.addEventListener(name,()=>{
   if(!handoff&&(audio.paused||audio.ended||audio.error))resetTransportForSource();
  });
  d.addEventListener('visibilitychange',()=>{
   if(!d.hidden)return;
   const stop=pausing;cancelTransport();if(stop)audio.pause();transport=audio.paused?0:1;setVoiceDuck(1);apply();
  });
  audio.addEventListener('volumechange',()=>{
   if(graphRequired||graphActive()||Math.abs(audio.volume-expected)<.00001)return;
   const before=base;base=audio.volume;apply();if(base!==before)notifyBaseVolume();
  });
  async function analyse(){
   if(busy||profileBusy){pending=true;return}
   if(d.hidden||bridge?.isDecoding?.())return;
   const selected=file(),version=generation;
   if(pure||!gainAvailable()||!Offline||!selected||selected!==lastFile)return;
   if(!Number.isFinite(audio.duration)||audio.duration<=0)return;
   const long=audio.duration>MAX_SECONDS||selected.size>MAX_BYTES;
   const sampler=w.SEYVEO_MUSIC_CHAPTERS?.sampleLoudness;
   if(long&&(!sampler||!/\.mp3$/i.test(selected.name)||selected.size>180*1024*1024)){phase='limited';emit();return}
   if(long&&d.hidden)return;
   const cached=cache.get(selected);
   if(cached!==undefined&&!needsUpgrade(cached,audio.duration)){perf.cacheHits++;finish(cached,selected,version);return}
   // Defer new decoding, not cached correction, during track startup.
   if(startupBusy()){pending=true;return}
   busy=true;phase='analysing';emit();
   let data=null;
   try{
    if(long){
     analysisStage='sample';const valid=()=>version===generation&&!pure&&file()===selected&&!d.hidden;
     const rmsDb=await sampler(selected,audio.duration,valid);
     if(!valid()){if(version===generation&&!pure&&file()===selected){phase='waiting';emit()}return}
     if(Number.isFinite(rmsDb))data={rmsDb,gain:10**(clamp(TARGET-rmsDb,MIN_DB,0)/20),method:'rms',sampled:true,analysisMode:'file-limit'};
     cache.set(selected,data);
    }else{
    data=await decodeAnalysis(selected,audio.duration,()=>version===generation&&!pure&&file()===selected&&!d.hidden,early=>{if(version===generation&&gainAvailable()&&file()===selected){result=early;changeGain(playbackGain(early),true);emit()}});cache.set(selected,data);}
   }catch(error){if(error?.name==='AbortError'){perf.cancelled++;if(version===generation&&!pure&&file()===selected){phase='waiting';emit()}}else if(version===generation){data=cached?{...cached,analysisMode:'measurement-fallback'}:null;cache.set(selected,data)}}
   finally{busy=false;analysisStage='idle';if(phase!=='waiting'||version!==generation)finish(data,selected,version);if(pending){pending=false;analyse()}}
  }
  function finish(data,selected,version){
   if(version!==generation||pure||file()!==selected)return;
   result=data;phase=data?'active':'limited';
   if(!changeGain(playbackGain(data),true)){phase='unsupported';factor=1;apply()}
   emit();
  }
  function sync(force=false){
   const selected=file(),nextScope=scope(),scopeChanged=nextScope!==activeScope,previousPure=pure;
   activeScope=nextScope;pure=activeScope==='studio'?studioPure:musicPure;
   const sameSource=selected===lastFile,modeChanged=sameSource&&(scopeChanged||previousPure!==pure);
   if(force||!sameSource||modeChanged){
    lastFile=selected;generation++;result=null;
    const cached=selected&&!pure?cache.get(selected):undefined;
    if(cached&&gainAvailable()){perf.cacheHits++;if(cached.analysisMode==='duration-unknown'&&Number.isFinite(audio.duration)&&!canFull(audio.duration)){cached.analysisMode=policy.tier()==='economy'?'mobile-fast':'duration-limit'}result=cached;phase=needsUpgrade(cached,audio.duration)?'waiting':'active';changeGain(playbackGain(cached),modeChanged)}
    else{changeGain(1,modeChanged);phase=pure?'pure':!selected?'idle':!gainAvailable()||!Offline?'unsupported':cached===null?'limited':'waiting'}
    emit();
   }
   if((phase==='waiting'||(phase==='active'&&needsUpgrade(result,audio.duration)))&&Number.isFinite(audio.duration)&&audio.duration>0)analyse();
  }
  function setPure(value,targetScope=scope()){
   const studio=targetScope==='studio';if(studio)studioPure=!!value;else musicPure=!!value;
   try{w.localStorage.setItem(studio?studioKey:key,value?'pure':'adaptive')}catch{}
   if(targetScope===scope())sync();else emit();return state();
  }
  // Duck only during actual application speech, not microphone permission or
  // unrelated system events. Restore the user's base volume after speech.
  d.addEventListener('seyveo:voice-status',event=>{
   const stage=event.detail?.stage;
   if(stage==='playing'||stage==='preparing')setVoiceDuck(.28);
   else if(stage==='idle'||stage==='error')setVoiceDuck(1);
  });
  let lastRoute=!!bridge?.active?.();
  d.addEventListener('seyveo:audio-route',()=>{
   const routed=!!bridge?.active?.();
   // Resume confirmations are not new routes: never cancel an active fade.
   if(routed!==lastRoute){lastRoute=routed;if(!startPending&&!pausing){cancelTransport();transport=audio.paused?0:1}mixGain=handoff?0:1;sync(true)}
   else sync();
   apply();
  });
  d.addEventListener('seyveo:music-state',()=>sync());
  d.addEventListener('seyveo:mix-buffer-ready',()=>sync());
  audio.addEventListener('loadedmetadata',()=>sync());
  audio.addEventListener('playing',()=>sync());
  audio.addEventListener('timeupdate',()=>{if(pending&&!busy&&!profileBusy&&!d.hidden&&!startupBusy()){pending=false;sync()}});
  d.addEventListener('visibilitychange',()=>{if(!d.hidden)sync()});
  w.SEYVEO_ADAPTIVE_SOUND=Object.freeze({state,setPure,baseVolume:()=>base,profileFor,prepareProfile,gainFor,peakFor,isAnalysisBusy:()=>busy||profileBusy,syncSource:()=>sync(),setBaseVolume,setMixGain,beginHandoff,endHandoff,mixLevel,setFade,setVoiceDuck,playSmooth,pauseSmooth,resetTransportForSource,isPausing:()=>pausing,diagnostics:()=>({transport,pausing,startPending,voiceDuck,fadeStarts,fadePauses,graphEnvelope,analysisLimit:policy.limit(),fastMobile:policy.tier()==='economy',qualityTier:policy.tier(),qualityPasses:policy.passes(),performance:{...perf,stage:analysisStage,budgetMs,busy:busy||profileBusy},profile:lastFile?profiles.get(lastFile)||null:null})});
  sync(true);
 }
 return {estimate,install,devicePolicy};
});
