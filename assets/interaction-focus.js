/* SEYVEO V535: pointer focus is quiet; keyboard navigation keeps accessible focus. */
(()=>{
 'use strict';
 const root=document.documentElement;
 const setInput=mode=>{
  root.dataset.seyveoInput=mode;
  const lab=document.getElementById('svSoundLabFrame');
  if(lab){
   lab.dataset.seyveoInput=mode;
   const garage=lab.shadowRoot?.getElementById('svGarageRebuild');
   if(garage)garage.dataset.seyveoInput=mode;
  }
 };
 setInput(root.dataset.seyveoInput||(window.matchMedia?.('(hover:none) and (pointer:coarse)').matches?'touch':'mouse'));
 document.addEventListener('pointerdown',event=>{
  setInput(event.pointerType==='mouse'?'mouse':'touch');
 },{capture:true,passive:true});
 if(!window.PointerEvent){
  document.addEventListener('touchstart',()=>setInput('touch'),{capture:true,passive:true});
  document.addEventListener('mousedown',()=>setInput('mouse'),{capture:true,passive:true});
 }
 document.addEventListener('keydown',event=>{
  if(event.metaKey||event.ctrlKey||event.altKey)return;
  if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End','Enter',' '].includes(event.key))setInput('keyboard');
 },true);
})();
