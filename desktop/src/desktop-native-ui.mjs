import {translateSignature,readNativeSpectrum} from './signature-native-session.mjs';
function frame(){return document.getElementById('svSoundLabDialog')?.open?document.getElementById('svSoundLabFrame'):null}
function pause(){for(const media of document.querySelectorAll('audio,video'))media.pause()}
window.seyveoDesktopReady=()=>typeof frame()?.seyveoReadNativeSignature==='function';
window.seyveoDesktopPauseBrowser=pause;
window.seyveoDesktopRead=available=>{
 const host=frame();if(!host?.seyveoReadNativeSignature)return null;
 pause();
 return translateSignature(host.seyveoReadNativeSignature(),available);
};
window.seyveoDesktopPresent=state=>{
 const host=document.getElementById('svSoundLabFrame');
 if(!host?.seyveoPresentNativeSpectrum)return;
 const spectrum=state?readNativeSpectrum({capabilities:{spectrum:true},spectrum:state.spectrum,sampleRate:state.sampleRate}):null;
 host.seyveoPresentNativeSpectrum(spectrum?{...spectrum,warnings:state.warnings,requested:state.requested,applied:state.applied}:null);
};
