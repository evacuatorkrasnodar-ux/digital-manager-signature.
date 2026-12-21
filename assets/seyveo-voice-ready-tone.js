/* A single, gentle readiness cue, shared by explicit Sayvi voice sessions.
   No microphone access or speech timing is changed by this module. */
(()=>{
 'use strict';
 let audio=null;
 const bound=new WeakSet();
 function enabled(){
  // Apple mobile dictation can supply its own cue. Do not double it or
  // try to infer the device's hardware silent-switch state from the web.
  const ios=/iPad|iPhone|iPod/i.test(navigator.userAgent)||
   (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  return !ios&&!document.hidden&&document.documentElement.dataset.silkSound!=='off'&&
   window.SEYVEO_DISCREET_MODE!==true;
 }
 function bind(session,isCurrent){
  if(!session?.addEventListener||typeof isCurrent!=='function'||bound.has(session)||!enabled())return;
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  try{
   if(!audio||audio.state==='closed')audio=new Audio();
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   bound.add(session);
   session.addEventListener('audiostart',()=>{
    // Only the browser's capture-ready event can play the cue. Do not
    // queue it if sound is still locked or if the user has let go.
    if(!isCurrent()||!enabled()||audio.state!=='running')return;
    try{
     const t=audio.currentTime+.004;
     const tone=audio.createOscillator(),gain=audio.createGain();
     tone.type='sine';tone.frequency.setValueAtTime(532,t);
     tone.frequency.exponentialRampToValueAtTime(582,t+.065);
     gain.gain.setValueAtTime(.0001,t);
     gain.gain.exponentialRampToValueAtTime(.033,t+.015);
     gain.gain.exponentialRampToValueAtTime(.0001,t+.102);
     tone.connect(gain);gain.connect(audio.destination);
     tone.onended=()=>{tone.disconnect();gain.disconnect()};
     tone.start(t);tone.stop(t+.104);
    }catch{}
   },{once:true});
  }catch{}
 }
 window.SEYVEO_VOICE_READY_TONE=Object.freeze({bind});
})();
