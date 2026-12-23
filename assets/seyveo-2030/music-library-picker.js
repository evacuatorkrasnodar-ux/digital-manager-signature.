/* One live library, two selection destinations. Native queue/editor owns
 * its draft Set and commits only on its existing Done action. */
(()=>{
 'use strict';
 const d=document;
 const icon=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 const plus=icon('M12 5v14M5 12h14'),check=icon('m5 12 4.5 4.5L19 7'),partial=icon('M5 12h14'),chevron=icon('m9 6 6 6-6 6');
 const node=(tag,cls,txt)=>{const x=d.createElement(tag);if(cls)x.className=cls;if(txt!=null)x.textContent=txt;return x};
 const button=(cls,label,action)=>{const x=node('button',cls,label);x.type='button';x.addEventListener('click',action);return x};
 const norm=x=>String(x||'').normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
 const count=n=>n+' '+(n%100>=11&&n%100<=14?'треков':n%10===1?'трек':n%10>=2&&n%10<=4?'трека':'треков');
 function mount({root,search,results,sections,library,selected,disabled=new Set(),queued=new Set(),onChange=()=>{},title}){
  const tracks=new Map(library.map(t=>[t.artKey,t])),groups=new Map(sections.map(s=>[s.key,s]));
  const gallery=window.SEYVEO_MUSIC_GALLERY,disabledId=id=>disabled.has(id)||!tracks.has(id);
  let view=null,group=null,overviewTop=0,sectionTop=0,groupFromOverview=false;
  const shelfOffsets=new Map(),listeners=new Map();
  root.dataset.svSharedLibraryPicker='1';
  function record(t){return {kind:'track',key:t.artKey,title:t.title,subtitle:t.artist,ids:[t.artKey],cover:t}}
  function art(item,cls){
   const a=node('span',cls);a.setAttribute('aria-hidden','true');
   if(item.kind==='genre'){a.classList.add('sv-shared-picker-genre');let hash=0;for(const c of item.title)hash=(hash*31+c.charCodeAt(0))>>>0;a.dataset.palette=String(hash%6);a.append(node('span','sv-shared-picker-genre-label',item.title));return a}
   if(item.playlistId&&window.SEYVEO_MUSIC_DOCK?.paintBrowsePlaylistCover?.(a,item.playlistId))return a;
   if(item.cover?.artwork){a.classList.add('sv-track-cover');const img=node('img');img.alt='';img.src=item.cover.artwork;img.loading='lazy';a.append(img);return a}
   a.classList.add('sv-track-fallback');
   if(gallery?.apply)gallery.apply(a,item.print||gallery.at(item.cover?.index||0));
   else a.innerHTML=icon('M9 18V5l11-2v13M9 9l11-2M9 18a3 2 0 1 1-6 0 3 2 0 0 1 6 0');
   return a;
  }
  function bindMark(el,item,sub,mark,compact=false){
   const id=item.ids[0],blocked=disabledId(id),already=queued.has(id);
   function sync(){
    const yes=!blocked&&selected.has(id);el.disabled=blocked;el.setAttribute('aria-pressed',String(yes));
    el.setAttribute('aria-label',item.title+(blocked?' — текущая песня':yes?' — снять выбор':already?' — перенести в конец очереди':' — добавить'));
    if(sub)sub.textContent=compact&&(blocked||already)?(blocked?'Сейчас играет':yes?'В конец':'В очереди'):(item.subtitle||'Моя музыка')+(blocked?' · Сейчас играет':already?(yes?' · В конец очереди':' · В очереди'):'');
    mark.innerHTML=blocked?'':yes?check:plus;
   }
   if(!listeners.has(id))listeners.set(id,[]);listeners.get(id).push(sync);sync();
   el.addEventListener('click',()=>{if(blocked)return;if(selected.has(id))selected.delete(id);else selected.add(id);for(const fn of listeners.get(id)||[])fn();onChange()});
  }
  // A group mark changes only the shared draft Set. Opening the cover
  // is a separate action; overlapping collections update together.
  function groupMark(item,compact){
   const ids=[...new Set(item.ids)].filter(id=>!disabledId(id));
   const control=node('button','sv-shared-picker-group-mark'+(compact?' sv-shared-picker-group-mark-card':' sv-shared-picker-group-mark-row'));
   control.type='button';const face=node('span','sv-shared-picker-group-mark-face');face.setAttribute('aria-hidden','true');control.append(face);
   function sync(){
    const n=ids.reduce((sum,id)=>sum+Number(selected.has(id)),0),all=ids.length>0&&n===ids.length,some=n>0&&!all;
    control.disabled=!ids.length;control.setAttribute('aria-pressed',all?'true':some?'mixed':'false');
    const label=(control.disabled?'Нет доступных песен: ':all?'Снять выбор: ':some?'Добавить остальные песни: ':'Добавить все песни: ')+item.title;control.setAttribute('aria-label',label);control.title=label;
    face.innerHTML=all?check:some?partial:plus;
   }
   for(const id of ids){if(!listeners.has(id))listeners.set(id,[]);listeners.get(id).push(sync)}sync();
   control.addEventListener('click',()=>{
    if(!ids.length)return;const remove=ids.every(id=>selected.has(id));const updates=new Set();
    for(const id of ids){if(remove)selected.delete(id);else selected.add(id);for(const cb of listeners.get(id)||[])updates.add(cb)}
    for(const cb of updates)cb();onChange();
   });
   return control;
  }
  function openItem(item){sectionTop=results.scrollTop;group=item;groupFromOverview=false;search.value='';render()}
  function tile(item,section){
   const b=node('button','sv-shared-picker-card');b.type='button';b.dataset.kind=item.kind;
   const picture=art(item,'sv-shared-picker-art sv-music-track-tile'),caption=node('strong','',item.title),sub=node('small','',item.kind==='track'?item.subtitle:count(item.ids.length));
   b.append(picture,caption,sub);
   if(item.kind==='track'){
    const mark=node('span','sv-shared-picker-card-mark');mark.setAttribute('aria-hidden','true');b.append(mark);bindMark(b,item,sub,mark,true);
    return b;
   }
   b.addEventListener('click',()=>{captureOverview();view=section;sectionTop=0;group=item;groupFromOverview=true;search.value='';render()});
   const wrap=node('div','sv-shared-picker-group-tile');wrap.dataset.kind=item.kind;wrap.append(b,groupMark(item,true));return wrap;
  }
  function row(item){
   if(item.kind!=='track'){
    const b=button('sv-queue-picker-group sv-shared-picker-group','',()=>openItem(item));
    const image=art(item,'sv-shared-picker-group-art');
    const label=node('span','sv-picker-group-label',item.title),meta=node('small','',count(item.ids.length)+' ›');b.append(image,label,meta);
    const wrap=node('div','sv-shared-picker-group-row');wrap.append(b,groupMark(item,false));return wrap;
   }
   const b=node('button','sv-queue-picker-row sv-music-track-row');b.type='button';b.dataset.trackId=item.ids[0];
   const image=art(item,'sv-collection-art sv-music-track-tile'),copy=node('span','sv-collection-copy'),name=node('strong','sv-music-row-title',item.title),sub=node('small'),mark=node('span','sv-queue-picker-mark');
   mark.setAttribute('aria-hidden','true');copy.append(name,sub);b.append(image,copy,mark);bindMark(b,item,sub,mark);return b;
  }
  function empty(message){results.append(node('p','sv-queue-empty',message))}
  function captureOverview(){overviewTop=results.scrollTop;for(const shelf of results.querySelectorAll('.sv-shared-picker-shelf'))shelfOffsets.set(shelf.dataset.key,shelf.scrollLeft)}
  function enter(section){if(!view&&!group)captureOverview();view=section;group=null;groupFromOverview=false;search.value='';render()}
  function overview(){
   const intro=node('div','sv-shared-picker-intro');intro.append(node('p','sv-shared-picker-hint','Из медиатеки'));const songs=groups.get('tracks');if(songs){const all=button('sv-shared-picker-all','Все песни',()=>enter(songs));const arrow=node('span','sv-shared-picker-chevron');arrow.innerHTML=chevron;all.append(arrow);intro.append(all)}results.append(intro);
   for(const section of sections){
    if(section.key==='pinned'&&!section.items.length)continue;
    const wrap=node('section','sv-shared-picker-section'),head=node('div','sv-shared-picker-head');
    const heading=node('h4','',section.label),all=button('sv-shared-picker-all','Все',()=>enter(section));const arrow=node('span','sv-shared-picker-chevron');arrow.innerHTML=chevron;all.append(arrow);all.setAttribute('aria-label','Все: '+section.label);
    head.append(heading,all);wrap.append(head);
    const shelf=node('div','sv-shared-picker-shelf');shelf.dataset.key=section.key;wrap.append(shelf);results.append(wrap);
    if(!section.items.length)shelf.append(node('p','sv-shared-picker-empty','Пока пусто'));
    for(const item of section.items.slice(0,12))shelf.append(tile(item,section));
    shelf.scrollLeft=shelfOffsets.get(section.key)||0;
   }
  }
  function render(){
   listeners.clear();results.replaceChildren();results.scrollTop=0;
   const q=norm(search.value);
   const matches=item=>!q||norm(item.title+' '+(item.subtitle||'')+' '+(item.cover?.album||'')+' '+(item.cover?.genre||'')).includes(q);
   if(q){const hits=library.map(record).filter(matches);results.append(node('h4','sv-shared-picker-detail','Поиск в медиатеке'));for(const item of hits)results.append(row(item));if(!hits.length)empty('Нет подходящих песен')}
   else if(group){results.append(node('h4','sv-shared-picker-detail',group.title));const items=group.ids.map(id=>tracks.get(id)).filter(Boolean).map(record);for(const item of items)results.append(row(item));if(!items.length)empty('Нет доступных песен')}
   else if(view){results.append(node('h4','sv-shared-picker-detail',view.label));for(const item of view.items)results.append(row(item));if(!view.items.length)empty('Пока пусто')}
   else overview();
   onChange();
  }
  function back(){
   if(!results.isConnected)return false;
   if(search.value){search.value='';render();return true}
   if(group){group=null;if(groupFromOverview){view=null;groupFromOverview=false;render();results.scrollTop=overviewTop;return true}render();results.scrollTop=sectionTop;return true}
   if(view){view=null;render();results.scrollTop=overviewTop;return true}
   return false;
  }
  root.svLibraryPickerBack=back;
  root.svSelectMusicTrack=id=>{
   if(disabledId(id))return false;
   if(!view&&!group)captureOverview();
   selected.add(id);view=groups.get('tracks')||{label:'Песни',items:library.map(record)};group=null;groupFromOverview=false;search.value='';render();
   for(const b of results.querySelectorAll('[data-track-id]'))if(b.dataset.trackId===id){b.scrollIntoView?.({block:'nearest',behavior:'instant'});break}
   return true;
  };
  search.addEventListener('input',render);render();return {back};
 }
 window.SEYVEO_LIBRARY_PICKER=Object.freeze({mount});
})();
