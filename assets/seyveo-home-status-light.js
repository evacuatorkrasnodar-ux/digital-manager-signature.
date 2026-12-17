/* SEYVEO · one living Home status with real voice lifecycle states.
   Audio playback and microphone events drive the neutral silver indicator. */
(()=>{
 'use strict';
 const root=document.documentElement;
 const home=document.getElementById('homePage');
 if(!home||window.SEYVEO_HOME_STATUS_LIGHT)return;
 // Persistent status owns its own element, independent of the retired
 // sphere animation and the transient Home greeting.
 let line=home.querySelector('.sv-sayvi-home-online');
 if(!line){
  line=document.createElement('div');
  line.className='sv-sayvi-home-online';
  home.prepend(line);
 }
 const words=Object.freeze({
  online:'на связи',
  listening:'слушает',
  thinking:'думает',
  speaking:'говорит',
  offline:'нет связи'
 });
 const base=document.createElement('span');
 base.className='sv-home-status-letters';
 const name=document.createElement('span');
 name.className='sv-home-status-name';
 name.textContent='Сэйви';
 const signal=document.createElement('span');
 signal.className='sv-home-status-signal';
 signal.setAttribute('aria-hidden','true');
 for(let i=0;i<3;i++)signal.append(document.createElement('i'));
 const caption=document.createElement('span');
 caption.className='sv-home-status-caption';
 base.append(name,' ',signal,caption);
 // Identical typesetting for the silver light pass, without a second
 // announcement or a second animated signal.
 const light=base.cloneNode(true);
 light.className='sv-home-status-light-pass';
 light.setAttribute('aria-hidden','true');
 light.querySelector('.sv-home-status-signal').remove();
 const lightCaption=light.querySelector('.sv-home-status-caption');
 line.replaceChildren(base,light);
 line.setAttribute('role','status');
 line.setAttribute('aria-live','polite');
 line.setAttribute('aria-atomic','true');
 let state='',assistantPhase='online',phaseTimer=0;
 let wakeState=window.SEYVEO_WAKE?.state?.()||{},voiceStage='idle';
 let lightTimer=0,lastPassAt=0,lastInteractionAt=Date.now();
 const reduceMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const homeVisible=()=>!document.hidden&&!home.hidden&&
  (!location.hash||location.hash==='#home')&&
  !root.classList.contains('seyveo-conversation')&&
  !document.querySelector('dialog[open]');
 function passLight(force=false){
  if(!homeVisible()||reduceMotion()||
     root.classList.contains('sv-cinema-boot'))return;
  const now=Date.now();
  // One pass for a whole card/route transition, even if several events fire.
  if(!force&&now-lastPassAt<8500)return;
  lastPassAt=now;
  clearTimeout(lightTimer);
  line.classList.remove('sv-home-status-light-running');
  // Safari needs one measured frame to replay an animation on the same text.
  void light.offsetWidth;
  line.classList.add('sv-home-status-light-running');
  lightTimer=setTimeout(()=>line.classList.remove('sv-home-status-light-running'),1850);
 }
 function refresh({onEntry=false}={}){
  const actualPhase=voiceStage==='playing'?'speaking':
   voiceStage==='preparing'||window.SEYVEO_LOCAL_PENDING?'thinking':
   assistantPhase!=='online'?assistantPhase:
   wakeState.active&&wakeState.replying?'thinking':
   wakeState.active&&wakeState.ready?'listening':'online';
  const next=navigator.onLine===false?'offline':actualPhase;
  if(next!==state){
   state=next;
   caption.textContent=words[state];
   lightCaption.textContent=words[state];
   line.dataset.svSayviState=state;
   // Disconnection is a state change, not a decorative opportunity.
   if(state!=='offline')passLight(true);
   else line.classList.remove('sv-home-status-light-running');
  }else if(onEntry)passLight();
 }
 function setPhase(next,timeout=0){
  clearTimeout(phaseTimer);
  assistantPhase=next;
  refresh();
  if(timeout)phaseTimer=setTimeout(()=>{
   assistantPhase='online';refresh();
  },timeout);
 }
 document.addEventListener('seyveo:assistant-presence',event=>{
  const phase=event.detail?.phase;
  if(phase==='speaking'){setPhase('speaking',30000);return;}
  if(phase==='thinking'){setPhase('thinking');return;}
  if(phase==='ack'){setPhase('thinking',2200);return;}
  if(phase==='listening'){
   setPhase('listening',30000);return;
  }
  if(['listening-end','end','stop','text'].includes(phase))setPhase('online');
 });
 document.addEventListener('seyveo:wake-state',event=>{
  wakeState=event.detail||{};
  refresh();
 });
 document.addEventListener('seyveo:voice-status',event=>{
  const stage=event.detail?.stage;
  if(!['preparing','playing','idle','error'].includes(stage))return;
  voiceStage=stage;
  if(stage==='idle'||stage==='error'){
   if(assistantPhase==='speaking'||assistantPhase==='thinking'){
    clearTimeout(phaseTimer);assistantPhase='online';
   }
  }
  refresh();
 });
 window.addEventListener('offline',()=>refresh());
 window.addEventListener('online',()=>refresh({onEntry:true}));
 const transition=()=>passLight();
 for(const name of ['seyveo:cinema-opening','seyveo:cinema-finished','seyveo:home-sayvi-arrived',
  'seyveo:home-recommendation-changed','seyveo:tasks-changed'])
  window.addEventListener(name,transition);
 window.addEventListener('hashchange',()=>{
  lastInteractionAt=Date.now();
  refresh({onEntry:true});
 });
 window.addEventListener('seyveo:route-changed',()=>{
  lastInteractionAt=Date.now();
  if(homeVisible())passLight();
 });
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
   clearTimeout(lightTimer);
   line.classList.remove('sv-home-status-light-running');
  }else{
   lastInteractionAt=Date.now();
   wakeState=window.SEYVEO_WAKE?.state?.()||{};
   refresh({onEntry:true});
  }
 });
 for(const type of ['pointerdown','keydown','scroll'])
  document.addEventListener(type,()=>{lastInteractionAt=Date.now();},
   {capture:true,passive:true});
 // No shimmer loop: just an occasional single pass while the Home is idle.
 window.setInterval(()=>{
  const now=Date.now();
  if(state==='online'&&homeVisible()&&now-lastPassAt>=60000&&
     now-lastInteractionAt>=45000)passLight();
 },15000);
 // Reconcile on return and when the recognizer has started before this module.
 window.addEventListener('pageshow',()=>{
  wakeState=window.SEYVEO_WAKE?.state?.()||wakeState;
  refresh({onEntry:true});
 });
 window.SEYVEO_HOME_STATUS_LIGHT=Object.freeze({getState:()=>state});
 refresh();
})();
