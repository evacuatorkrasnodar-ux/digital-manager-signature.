/* Reuse the real SEYVEO Live Search inside native music pickers.
   Local matches select the existing row; artist cards and voice stay native. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),collection=d.getElementById('sayviMusicCollection');
 if(!page||!collection)return;
 const selector='#svVinylNav [data-vkey="search"],.s30-nav .s30-nav-search';
 const text=node=>String(node?.textContent||'').trim();
 const same=(a,b)=>String(a||'').trim()===String(b||'').trim();
 function currentPicker(visible=true){
  if(!collection.hidden&&collection.dataset.vq==='picker'&&(!visible||collection.getClientRects().length)){
   const root=collection.querySelector('.sv-queue-picker-panel');if(root)return {root,queue:true};
  }
  if(!page.hidden&&page.dataset.musicView==='library'&&page.classList.contains('sv-pl-picker-open')&&(!visible||page.getClientRects().length)){
   const root=page.querySelector('#svMusicLibraryTracks');if(root)return {root,queue:false};
  }
  return null;
 }
 function choose(track,expected){
  const current=currentPicker(false);
  if(!current||current.root!==expected.root||!track?.artKey)return false;
  const {root,queue}=current;
  if(typeof root.svSelectMusicTrack==='function'&&root.dataset.svSharedLibraryPicker==='1')return root.svSelectMusicTrack(track.artKey);
  // Switch back to the native songs category, retaining its draft set.
  const songs=root.querySelector('.sv-queue-picker-tabs')?.children[0];
  if(songs)songs.click();
  const field=root.querySelector('.sv-queue-picker-search');
  if(field?.value){field.value='';field.dispatchEvent(new Event('input',{bubbles:true}))}
  const matching=Array.from(root.querySelectorAll('.sv-queue-picker-row')).filter(row=>
   same(text(row.querySelector('strong')),track.title)&&same(text(row.querySelector('small')).replace(/ · (?:В очереди|В конец очереди|Текущий трек)$/,''),track.artist||'Моя музыка'));
  const player=window.SEYVEO_MUSIC,library=player?.browseTracks?.()||[];
  // Identical title/artist can refer to different recordings. Match the
  // native library order only when the visible rows reconcile exactly.
  const candidates=library.filter(t=>same(t.title,track.title)&&same(t.artist||'Моя музыка',track.artist||'Моя музыка'));
  const at=candidates.findIndex(t=>t.artKey===track.artKey);
  if(at<0||matching.length!==candidates.length)return false;
  const row=matching[at];if(!row||row.disabled)return false;
  if(!row.disabled&&row.getAttribute('aria-pressed')!=='true')row.click();
  const selected=row.getAttribute('aria-pressed')==='true';
  if(selected)row.scrollIntoView?.({block:'nearest',behavior:'instant'});
  return selected;
 }
 function open(source){
  const picker=currentPicker(),search=window.SEYVEO_GLOBAL_SEARCH;
  if(!picker||!search?.open)return false;
  if(search.isOpen?.()){search.close?.({restoreFocus:true});return true}
  return search.open({source,scope:'music-picker',onMusicSelect:track=>choose(track,picker)})===true;
 }
 d.addEventListener('click',event=>{
  const button=event.target?.closest?.(selector);
  if(!button||!open(button))return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
 d.addEventListener('keydown',event=>{
  if(!(event.ctrlKey||event.metaKey)||String(event.key).toLowerCase()!=='k')return;
  if(!open(d.activeElement))return;
  event.preventDefault();event.stopImmediatePropagation();
 },true);
})();
