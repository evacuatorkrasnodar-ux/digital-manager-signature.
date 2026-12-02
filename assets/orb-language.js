/* V282: semantic events only. The shared Signature module owns all visual rendering. */
(()=>{'use strict';
const audio=document.getElementById('sayviMusicAudio'),music=document.getElementById('sayviMusicPage'),root=document.documentElement;
let voice='idle',timer=0;
const valid=new Set(['mail','calendar','task','check','video','chat','note','phone','attention','budget','legal','message','reminder','appointment','youtube']);
function show(type){if(!valid.has(type))return false;window.SEYVEO_SIGNATURE?.pulse();return true}
function sync(){
 const playing=!!audio&&!audio.paused&&!audio.ended&&!audio.error;
 const dialog=document.getElementById('svSoundLabDialog');root.classList.toggle('sv-studio-foreground',!!dialog?.open);
 music?.classList.toggle('sv-now-ambient-playing',playing&&music.dataset.musicView==='player');
 window.SEYVEO_SIGNATURE?.wake();
}
document.addEventListener('seyveo:assistant-presence',e=>{const p=e.detail?.phase;clearTimeout(timer);if(p==='listening'||p==='speaking'||p==='thinking'){voice=p;timer=setTimeout(()=>voice='idle',72000)}else if(['stop','end','listening-end','ack','text'].includes(p))voice='idle';sync()});
for(const e of ['play','playing','pause','ended','error','emptied','loadedmetadata'])audio?.addEventListener(e,sync);
for(const e of ['seyveo:music-state','seyveo:music-view','visibilitychange','seyveo:orb-channel-reset'])document.addEventListener(e,sync);
for(const e of ['hashchange','seyveo:route-changed','pageshow'])window.addEventListener(e,sync);
window.addEventListener('seyveo:future-committed',e=>show(e.detail?.area==='tasks'?'task':'calendar'));
function observe(){const dialog=document.getElementById('svSoundLabDialog');if(dialog)new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});sync()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',observe,{once:true});else observe();
window.SEYVEO_ORB_LANGUAGE=Object.freeze({show,sync,state:()=>({voice,musicPlaying:!!audio&&!audio.paused&&!audio.ended,signal:voice})});
})();
