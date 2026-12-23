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
 function polishGroups(){
  const groups=Array.from(list.querySelectorAll('.sv-queue-picker-group'));
  if(!groups.length)return;
  const tabs=Array.from(picker.querySelector('.sv-queue-picker-tabs')?.children||[]);
  const category=tabs.findIndex(t=>t.getAttribute('aria-pressed')==='true');
  if(category<1)return;
  const player=window.SEYVEO_MUSIC,dock=window.SEYVEO_MUSIC_DOCK;
  const tracks=category===2?player?.browseTracks?.()||[]:[];
  const playlists=category===3?(dock?.browsePickerCollections?.()||dock?.browsePlaylists?.()||[]):[];
  for(const row of groups){
   if(row.dataset.svPickerGroup)continue;
   const label=row.querySelector('span');if(!label)continue;
   row.dataset.svPickerGroup='1';label.classList.add('sv-picker-group-label');
   if(category===1)continue;
   const name=label.textContent,thumb=d.createElement('span'),art=d.createElement('span');
   thumb.className='sv-picker-group-thumb';thumb.setAttribute('aria-hidden','true');
   art.className='sv-picker-group-art';thumb.append(art);
   if(category===2){
    const matches=tracks.filter(t=>t.album===name);
    // Duplicate album names across artists are ambiguous; never show
    // somebody else's cover. The native group click remains unchanged.
    if(!matches.length||new Set(matches.map(t=>t.artist)).size!==1)continue;
    const track=matches.find(t=>t.artwork)||matches[0];
    if(track.artwork){const img=d.createElement('img');img.alt='';img.src=track.artwork;img.loading='lazy';art.append(img)}
    else{const gallery=window.SEYVEO_MUSIC_GALLERY;if(!gallery?.apply)continue;gallery.apply(art,gallery.at(tracks.indexOf(track)))}
   }else if(category===3){
    const matches=playlists.filter(p=>p.name===name);
    if(matches.length!==1||!dock?.paintBrowsePlaylistCover?.(art,matches[0].id))continue;
   }else continue;
   label.before(thumb);
  }
 }
 function paint(){
  if(!button||!bar)return;
  polishGroups();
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
