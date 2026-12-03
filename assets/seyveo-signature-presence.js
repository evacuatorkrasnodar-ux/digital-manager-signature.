/* SEYVEO clean foundation: semantic presence only. No renderer, geometry, textures, canvas, animation or iframe. */
(()=>{'use strict';
if(window.SEYVEO_SIGNATURE)return;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let voicePhase='',voiceUntil=0;
function presence(p){if(['listening','thinking','speaking'].includes(p)){voicePhase=p;voiceUntil=performance.now()+72000;}else if(['end','stop','listening-end'].includes(p)){voicePhase='';voiceUntil=0;}}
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


const noop=()=>{};
window.SEYVEO_SIGNATURE=Object.freeze({presence,pulse:noop,wake:noop,mount:noop,paint:()=>false,paintLab:()=>true,hdrPaint:noop,qualityContext:c=>c.getContext('2d'),getGraphicsInfo:()=>({mode:'clean',scenes:0,surfaces:0})});
document.documentElement.dataset.signatureEngine='clean';
})();
