/* Retain a previously saved departure reminder only for the same destination.
 * New tasks have no travel settings, route requests or location prompts. */
(()=>{
 'use strict';
 const dialog=document.getElementById('personalTaskDialog');
 const currentPlace=()=>window.SEYVEO_TASK_PLACE_EDITOR?.placeForSave?.();
 let original=null,reminder=null;
 function reset(){original=null;reminder=null}
 function load(value){
  original=currentPlace();
  reminder=window.SEYVEO_TASK_TRAVEL_CORE?.clean?.(value)||null;
 }
 function forSave(){
  const next=currentPlace();
  return original&&next&&original.lat===next.lat&&original.lon===next.lon?reminder:null;
 }
 dialog?.addEventListener('close',reset);
 window.SEYVEO_TASK_TRAVEL_EDITOR=Object.freeze({forSave,load,reset});
})();
