/* Bulk selection for both native Add Music destinations.
   Every click reuses the row's own draft handler; no playback, queue mutation
   or duplicate insertion occurs until the existing Done action. */
(()=>{
 'use strict';
 const d=document,page=d.getElementById('sayviMusicPage'),collection=d.getElementById('sayviMusicCollection');
 if(!page||!collection)return;
 let picker=null,list=null,bar=null,button=null,listObserver=null;
 const rows=()=>Array.from(list?.querySelectorAll('.sv-queue-picker-row')||[]).filter(row=>!row.disabled&&!row.hidden);
 const selected=row=>row.getAttribute('aria-pressed')==='true';
 function paint(){
  if(!button||!bar)return;
  const items=rows(),all=items.length>0&&items.every(selected);
  bar.hidden=!items.length;
  const label=all?'Снять выбор':'Выбрать все';
  if(button.textContent!==label)button.textContent=label;
  button.disabled=!items.length;
  const pressed=String(all);if(button.getAttribute('aria-pressed')!==pressed)button.setAttribute('aria-pressed',pressed);
 }
 function unmount(){
  listObserver?.disconnect();listObserver=null;bar?.remove();bar=button=picker=list=null;
 }
 function current(){
  if(!collection.hidden&&collection.dataset.vq==='picker')return collection.querySelector('.sv-queue-picker-panel');
  if(!page.hidden&&page.dataset.musicView==='library'&&page.classList.contains('sv-pl-picker-open'))return page.querySelector('#svMusicLibraryTracks');
  return null;
 }
 function mount(){
  const root=current(),results=root?.querySelector('.sv-queue-picker-results');
  if(!results){unmount();return}
  if(root===picker&&results===list){paint();return}
  unmount();picker=root;list=results;
  bar=d.createElement('div');bar.className='sv-picker-select-tools';bar.hidden=true;
  button=d.createElement('button');button.type='button';button.className='sv-picker-select-all';
  button.addEventListener('click',()=>{
   // Selection is scoped to the currently displayed songs or opened group.
   // Preserve the draft selections made in other artists/albums/playlists.
   const items=rows(),want=!items.every(selected);
   for(const row of items)if(selected(row)!==want)row.click();
   paint();
  });
  bar.append(button);list.before(bar);
  listObserver=new MutationObserver(paint);
  listObserver.observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-pressed','disabled','hidden']});
  paint();
 }
 new MutationObserver(mount).observe(collection,{childList:true,attributes:true,attributeFilter:['hidden','data-vq','data-collection-mode']});
 const library=d.getElementById('svMusicLibraryTracks');
 if(library)new MutationObserver(mount).observe(library,{childList:true});
 new MutationObserver(mount).observe(page,{attributes:true,attributeFilter:['class','hidden','data-music-view']});
 d.addEventListener('seyveo:music-view',mount);
 mount();
})();
