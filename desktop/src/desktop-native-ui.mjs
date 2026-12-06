import {translateSignature,readNativeSpectrum} from './signature-native-session.mjs';
let action=null;
const boundHosts=new WeakSet();
function frame(){return document.getElementById('svSoundLabDialog')?.open?document.getElementById('svSoundLabFrame'):null}
function pause(){for(const media of document.querySelectorAll('audio,video'))media.pause()}
function bind(host){
 if(!host?.shadowRoot||boundHosts.has(host))return;
 boundHosts.add(host);
 host.shadowRoot.addEventListener('click',e=>{
   const target=e.composedPath().find(n=>n?.id==='openFile'||n?.id==='play');
   if(!target)return;
   e.preventDefault();e.stopImmediatePropagation();
   action=target.id==='openFile'?'open':'toggle';
 },true);
}
window.seyveoDesktopReady=()=>typeof frame()?.seyveoReadNativeSignature==='function';
window.seyveoDesktopPauseBrowser=pause;
window.seyveoDesktopVolume=()=>Math.round(frame()?.seyveoReadNativeSignature?.().volume??55);
window.seyveoDesktopPoll=()=>{
 const host=frame();const ready=typeof host?.seyveoReadNativeSignature==='function';
 if(ready)bind(host);
 const result={ready,action};action=null;return result;
};
window.seyveoDesktopRead=available=>{
 const host=frame();if(!host?.seyveoReadNativeSignature)return null;
 pause();
 const snapshot=host.seyveoReadNativeSignature();
 return {...translateSignature(snapshot,available),volume:Math.max(0,Math.min(100,Math.round(snapshot.volume??55)))};
};
window.seyveoDesktopPresent=state=>{
 const host=document.getElementById('svSoundLabFrame');
 if(!host?.seyveoPresentNativeSpectrum)return;
 const spectrum=state?readNativeSpectrum({capabilities:{spectrum:true},spectrum:state.spectrum,sampleRate:state.sampleRate}):null;
 host.seyveoPresentNativeSpectrum(spectrum?{...state,...spectrum}:null);
};
