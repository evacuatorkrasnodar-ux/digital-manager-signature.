/* Music-only navigation layer inside the existing dock shell.
   Never change the common navigation buttons, SVGs, attributes or handlers.
   Search stays the original standalone control; the main mini-player is reused. */
(()=>{'use strict';
function init(){
 const dock=document.querySelector('footer.dock.sv-shared-dock'),page=document.getElementById('sayviMusicPage');
 if(!dock||!page||window.SEYVEO_MUSIC_DOCK)return;
 const root=document.documentElement;
 const tabs=[["home","Музыка","<path d=\"M9 17.2V5.6l11-2.3v11.6M9 9l11-2.3\"/><ellipse cx=\"5.9\" cy=\"17.6\" rx=\"3.1\" ry=\"2.35\" transform=\"rotate(-12 5.9 17.6)\"/><ellipse cx=\"16.9\" cy=\"15.3\" rx=\"3.1\" ry=\"2.35\" transform=\"rotate(-12 16.9 15.3)\"/>"],["new","Новинки","<rect x=\"3.7\" y=\"3.7\" width=\"7\" height=\"7\" rx=\"1.8\"/><rect x=\"13.3\" y=\"3.7\" width=\"7\" height=\"7\" rx=\"1.8\"/><rect x=\"3.7\" y=\"13.3\" width=\"7\" height=\"7\" rx=\"1.8\"/><rect x=\"13.3\" y=\"13.3\" width=\"7\" height=\"7\" rx=\"1.8\"/>"],["radio","Радио","<circle cx=\"12\" cy=\"12\" r=\"1.6\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M8.2 8.2a5.4 5.4 0 0 0 0 7.6m7.6-7.6a5.4 5.4 0 0 1 0 7.6M5.2 5.2a9.6 9.6 0 0 0 0 13.6m13.6-13.6a9.6 9.6 0 0 1 0 13.6\"/>"],["library","Медиатека","<path d=\"M5 5v14M9 5v14M13 5v14M16.5 5.5l4 13\"/>"]];
 const nav=document.createElement('nav');nav.className='sv-music-nav-only';nav.hidden=true;nav.setAttribute('aria-label','Разделы SEYVEO Music');
 for(const [key,label,icon] of tabs){const btn=document.createElement('button');btn.type='button';btn.dataset.musicNav=key;btn.setAttribute('aria-label',label);btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg><span>'+label+'</span>';nav.append(btn)}
 dock.append(nav);
 const panels={home:'svMusicHome',new:'svMusicNew',radio:'svMusicRadio','radio-favorites':'svMusicRadioFavorites','radio-archive':'svMusicRadioArchive',library:'svMusicLibrary',replay:'svMusicReplay',history:'svMusicHistory',moods:'svMusicMoods',podcasts:'svMusicPodcasts'};
 const get=id=>document.getElementById(id);
 let active=false,view='home',last='home',pending=false,libraryLimit=60,sharedReturn=null;
 let libraryMode='overview',librarySort=0,playlistFromLibrary=false,playlistDirectFromLibrary=false,queueReturn=null,libraryFocus=null,libraryOverviewTop=0,lastOverviewSignature='';
 const librarySectionOrder=Object.freeze(['favorites','artists','albums','tracks','genres','downloads','playlists']);
 const libraryModes={added:'Недавно добавленные',pinned:'Закреплённое',tracks:'Песни',downloads:'Загруженные',artists:'Исполнители',albums:'Альбомы',genres:'Жанры',playlists:'Плейлисты'},librarySorts=['Сначала новые','По названию','По исполнителю','По альбому'];
 const compareLibrary=(a,b)=>String(a||'').localeCompare(String(b||''),'ru',{numeric:true,sensitivity:'base'});
 const libraryGroup=item=>libraryMode==='artists'?(item.artist||'Моя музыка'):libraryMode==='genres'?(item.genre||'Жанр не указан'):(item.album||'Без альбома');
 const inside=()=>location.hash==='#sayvi-music'&&!page.hidden;
 const music=()=>window.SEYVEO_MUSIC;
 const canonicalId=id=>music()?.canonicalTrackId?.(id)||id;
 const canonicalIds=ids=>[...new Set(ids.map(canonicalId))];
 const PIN_KEY='seyveo-music-library-pins-v1',PIN_HINT_KEY='seyveo-music-library-pin-hint-v1';
 const pinKinds=new Set(['track','album','artist','playlist']);
 const pinPath='M8 3h8l-1 6 4 4v2H5v-2l4-4-1-6ZM12 15v6',unpinPath='M8 3h8l-1 6 4 4v2h-4M5 13l4-4-1-6M5 13v2h7v6M3 3l18 18';
 let libraryPins=[],pinHintDismissed=false;
 try{const saved=JSON.parse(localStorage.getItem(PIN_KEY)||'[]');if(Array.isArray(saved))libraryPins=saved.filter(p=>p&&pinKinds.has(p.kind)&&typeof p.key==='string'&&p.key.length>0).slice(0,100);pinHintDismissed=localStorage.getItem(PIN_HINT_KEY)==='1'}catch{}
 const pinNorm=v=>String(v||'').trim().normalize('NFKC').toLocaleLowerCase('ru-RU');
 const albumPinKey=t=>JSON.stringify([pinNorm(t.artist),pinNorm(t.album)]);
 const samePin=(a,b)=>a.kind===b.kind&&(a.kind==='track'?canonicalId(a.key)===canonicalId(b.key):a.key===b.key);
 function isLibraryPinned(kind,key){return libraryPins.some(p=>samePin(p,{kind,key}))}
 function toggleLibraryPin(kind,key){
  if(!pinKinds.has(kind)||typeof key!=='string'||!key)return false;
  const item={kind,key:kind==='track'?canonicalId(key):key},existing=libraryPins.some(p=>samePin(p,item));
  if(!existing&&libraryPins.length>=100){window.alert('Можно закрепить до 100 записей.');return false}
  const next=existing?libraryPins.filter(p=>!samePin(p,item)):[item,...libraryPins];
  try{localStorage.setItem(PIN_KEY,JSON.stringify(next));libraryPins=next}catch{window.alert('Не удалось сохранить закрепление.');return false}
  if(active&&view==='library')renderTracks();return true;
 }
 function pinAction(kind,key,label=''){const pinned=isLibraryPinned(kind,key);return {key:pinned?'unpin':'pin',label:(pinned?'Открепить':'Закрепить')+(label?' '+label:''),run:()=>toggleLibraryPin(kind,key)}}
 function trackPinActions(id){const t=(music()?.browseTracks?.()||[]).find(t=>canonicalId(t.artKey)===canonicalId(id));if(!t)return [];return [pinAction('track',t.artKey),...(pinNorm(t.album)?[pinAction('album',albumPinKey(t),'альбом')]:[]),...(pinNorm(t.artist)?[pinAction('artist',pinNorm(t.artist),'исполнителя')]:[])]}


 // Cover Intelligence: lightweight offline artwork with stable themes.
 const themes=[
 ['space','Космос',/космос|космич|галактик|планет|звезд|вселенн|space|galaxy|cosmic|nebula/, '#101b37','#286a74','#c0ece5'],
 ['night','Ночной город',/ноч|город|неон|midnight|night|city/,'#172334','#466a86','#f2bf8d'],
 ['love','Любовь',/любов|романтик|сердц|закат|love|romance|sunset/,'#492e4d','#b16c83','#ffe1b9'],
 ['bass','Мощный бас',/бас|bass|subwoofer|сабвуфер/,'#10272b','#216d68','#a4e7d4'],
 ['winter','Зима',/зим|снег|мороз|winter|snow/,'#203d56','#86b2c5','#f2faf8'],
 ['summer','Лето',/лето|летн|пляж|море|summer|beach|tropic/,'#24565c','#dca17b','#fff1b7'],
 ['road','В дорогу',/дорог|авто|машин|поезд|drive|road|travel/,'#172e38','#52797d','#ffd4a0'],
 ['calm','Релакс',/релакс|спокой|сон|медитац|отдых|лес|озер|природ|chill|relax|sleep|calm|forest|lake/,'#244b55','#8eb1a2','#f6e1be'],
 ['energy','Энергия',/энерг|спорт|тренир|танц|рок|energy|workout|dance|rock/,'#403052','#a67569','#f9d99b'],
 ['mix','Мой микс',/микс|mix|вкус/,'#103c38','#216d68','#b7f0dd']];
 function coverHash(s){let n=2166136261;for(const c of String(s||''))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0}
 function coverTheme(name,id=''){
 const n=String(name||'').toLowerCase().replace(/ё/g,'е');
 const special={'smart:favorites':'love','smart:recent':'night','smart:frequent':'energy','smart:added':'added','smart:taste':'taste'}[id];
 if(special==='added')return ['added','Недавно добавленные'];
 if(special==='taste')return ['taste','Твоё направление'];
 return themes.find(t=>t[0]===special)||themes.find(t=>t[2].test(n))||['abstract','Автоматическая обложка',null,...[['#153b42','#477f83','#d6e7db'],['#25324f','#697fa6','#e1e9f4'],['#3d3049','#8d7999','#ebd6e4'],['#534036','#9d7966','#f5e1bc']][coverHash(n)%4]];
 }
 function validPhoto(v){return typeof v==='string'&&v.length<=50000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)?v:''}

 // Dedicated music artwork; never reuse assistant branding or design screenshots.
 function musicCoverSvg(a,b,art){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient></defs><rect width="256" height="256" fill="url(#bg)"/>'+art+'</svg>';
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 }
 const musicCoverArt=Object.freeze({
  added:musicCoverSvg('#163e43','#719a91','<g fill="none" stroke="#e6f4ed" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path opacity=".36" d="M66 74h98M66 94h80"/><path d="M66 116h124M66 140h92M66 164h70"/><path d="M180 144v48m-24-24h48"/></g>'),
  taste:musicCoverSvg('#26344f','#8b8ba8','<g fill="none" stroke="#edf0f8" stroke-width="7" stroke-linecap="round"><path opacity=".28" d="M38 128h180"/><path d="M48 128h14l13-27 21 55 21-84 23 111 21-68 17 26 15-13h15"/></g>'),
  bass:musicCoverSvg('#152c32','#52796e','<g fill="none" stroke="#d7ece3"><circle cx="128" cy="128" r="79" opacity=".28" stroke-width="3"/><circle cx="128" cy="128" r="58" opacity=".62" stroke-width="5"/><circle cx="128" cy="128" r="34" stroke-width="7"/><circle cx="128" cy="128" r="13" fill="#d7ece3"/></g>'),
  mix:musicCoverSvg('#194946','#8fa99d','<g fill="none" stroke="#e8f4ec" stroke-width="7" stroke-linecap="round"><path opacity=".38" d="M44 76c54 0 63 104 168 104"/><path d="M44 180c54 0 63-104 168-104"/><path d="m193 58 19 18-19 18m0 68 19 18-19 18"/></g>'),
  abstract:musicCoverSvg('#30464b','#8baba3','<g fill="none" stroke="#e8f1ec" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M112 172V75l66-14v95M112 94l66-14"/><ellipse cx="93" cy="174" rx="19" ry="13" fill="#e8f1ec"/><ellipse cx="159" cy="157" rx="19" ry="13" fill="#e8f1ec"/></g>')
 });
 const playlistArtwork=Object.freeze({"night":"assets/seyveo-playlist-covers/night.jpg","love":"assets/seyveo-playlist-covers/love.jpg","summer":"assets/seyveo-playlist-covers/summer.jpg","road":"assets/seyveo-playlist-covers/road.jpg","calm":"assets/seyveo-playlist-covers/calm.jpg","winter":"assets/seyveo-playlist-covers/winter.jpg","energy":"assets/seyveo-playlist-covers/energy.jpg","space":"assets/seyveo-playlist-covers/space.jpg","bass":musicCoverArt.bass,"mix":musicCoverArt.mix,"abstract":musicCoverArt.abstract,"added":musicCoverArt.added,"taste":musicCoverArt.taste});
 const playlistArtworkCredits=Object.freeze({"night":{"path":"assets/seyveo-playlist-covers/night.jpg","caption":"Pudong skyline at night, Shanghai","credit":"Javen Yang / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/MWZi4XTIsKA"},"love":{"path":"assets/seyveo-playlist-covers/love.jpg","caption":"Sunset, Rincon, Puerto Rico","credit":"Harry Gillen / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/rrBTb3zj8Zs"},"summer":{"path":"assets/seyveo-playlist-covers/summer.jpg","caption":"Palm beach, Dominican Republic","credit":"Meg Von Haartman / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/MieYIaGqeMg"},"road":{"path":"assets/seyveo-playlist-covers/road.jpg","caption":"Night traffic, New York, USA","credit":"Ryan Loughlin / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/UBXdIv7GSJk"},"calm":{"path":"assets/seyveo-playlist-covers/calm.jpg","caption":"Plitvice Lakes, Croatia","credit":"Niklas Bischop / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/ZH7ddK24w2k"},"winter":{"path":"assets/seyveo-playlist-covers/winter.jpg","caption":"Winter dawn peaks, Crimea, Ukraine","credit":"Dmytro Balkhovitin","license":"CC BY-SA 4.0","source":"https://commons.wikimedia.org/wiki/File:Crimea,_Ai-Petri,_low_clouds.jpg"},"energy":{"path":"assets/seyveo-playlist-covers/energy.jpg","caption":"Seljalandsfoss waterfall, Iceland","credit":"Robert Lukeman / Unsplash","license":"Unsplash License","source":"https://unsplash.com/photos/zNN6ubHmruI"},"space":{"path":"assets/seyveo-playlist-covers/space.jpg","caption":"Pillars of Creation, Eagle Nebula","credit":"NASA / ESA / Hubble Heritage Team (STScI/AURA)","license":"Public domain","source":"https://commons.wikimedia.org/wiki/File:Pillars_of_creation_2014_HST_WFC3-UVIS_full-res.jpg"}});
 function coverArtwork(name,id=''){
  return playlistArtwork[coverTheme(name,id)[0]]||playlistArtwork.abstract;
 }
 function paintPlaylistCover(el,p){
  if(p.id==='smart:taste'){el.classList.add('sv-direction-art');return}
  const photo=validPhoto(p.photo),src=photo||coverArtwork(p.name,p.id||'');
  // Keep uploaded photographs and attributed album artwork intact.
  if(!photo&&coverTheme(p.name,p.id||'')[0]==='abstract'){
   const personalScenes=['peaks','moon','aurora','forest','city','dunes'];
   el.dataset.vinylCover=/прилив|океан|волн|море/i.test(p.name)?'surf':personalScenes[coverHash(String(p.name||''))%personalScenes.length];
  }else delete el.dataset.vinylCover;
  if(el.dataset.coverSource===src)return;
  el.dataset.coverSource=src;el.classList.add('sv-pl-visual-cover');
  el.replaceChildren();
  const img=document.createElement('img');img.alt='';img.decoding='async';img.loading='lazy';
  img.addEventListener('error',()=>{if(img.getAttribute('src')!==playlistArtwork.abstract)img.src=playlistArtwork.abstract},{once:true});
  img.src=src;el.append(img);
 }
 function playlistCredit(p){
  if(p.id==='smart:taste')return null;
  if(validPhoto(p.photo))return null;
  const c=playlistArtworkCredits[coverTheme(p.name,p.id||'')[0]];if(!c)return null;
  const a=document.createElement('a');a.className='sv-pl-cover-credit';a.href=c.source;a.target='_blank';a.rel='noopener noreferrer';
  a.textContent='Обложка: '+c.credit.replace(' / ',' · ')+' · '+c.license;a.title=c.caption+' · '+c.license;
  return a;
 }
 async function readPlaylistPhoto(file){
 if(!file||!/^image\/(?:jpeg|png|webp|gif|avif|bmp|heic|heif)$/i.test(file.type)||file.size>20*1024*1024)throw Error('Выберите изображение до 20 МБ.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=()=>fail(Error('Не удалось открыть фото.'));img.src=url});
 const side=Math.min(img.naturalWidth,img.naturalHeight);if(!side)throw Error('Изображение пустое.');
 const canvas=document.createElement('canvas');canvas.width=canvas.height=320;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Не удалось обработать фото.');
 ctx.fillStyle='#fff';ctx.fillRect(0,0,320,320);ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,320,320);
 for(const q of [.8,.65,.5,.3]){const data=canvas.toDataURL('image/jpeg',q);if(validPhoto(data))return data}throw Error('Изображение слишком большое.');
 }finally{URL.revokeObjectURL(url)}
 }

 const PLAYLIST_KEY='seyveo-music-playlists-v1';
 const TASTE_HIDDEN_KEY='seyveo-music-taste-hidden-v1';
 let tasteHidden=new Set();try{const saved=JSON.parse(localStorage.getItem(TASTE_HIDDEN_KEY)||'[]');if(Array.isArray(saved))tasteHidden=new Set(saved.filter(id=>typeof id==='string'))}catch{}
 function hideTaste(ids){const next=new Set([...tasteHidden,...ids]);try{localStorage.setItem(TASTE_HIDDEN_KEY,JSON.stringify([...next]));tasteHidden=next;return true}catch{return false}}
 let personalLists=[],playlistOpen='',playlistEditing=false,bulk=null;
 try{const saved=JSON.parse(localStorage.getItem(PLAYLIST_KEY)||'[]');if(Array.isArray(saved))personalLists=saved.filter(p=>p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.ids)).slice(0,100).map(p=>({id:p.id,name:p.name.slice(0,80),ids:[...new Set(p.ids.filter(id=>typeof id==='string'))],photo:validPhoto(p.photo)}))}catch{}
 function saveLists(next){
  try{localStorage.setItem(PLAYLIST_KEY,JSON.stringify(next));personalLists=next;return true}catch{return false}
 }
 function addTrackToPlaylist(trackId,playlistId,name){
  const key=canonicalId(trackId);if(!(music()?.browseTracks?.()||[]).some(t=>t.artKey===key))return false;
  if(playlistId){if(!personalLists.some(p=>p.id===playlistId))return false;return saveLists(personalLists.map(p=>p.id===playlistId?{...p,ids:canonicalIds([...p.ids,key])}:p))}
  const label=String(name||'').trim().slice(0,80);if(!label||personalLists.length>=100)return false;
  return saveLists([...personalLists,{id:'pl:'+Date.now()+'-'+Math.random().toString(36).slice(2,8),name:label,ids:[key]}]);
 }
 const HIDDEN_SMART_KEY='seyveo-music-hidden-smart-v1';
 const smartIds=new Set(['smart:added','smart:recent','smart:favorites','smart:frequent','smart:taste']);
 let hiddenSmart=new Set();try{const saved=JSON.parse(localStorage.getItem(HIDDEN_SMART_KEY)||'[]');if(Array.isArray(saved))hiddenSmart=new Set(saved.filter(id=>smartIds.has(id)))}catch{}
 function setSmartHidden(id,hide){
  if(!smartIds.has(id))return false;
  const next=new Set(hiddenSmart);if(hide)next.add(id);else next.delete(id);
  try{localStorage.setItem(HIDDEN_SMART_KEY,JSON.stringify([...next]));hiddenSmart=next;return true}catch{return false}
 }
 function removePlaylistCard(p){
  const smart=smartIds.has(p.id);
  if(smart){if(!setSmartHidden(p.id,true)){window.alert('Не удалось скрыть подборку.');return}}
  else{if(!window.confirm('Удалить плейлист «'+p.name+'»? Песни останутся в медиатеке.'))return;if(!saveLists(personalLists.filter(x=>x.id!==p.id))){window.alert('Не удалось удалить плейлист.');return}}
  if(playlistOpen===p.id)playlistOpen='';renderTracks();
 }
 function playlistRemote(){return music()?.state?.().source==='remote-pc'||!!page.dataset.connectTarget}
 function playPlaylistSongs(ids,startId=null,random=false){
  const keys=canonicalIds(ids);if(!keys.length)return false;
  if(playlistRemote()&&keys.length>1){window.alert('Чтобы воспроизвести плейлист целиком, переключитесь на это устройство. На ПК можно выбрать отдельную песню.');return false}
  if(!music()?.playCollection?.(keys,startId,true,random)){window.alert('Не удалось воспроизвести песни.');return false}
  resetBulk();show('player');return true;
 }
 function playlistQueueActions(ids){
  const state=music()?.state?.(),current=state?.trackId?canonicalId(state.trackId):null,canQueue=!!current&&!playlistRemote()&&state?.source==='local-file'&&ids.some(id=>canonicalId(id)!==current);
  return [['next','Играть следующими'],['last','В конец очереди']].map(([key,label])=>({key,label,disabled:!canQueue,run:()=>{if(!music()?.queueCollection?.(ids,key))window.alert('Не удалось добавить подборку в очередь.')}}));
 }
 function openPlaylistCardMenu(b,p,library,includePlay=true){
  const smart=smartIds.has(p.id),valid=new Set(library.map(t=>t.artKey)),ids=canonicalIds(p.ids).filter(id=>valid.has(id));
  const actions=[...(includePlay?[{key:'play',label:'Воспроизвести',disabled:!ids.length,run:()=>playPlaylistSongs(ids)}]:[]),...playlistQueueActions(ids)];
  if(!smart)actions.push({key:'edit',label:'Изменить плейлист',run:()=>{if(view==='library'&&libraryMode==='playlists'&&playlistOpen===p.id){playlistEditor(get('svMusicLibraryTracks'),music()?.browseTracks?.()||[],p);return}if(view==='library'&&['overview','added','pinned'].includes(libraryMode)){playlistFromLibrary=libraryMode;playlistDirectFromLibrary=false;if(libraryMode==='overview')libraryOverviewTop=page.scrollTop}libraryMode='playlists';playlistOpen='';renderTracks();playlistEditor(get('svMusicLibraryTracks'),music()?.browseTracks?.()||[],p)}});
  if(!smart)actions.push(pinAction('playlist',p.id));
  actions.push({key:smart?'hide':'remove',label:smart?'Скрыть подборку':'Удалить плейлист',danger:!smart,run:()=>removePlaylistCard(p)});
  return openHomeCardMenu(b,p.name,trackCountLabel(ids.length),actions,includePlay?null:playlistCredit(p));
 }
 function smartLists(library){
  const favorite=library.filter(t=>t.favorite).map(t=>t.artKey);
  const recent=library.filter(t=>t.playedAt>0).sort((a,b)=>b.playedAt-a.playedAt).slice(0,30).map(t=>t.artKey);
  const tags=new Map((music()?.sharedGenreTaste?.()||[]).map(t=>[t.tag,t.score]));
  const artists=new Map();for(const t of music()?.discoveryTaste?.()||[])artists.set(t.key,(artists.get(t.key)||0)+t.seconds*t.weight);
  const excluded=new Set(canonicalIds([...tasteHidden]));
  const taste=library.filter(t=>!excluded.has(t.artKey)).map(t=>({t,score:(t.genreTags||[]).reduce((s,tag)=>s+(tags.get(tag)||0),0)+(artists.get(String(t.artist||'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/\s+/g,' ').trim())||0)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,30).map(x=>x.t.artKey);
  const added=library.slice().sort((a,b)=>b.addedAt-a.addedAt||b.index-a.index).slice(0,30).map(t=>t.artKey),frequent=(music()?.frequentTracks?.()||[]).slice(0,30).map(t=>t.artKey);
  return [{id:'smart:added',name:'Недавно добавленные',sub:'Сначала новые',ids:added},{id:'smart:recent',name:'Недавно играло',sub:'История прослушивания',ids:recent},{id:'smart:favorites',name:'Любимые песни',sub:'Избранное',ids:favorite},{id:'smart:frequent',name:'Часто слушаю',sub:'По времени прослушивания',ids:frequent},{id:'smart:taste',name:'Твоё направление',sub:'По твоей музыке и радио',ids:taste}];
 }
 // A single exposed view of collections already present in the Music
 // library, reused by queue and playlist selection, with no copied IDs.
 function pickerCollections(library){
  const smart=smartLists(library),direction=hiddenSmart.has('smart:taste')?null:smart.find(p=>p.id==='smart:taste');
  const favorite=smart.find(p=>p.id==='smart:favorites');
  return [direction,favorite?{...favorite,name:'Избранное'}:null,...personalLists].filter(Boolean).map(p=>({...p,ids:canonicalIds(p.ids)}));
 }
 // Explicit voice requests reuse the existing local taste ranking and exclusions.
 function voiceRecommendations(){
  const library=music()?.browseTracks?.();
  if(!Array.isArray(library))return null;
  const byId=new Map(library.map(t=>[t.artKey,t]));
  const excluded=new Set(canonicalIds([...tasteHidden]));
  const current=music()?.state?.()?.trackId;
  const usable=t=>t&&typeof t.artKey==='string'&&t.artKey!==current&&!excluded.has(t.artKey)&&typeof t.title==='string'&&t.title.trim();
  const candidates=sayviHomeRecommendations(library,smartLists(library),excluded).map(id=>byId.get(id)).filter(usable);
  const favorite=library.filter(t=>usable(t)&&t.favorite===true).sort((a,b)=>(Number(a.playedAt)||0)-(Number(b.playedAt)||0));
  const selected=candidates.length?candidates:favorite;
  return {basis:candidates.length?'taste':favorite.length?'favorites':'none',tracks:[...new Map(selected.map(t=>[t.artKey,t])).values()].slice(0,12).map(t=>({id:t.artKey,title:t.title,artist:t.artist==='Моя музыка'?'':t.artist||''}))};
 }
 // Voice mood requests share existing mood scoring. No new audio analysis or network.
 function voiceMoodRecommendations(mood){
  const library=music()?.browseTracks?.();
  const definition=moodDefinitions.find(d=>d[0]===(mood==='work'?'calm':mood));
  if(!Array.isArray(library)||!definition)return null;
  const [kind,,,pattern]=definition,regex=new RegExp(pattern,'i');
  const excluded=new Set(canonicalIds([...tasteHidden]));
  const preferred=new Set(smartLists(library).find(p=>p.id==='smart:taste')?.ids||[]);
  const current=music()?.state?.()?.trackId;
  const rows=library.filter(t=>t&&typeof t.artKey==='string'&&t.artKey!==current&&!excluded.has(t.artKey)&&typeof t.title==='string'&&t.title.trim()).map(t=>{
   const score=homeMoodScore(t,kind,regex),p=t.moodProfile,signal=p?.signal;
   const measured=Number.isFinite(p?.bpm)&&Number.isFinite(p.tempoConfidence)&&p.tempoConfidence>=.45&&signal?.windows>=2&&Number.isFinite(signal.rmsDb)&&Number.isFinite(signal.bassShare);
   // Sleep uses measured slow/quiet recordings only, never titles alone.
   // Work is a calm-music suggestion, not a claim about concentration.
   const suitable=kind!=='sleep'||(measured&&p.bpm>=45&&p.bpm<=85&&signal.rmsDb<=-24);
   return {t,score:suitable?score:0,measured};
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||Number(preferred.has(b.t.artKey))-Number(preferred.has(a.t.artKey))||Number(b.t.favorite===true)-Number(a.t.favorite===true)||(Number(a.t.playedAt)||0)-(Number(b.t.playedAt)||0));
  return {tracks:[...new Map(rows.map(x=>[x.t.artKey,x])).values()].slice(0,20).map(({t,measured})=>({id:t.artKey,title:t.title,artist:t.artist==='Моя музыка'?'':t.artist||'',measured}))};
 }
 function playlistButton(label,fn,cls=''){
  const b=document.createElement('button');b.type='button';b.className='sv-pl-button '+cls;b.textContent=label;b.addEventListener('click',fn);return b
 }
 function playlistNotice(el,label){const p=document.createElement('p');p.className='sv-music-browse-caption';p.textContent=label;el.append(p);return p}
 function setPlaylistEditing(value){
  playlistEditing=!!value;get('svMusicLibrary')?.classList.toggle('sv-pl-editing',playlistEditing);page.classList.toggle('sv-pl-editor-open',playlistEditing);
  if(!playlistEditing){page.classList.remove('sv-pl-picker-open');page.querySelectorAll('.sv-pl-header-action,.sv-pl-selection-toolbar,.sv-pl-smart-panel').forEach(b=>b.remove());const label=page.querySelector('[data-title-view="library"]');if(label)label.textContent='Медиатека';}
 }
 const plNorm=value=>String(value||'').normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g,'е').replace(/[«»"“”]/g,'').replace(/\s+/g,' ').trim();
 function parsePlaylistCommand(value,library){
  const raw=String(value||'').trim();
  const clean=raw.replace(/^(?:(?:сэйви|сейви|сэй|сей)[,:\s]+)?(?:(?:создай|сделай|собери|назови|новый)\s+)?(?:плейлист|подборку)(?:\s+с\s+названием|\s+под\s+названием)?[\s:]+/iu,'').trim();
  const split=clean.match(/^(.*?)\s*(?:[,;\n]\s*|\s+)(?:добавь|включи|подбери|собери|из песен|из треков|с песнями|с треками)\s+(.+)$/isu);
  const only=clean.match(/^(?:добавь|включи|подбери|найди|собери)\s+(.+)$/isu);
  const quoted=clean.match(/^[«"“]([^»"”]+)[»"”]\s*(?:[,;:]\s*)?(.*)$/su);
  let name=clean,query='',explicit=false,searchOnly=false;
  if(split){name=split[1];query=split[2];explicit=true}
  else if(only){query=only[1];name='';explicit=true;searchOnly=/^найди\s/iu.test(clean)}
  else if(quoted){name=quoted[1];query=quoted[2].replace(/^(?:добавь|включи|подбери|из песен|из треков)\s+/iu,'');explicit=!!query}
  else query=clean;
  name=name.replace(/^[«"“]+|[»"”.,;]+$/gu,'').trim().slice(0,80);
  query=query.trim();
  const terms=query.split(/\s*(?:[,;]|\s+и\s+)\s*/u).map(x=>plNorm(x.replace(/^(?:все|всё|песни|треки|музыку|исполнителя|группы|жанра)\s+/iu,''))).filter(Boolean);
  const matches=new Set(),missing=[];
  for(const term of terms){
   let found=[];
   if(/^(?:все|всё|все песни|все треки|всю музыку)$/iu.test(term))found=library;
   else if(/^(?:избранное|любимые|любимые песни|из избранного)$/iu.test(term))found=library.filter(t=>t.favorite);
   else if(/^(?:недавние|недавно слушали|последние прослушанные)$/iu.test(term))found=library.filter(t=>t.playedAt>0).sort((a,b)=>b.playedAt-a.playedAt).slice(0,30);
   else{
    const tags=window.SEYVEO_MUSIC?.genreTasteTags?.(term)||[];
    const variants=[term];const genreAliases={'рок':'rock','поп':'pop','джаз':'jazz','рэп':'rap','блюз':'blues','метал':'metal','классика':'classical','классику':'classical'};if(genreAliases[term])variants.push(genreAliases[term]);if(term==='шамана'||term==='шаман')variants.push('shaman','шаман');if(term==='эда ширана'||term==='эд ширан'||term==='эд ширана')variants.push('ed sheeran','эд ширан');
    // Match whole phrase or known genre tags, never fabricate a mood or a song.
    const normalized=t=>[t.title,t.artist,t.album,t.genre].map(plNorm);
    const matches=variants.map(k=>window.SEYVEO_SEARCH_MATCH?.prepare(k)||((v)=>v.includes(k)?72:0));
    found=library.filter(t=>normalized(t).some(v=>matches.some(match=>match(v)>=60))||(tags.length&&tags.some(tag=>(t.genreTags||[]).includes(tag))));
   }
   if(!found.length)missing.push(term);else for(const t of found)matches.add(t.artKey);
  }
  return {name,query,ids:matches,missing,explicit,searchOnly};
 }
 function parseSmartPlaylistRequest(value,library){
  const raw=String(value||'').trim();
  if(!raw)return {name:'',ids:new Set(),missing:[]};
  const clean=raw.replace(/^(?:сэйви|сейви|сэй|сей)[,\s:]+/iu,'').trim();
  // Mood requests use the same local track analysis as the Music mood shelves.
  // An explicit genre/artist request below still keeps its original exact filtering.
  const moodText=plNorm(clean).replace(/[.!?]+$/u,'').trim();
  if(/^(?:для отдыха|музыка для отдыха|спокойная музыка(?: для отдыха)?|релакс|подбери спокойную музыку(?: для отдыха)?)$/u.test(moodText)){
   const pattern=/ambient|chill|lounge|acoustic|downtempo|classical|jazz|ballad|instrumental|bossa|soft rock|piano|джаз|эмбиент|акустик|классик|релакс|спокой|баллад|инструментал|ло.?фай|lo.?fi/i;
   return {name:'Для отдыха',ids:new Set(homeMoodIds(library,'calm',pattern)),missing:[]};
  }
  if(/^(?:в машину|музыка в машину|в дорогу|музыка в дорогу)$/u.test(moodText)){
   return {name:/машин/u.test(moodText)?'В машину':'В дорогу',ids:new Set(homeMoodIds(library,'road',/pop|rock|funk|disco|indie|synthpop|поп|рок|фанк|диско|инди/i)),missing:[]};
  }
  const common=clean.match(/^(?:создай|сделай|собери)\s+(?:плейлист|подборку)\s+(?:из|с)\s+(.+)$/iu);
  if(common){const term=common[1].replace(/^любимых песен$|^любимыми песнями$/iu,'избранное').replace(/^песен\s+|^треков\s+/iu,'');const p=parsePlaylistCommand('Мой микс, добавь '+term,library);return {...p,name:term==='избранное'?'Любимые песни':term.slice(0,80)}}
  const parsed=parsePlaylistCommand(clean,library);
  if(!parsed.query.trim())return {...parsed,ids:new Set()};
  return parsed;
 }
 // The preview deliberately shares the command parser and never starts playback.
 function smartPlaylistPreview(value,library){
  const query=String(value||'').trim(),parsed=query?parseSmartPlaylistRequest(query,library):null;
  const byId=new Map(library.map(t=>[t.artKey,t]));
  const pool=parsed?[...parsed.ids].map(id=>byId.get(id)).filter(Boolean):[...byId.values()].sort((a,b)=>(Number(b.addedAt)||0)-(Number(a.addedAt)||0)||(Number(b.index)||0)-(Number(a.index)||0));
  const seen=new Set(),tracks=[];
  for(const t of pool){
   const key=t.artwork||(String(t.album||'').trim()?plNorm(t.artist)+'\u0000'+plNorm(t.album):t.artKey);
   if(seen.has(key))continue;seen.add(key);tracks.push(t);if(tracks.length===3)break;
  }
  return {query,tracks,count:pool.length};
 }
 function clearBulkHeader(){page.classList.remove('sv-music-bulk','sv-library-bulk-open','sv-bulk-entry','sv-bulk-can-play');page.querySelectorAll('.sv-music-bulk-action').forEach(n=>n.remove())}
 function resetBulk(){bulk=null;clearBulkHeader()}
 function beginBulk(scope,id){bulk={scope,ids:new Set(id==null?[]:[id])};renderTracks()}
 function bulkUI(scope,ids,remove,question='Удалить выбранные записи',playSelected=null){
  if(bulk?.scope!==scope){
   if(ids.length){const b=document.createElement('button');b.type='button';b.className='sv-music-bulk-action sv-bulk-entry-button';b.textContent='Выбрать';b.addEventListener('click',()=>{closeHistoryMenu();beginBulk(scope,null)});page.querySelector('.sv-music-head').append(b);page.classList.add('sv-bulk-entry')}
   return null;
  }
  const valid=new Set(ids);for(const id of bulk.ids)if(!valid.has(id))bulk.ids.delete(id);
  const top=page.querySelector('.sv-music-head'),rows=new Map();
  clearBulkHeader();page.classList.add('sv-music-bulk');page.classList.toggle('sv-bulk-can-play',!!playSelected&&!!remove);
  const make=(label,cls,svg,fn)=>{const b=document.createElement('button');b.type='button';b.className='sv-music-bulk-action '+cls;b.setAttribute('aria-label',label);b.innerHTML=svg;b.addEventListener('click',fn);top.append(b);return b};
  const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  make('Закончить выбор','sv-bulk-close',glyph('m5 12 4.5 4.5L19 7'),()=>{resetBulk();renderTracks()});
  const center=make('Выбрать все','sv-bulk-center','<span></span><small></small>',()=>{bulk.ids=bulk.ids.size===ids.length?new Set():new Set(ids);sync()});
  const trash=remove?make('Удалить выбранное','sv-bulk-trash',glyph('M4.5 6.5h15M9 6.5V4.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.7M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.2M10.2 9.8v7.1m3.6-7.1v7.1'),async()=>{const chosen=ids.filter(id=>bulk.ids.has(id));if(chosen.length&&window.confirm(question+' ('+chosen.length+')?')){if(await remove(chosen)===false)return;resetBulk();renderTracks()}}):null;
  const play=playSelected?make('Слушать выбранное','sv-bulk-play',glyph('M8 5.5v13L19 12z'),()=>{const chosen=ids.filter(id=>bulk.ids.has(id));if(chosen.length)playSelected(chosen)}):null;
  function sync(){center.children[0].textContent='Выбрано: '+bulk.ids.size;center.children[1].textContent=bulk.ids.size===ids.length?'Снять все':'Выбрать все';center.setAttribute('aria-label',center.children[0].textContent+'. '+center.children[1].textContent);if(trash)trash.disabled=!bulk.ids.size;if(play)play.disabled=!bulk.ids.size;for(const [id,b] of rows)b.setAttribute('aria-pressed',String(bulk.ids.has(id)))}
  sync();
  return (button,id)=>{button.classList.add('sv-bulk-row');rows.set(id,button);button.setAttribute('aria-pressed',String(bulk.ids.has(id)));const mark=document.createElement('span');mark.className='sv-bulk-mark';mark.setAttribute('aria-hidden','true');mark.innerHTML=glyph('m5 12 4.5 4.5L19 7');button.prepend(mark);button.addEventListener('click',e=>{e.preventDefault();e.stopImmediatePropagation();if(bulk.ids.has(id))bulk.ids.delete(id);else bulk.ids.add(id);sync()},true);return button};
 }
 function setPlaylistDetail(selected){
  get('svMusicLibrary')?.classList.toggle('sv-pl-detail',!!selected);
  page.classList.toggle('sv-pl-detail-open',!!selected);
  const title=page.querySelector('[data-title-view="library"]');
  const label=selected?.name||libraryModes[libraryMode]||'Медиатека';
  if(title&&!playlistEditing)title.textContent=label;
  const accessibleTitle=get('svMusicLibraryTitle');if(accessibleTitle)accessibleTitle.textContent=label;
 }
 function playlistEditor(el,library,existing,startPicker=false,startSmart=false){
  if(existing)existing={...existing,ids:canonicalIds(existing.ids)};
  resetBulk();setPlaylistDetail(null);setPlaylistEditing(true);stopCoverObserver();page.scrollTop=0;
  const top=page.querySelector('.sv-music-head'),title=top.querySelector('[data-title-view="library"]');
  const initialIds=canonicalIds(existing?.ids||[]),byId=new Map(library.map(t=>[t.artKey,t]));
  let name=existing?.name||'',photo=validPhoto(existing?.photo),chosen=new Set(initialIds),draft=null,photoPending=false,smartMode=startSmart;
  const glyph=path=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  const cancel=top.querySelector('.sv-music-inner-back').cloneNode(true);cancel.removeAttribute('data-music-view-action');cancel.classList.add('sv-pl-header-action','sv-pl-header-cancel');cancel.setAttribute('aria-label','Назад');
  const done=document.createElement('button');done.type='button';done.className='sv-pl-header-action sv-pl-header-done';done.innerHTML=glyph('m5 12 4.5 4.5L19 7');top.append(cancel,done);
  function closeEditor(){setPlaylistEditing(false);renderTracks();page.scrollTop=0}
  cancel.addEventListener('click',()=>{
   if(smartMode){closeEditor();return}
   if(draft!==null){if(el.svLibraryPickerBack?.())return;draft=null;if(startPicker)closeEditor();else renderEditor();return}
   const dirty=name.trim()!==(existing?.name||'')||photo!==(existing?.photo||'')||chosen.size!==initialIds.length||[...chosen].some((id,i)=>id!==initialIds[i]);
   if(dirty&&!window.confirm('Выйти без сохранения?'))return;
   closeEditor();
  });
  done.addEventListener('click',()=>{if(draft!==null){chosen=draft;draft=null;if(startPicker)save();else renderEditor()}else save()});
  function syncDone(){
   const picking=draft!==null;page.classList.toggle('sv-pl-picker-open',picking);
   done.hidden=smartMode;done.disabled=smartMode||!picking&&(photoPending||!name.trim());
   const label=picking?(draft.size?'Готово ('+draft.size+')':'Готово'):'Сохранить плейлист';
   if(picking)done.textContent=label;else done.innerHTML=glyph('m5 12 4.5 4.5L19 7');
   done.setAttribute('aria-label',label);done.title=label;
  }
  function trackRow(t,selected,action,mode){
   const row=document.createElement('button');row.type='button';row.className='sv-pl-apple-track';
   const art=document.createElement('span');art.className='sv-music-track-tile';art.setAttribute('aria-hidden','true');if(!paintCover(art,t.artwork))fallbackCover(art,t);
   const copy=document.createElement('span');copy.className='sv-pl-apple-copy';const n=document.createElement('strong');n.textContent=t.title;const artist=document.createElement('small');artist.textContent=t.artist;copy.append(n,artist);
   const mark=document.createElement('span');mark.className='sv-pl-apple-mark';mark.dataset.mode=mode;mark.innerHTML=glyph(mode==='remove'?'M5 12h14':selected?'m5 12 4.5 4.5L19 7':'M12 5v14M5 12h14');row.append(art,copy,mark);
   if(mode==='pick')row.setAttribute('aria-pressed',String(selected));
   row.setAttribute('aria-label',(mode==='remove'?'Убрать ':selected?'Снять выбор: ':'Добавить ')+t.title+' — '+t.artist);
   row.addEventListener('click',action);return row;
  }
  function renderEditor(){
   title.textContent=existing?'Редактирование':'Новый плейлист';el.replaceChildren();page.scrollTop=0;syncDone();
   const form=document.createElement('div');form.className='sv-pl-apple-form';
   const cover=document.createElement('button');cover.type='button';cover.className='sv-pl-apple-cover';cover.setAttribute('aria-label','Изменить обложку');
   const art=document.createElement('span');art.className='sv-pl-art sv-pl-cover-preview';paintPlaylistCover(art,{name,id:'',photo});
   const camera=document.createElement('span');camera.className='sv-pl-apple-camera';camera.innerHTML=glyph('M4 8h4l2-3h4l2 3h4v12H4zM15 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0');cover.append(art,camera);
   const fields=document.createElement('div');fields.className='sv-pl-apple-fields';
   const input=document.createElement('input');input.type='text';input.maxLength=80;input.placeholder='Название плейлиста';input.setAttribute('aria-label','Название плейлиста');input.value=name;input.className='sv-pl-apple-name';
   const status=document.createElement('small');status.textContent='Обложка плейлиста';
   const reset=playlistButton('Убрать фото',()=>{photo='';paintPlaylistCover(art,{name,id:'',photo});reset.hidden=true},'sv-pl-apple-reset');reset.hidden=!photo;
   const picker=document.createElement('input');picker.type='file';picker.accept='image/*';picker.hidden=true;cover.addEventListener('click',()=>{if(!photoPending)picker.click()});
   picker.addEventListener('change',async()=>{const file=picker.files?.[0];picker.value='';if(!file)return;photoPending=true;syncDone();status.textContent='Подготовка фото…';try{const data=await readPlaylistPhoto(file);if(!form.isConnected)return;photo=data;paintPlaylistCover(art,{name,id:'',photo});reset.hidden=false;status.textContent='Обложка плейлиста'}catch(e){if(form.isConnected)status.textContent=e.message||'Не удалось открыть фото.'}finally{photoPending=false;if(form.isConnected)syncDone()}});
   input.addEventListener('input',()=>{name=input.value;paintPlaylistCover(art,{name,id:'',photo});syncDone()});
   input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur()}});
   fields.append(input,status,reset,picker);form.append(cover,fields);el.append(form);
   const message=playlistNotice(el,'');message.classList.add('sv-pl-editor-message');
   const add=playlistButton('',()=>{if(photoPending)return;draft=new Set(chosen);renderPicker()},'sv-pl-apple-add');add.innerHTML=glyph('M12 5v14M5 12h14')+'<span>Добавить музыку</span>';el.append(add);
   const list=document.createElement('div');list.className='sv-pl-apple-list';el.append(list);
   function renderChosen(){list.replaceChildren();for(const id of chosen){const t=byId.get(id);if(t)list.append(trackRow(t,true,()=>{chosen.delete(id);renderChosen()},'remove'))}if(!chosen.size)playlistNotice(list,'Добавьте любимые песни.')}
   renderChosen();
   function showError(text){message.textContent=text;input.focus()}
   editorError=showError;
  }
  function renderSmart(){
   title.textContent='Создать с Сэйви';el.replaceChildren();page.scrollTop=0;syncDone();
   const form=document.createElement('div');form.className='sv-pl-sayvi-form';
   const hero=document.createElement('div');hero.className='sv-pl-sayvi-hero';
   const records=document.createElement('div');records.className='sv-pl-sayvi-records';records.setAttribute('aria-hidden','true');
   const previewLabel=document.createElement('p');previewLabel.className='sv-pl-sayvi-preview-label';previewLabel.setAttribute('role','status');
   hero.append(records,previewLabel);
   let previewTimer=0,previewSignature='';
   function renderPreview(){
    if(!form.isConnected)return;
    const preview=smartPlaylistPreview(field.value,library),empty=preview.count===0;
    // Keep the user's library sleeves visible on an unmatched request, but mark
    // them as inactive: they are not results, and are never added to the draft.
    const display=empty&&library.length?smartPlaylistPreview('',library).tracks:preview.tracks;
    const signature=JSON.stringify([empty,display.map(t=>t.artKey)]);
    previewLabel.textContent=preview.query?(preview.count?'Предпросмотр · '+trackCountLabel(preview.count):'Нет подходящих треков'):(preview.count?'Из твоей медиатеки':'Медиатека пока пуста');
    hero.dataset.empty=String(empty);
    if(signature===previewSignature)return;
    previewSignature=signature;records.replaceChildren();
    records.dataset.count=String(display.length);
    if(!display.length){
     const placeholder=document.createElement('span');placeholder.className='sv-pl-sayvi-empty-record';records.append(placeholder);return;
    }
    for(const t of display){
     const sleeve=document.createElement('span');sleeve.className='sv-pl-sayvi-record';sleeve.dataset.trackId=t.artKey;
     const disc=document.createElement('span');disc.className='sv-pl-sayvi-disc';
     const art=document.createElement('span');art.className='sv-pl-sayvi-art';
     if(!paintCover(art,t.artwork))fallbackCover(art,t);
     sleeve.append(disc,art);records.append(sleeve);
     if(!t.artwork&&Number.isInteger(t.index)&&music()?.prepareTrackPreview)music().prepareTrackPreview(t.index).then(info=>{if(art.isConnected&&info?.artwork)paintCover(art,info.artwork)}).catch(()=>{});
    }
   }
   function refreshPreview(defer=false){clearTimeout(previewTimer);if(defer)previewTimer=setTimeout(renderPreview,160);else renderPreview()}
   const label=document.createElement('label');label.htmlFor='svPlaylistSmartRequest';label.textContent='Какую музыку собрать?';
   const field=document.createElement('input');field.type='text';field.id='svPlaylistSmartRequest';field.className='sv-pl-sayvi-input';field.maxLength=400;field.autocomplete='off';field.placeholder='В машину, добавь рок и поп';
   const inputWrap=document.createElement('div');inputWrap.className='sv-pl-sayvi-input-wrap';
   const mic=playlistButton('',toggleVoice,'sv-pl-sayvi-mic');mic.setAttribute('aria-label','Диктовать команду');mic.setAttribute('aria-pressed','false');mic.innerHTML=glyph('M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6');
   inputWrap.append(field,mic);
   const examples=document.createElement('div');examples.className='sv-pl-sayvi-examples';examples.setAttribute('aria-label','Примеры команд');
   // The road icon uses the exact visible Profile Lab car geometry (52 × 34).
   const roadCarIcon='<svg class="sv-pl-sayvi-car-icon" viewBox="0 0 52 34" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 13.5 12 6.7Q13.7 3.8 18 3.5h16q4.3.3 6 3.2l4.5 6.8M7.5 13.5q18.5-2 37 0M7.5 13.5C4.8 14.6 3 16.7 3 20.2v9.1q0 1.2 1.3 1.2h4.8l1.5-2.7h30.8l1.5 2.7h4.8q1.3 0 1.3-1.2v-9.1c0-3.5-1.8-5.6-4.5-6.7M7.3 12.9l-3.1-.7q-2.1-.2-2.1 1.2 0 1.4 2.4 1.5l2.2-.3M44.7 12.9l3.1-.7q2.1-.2 2.1 1.2 0 1.4-2.4 1.5l-2.2-.3M7 17.6l9.4 2.5q.7 1.2-1.2 1.6l-5.7-1.2Q7.8 20 7 17.6ZM45 17.6l-9.4 2.5q-.7 1.2 1.2 1.6l5.7-1.2Q44.2 20 45 17.6ZM20 21h12M15 27.8l2.2-2.6h17.6l2.2 2.6" vector-effect="non-scaling-stroke"/></svg>';
   for(const [caption,request,icon] of [
    ['В машину','В машину, добавь рок и поп',roadCarIcon],
    ['Любимые песни','Создай плейлист из любимых песен',glyph('M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z')],
    ['Для отдыха','Музыка для отдыха',glyph('M20.7 15.1A9 9 0 0 1 8.9 3.3 9 9 0 1 0 20.7 15.1Z')]
   ]){
    const chip=playlistButton('',()=>{stopVoice();field.value=request;syncField()},'sv-pl-sayvi-example');
    const text=document.createElement('span');text.textContent=caption;
    chip.innerHTML=icon;chip.append(text);examples.append(chip);
   }
   const hint=document.createElement('p');hint.className='sv-pl-sayvi-hint';hint.textContent='Подбор из медиатеки. Можно изменить перед сохранением.';
   let recognition=null,voiceObserver=null;
   function stopVoice(){const old=recognition;recognition=null;voiceObserver?.disconnect();voiceObserver=null;mic.setAttribute('aria-pressed','false');mic.setAttribute('aria-label','Диктовать команду');if(old){old.onresult=old.onerror=old.onend=null;try{old.abort()}catch{}}}
   function toggleVoice(){
    if(recognition){stopVoice();result.textContent='';return}
    const Rec=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!Rec){result.textContent='Диктовка недоступна в этом браузере. Введите команду вручную.';return}
    try{
     const rec=new Rec();recognition=rec;rec.lang='ru-RU';rec.interimResults=false;rec.continuous=false;
     mic.setAttribute('aria-pressed','true');mic.setAttribute('aria-label','Остановить диктовку');result.textContent='Слушаю…';
     rec.onresult=e=>{if(recognition!==rec||!form.isConnected)return;const spoken=Array.from(e.results).map(x=>x[0]?.transcript||'').join(' ').trim();if(spoken){field.value=spoken.slice(0,400);syncField()}else result.textContent='Не удалось распознать речь.'};
     rec.onerror=e=>{if(recognition!==rec)return;result.textContent=e.error==='not-allowed'||e.error==='service-not-allowed'?'Разрешите доступ к микрофону или введите команду вручную.':'Не удалось распознать речь. Попробуйте ещё раз.';stopVoice()};
     rec.onend=()=>{if(recognition!==rec)return;if(result.textContent==='Слушаю…')result.textContent='';stopVoice()};
     voiceObserver=new MutationObserver(()=>{if(!form.isConnected||!playlistEditing||!active||view!=='library')stopVoice()});voiceObserver.observe(page,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','data-music-view']});
     rec.start();
    }catch{stopVoice();result.textContent='Микрофон недоступен. Введите команду вручную.'}
   }
   const result=document.createElement('p');result.className='sv-pl-sayvi-result';result.setAttribute('role','status');
   const submit=playlistButton('Подобрать музыку',()=>{
    const raw=field.value.trim();if(!raw)return;stopVoice();
    const parsed=parseSmartPlaylistRequest(raw,library);
    if(!parsed.ids.size){result.textContent='Подходящие песни не найдены. Попробуйте другое название исполнителя или жанра.';return}
    name=parsed.name||'Мой микс';chosen=new Set(parsed.ids);smartMode=false;renderEditor();
    if(parsed.missing.length)editorError('Не найдены: '+parsed.missing.join(', ')+'. Проверьте подобранные песни.');
   },'sv-pl-sayvi-submit');submit.disabled=true;
   // One original action, a non-interactive play-shaped mark and a clear label.
   submit.innerHTML='<svg class="sv-pl-sayvi-submit-glyph" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7.1 4.7a1 1 0 0 1 1.5-.86l13 7.3a1 1 0 0 1 0 1.72l-13 7.3a1 1 0 0 1-1.5-.86z"/></svg><span>Подобрать</span>';
   function syncField(deferPreview=false){submit.disabled=!field.value.trim();result.textContent='';refreshPreview(deferPreview)}
   field.addEventListener('input',()=>{stopVoice();syncField(true)});
   form.append(hero,label,inputWrap,examples,submit,result,hint);el.append(form);renderPreview();
  }
  let editorError=text=>window.alert(text);
  function renderPicker(){
   title.textContent='Добавить в плейлист';el.replaceChildren();page.scrollTop=0;syncDone();
   // Same Signature picker controls as the queue, while the playlist
   // draft and save/cancel handlers remain owned by this editor.
   const field=document.createElement('div');field.className='sv-queue-picker-field';
   field.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.5 4.5"/></svg>';
   const search=document.createElement('input');search.type='search';search.placeholder='Поиск в медиатеке';search.setAttribute('aria-label',search.placeholder);search.className='sv-pl-apple-search sv-queue-picker-search';field.append(search);
   const tabs=document.createElement('div');tabs.className='sv-queue-picker-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Раздел медиатеки');
   const count=document.createElement('p');count.className='sv-pl-apple-count sv-picker-accessible-count';count.setAttribute('role','status');
   const list=document.createElement('div');list.className='sv-pl-apple-list sv-queue-picker-results';
   const shared=window.SEYVEO_LIBRARY_PICKER;
   if(shared?.mount){el.append(field,count,list);shared.mount({root:el,search,results:list,sections:libraryPickerSections(library),library,selected:draft,onChange:updateCount,title:'Выберите музыку для плейлиста'});return}
   el.append(field,tabs,count,list);
   let category='songs',group=null;
   function updateCount(){count.textContent='Выбрано: '+draft.size;syncDone()}
   function refresh(){
    list.replaceChildren();list.scrollTop=0;const q=plNorm(search.value);
    const matches=t=>!q||[t.title,t.artist,t.album,t.genre].map(plNorm).join(' ').includes(q);
    if(category==='songs'||group){
     if(group){const nav=playlistButton('‹  '+group.name,()=>{group=null;refresh()},'sv-queue-picker-group-back');list.append(nav)}
     const pool=(group?group.records:library).filter(matches);
     for(const t of pool){
      const id=t.artKey;const row=trackRow(t,draft.has(id),()=>{
       if(draft.has(id))draft.delete(id);else draft.add(id);
       const selected=draft.has(id);row.setAttribute('aria-pressed',String(selected));row.setAttribute('aria-label',(selected?'Снять выбор: ':'Добавить ')+t.title+' — '+t.artist);row.querySelector('.sv-pl-apple-mark').innerHTML=glyph(selected?'m5 12 4.5 4.5L19 7':'M12 5v14M5 12h14');updateCount();
      },'pick');
      row.classList.add('sv-queue-picker-row');row.querySelector('.sv-music-track-tile').classList.add('sv-collection-art');
      const copy=row.querySelector('.sv-pl-apple-copy');copy.classList.add('sv-collection-copy');copy.querySelector('strong').classList.add('sv-music-row-title');
      row.querySelector('.sv-pl-apple-mark').classList.add('sv-queue-picker-mark');list.append(row);
     }
     if(!pool.length)playlistNotice(list,'Песни не найдены.');
    }else{
     let groups=[];
     if(category==='playlists'){const byId=new Map(library.map(t=>[t.artKey,t]));groups=pickerCollections(library).map(p=>({name:p.name,records:p.ids.map(id=>byId.get(id)).filter(Boolean)}));}
     else{const map=new Map();for(const t of library){const label=category==='artists'?t.artist:t.album;if(!label)continue;const key=category==='albums'?t.artist+'|'+label:label;if(!map.has(key))map.set(key,{name:label,records:[]});map.get(key).records.push(t)}groups=[...map.values()]}
     groups=groups.filter(g=>g.records.length&&(!q||plNorm(g.name).includes(q)||g.records.some(matches)));if(category!=='playlists')groups.sort((a,b)=>a.name.localeCompare(b.name,'ru'));
     for(const g of groups){const btn=playlistButton('',()=>{group=g;search.value='';refresh()},'sv-queue-picker-group'),label=document.createElement('span'),meta=document.createElement('small');label.textContent=g.name;meta.textContent=g.records.length+' · ›';btn.append(label,meta);list.append(btn)}
     if(!groups.length)playlistNotice(list,'Нет подходящих записей');
    }
    updateCount();
   }
   for(const [key,label] of [['songs','Песни'],['artists','Исполнители'],['albums','Альбомы'],['playlists','Плейлисты']]){
    const tab=playlistButton(label,()=>{category=key;group=null;for(const t of tabs.children)t.setAttribute('aria-pressed',String(t===tab));refresh()});tab.setAttribute('aria-pressed',String(key===category));tabs.append(tab);
   }
   search.addEventListener('input',refresh);refresh();
  }
  function save(){
   if(photoPending||draft!==null)return;const label=name.trim().slice(0,80);if(!label){editorError('Введите название плейлиста.');return}
   if(!existing&&personalLists.length>=100){editorError('Достигнут предел плейлистов.');return}
   const item={id:existing?.id||'pl:'+Date.now()+'-'+Math.random().toString(36).slice(2,8),name:label,ids:[...chosen],photo};
   const next=existing?personalLists.map(p=>p.id===item.id?item:p):[...personalLists,item];
   if(!saveLists(next)){editorError('Не удалось сохранить плейлист. Проверьте свободное место в браузере.');return}
   playlistOpen=item.id;closeEditor();
  }
  if(startSmart)renderSmart();else if(startPicker){draft=new Set(chosen);renderPicker()}else renderEditor();
 }

 const trackCountLabel=n=>n+' '+(n%100>=11&&n%100<=14?'треков':n%10===1?'трек':n%10>=2&&n%10<=4?'трека':'треков');
 function libraryCountLabel(mode,n){
  const words={artists:['исполнитель','исполнителя','исполнителей'],albums:['альбом','альбома','альбомов'],genres:['жанр','жанра','жанров']}[mode];
  if(!words)return trackCountLabel(n);
  return n+' '+words[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
 }
 document.addEventListener('click',e=>{const open=page.querySelector('.sv-pl-more-menu:not([hidden])');if(open&&!open.parentElement.contains(e.target)){open.hidden=true;open.parentElement.querySelector('.sv-pl-more')?.setAttribute('aria-expanded','false')}});
 function directionCard(list,count,open,play){
  const card=document.createElement('div');card.className='sv-direction';
  const browse=playlistButton('',open,'sv-direction-open');
  const art=document.createElement('span');art.className='sv-direction-art';art.setAttribute('aria-hidden','true');
  const copy=document.createElement('span'),label=document.createElement('small');
  label.textContent='Подборка Сэйви';
  const name=document.createElement('strong');name.textContent=list.name;
  const sub=document.createElement('span');
  sub.textContent=count?trackCountLabel(count):'По твоей музыке и радио';
  copy.append(label,name,sub);browse.append(art,copy);card.append(browse);
  if(count){
   const start=playlistButton('',play,'sv-direction-play');
   start.setAttribute('aria-label','Слушать «'+list.name+'»');
   start.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5.2Q7 3.8 8.3 4.5L20 11.3Q21.2 12 20 12.7L8.3 19.5Q7 20.2 7 18.8Z"/></svg>';
   card.append(start);
  }
  return card;
 }
 function renderPlaylists(el,library){
  if(playlistEditing)return;
  el.replaceChildren();
  const byId=new Map(library.map(t=>[t.artKey,t]));
  const getTracks=p=>canonicalIds(p.ids).map(id=>byId.get(id)).filter(Boolean);
  // This is the existing listening profile, never a saved copy of its IDs.
  const direction=hiddenSmart.has('smart:taste')?null:smartLists(library).find(p=>p.id==='smart:taste');
  const selected=playlistOpen==='smart:taste'?direction:personalLists.find(p=>p.id===playlistOpen);
  if(!selected)playlistOpen='';
  setPlaylistDetail(selected);
  const play=(p,t,random=false)=>{
   const ids=getTracks(p).map(x=>x.artKey);
   return playPlaylistSongs(t&&playlistRemote()?[t.artKey]:ids,t?.artKey,random);
  };
  if(selected){
   const items=getTracks(selected),custom=!selected.id.startsWith('smart:');
   const scope=selected.id,removable=custom||scope==='smart:favorites'||scope==='smart:recent'||scope==='smart:taste';
   const removeIds=ids=>{const keys=new Set(ids);let ok=true;
    if(custom)ok=saveLists(personalLists.map(p=>p.id===scope?{...p,ids:p.ids.filter(id=>!keys.has(canonicalId(id)))}:p));
    else if(scope==='smart:favorites')for(const id of keys){if(!music()?.removeFavoriteFromList?.(id))ok=false}
    else if(scope==='smart:recent')for(const id of keys){if(!music()?.removeRecentHistory?.(id))ok=false}
    else if(scope==='smart:taste')ok=hideTaste(ids);
    if(!ok)window.alert('Не удалось сохранить часть изменений.');return ok;
   };
   const selectRow=bulkUI(scope,items.map(t=>t.artKey),removable?removeIds:null,custom?'Убрать выбранные песни из плейлиста — песни останутся в медиатеке':'Убрать выбранные записи',ids=>playPlaylistSongs(ids));
   const actions=document.createElement('div');actions.className='sv-pl-actions';
   const count=document.createElement('span');count.className='sv-pl-detail-count';count.textContent=trackCountLabel(items.length);
   const playBtn=playlistButton('Слушать',()=>play(selected),'sv-pl-primary');playBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5.5v13L19 12z" fill="currentColor" stroke="none"/></svg><span>Слушать</span>';playBtn.disabled=!items.length;if(items.length||custom)actions.append(playBtn);
   if(items.length>1&&music()?.state?.().source!=='remote-pc'&&!page.dataset.connectTarget){
    const shuffle=playlistButton('',()=>play(selected,null,true),'sv-pl-random');
    shuffle.setAttribute('aria-label','Перемешать и слушать');
    shuffle.title='Перемешать и слушать';
    shuffle.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3"/></svg>';
    actions.append(shuffle);
   }
   const wrap=document.createElement('div');wrap.className='sv-pl-more-wrap';
   const more=playlistButton('',()=>openPlaylistCardMenu(more,selected,library,false),'sv-pl-more');
   more.setAttribute('aria-label',custom?'Действия с плейлистом':'Действия с подборкой');more.setAttribute('aria-haspopup','true');more.setAttribute('aria-expanded','false');
   more.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';wrap.append(more);actions.append(wrap);
   if(!selectRow){const cover=document.createElement('div');cover.className='sv-pl-detail-cover';cover.setAttribute('aria-hidden','true');paintPlaylistCover(cover,selected);el.append(cover,count,actions);if(custom){const add=playlistButton('＋  Добавить музыку',()=>playlistEditor(el,library,selected,true),'sv-pl-apple-add');el.append(add)}}
   if(!items.length){
    if(scope==='smart:taste'){
     playlistNotice(el,library.length?'Слушай музыку и радио. Сэйви подберёт песни из медиатеки по исполнителям и жанрам, которые ты слушаешь.':'Добавь песни в медиатеку. Сэйви соберёт подборку по твоим прослушиваниям.');
     el.append(playlistButton(library.length?'Открыть песни':'Добавить музыку',()=>{
      if(library.length)showLibraryCategory('tracks');else get('sayviMusicImport')?.click();
     },'sv-pl-apple-add'));
    }else playlistNotice(el,custom?'Добавьте песни в этот плейлист.':'Подборка появится по мере прослушивания и добавления песен.');
    return;
   }
   for(const t of items){
    const button=document.createElement('button');button.type='button';button.className='sv-music-library-track';const art=document.createElement('span');art.className='sv-music-track-tile';art.setAttribute('aria-hidden','true');if(!paintCover(art,t.artwork))fallbackCover(art,t);
    const copy=document.createElement('span');copy.className='sv-music-track-tile-copy';const name=document.createElement('strong');name.textContent=t.title;const artist=document.createElement('small');artist.textContent=t.artist;copy.append(name,artist);button.append(art,copy);const icon=document.createElement('span');icon.className='sv-library-track-play';icon.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 5.5v13L19 12z"/></svg>';button.append(icon);markPlaying(button,t);button.addEventListener('click',()=>play(selected,t));if(selectRow)el.append(selectRow(button,t.artKey));else{
    const label=custom?'Убрать из плейлиста':scope==='smart:favorites'?'Убрать из избранного':scope==='smart:taste'?'Убрать из рекомендаций':'Удалить из истории';
    const remove=()=>{if(removeIds([t.artKey]))renderTracks()};
    const open=anchor=>{if(playlistRemote()){openHomeCardMenu(anchor,t.title,t.artist,[{key:'play',label:'Воспроизвести',run:()=>play(selected,t)},...(removable?[{key:'remove',label,danger:true,run:remove}]:[])]);return}music()?.openTrackContextById?.(t.artKey,anchor,removable?[{key:'remove',label,danger:true,action:remove}]:[])};
    // Playlist removal is deliberate: no swipe-delete or Delete-key shortcut on songs.
    const row=document.createElement('div');row.className='sv-history-swipe sv-pl-track-row';row.append(button);
    button.addEventListener('contextmenu',e=>{e.preventDefault();open(button)});
    el.append(addTrackMore(row,button,t,open));
    }watchCover(button,t,art,name,artist,coverGeneration);
   }
   return;
  }
  
  const create=document.createElement('button');create.type='button';create.className='sv-pl-card sv-pl-create';create.innerHTML='<span class="sv-pl-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></span><span><strong>Новый плейлист</strong><small>Создай свою коллекцию</small></span><span class="sv-pl-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></span>';create.addEventListener('click',()=>playlistEditor(el,library,null));el.append(create);
  const smartCreate=document.createElement('button');smartCreate.type='button';smartCreate.className='sv-pl-card sv-pl-create sv-pl-sayvi-create';smartCreate.innerHTML='<span class="sv-pl-art" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8zM20 3v4m-2-2h4"/></svg></span><span><strong>Создать с Сэйви</strong><small>Подбор музыки по вашей команде</small></span><span class="sv-pl-chevron" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></span>';smartCreate.addEventListener('click',()=>playlistEditor(el,library,null,false,true));el.append(smartCreate);
  const grid=document.createElement('div');grid.className='sv-pl-personal-grid';grid.setAttribute('role','group');grid.setAttribute('aria-label','Созданные плейлисты');if(personalLists.length)el.append(grid);
  function card(p,smartCard){
   const b=document.createElement('button');b.type='button';b.className='sv-pl-card';const art=document.createElement('span');art.className='sv-pl-art';art.setAttribute('aria-hidden','true');
   const symbols={
    'smart:added':['recent','<path d="M12 5v14M5 12h14"/><circle cx="12" cy="12" r="10"/>'],
    'smart:frequent':['taste','<path d="M5 18V11M10 18V7M15 18V4M20 18V9"/>'],
    'smart:favorites':['favorite','<path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z"/>'],
    'smart:recent':['recent','<path d="M3 5v5h5M3.9 9a9 9 0 1 1 .8 8M12 7v5l3 2"/>'],
    'smart:taste':['taste','<path d="M3 10v4M6.6 7.5v9M10.2 3.8v16.4M13.8 7v10M17.4 5.5v13M21 10v4"/>']
   };
   const [kind,shape]=symbols[p.id]||['personal','<path d="M4 6h16M4 11h12M4 16h8M18 12v8m-4-4h8"/>'];art.dataset.kind=kind;art.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
   paintPlaylistCover(art,p);
    const copy=document.createElement('span');const name=document.createElement('strong');name.textContent=p.name;const meta=document.createElement('small');meta.textContent=(p.sub?p.sub+' · ':'')+trackCountLabel(getTracks(p).length);copy.append(name,meta);const arrow=document.createElement('span');arrow.className='sv-pl-chevron';arrow.setAttribute('aria-hidden','true');arrow.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>';b.append(art,copy);b.addEventListener('click',()=>{playlistOpen=p.id;renderTracks();page.scrollTop=0});const openMenu=()=>openPlaylistCardMenu(b,p,library);const row=historySwipe(b,{title:p.name},grid,{label:smartCard?'Удалить подборку':'Удалить плейлист',remove:()=>removePlaylistCard(p),hold:openMenu});row.classList.add('sv-pl-manage-row');const more=document.createElement('button');more.type='button';more.className='sv-pl-row-more';more.setAttribute('aria-label','Действия: '+p.name);more.setAttribute('aria-haspopup','true');more.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';more.addEventListener('click',e=>{e.stopPropagation();openPlaylistCardMenu(more,p,library)});row.append(more);b.setAttribute('aria-haspopup','true');b.setAttribute('aria-keyshortcuts','Delete Shift+F10 ContextMenu');b.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openMenu()}});grid.append(row);
  }
  for(const p of personalLists)card(p,false);
  if(direction){
   const open=()=>{playlistOpen=direction.id;renderTracks();page.scrollTop=0};
   el.prepend(directionCard(direction,getTracks(direction).length,open,()=>play(direction)));
  }else if(hiddenSmart.has('smart:taste')){
   el.append(playlistButton('Вернуть «Твоё направление»',()=>{
    if(setSmartHidden('smart:taste',false))renderTracks();else window.alert('Не удалось вернуть подборку.');
   },'sv-direction-restore'));
  }

 }
 // Palette is a stable hash of the local track identity, not a random color.
 const coverPalettes=[['#77969B','#315759'],['#8299B8','#354D73'],['#A091B3','#55446F'],['#BA9A81','#74513D'],['#819D8E','#3C6555'],['#B18F9E','#754C61'],['#8D9FAE','#465A71'],['#A9A17D','#6D633F']];
 const fallbackNote='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17.2V5.6l11-2.3v11.6M9 9l11-2.3"/><ellipse cx="5.9" cy="17.6" rx="3.1" ry="2.35" transform="rotate(-12 5.9 17.6)"/><ellipse cx="16.9" cy="15.3" rx="3.1" ry="2.35" transform="rotate(-12 16.9 15.3)"/></svg>';
 let coverObserver=null,coverGeneration=0;
 function stopCoverObserver(){coverObserver?.disconnect();coverObserver=null;coverGeneration++}
 function paintCover(art,src){
  if(!src)return false;
  art.classList.remove('sv-track-fallback');art.classList.add('sv-track-cover');
  art.replaceChildren();art.style.backgroundImage='url("'+src+'")';return true;
 }
 function fallbackCover(art,item){
  let hash=2166136261;
  for(const char of String(item.artKey||item.id||item.title||'music')){hash=Math.imul(hash^char.charCodeAt(0),16777619)}
  const [light,deep]=coverPalettes[(hash>>>0)%coverPalettes.length];
  art.classList.add('sv-track-fallback');
  art.style.setProperty('--sv-track-light',light);art.style.setProperty('--sv-track-deep',deep);
  art.innerHTML=fallbackNote;
  if(Number.isInteger(item.index)&&!item.radio){const gallery=window.SEYVEO_MUSIC_GALLERY;gallery?.apply(art,gallery.at(item.index))}
 }
 function watchCover(row,item,art,title,artist,generation){
  if(item.radio||!music()?.prepareTrackPreview)return;
  const load=()=>{if(generation!==coverGeneration||!row.isConnected)return;
   music().prepareTrackPreview(item.index).then(info=>{
    if(!info||generation!==coverGeneration||!row.isConnected)return;
    title.textContent=info.title;artist.textContent=info.artist;
    if(info.artwork)paintCover(art,info.artwork);
   }).catch(()=>{});
  };
  if(typeof IntersectionObserver!=='function'){load();return}
  if(!coverObserver)coverObserver=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    coverObserver?.unobserve(entry.target);
    entry.target.svLoadCover?.();delete entry.target.svLoadCover;
   }
  },{root:page,rootMargin:'100px 0px'});
  row.svLoadCover=load;coverObserver.observe(row);
 }
 const historyMore=get('svMusicHistoryMore'),historyMenu=get('svMusicHistoryMenu'),historyClear=get('svMusicHistoryClear');
 function closeHistoryMenu(){if(historyMenu)historyMenu.hidden=true;historyMore?.setAttribute('aria-expanded','false')}
 function historyError(){window.alert('Не удалось сохранить изменение истории на этом устройстве.')}
 historyMore?.addEventListener('click',()=>{if(!historyMenu)return;historyMenu.hidden=!historyMenu.hidden;historyMore.setAttribute('aria-expanded',String(!historyMenu.hidden))});
 historyClear?.addEventListener('click',()=>{
  closeHistoryMenu();
  if(!window.confirm('Очистить историю прослушивания? Музыка и избранное останутся на устройстве.'))return;
  const localOK=music()?.removeRecentHistory?.()===true;
  const radioOK=window.SEYVEO_RADIO?.removeRecentHistory?.()!==false;
  renderTracks();if(!localOK||!radioOK)historyError();
 });
 document.addEventListener('click',e=>{if(historyMenu&&!historyMenu.hidden&&!historyMenu.contains(e.target)&&!historyMore?.contains(e.target))closeHistoryMenu()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&historyMenu&&!historyMenu.hidden){e.preventDefault();closeHistoryMenu();historyMore?.focus()}});
 async function removeLibrary(ids){
   if(!await music()?.removeLibraryTracks?.(ids)){window.alert('Не удалось удалить записи из медиатеки.');return false}
   const removed=new Set(ids);
   if(!saveLists(personalLists.map(p=>({...p,ids:p.ids.filter(id=>!removed.has(id))}))))window.alert('Не удалось обновить сохранённые плейлисты.');
   renderTracks();return true;
  }
 function addTrackMore(row,button,item,open){
  row.classList.add('sv-track-has-more');
  const more=document.createElement('button');more.type='button';more.className='sv-track-more';more.setAttribute('aria-label','Действия: '+item.title);more.setAttribute('aria-haspopup','true');
  more.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.55"/><circle cx="12" cy="12" r="1.55"/><circle cx="19" cy="12" r="1.55"/></svg>';
  more.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();open(more)});row.append(more);
  button.setAttribute('aria-haspopup','true');button.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();open(button)}});
  return row;
 }
  function searchTrackSwipe(button,item,list,{hold,onRemove}={}){
   const remove=async()=>{if(!window.confirm('Удалить «'+item.title+'» из медиатеки SEYVEO? Исходный файл останется на устройстве.'))return;if(await removeLibrary([item.artKey]))onRemove?.()};
   const open=anchor=>music()?.openTrackContextById?.(item.artKey,anchor,[{key:'remove',label:'Удалить из медиатеки',danger:true,action:remove}]);
   const row=historySwipe(button,item,list,{label:'Удалить из медиатеки',hold:()=>open(button),remove});
   return addTrackMore(row,button,item,open);
  }
  function historySwipe(button,item,list,options=null){
  const row=document.createElement('div');row.className='sv-history-swipe';
  const remove=document.createElement('button');remove.type='button';remove.className='sv-history-remove';remove.hidden=true;remove.tabIndex=-1;
  remove.setAttribute('aria-label',(options?.label||'Удалить из истории')+': '+item.title);
  remove.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5h15M9 6.5V4.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.7M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.2M10.2 9.8v7.1m3.6-7.1v7.1"/></svg>';
  const forget=options?.remove||(()=>{const ok=item.radio?window.SEYVEO_RADIO?.removeRecentHistory?.(item.id):music()?.removeRecentHistory?.(item.artKey);if(!ok)historyError();renderTracks()});
  const enabled=()=>!options?.enabled||options.enabled();
  remove.addEventListener('click',()=>{if(enabled())forget()});
  let g=null,blocked=0,holdTimer=0;
  const stopHold=()=>{clearTimeout(holdTimer);holdTimer=0};
  const isOpen=()=>row.classList.contains('is-open');
  function open(value){row.classList.toggle('is-open',value);remove.hidden=!value;remove.tabIndex=value?0:-1}
  function begin(x,y,id){
   if(!enabled())return;
   for(const other of list.querySelectorAll('.sv-history-swipe.is-open'))if(other!==row){other.classList.remove('is-open');const action=other.querySelector('.sv-history-remove');action.hidden=true;action.tabIndex=-1}
   stopHold();g={x,y,id,start:isOpen(),moving:false,vertical:false};
   if(options?.hold&&!g.start)holdTimer=setTimeout(()=>{if(!g||g.moving||g.vertical||!row.isConnected)return;blocked=Date.now()+1000;g=null;options.hold()},500);
  }
  function move(x,y,e){
   if(!g||g.vertical)return;const dx=x-g.x,dy=y-g.y;if(Math.abs(dx)>8||Math.abs(dy)>8)stopHold();
   if(!g.moving){if(Math.abs(dy)>9&&Math.abs(dy)>Math.abs(dx)){g.vertical=true;return}if(Math.abs(dx)<9||Math.abs(dx)<Math.abs(dy)||dx>0&&!g.start)return;g.moving=true;row.classList.add('is-moving');remove.hidden=false}
   if(e.cancelable)e.preventDefault();
   row.style.setProperty('--sv-history-offset',Math.max(-56,Math.min(0,(g.start?-56:0)+dx))+'px');
  }
  function finish(x,y,cancel=false){
   stopHold();if(!g)return;const dx=x-g.x,dy=y-g.y;
   if(g.moving||!cancel&&!g.vertical&&dx<-35&&Math.abs(dx)>Math.abs(dy)*1.25){blocked=Date.now()+450;open(cancel?g.start:(g.start?-56:0)+dx<-26)}
   else if(cancel)open(g.start);
   g=null;row.classList.remove('is-moving');row.style.removeProperty('--sv-history-offset');
  }
  button.addEventListener('touchstart',e=>{if(e.touches.length===1){const p=e.touches[0];begin(p.clientX,p.clientY,p.identifier)}},{passive:true});
  button.addEventListener('touchmove',e=>{if(g&&e.touches.length===1){const p=e.touches[0];move(p.clientX,p.clientY,e)}},{passive:false});
  button.addEventListener('touchend',e=>{if(!g)return;const p=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(p){if(g.moving&&e.cancelable)e.preventDefault();finish(p.clientX,p.clientY)}},{passive:false});
  button.addEventListener('touchcancel',()=>{if(g)finish(g.x,g.y,true)},{passive:true});
  button.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||e.target.closest('input')||!enabled())return;begin(e.clientX,e.clientY,e.pointerId);try{button.setPointerCapture(e.pointerId)}catch{}});
  button.addEventListener('pointermove',e=>{if(g&&e.pointerType!=='touch'&&g.id===e.pointerId)move(e.clientX,e.clientY,e)});
  button.addEventListener('pointerup',e=>{if(g&&e.pointerType!=='touch'&&g.id===e.pointerId)finish(e.clientX,e.clientY)});
  button.addEventListener('pointercancel',e=>{if(g&&e.pointerType!=='touch')finish(g.x,g.y,true)});
  button.addEventListener('click',e=>{if(Date.now()<blocked||isOpen()){e.preventDefault();e.stopImmediatePropagation();if(isOpen()&&Date.now()>=blocked)open(false)}},true);
  button.addEventListener('keydown',e=>{if(e.key==='Delete'&&enabled()){e.preventDefault();forget()}});
  if(options?.hold)button.addEventListener('contextmenu',e=>{e.preventDefault();stopHold();blocked=Date.now()+800;g=null;if(row.isConnected)options.hold()});
  button.setAttribute('aria-keyshortcuts','Delete');row.append(button,remove);return row;
 }
 // Keep up to five complete recent rows, leaving breathing room above the dock.
 let recentFitFrame=0;
 function fitRecentRows(){
  recentFitFrame=0;
  if(!active||view!=='home')return;
  if(get('svMusicHomePicks'))return;
  const list=get('svMusicRecent');
  if(!list||!list.getClientRects().length)return;
  const rows=Array.from(list.querySelectorAll('.sv-music-recent-card')).map(row=>row.closest('.sv-history-swipe')||row);
  if(!rows.length)return;
  for(const row of rows)row.style.removeProperty('display');
  const viewport=window.visualViewport;
  let bottom=Math.min(viewport?viewport.offsetTop+viewport.height:window.innerHeight,page.getBoundingClientRect().bottom);
  for(const control of [dock,get('sayviMusicMini')]){
   if(!control||control.hidden||!control.getClientRects().length)continue;
   const rect=control.getBoundingClientRect();
   if(rect.height>0&&rect.top>list.getBoundingClientRect().top)bottom=Math.min(bottom,rect.top);
  }
  const boundary=bottom-18;
  const ends=rows.map(row=>row.getBoundingClientRect().bottom);
  for(let i=1;i<rows.length;i++)if(ends[i]>boundary)rows[i].style.setProperty('display','none','important');
 }
 function scheduleRecentFit(){
  if(!active||view!=='home'||recentFitFrame)return;
  recentFitFrame=requestAnimationFrame(fitRecentRows);
 }
 const playGlyph='<svg viewBox="0 0 24 24"><path d="M8 5.5v13L19 12z"/></svg>';
 const playingGlyph='<svg viewBox="0 0 24 24"><path d="M5 10v4M10 6v12M15 8v8M20 11v2"/></svg>';
 function markPlaying(button,item){
  const s=music()?.state?.(),current=item.radio?s?.source==='radio'&&s.stationId===item.id:s?.source==='local-file'&&s.trackId===item.artKey;
  button.classList.toggle('sv-track-current',!!current);
  button.classList.toggle('sv-track-playing',!!current&&!!s.playing);
  if(current)button.setAttribute('aria-current','true');
  const icon=button.querySelector('.sv-library-track-play,.sv-music-recent-play');
  if(icon)icon.innerHTML=current&&s.playing?playingGlyph:playGlyph;
 }
 function emptyMusic(el,kind,loading=false){
  const state=document.createElement('div');state.className='sv-music-quiet-empty';state.setAttribute('role','status');
  const glyph=document.createElement('span');glyph.className='sv-music-quiet-icon';glyph.setAttribute('aria-hidden','true');
  glyph.innerHTML='<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+(kind==='history'?'<circle cx="24" cy="24" r="15"/><path d="M24 15v10l7 4"/>':kind==='replay'?'<path d="M8 28v-8m8 16V12m8 28V8m8 28V12m8 16v-8"/>':'<path d="M18 31V13l21-5v18M18 20l21-5"/><ellipse cx="12" cy="32" rx="6" ry="4"/><ellipse cx="33" cy="27" rx="6" ry="4"/>')+'</svg>';
  const title=document.createElement('strong'),sub=document.createElement('p');
  title.textContent=loading?'Загружаем медиатеку…':kind==='library'?'В медиатеке пока пусто':kind==='history'?'Пока нет истории':'Твой музыкальный мир впереди';
  sub.textContent=loading?'':kind==='library'?'Добавьте любимые записи с устройства.':kind==='history'?'Здесь появится музыка, которую вы слушали.':'Слушайте любимые песни и радио, чтобы увидеть свои музыкальные итоги.';
  state.append(glyph,title);if(sub.textContent)state.append(sub);el.append(state);
 }

 const homeCardHandlers=new WeakMap();
 let closeHomeCardMenu=null;
 function openHomeCardMenu(anchor,title,subtitle,actions,credit=null){
  if(!anchor.isConnected||!active||!(view==='home'||view==='history'||(view==='library'&&['overview','added','pinned','playlists'].includes(libraryMode))))return false;
  if(anchor.getAttribute('aria-expanded')==='true'&&closeHomeCardMenu){closeHomeCardMenu(true);return true}
  closeHomeCardMenu?.();music()?.closeTrackContext?.();
  const menu=document.createElement('div');menu.className='sv-track-popover sv-home-card-popover';menu.setAttribute('role','group');menu.setAttribute('aria-label','Действия: '+title);
  const head=document.createElement('div');head.className='sv-track-popover-title';
  const name=document.createElement('strong');name.textContent=title;const sub=document.createElement('small');sub.textContent=subtitle;head.append(name,sub);if(credit)head.append(credit);menu.append(head);
  const icons={pin:pinPath,unpin:unpinPath,edit:'M4 20h4l12-12-4-4L4 16v4Zm10-14 4 4',hide:'M3 3l18 18M10.5 10.5a2 2 0 0 0 3 3M5 6C3 8 2 12 2 12s4 7 10 7c2 0 4-.8 5-2M9 5c1-.3 2-.4 3-.4 6 0 10 7.4 10 7.4s-1 2-3 4',play:'M8 5v14l11-7z',save:'M12 5v14M5 12h14',next:'M4 5h16M4 11h16M4 17h10m3-2 4 3-4 3',last:'M4 5h16M4 11h16M4 17h10m3 0 2 2 3-3',remove:'M4 6h16M9 6V4h6v2M6 6l1 14h10l1-14M10 10v6m4-6v6',library:'M3 5h11M3 11h8m-8 6h6m6-8 7 5-7 5z'};
  const vp=window.visualViewport;
  let closed=false;
  function dismiss(restore=false){if(closed)return;closed=true;menu.remove();anchor.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);document.removeEventListener('touchstart',outside,true);document.removeEventListener('keydown',key,true);document.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize);vp?.removeEventListener('resize',resize);vp?.removeEventListener('scroll',resize);if(closeHomeCardMenu===dismiss)closeHomeCardMenu=null;if(restore&&anchor.isConnected)anchor.focus?.({preventScroll:true})}
  function outside(e){if(!menu.contains(e.target)&&!anchor.contains(e.target))dismiss()}
  function key(e){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss(true)}}
  function scroll(e){if(!menu.contains(e.target))dismiss()}
  function resize(){dismiss()}
  for(const a of actions){
   const b=document.createElement('button');b.type='button';b.className='sv-track-popover-action'+(a.danger?' is-danger':'');b.disabled=!!a.disabled;
   b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[a.key]+'"/></svg>';
   const label=document.createElement('span');label.textContent=a.label;b.append(label);
   b.addEventListener('click',()=>{dismiss(true);a.run()});menu.append(b);
  }
  document.body.append(menu);anchor.setAttribute('aria-expanded','true');closeHomeCardMenu=dismiss;
  const r=anchor.getBoundingClientRect(),vw=vp?.width||window.innerWidth,vh=vp?.height||window.innerHeight,vx=vp?.offsetLeft||0,vy=vp?.offsetTop||0;
  menu.style.maxHeight=Math.max(80,vh-24)+'px';
  const spaceBelow=vy+vh-12-r.bottom-6,spaceAbove=r.top-6-vy-12;
  const placeBelow=menu.offsetHeight<=spaceBelow||spaceBelow>=spaceAbove;
  menu.style.maxHeight=Math.max(80,Math.min(vh-24,placeBelow?spaceBelow:spaceAbove))+'px';menu.style.overflowY='auto';
  const w=menu.offsetWidth,ht=menu.offsetHeight;
  menu.style.left=Math.round(Math.max(vx+12,Math.min(r.right-w,vx+vw-w-12)))+'px';
  menu.style.top=Math.round(Math.max(vy+12,Math.min(placeBelow?r.bottom+6:r.top-ht-6,vy+vh-ht-12)))+'px';
  document.addEventListener('pointerdown',outside,true);document.addEventListener('touchstart',outside,true);document.addEventListener('keydown',key,true);document.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);vp?.addEventListener('resize',resize);vp?.addEventListener('scroll',resize);
  return true;
 }
 function saveHomeCollection(title,ids){
  const valid=new Set((music()?.browseTracks?.()||[]).map(t=>t.artKey));
  const keys=canonicalIds(ids).filter(id=>valid.has(id));if(!keys.length)return false;
  const existing=personalLists.find(p=>p.name===title&&canonicalIds(p.ids).length===keys.length&&keys.every(id=>canonicalIds(p.ids).includes(id)));
  if(existing){openHomeCollections(existing.id);return true}
  if(personalLists.length>=100)return false;
  const id='pl:'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  if(!saveLists([...personalLists,{id,name:title,ids:keys}]))return false;
  openHomeCollections(id);return true;
 }
 function bindHomeCollectionContext(button,title,ids,play,pin=null){
  bindHomeCardContext(button,()=>{
   const actions=[
    {key:'play',label:'Воспроизвести',disabled:!ids.length,run:play},
    ...playlistQueueActions(ids),
    {key:'save',label:'Сохранить в медиатеку',disabled:!ids.length,run:()=>{if(!saveHomeCollection(title,ids))window.alert('Не удалось сохранить подборку.')}},
    {key:'library',label:'Плейлисты',run:()=>openHomeCollections()}
   ];
   if(pin)actions.splice(1,0,pinAction(pin.kind,pin.key));
   return openHomeCardMenu(button,title,trackCountLabel(ids.length),actions);
  });
 }
 function bindHomeCardContext(button,openMenu){
  if(homeCardHandlers.has(button)){homeCardHandlers.set(button,openMenu);return}
  homeCardHandlers.set(button,openMenu);
  button.classList.add('sv-home-context');button.setAttribute('aria-haspopup','true');button.setAttribute('aria-keyshortcuts','Shift+F10 ContextMenu');
  let timer=0,origin=null,held=false,blocked=0,openedAt=-Infinity;
  function cancel(){clearTimeout(timer);timer=0;origin=null}
  function open(e){
   e?.preventDefault();e?.stopPropagation();cancel();
   if(!button.isConnected||!active||!(['home','moods'].includes(view)||(view==='library'&&['overview','added','pinned'].includes(libraryMode))))return false;
   if(Date.now()-openedAt<750)return true;
   if(!homeCardHandlers.get(button)?.())return false;
   openedAt=Date.now();blocked=openedAt+750;return true;
  }
  function start(x,y,pointer){cancel();held=false;blocked=0;origin={x,y,pointer};timer=setTimeout(()=>{if(origin)held=open()},520)}
  function move(x,y,pointer){if(origin&&origin.pointer===pointer&&Math.hypot(x-origin.x,y-origin.y)>9)cancel()}
  function finish(){if(held)blocked=Date.now()+750;held=false;cancel()}
  button.addEventListener('contextmenu',e=>{open(e)});
  button.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))open(e)});
  if(typeof window.PointerEvent==='function'){
   button.addEventListener('pointerdown',e=>{if(e.isPrimary===false||e.button!==0)return;start(e.clientX,e.clientY,e.pointerId)});
   button.addEventListener('pointermove',e=>move(e.clientX,e.clientY,e.pointerId));
   for(const type of ['pointerup','pointercancel','pointerleave','lostpointercapture'])button.addEventListener(type,finish);
  }else{
   button.addEventListener('touchstart',e=>{if(e.touches.length!==1){finish();return}const t=e.touches[0];start(t.clientX,t.clientY,t.identifier)},{passive:true});
   button.addEventListener('touchmove',e=>{if(e.touches.length!==1){finish();return}const t=e.touches[0];move(t.clientX,t.clientY,t.identifier)},{passive:true});
   button.addEventListener('touchend',e=>{if(held&&e.cancelable)e.preventDefault();finish()},{passive:false});
   button.addEventListener('touchcancel',finish,{passive:true});
  }
  button.addEventListener('click',e=>{if(held||Date.now()<blocked){e.preventDefault();e.stopImmediatePropagation()}},true);
 }
 function bindHomeTrackContext(button,item){
  bindHomeCardContext(button,()=>{
   closeHomeCardMenu?.();
   if(item.radio)return openHomeCardMenu(button,item.title,item.artist||'Радио',[
    {key:'play',label:'Слушать радио',run:()=>{if(window.SEYVEO_RADIO?.play?.(item.id))show('player')}},
    {key:'remove',label:'Удалить из истории',danger:true,run:()=>{if(!window.SEYVEO_RADIO?.removeRecentHistory?.(item.id))historyError();renderTracks()}}
   ]);
   const extras=[{key:'remove',label:'Удалить из истории',danger:true,action:()=>{if(!music()?.removeRecentHistory?.(item.artKey))historyError();renderTracks()}}];
   return !!music()?.openTrackContextById?.(item.artKey,button,extras);
  });
 }
 function homeRecentTile(button){const wrap=document.createElement('div');wrap.className='sv-home-recent-tile';const art=button.querySelector('.sv-music-track-tile'),play=button.querySelector('.sv-music-recent-play');if(art){const frame=document.createElement('span');frame.className='sv-home-art-frame';art.before(frame);frame.append(art);play?.remove()}wrap.append(button);return wrap}
 function openHomeCollections(id=''){
  playlistFromLibrary=view==='library'&&['overview','added','pinned'].includes(libraryMode)?libraryMode:false;playlistDirectFromLibrary=!!(id&&playlistFromLibrary);if(libraryMode==='overview')libraryOverviewTop=page.scrollTop;libraryFocus=null;
  resetBulk();setPlaylistEditing(false);libraryMode='playlists';libraryFocus=null;playlistOpen=id;show('library');
 }
 function homeMoodScore(t,mood,pattern){
 const tagged=pattern.test([t.genre,...(t.genreTags||[]),...(['night','love','summer','space','sleep','workout'].includes(mood)?[t.title,t.album]:[])].join(' '));
 const p=t.moodProfile,signal=p?.signal;
 if(!Number.isFinite(p?.bpm)||p.tempoConfidence<.45||!signal||signal.windows<2||!Number.isFinite(signal.rmsDb)||!Number.isFinite(signal.bassShare))return tagged?2:0;
 const bpm=p.bpm,rms=signal.rmsDb,bass=signal.bassShare;
 let fit=false,conflict=false;
 if(mood==='energy'){fit=bpm>=115&&bpm<=190&&rms>=-20&&(bass>=.18||rms>=-14);conflict=bpm<85&&rms<-18}
 else if(mood==='calm'){fit=bpm>=45&&bpm<=100&&rms<=-18;conflict=bpm>=120&&rms>=-15}
 else if(mood==='road'){fit=bpm>=95&&bpm<=155&&rms>=-23;conflict=bpm<75&&rms<-23}
 else if(mood==='bass'){fit=bass>=.48&&rms>=-24;conflict=bass<.15}
 else if(mood==='workout'){fit=bpm>=125&&bpm<=185&&rms>=-16;conflict=bpm<95&&rms<-18}
 else if(mood==='sleep'){fit=bpm>=45&&bpm<=85&&rms<=-24;conflict=bpm>110||rms>-14}
 if(conflict)return 0;
 return (fit?3:0)+(tagged?2:0);
}
 function homeMoodIds(library,mood,pattern){return library.map(t=>({t,score:homeMoodScore(t,mood,pattern)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,30).map(x=>x.t.artKey)}
 function sayviHomeRecommendations(library,lists,excluded){
  const byId=new Map(library.map(t=>[t.artKey,t]));
  const taste=[...new Set(lists.find(p=>p.id==='smart:taste')?.ids||[])].filter(id=>byId.has(id)&&!excluded.has(id));
  // Rediscover less recently heard tracks among the already taste-matched set.
  return taste.map((id,rank)=>({id,rank,played:Number(byId.get(id).playedAt)||0})).sort((a,b)=>a.played-b.played||a.rank-b.rank).slice(0,12).map(t=>t.id);
 }
 const moodDefinitions=[["energy","Энергия","energy","dance|house|techno|trance|edm|drum.?and.?bass|танцев|хаус|техно|транс","Заряд на день"],["calm","Релакс","calm","ambient|chill|lounge|acoustic|downtempo|classical|джаз|эмбиент|акустик|классик|релакс|спокой|lo.?fi","Спокойный ритм"],["road","В дорогу","road","pop|rock|funk|disco|indie|synthpop|поп|рок|фанк|диско|инди","Ритм движения"],["night","Ночной ритм","night","night|synthwave|retrowave|deep house|ночн|синтвейв","После заката"],["love","Романтика","love","romance|romantic|love|ballad|романс|романтик|любов|баллад","Для двоих"],["summer","Летнее настроение","summer","summer|tropical|reggae|bossa nova|летн|лето|тропик|регги","Солнечный ритм"],["bass","Глубокий бас","bass","bass|dubstep|trap|drum.?and.?bass|бас|дабстеп|трэп","Низкие частоты"],["space","Космическое настроение","space","space|cosmic|psychedelic|kosmische|космос|космич|психодел","Другой мир"],["workout","Для тренировки","energy","workout|fitness|training|спорт|тренир|фитнес","Держи темп"],["sleep","Для сна","calm","sleep|meditation|lullaby|сон|медитац|колыбель","Тихий вечер"]];
 function moodPriority(mood,hour,month){const night=hour>=22||hour<6;const morning=hour>=6&&hour<11;const evening=hour>=18&&hour<22;return (night?({sleep:6,night:5,calm:4,space:2}[mood]||0):morning?({energy:5,workout:4,road:3}[mood]||0):evening?({calm:4,love:3,night:2}[mood]||0):({road:3,energy:2,workout:1}[mood]||0))+(month>=5&&month<=7&&mood==='summer'?3:0)}
 function rankMoodCollections(defs,taste,hour,month){const preferred=new Set(taste);return defs.filter(x=>x.ids.length).map((x,i)=>({...x,rank:moodPriority(x.mood,hour,month)+4*x.ids.filter(id=>preferred.has(id)).length/x.ids.length+Math.min(x.ids.length,10)*.15,order:i})).sort((a,b)=>b.rank-a.rank||a.order-b.order)}
 function availableMoodCollections(library,lists){
  const defs=moodDefinitions.map(([mood,title,art,pattern,caption])=>({mood,title,art,caption,ids:canonicalIds(homeMoodIds(library,mood,new RegExp(pattern,'i')))}));
  const now=new Date(),taste=lists.find(p=>p.id==='smart:taste')?.ids||[];
  return rankMoodCollections(defs,taste,now.getHours(),now.getMonth());
 }
 function renderMoodCards(el,defs){
  if(!el)return;
  const signature=JSON.stringify(defs.map(x=>[x.mood,x.ids]));
  if(el.dataset.moodSignature===signature)return;
  const offset=el.scrollLeft;el.dataset.moodSignature=signature;el.replaceChildren();
  for(const {mood,title,ids,caption,art} of defs){
   const b=document.createElement('button');b.type='button';b.dataset.homeMood=mood;b.className='sv-mood-card';
   const artwork=art==='bass'?musicCoverArt.bass:playlistArtwork[art];
   b.style.setProperty('--sv-mood-art','url("'+artwork+'")');
   const name=document.createElement('strong');name.textContent=title;const sub=document.createElement('small');sub.textContent=trackCountLabel(ids.length);
   b.append(name,sub);b.setAttribute('aria-label',title+' · '+caption+' · '+sub.textContent);
   const play=()=>{if(music()?.playCollection?.(canonicalIds(ids)))show('player')};
   b.addEventListener('click',play);bindHomeCollectionContext(b,title,ids,play);el.append(b);
  }
  el.scrollLeft=offset;
 }
 function renderHomePicks(){
  const el=get('svMusicHomePicks');if(!el)return;
  const library=music()?.browseTracks?.()||[],lists=smartLists(library),defs=availableMoodCollections(library,lists);
  renderMoodCards(el,defs);
  const heading=el.previousElementSibling;if(heading)heading.hidden=!defs.length;
  el.hidden=!defs.length;
  const more=get('svMusicMoodsOpen');if(more)more.hidden=defs.length<=3;
 }
 function renderMoodCatalogue(){
  const library=music()?.browseTracks?.()||[],defs=availableMoodCollections(library,smartLists(library));
  renderMoodCards(get('svMusicMoodGrid'),defs);get('svMusicMoodEmpty').hidden=!!defs.length;
 }
 page.addEventListener('click',e=>{const action=e.target.closest('[data-home-music-action]')?.dataset.homeMusicAction;
  if(!action||!active||view!=='home')return;
  if(action==='collections')show('moods');
 });
 function libraryOverviewEntries(library,playlists,limit=12){
  const albums=new Map(),entries=[];
  for(const t of library){
   const album=String(t.album||'').trim(),artist=String(t.artist||'').trim();
   if(!album){entries.push({kind:'track',title:t.title,artist:t.artist,at:Number(t.addedAt)||0,index:t.index,tracks:[t],cover:t});continue}
   const key=artist.toLocaleLowerCase()+'\u0000'+album.toLocaleLowerCase();
   let item=albums.get(key);if(!item){item={kind:'album',title:album,artist:t.artist,at:0,index:t.index,tracks:[],cover:t};albums.set(key,item);entries.push(item)}
   item.tracks.push(t);item.at=Math.max(item.at,Number(t.addedAt)||0);item.index=Math.max(item.index,t.index);if(!item.cover.artwork&&t.artwork)item.cover=t;
  }
  for(const p of playlists){const stamp=Number(/^pl:(\d+)-/.exec(p.id)?.[1])||0;entries.push({kind:'playlist',title:p.name,artist:'Плейлист',at:stamp,index:0,playlist:p})}
  return entries.sort((a,b)=>b.at-a.at||b.index-a.index).slice(0,limit);
 }
 // A one-track release is a song in the recent shelf; both selection
 // and playback use that same entry, name, and actual local recording.
 function libraryRecentItems(library,limit=Infinity){return libraryOverviewEntries(library,[],limit).map(item=>item.kind==='album'&&item.tracks.length===1?{...item,kind:'track',title:item.tracks[0].title,artist:item.tracks[0].artist,cover:item.tracks[0]}:item)}
 function libraryShelfKey(mode,t){
  if(mode==='artists')return pinNorm(t.artist);
  if(mode==='albums')return albumPinKey(t);
  if(mode==='genres')return pinNorm(t.genre);
  return t.artKey;
 }
 function libraryShelfEntries(mode,library){
  if(mode==='playlists')return libraryPlaylistEntries(library);
  const pool=mode==='downloads'?library.filter(t=>t.saved===true):mode==='favorites'?library.filter(t=>t.favorite===true):library;
  if(mode==='tracks'||mode==='downloads'||mode==='favorites')return [...pool].sort((a,b)=>(b.addedAt||0)-(a.addedAt||0)||b.index-a.index).map(t=>({kind:'track',title:t.title,artist:t.artist,tracks:[t],cover:t}));
  const map=new Map();
  for(const t of pool){
   if(mode==='albums'&&!pinNorm(t.album))continue;
   const key=libraryShelfKey(mode,t);
   const name=mode==='artists'?(t.artist||'Моя музыка'):mode==='albums'?(t.album||'Без альбома'):(t.genre||'Жанр не указан');
   if(!map.has(key))map.set(key,{kind:mode==='artists'?'artist':mode==='albums'?'album':'genre',title:name,artist:mode==='albums'?t.artist:'',key,tracks:[],cover:t});
   const item=map.get(key);item.tracks.push(t);if(!item.cover.artwork&&t.artwork)item.cover=t;
  }
  for(const item of map.values())if(mode!=='albums')item.artist=trackCountLabel(item.tracks.length);
  return [...map.values()].sort((a,b)=>compareLibrary(a.title,b.title)||compareLibrary(a.artist,b.artist));
 }
 function showLibraryCategory(mode,focus=null){
  if(mode!=='overview'&&!Object.hasOwn(libraryModes,mode))return;
  if(libraryMode==='overview'&&mode!=='overview')libraryOverviewTop=page.scrollTop;
  resetBulk();setPlaylistEditing(false);setPlaylistDetail(null);playlistOpen='';libraryMode=mode;libraryFocus=focus;libraryLimit=60;renderTracks();page.scrollTop=mode==='overview'?libraryOverviewTop:0;
 }
 function pinnedLibraryEntries(library){
  const tracks=new Map(),artists=new Map(),albums=new Map();
  const add=(map,key,t)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(t)};
  for(const t of library){tracks.set(canonicalId(t.artKey),t);if(pinNorm(t.artist))add(artists,pinNorm(t.artist),t);if(pinNorm(t.album))add(albums,albumPinKey(t),t)}
  const out=[],seen=[];
  for(const p of libraryPins){
   if(seen.some(x=>samePin(x,p)))continue;seen.push(p);
   if(p.kind==='playlist'){const list=personalLists.find(x=>x.id===p.key);if(list)out.push({kind:'playlist',title:list.name,artist:'Плейлист',playlist:list,pin:p});continue}
   const group=p.kind==='track'?[tracks.get(canonicalId(p.key))].filter(Boolean):p.kind==='artist'?artists.get(p.key):albums.get(p.key);
   if(!group?.length)continue;
   const t=group[0],cover=group.find(x=>x.artwork)||t;
   out.push({kind:p.kind,title:p.kind==='track'?t.title:p.kind==='artist'?t.artist:t.album,artist:p.kind==='artist'?'Исполнитель':t.artist,tracks:group,cover,pin:p});
  }
  return out;
 }
 // The playback context is the collection that the user chose, never a
 // new one-song queue simply because a preview card represents one track.
 function libraryContextIds(item,library,mode,entries=[]){
  if(mode==='added'&&item.tracks?.length===1)return canonicalIds(entries.flatMap(entry=>entry.tracks||[]).map(t=>t.artKey));
  if(mode==='pinned'&&item.kind==='track')return canonicalIds(libraryShelfEntries('tracks',library).map(entry=>entry.cover.artKey));
  return canonicalIds((item.tracks||[]).map(t=>t.artKey));
 }
 function libraryContextOpen(item,library,mode,entries){
  if(item.kind==='playlist')return null;
  return ()=>{const ids=libraryContextIds(item,library,mode,entries),start=item.kind==='track'||item.tracks?.length===1?item.cover.artKey:undefined;if(music()?.playCollection?.(ids,start))show('player')};
 }
 // A playlist belongs to the same catalogue in both places. The shelf
 // is a shortcut to the existing playlist, not a copied collection.
 function libraryPlaylistEntries(library){
  const byId=new Map(library.map(t=>[t.artKey,t]));
  return pickerCollections(library).filter(p=>p.id!=='smart:favorites').map(p=>{
   const records=canonicalIds(p.ids).map(id=>byId.get(id)).filter(Boolean);
   return {kind:'playlist',key:p.id,title:p.name,artist:trackCountLabel(records.length),playlist:p,tracks:records,cover:records.find(t=>t.artwork)||records[0]||null};
  });
 }
 // The same live catalogue powers normal browsing and both selection modes.
 function libraryPickerSections(library){
  const valid=new Set(library.map(t=>t.artKey));
  const byId=new Map(library.map(t=>[t.artKey,t]));
  const wrap=(key,label,items)=>({key,label,items:items.map(item=>{
   const ids=canonicalIds(item.playlist?.ids||(item.tracks||[]).map(t=>t.artKey)).filter(id=>valid.has(id));
   return {key:item.key||item.playlist?.id||item.cover?.artKey,title:item.title,subtitle:item.artist,kind:item.kind,ids,cover:item.cover||byId.get(ids[0])||null,playlistId:item.playlist?.id||null};
  }).filter(item=>item.ids.length)});
  const recent=libraryRecentItems(library),pins=pinnedLibraryEntries(library);
  const sections=[wrap('added','Недавно добавленные',recent),wrap('pinned','Закреплённое',pins)];
  for(const mode of librarySectionOrder){
   const items=libraryShelfEntries(mode,library),section=wrap(mode,mode==='favorites'?'Избранное':libraryModes[mode],items);
   if(mode==='artists'){const prints=artistShelfPrints(items,window.SEYVEO_MUSIC_GALLERY);for(const item of section.items)item.print=prints.get(item.key)||''}
   sections.push(section);
  }
  return sections;
 }
 function renderLibraryCard(grid,item,library,generation,open=null){
  const b=document.createElement('button');b.type='button';b.className='sv-library-added-card';b.dataset.libraryKind=item.kind;
  const art=document.createElement('span');art.className='sv-music-track-tile sv-library-added-art';art.setAttribute('aria-hidden','true');
  const title=document.createElement('strong');title.textContent=item.title;const artist=document.createElement('small');artist.textContent=item.artist||'Моя музыка';
  b.setAttribute('aria-label',item.title+' · '+(item.artist||'Моя музыка'));b.append(art,title,artist);grid.append(b);
  if(item.kind==='playlist'){
   paintPlaylistCover(art,item.playlist);
   b.addEventListener('click',()=>openHomeCollections(item.playlist.id));bindHomeCardContext(b,()=>openPlaylistCardMenu(b,item.playlist,library));
  }else{
   if(item.kind==='genre'){
    art.classList.add('sv-library-genre-art');art.dataset.palette=String(coverHash(item.key)%6);
    const label=document.createElement('span');label.textContent=item.title;art.append(label);
   }else if(!paintCover(art,item.cover.artwork)){
    if(item.kind==='artist'&&!window.SEYVEO_MUSIC_GALLERY){art.classList.add('sv-library-artist-initial');art.dataset.palette=String(coverHash(item.title)%6);art.textContent=Array.from(item.title.trim())[0]?.toLocaleUpperCase('ru-RU')||'♪'}
    else fallbackCover(art,item.cover);
   }
   const ids=item.tracks.map(t=>t.artKey),play=()=>{if(music()?.playCollection?.(canonicalIds(ids)))show('player')};
   b.addEventListener('click',open||play);
   if(item.kind==='track')bindHomeCardContext(b,()=>!!music()?.openTrackContextById?.(item.cover.artKey,b));
   else bindHomeCollectionContext(b,item.title,ids,play,item.pin||(item.kind==='artist'&&pinNorm(item.cover.artist)?{kind:'artist',key:pinNorm(item.cover.artist)}:item.kind==='album'&&pinNorm(item.cover.album)?{kind:'album',key:albumPinKey(item.cover)}:null));
   if(item.kind!=='genre'&&!item.cover.artwork)watchCover(b,item.cover,art,item.kind==='track'?title:document.createElement('span'),item.kind==='track'?artist:document.createElement('span'),generation);
  }
  return b;
 }
 function renderLibraryPins(library,generation){
  const panel=get('svLibraryPins'),grid=get('svLibraryPinnedGrid'),hint=get('svLibraryPinHint'),heading=get('svLibraryPinnedHeading');if(!panel||!grid||!hint||!heading)return;
  const offset=grid.scrollLeft;
  grid.replaceChildren();
  const entries=pinnedLibraryEntries(library);
  heading.hidden=grid.hidden=!entries.length;const head=heading.parentElement;if(head?.classList.contains('sv-library-shelf-head'))head.hidden=!entries.length;
  hint.hidden=!!entries.length||pinHintDismissed;
  panel.hidden=!entries.length&&hint.hidden;
  for(const item of entries)renderLibraryCard(grid,item,library,generation,libraryContextOpen(item,library,'pinned',entries));
  grid.scrollLeft=offset;
 }
 get('svLibraryPinDismiss')?.addEventListener('click',()=>{pinHintDismissed=true;try{localStorage.setItem(PIN_HINT_KEY,'1')}catch{}renderTracks()});
 function decorateLibrarySleeve(card,i,item){
  const gallery=window.SEYVEO_MUSIC_GALLERY,index=Number.isInteger(item?.cover?.index)?item.cover.index:i;
  card.dataset.sleeve=gallery?.at(index)||['lake','coast','moon','aurora','forest','city'][Math.abs(index)%6];
  const art=card.querySelector('.sv-track-fallback');if(art)gallery?.apply(art,card.dataset.sleeve);
 }
 // Artist tiles are collection illustrations, not track covers. In the
 // absence of real art keep a stable, varied gallery (two regular, one Sayvi).
 function artistShelfPrints(entries,gallery){
  if(!gallery?.prints?.length)return new Map();
  const used=new Set(),out=new Map(),normal=gallery.prints.filter(name=>!gallery.isSayvi?.(name)),sayvi=gallery.prints.filter(name=>gallery.isSayvi?.(name));
  let i=0;
  for(const item of entries){
   if(item.cover.artwork)continue;
   const pool=(i++%3===2?sayvi:normal);const candidates=pool.length?pool:gallery.prints;
   const start=coverHash(item.key||item.title)%candidates.length;
   let name;
   for(let j=0;j<candidates.length;j++){const candidate=candidates[(start+j)%candidates.length];if(!used.has(candidate)){name=candidate;break}}
   if(!name)name=gallery.prints.find(candidate=>!used.has(candidate))||candidates[start];
   used.add(name);out.set(item.key,name);
  }
  return out;
 }
 function libraryOverviewSignature(library){
  const artKey=src=>src?String(src).length+':'+String(src).slice(-48):'';
  return JSON.stringify([!!music()?.state?.().libraryLoading,pinHintDismissed,libraryPins,[...hiddenSmart],[...tasteHidden],personalLists.map(p=>[p.id,p.name,p.ids,artKey(p.photo)]),library.map(t=>[t.artKey,t.index,t.title,t.artist,t.album,t.genre,t.saved,t.favorite,t.addedAt,artKey(t.artwork)])]);
 }
 function renderLibraryOverview(library,generation){
  const panel=get('svLibraryOverview'),grid=get('svLibraryAddedGrid');if(!panel||!grid)return;
  const playlists=libraryPlaylistEntries(library);lastOverviewSignature=libraryOverviewSignature(library);
  renderLibraryPins(library,generation);
  const offset=grid.scrollLeft;
  grid.replaceChildren();
  const allRecent=libraryRecentItems(library,Infinity),entries=allRecent.slice(0,12);
  get('svLibraryAddedHeading').hidden=!entries.length;get('svLibraryAddedHeading').parentElement.hidden=!entries.length;
  if(!entries.length)emptyMusic(grid,'library',!!music()?.state?.().libraryLoading);
  for(const [i,item] of entries.entries())decorateLibrarySleeve(renderLibraryCard(grid,item,library,generation,libraryContextOpen(item,library,'added',allRecent)),i,item);
  grid.scrollLeft=offset;
  for(const mode of librarySectionOrder){
   const shelf=get('svLibraryShelf-'+mode);if(!shelf)continue;
   const x=shelf.scrollLeft;const items=mode==='playlists'?playlists:libraryShelfEntries(mode,library),preview=items.slice(0,12);
   const artistPrints=mode==='artists'?artistShelfPrints(preview,window.SEYVEO_MUSIC_GALLERY):null;
   shelf.replaceChildren();
   if(!items.length){const empty=document.createElement('p');empty.className='sv-library-shelf-empty';empty.textContent=mode==='favorites'?'Отметьте песню звёздочкой, и она появится здесь.':mode==='downloads'?'Нет загруженных песен':mode==='playlists'?'Пока нет плейлистов':mode==='albums'&&library.length?'Альбомы не указаны':'Пока нет музыки';shelf.append(empty)}
   for(const [i,item] of preview.entries()){
    const open=mode==='playlists'?null:['artists','albums','genres'].includes(mode)?()=>showLibraryCategory(mode,{key:item.key,title:item.title}):()=>{if(music()?.playCollection?.(canonicalIds(items.map(x=>x.cover.artKey)),item.cover.artKey))show('player')};
    const card=renderLibraryCard(shelf,item,library,generation,open);
    if(mode==='tracks'||mode==='downloads'||mode==='favorites')decorateLibrarySleeve(card,i,item);
    if(artistPrints?.has(item.key)){const art=card.querySelector('.sv-track-fallback');if(art)window.SEYVEO_MUSIC_GALLERY?.apply(art,artistPrints.get(item.key));}
   }
   shelf.scrollLeft=x;
  }
 }
 function renderLibrarySummaryList(library,generation){
  const el=get('svMusicLibraryTracks');if(!el)return;
  const items=libraryMode==='pinned'?pinnedLibraryEntries(library):libraryRecentItems(library,Infinity);
  const title=page.querySelector('[data-title-view="library"]');if(title)title.textContent=libraryModes[libraryMode];
  const at=get('svMusicLibraryTitle');if(at)at.textContent=libraryModes[libraryMode];
  const count=get('svLibraryCollectionCount');if(count){count.hidden=false;count.textContent=items.length+' '+(items.length%100>=11&&items.length%100<=14?'элементов':items.length%10===1?'элемент':items.length%10>=2&&items.length%10<=4?'элемента':'элементов')}
  const sort=get('svLibrarySort');if(sort)sort.hidden=true;
  el.replaceChildren();
  if(!items.length){const p=document.createElement('p');p.className='sv-library-shelf-empty';p.textContent=libraryMode==='pinned'?'Пока ничего не закреплено.':'Пока нет добавленной музыки.';el.append(p);return}
  for(const item of items.slice(0,libraryLimit)){
   const row=document.createElement('div');row.className='sv-library-summary-row';el.append(row);
   const card=renderLibraryCard(row,item,library,generation,libraryContextOpen(item,library,libraryMode,items));
   const more=document.createElement('button');more.type='button';more.className='sv-library-summary-more';more.setAttribute('aria-label','Действия: '+item.title);
   more.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>';
   more.addEventListener('click',()=>homeCardHandlers.get(card)?.());row.append(more);
  }
  if(items.length>libraryLimit){const more=playlistButton('Показать ещё · '+Math.min(60,items.length-libraryLimit),()=>{libraryLimit+=60;renderTracks()},'sv-replay-back');el.append(more)}
 }
 function renderTracks(){
  if(!active)return;
  closeHomeCardMenu?.();
  if(view==='library'&&libraryMode==='playlists'&&playlistEditing)return;
  clearBulkHeader();stopCoverObserver();const generation=coverGeneration;
  if(view==='moods'){renderMoodCatalogue();return;}
  if(!['home','history','library'].includes(view))return;
  const recentRadio=window.SEYVEO_RADIO?.recent?.()||[];
  const recentLocal=music()?.recentTracks?.()||[];
  const history=[...recentLocal,...recentRadio].sort((a,b)=>(b.playedAt||0)-(a.playedAt||0));
  const historyKey=t=>t.radio?'radio:'+t.id:'local:'+t.artKey;
  const removeHistory=ids=>{const keys=new Set(ids);let ok=true;for(const t of history)if(keys.has(historyKey(t))){if(!(t.radio?window.SEYVEO_RADIO?.removeRecentHistory?.(t.id):music()?.removeRecentHistory?.(t.artKey)))ok=false}if(!ok)historyError()};
  const historySelect=view==='history'?bulkUI('history',history.map(historyKey),removeHistory):null;
  if(historyMore)historyMore.disabled=!history.length;
  if(!history.length)closeHistoryMenu();
  const library=view==='library'?(music()?.browseTracks?.()||[]).filter(t=>(libraryMode!=='downloads'||t.saved===true)&&(!libraryFocus||!['artists','albums','genres'].includes(libraryMode)||libraryShelfKey(libraryMode,t)===libraryFocus.key)):[];
  const libraryScope='library:'+libraryMode;
  if(view==='library'){
   const panel=get('svMusicLibrary'),overview=libraryMode==='overview';panel.classList.toggle('sv-library-overview-active',overview);panel.classList.toggle('sv-library-playlists-active',libraryMode==='playlists');get('svLibraryOverview').hidden=!overview;
   if(overview){page.classList.remove('sv-library-bulk-open');setPlaylistDetail(null);renderLibraryOverview(library,generation);return;}
   if(['added','pinned'].includes(libraryMode)){page.classList.remove('sv-library-bulk-open');renderLibrarySummaryList(library,generation);return;}
  }
  
  const librarySelect=view==='library'&&libraryMode!=='playlists'?bulkUI(libraryScope,library.map(t=>t.artKey),removeLibrary,'Удалить загруженные копии из медиатеки SEYVEO, не затрагивая исходные файлы',ids=>{if(music()?.playCollection?.(ids))show('player')}):null;
  page.classList.toggle('sv-library-bulk-open',!!librarySelect);
  if(view==='library'){
   const title=get('svLibraryCollectionTitle'),count=get('svLibraryCollectionCount'),sort=get('svLibrarySort');
   if(title?.firstChild)title.firstChild.textContent=libraryMode==='playlists'?libraryModes[libraryMode]+' ':'';
   if(count){count.hidden=false;const n=libraryMode==='playlists'?personalLists.length:(libraryFocus||['tracks','downloads'].includes(libraryMode))?library.length:new Set(library.map(libraryGroup)).size;count.textContent=libraryMode==='playlists'?String(n):libraryCountLabel(libraryFocus?'tracks':libraryMode,n)}
   if(sort)sort.hidden=libraryMode==='playlists';
   if(sort){sort.querySelector('span').textContent=librarySorts[librarySort];sort.setAttribute('aria-label','Сортировка: '+librarySorts[librarySort]+'. Нажмите для смены порядка')}
   for(const btn of page.querySelectorAll('[data-library-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.libraryMode===libraryMode));
   if(libraryMode==='playlists'){const el=get('svMusicLibraryTracks');if(el)renderPlaylists(el,library);if(!playlistOpen&&!playlistEditing){const title=page.querySelector('[data-title-view="library"]');if(title)title.textContent='Плейлисты'}return}
   const headerTitle=page.querySelector('[data-title-view="library"]');if(headerTitle)headerTitle.textContent=libraryFocus?.title||libraryModes[libraryMode];
   library.sort((a,b)=>(!['tracks','downloads'].includes(libraryMode)?compareLibrary(libraryGroup(a),libraryGroup(b)):0)||(librarySort===1?compareLibrary(a.title,b.title):librarySort===2?compareLibrary(a.artist,b.artist)||compareLibrary(a.title,b.title):librarySort===3?compareLibrary(a.album,b.album)||compareLibrary(a.title,b.title):(b.addedAt||0)-(a.addedAt||0)||b.index-a.index));
  }
  const lists=view==='home'?[['svMusicRecent',history.slice(0,5),true]]:view==='history'?[['svMusicHistoryTracks',history,false]]:[['svMusicLibraryTracks',library.slice(0,libraryLimit),false]];
  for(const [id,items,recent] of lists){
   const el=get(id);if(!el)continue;el.replaceChildren();
   if(!items.length){if(recent){const empty=document.createElement('p');empty.className='sv-music-recent-empty';empty.textContent='Здесь появится недавно прослушанная музыка.';el.append(empty)}else emptyMusic(el,view==='library'?'library':'history',view==='library'&&!!music()?.state?.().libraryLoading);continue}
   let lastGroup=null;
   for(const item of items){
    if(view==='library'&&!libraryFocus&&!['tracks','downloads'].includes(libraryMode)){
     const group=libraryGroup(item);
     if(group!==lastGroup){lastGroup=group;const heading=document.createElement('h4');heading.className='sv-library-group-heading';heading.textContent=group;el.append(heading)}
    }
    const button=document.createElement('button');button.type='button';button.className=recent?'sv-music-recent-card':'sv-music-library-track';
    const art=document.createElement('span');art.className='sv-music-track-tile';art.setAttribute('aria-hidden','true');
    if(!paintCover(art,item.artwork))fallbackCover(art,item);
    if(view==='history'&&item.radio)art.dataset.radioStation=item.id;
    const title=document.createElement('strong');title.textContent=item.title;const artist=document.createElement('small');artist.textContent=item.artist;
    const copy=document.createElement('span');copy.className='sv-music-track-tile-copy';copy.append(title,artist);button.append(art,copy);
    if(recent||view==='library'||view==='history'){const icon=document.createElement('span');icon.className=recent?'sv-music-recent-play':'sv-library-track-play';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24"><path d="M8 5.5v13L19 12z"/></svg>';button.append(icon)}
    markPlaying(button,item);
    button.addEventListener('click',()=>{if(item.radio){if(window.SEYVEO_RADIO?.play?.(item.id))show('player')}else if(view==='library'?music()?.playCollection?.(library.map(t=>t.artKey),item.artKey):music()?.playIndexFromSearch?.(item.index))show('player')});
    if(recent){el.append(homeRecentTile(button));bindHomeTrackContext(button,item)}
    else if(historySelect||librarySelect)el.append(historySelect?historySelect(button,historyKey(item)):librarySelect(button,item.artKey));
    else{
     const inLibrary=view==='library',label=inLibrary?'Удалить из медиатеки':'Удалить из истории';
     const remove=async()=>{if(inLibrary){if(!window.confirm('Удалить загруженную копию из медиатеки SEYVEO? Исходный файл останется на устройстве.'))return;await removeLibrary([item.artKey])}
      else if(!(item.radio?window.SEYVEO_RADIO?.removeRecentHistory?.(item.id):music()?.removeRecentHistory?.(item.artKey)))historyError();renderTracks()};
     const open=anchor=>item.radio?openHomeCardMenu(anchor,item.title,item.artist||'Радио',[{key:'play',label:'Слушать радио',run:()=>{if(window.SEYVEO_RADIO?.play?.(item.id))show('player')}},{key:'remove',label,danger:true,run:remove}]):music()?.openTrackContextById?.(item.artKey,anchor,[{key:'remove',label,danger:true,action:remove}]);
     const row=historySwipe(button,item,el,{label,remove,hold:()=>open(button)});el.append(addTrackMore(row,button,item,open));
    }
    watchCover(button,item,art,title,artist,generation);
   }
   if(view==='library'&&library.length>libraryLimit){
    const more=document.createElement('button');more.type='button';more.className='sv-replay-back';more.style.cssText='display:block;width:100%;min-height:44px;text-align:center';more.textContent='Показать ещё · '+Math.min(60,library.length-libraryLimit);more.addEventListener('click',()=>{libraryLimit+=60;renderTracks()});el.append(more);
   }
  }
  if(view==='home')renderHomePicks();
  scheduleRecentFit();
 }
 get('svLibrarySort')?.addEventListener('click',()=>{librarySort=(librarySort+1)%librarySorts.length;libraryLimit=60;renderTracks()});
 for(const btn of page.querySelectorAll('[data-library-mode]'))btn.addEventListener('click',()=>{if(btn.dataset.libraryMode==='playlists'&&libraryMode==='overview')openHomeCollections();else showLibraryCategory(btn.dataset.libraryMode)});
 document.addEventListener('seyveo:radio-history',renderTracks);
 const periodSelect=get('svMusicReplayPeriod'),periodTrigger=get('svReplayPeriodTrigger'),periodMenu=get('svReplayPeriodMenu'),periodLabel=get('svReplayPeriodLabel');
 function closePeriod(restore=false){
  if(!periodMenu||!periodTrigger)return;
  periodMenu.hidden=true;periodTrigger.setAttribute('aria-expanded','false');
  if(restore)periodTrigger.focus({preventScroll:true});
 }
 function syncPeriod(){
  if(!periodSelect||!periodLabel||!periodMenu)return;
  periodLabel.textContent=periodSelect.selectedOptions[0]?.textContent||'Выбрать период';
  for(const button of periodMenu.querySelectorAll('button[data-period]'))button.setAttribute('aria-checked',String(button.dataset.period===periodSelect.value));
 }
 function openPeriod(){
  if(!periodMenu||!periodSelect||!periodTrigger)return;
  periodMenu.replaceChildren();
  if(window.SEYVEO_WHEEL?.mount&&periodSelect.options.length){
   periodMenu.setAttribute('role','group');periodMenu.classList.add('sv-replay-wheel-menu');
   const wheel=document.createElement('div');wheel.setAttribute('aria-label','Период музыкальной статистики');
   const done=document.createElement('button');done.type='button';done.className='sv-replay-wheel-done';done.textContent='Готово';
   periodMenu.append(wheel,done);periodMenu.hidden=false;periodTrigger.setAttribute('aria-expanded','true');
   const picker=window.SEYVEO_WHEEL.mount(wheel,Array.from(periodSelect.options,o=>({value:o.value,label:o.textContent})),periodSelect.value);
   done.addEventListener('click',()=>{periodSelect.value=picker.value;closePeriod(true);periodSelect.dispatchEvent(new Event('change',{bubbles:true}))});
   wheel.focus({preventScroll:true});return;
  }
  periodMenu.setAttribute('role','menu');periodMenu.classList.remove('sv-replay-wheel-menu');
  for(const option of periodSelect.options){
   const button=document.createElement('button');button.type='button';button.dataset.period=option.value;button.setAttribute('role','menuitemradio');
   const title=document.createElement('span');title.textContent=option.textContent;
   button.innerHTML='<svg class="sv-period-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/></svg>';
   button.append(title);
   const check=document.createElement('span');check.className='sv-period-check';check.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4 10-10"/></svg>';button.append(check);
   button.addEventListener('click',()=>{periodSelect.value=option.value;closePeriod(true);periodSelect.dispatchEvent(new Event('change',{bubbles:true}))});
   periodMenu.append(button);
  }
  syncPeriod();periodMenu.hidden=false;periodTrigger.setAttribute('aria-expanded','true');
  periodMenu.querySelector('[aria-checked="true"]')?.focus({preventScroll:true});
  periodMenu.querySelector('[aria-checked="true"]')?.scrollIntoView({block:'nearest'});
 }
 periodTrigger?.addEventListener('click',()=>{if(periodMenu?.hidden)openPeriod();else closePeriod(true)});
 document.addEventListener('click',event=>{if(periodMenu&&!periodMenu.hidden&&!periodMenu.contains(event.target)&&!periodTrigger?.contains(event.target))closePeriod()});
 periodMenu?.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closePeriod(true);return}
  if(periodMenu.classList.contains('sv-replay-wheel-menu'))return;
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key))return;
  event.preventDefault();const buttons=Array.from(periodMenu.querySelectorAll('button'));const i=buttons.indexOf(document.activeElement);
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(i+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
  buttons[next]?.focus();
 });
 const portraitColors=['#6688bc','#8a81bb','#69a4a4','#be91ad','#a4aabf','#b5a17b'];
 const portraitEl=(tag,cls,content)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(content!==undefined)el.textContent=content;return el};
 const portraitDuration=seconds=>{const m=Math.floor(Math.max(0,seconds)/60);return m>=60?Math.floor(m/60)+' ч '+m%60+' мин':m?m+' мин':seconds>0?'Меньше минуты':'0 мин'};
 const priorPeriod=p=>{if(/^\d{4}$/.test(p))return String(Number(p)-1);const [y,m]=p.split('-').map(Number),d=new Date(y,m-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')};
 function portraitPanel(title,sub){const el=portraitEl('section','sv-portrait-panel');el.append(portraitEl('h3','sv-portrait-title',title));if(sub)el.append(portraitEl('p','sv-portrait-sub',sub));return el}
 function portraitInsight(p,previous){
  const sufficient=(a,kind)=>a.music>=600&&a[kind+'Known']/a.music>=.6;
  if(sufficient(p,'genre')&&sufficient(previous,'genre')){
   const old=new Map(previous.genres.map(r=>[r.name,r.seconds/previous.genreKnown]));
   const changed=p.genres.map(r=>({name:r.name,delta:r.seconds/p.genreKnown-(old.get(r.name)||0)})).sort((a,b)=>b.delta-a.delta)[0];
   if(changed&&changed.delta>=.05)return 'В твоём музыкальном мире стало больше направления «'+changed.name+'» — на '+Math.round(changed.delta*100)+' п. п. среди музыки с известным жанром.';
  }
  if(p.artists.length&&previous.artists.length&&p.artists[0].name!==previous.artists[0].name)return 'Новый лидер твоего музыкального мира — '+p.artists[0].name+'. За этот период ты слушал этого исполнителя '+portraitDuration(p.artists[0].seconds)+'.';
  if(sufficient(p,'genre')&&p.genres.length)return 'Сейчас в твоём музыкальном мире лидирует '+p.genres[0].name.toLowerCase()+'. Сэйви учтёт любимых исполнителей в подборке новинок.';
  if(p.artists.length)return 'Больше всего твоего времени заняла музыка '+p.artists[0].name+' — '+portraitDuration(p.artists[0].seconds)+'. Сэйви учитывает это при выборе новинок.';
  return 'Твой музыкальный мир постепенно складывается из того, что ты слушаешь.';
 }
 function renderPortrait(out,p,previous,period,total){
  if(!p||!p.total)return;
  const insight=portraitEl('div','sv-portrait-insight');
  const copy=portraitEl('div','sv-portrait-insight-copy');copy.append(portraitEl('small','','Сэйви заметила'),portraitEl('p','',portraitInsight(p,previous)));insight.append(copy);total.append(insight);
  const grid=portraitEl('div','sv-portrait-grid');out.append(grid);
  const daily=portraitPanel(/^\d{4}$/.test(period)?'Музыка по месяцам':'Музыка по дням');
  if(p.trackedFrom){
   const year=/^\d{4}$/.test(period);let entries=[];
   if(year){for(let i=1;i<=12;i++){const m=period+'-'+String(i).padStart(2,'0');entries.push({key:m,label:new Date(Number(period),i-1,1).toLocaleDateString('ru-RU',{month:'short'}),seconds:Object.entries(p.days).filter(([d])=>d.startsWith(m)).reduce((a,[,v])=>a+v,0),known:m>=p.trackedFrom.slice(0,7)})}}
   else{const [y,m]=period.split('-').map(Number),count=new Date(y,m,0).getDate();for(let i=1;i<=count;i++){const key=period+'-'+String(i).padStart(2,'0');entries.push({key,label:String(i),seconds:p.days[key]||0,known:key>=p.trackedFrom})}}
   const now=new Date(),today=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');entries=entries.filter(e=>e.key<=today.slice(0,e.key.length));
   const max=Math.max(60,...entries.map(e=>e.seconds)),chart=portraitEl('div','sv-portrait-bars'),detail=portraitEl('div','sv-portrait-chart-detail');
   const peak=entries.reduce((a,b)=>b.seconds>(a?.seconds||0)?b:a,null);
   const detailDefault=peak?'Максимум · '+(year?peak.label:peak.label+' число')+' · '+portraitDuration(peak.seconds):'Пока мало данных';
   detail.textContent=detailDefault;detail.setAttribute('aria-live','polite');
   entries.forEach((e,i)=>{const col=portraitEl('button','sv-portrait-bar-col');col.type='button';col.disabled=!e.known;col.setAttribute('aria-label',(year?e.label:e.label+' число')+': '+(e.known?portraitDuration(e.seconds):'нет детализации'));const rail=portraitEl('span','sv-portrait-bar-rail'),bar=portraitEl('i','sv-portrait-bar');bar.style.height=(e.known?Math.max(e.seconds?4:0,100*e.seconds/max):0)+'%';if(peak===e)bar.classList.add('is-peak');rail.append(bar);const label=portraitEl('small','',year||i===0||i===entries.length-1||i%7===6?e.label:'');col.append(rail,label);col.addEventListener('click',()=>{detail.textContent=(year?e.label:e.label+' число')+' · '+portraitDuration(e.seconds)});chart.append(col)});
   daily.append(detail,chart);
   const tracked=Object.values(p.days).reduce((a,b)=>a+b,0);if(tracked<p.total*.99)daily.append(portraitEl('p','sv-portrait-note','Часть прежних прослушиваний учтена только в общем итоге: отдельная детализация музыки недоступна.'));
  }else{daily.classList.add('is-empty');daily.append(portraitEl('p','sv-portrait-empty','График появится с новыми прослушиваниями.'));}
  grid.append(daily);
  function distribution(title,kind,rows,known,oldRows,oldKnown){
   const panel=portraitPanel(title);
   if(!known){panel.classList.add('is-empty');panel.append(portraitEl('p','sv-portrait-empty',kind==='genre'?'Сэйви ещё знакомится с твоими жанрами.':'Пока недостаточно данных о языках песен.'));return panel}
   const displayed=rows.slice(0,5),rest=known-displayed.reduce((n,r)=>n+r.seconds,0);if(rest>0.5)displayed.push({name:'Другие',seconds:rest});
   const donut=portraitEl('div','sv-portrait-donut'),stops=[];let at=0;
   displayed.forEach((r,i)=>{const end=at+r.seconds/known*100;stops.push(portraitColors[i%portraitColors.length]+' '+at+'% '+end+'%');at=end});
   donut.style.background='conic-gradient('+stops.join(',')+')';
   const center=portraitEl('div','sv-portrait-donut-center');center.append(portraitEl('strong','',Math.round(displayed[0].seconds/known*100)+'%'),portraitEl('small','',displayed[0].name));donut.append(center);donut.setAttribute('aria-hidden','true');
   const body=portraitEl('div','sv-portrait-distribution');body.append(donut);const legend=portraitEl('div','sv-portrait-legend');
   const canCompare=p.music>=600&&previous.music>=600&&known/p.music>=.6&&oldKnown/previous.music>=.6;
   const old=new Map(oldRows.map(r=>[r.name,r.seconds/oldKnown]));
   displayed.forEach((r,i)=>{const row=portraitEl('div','sv-portrait-legend-row'),dot=portraitEl('i','');dot.style.background=portraitColors[i%portraitColors.length];const name=portraitEl('span','',r.name),percent=portraitEl('strong','',Math.round(r.seconds/known*100)+'%');row.append(dot,name,percent);if(canCompare&&r.name!=='Другие'){const change=Math.round((r.seconds/known-(old.get(r.name)||0))*100);if(change)row.append(portraitEl('small','sv-portrait-change '+(change>0?'up':'down'),(change>0?'+':'')+change+' п. п.'))}legend.append(row)});body.append(legend);panel.append(body);
   const coverage=Math.min(100,Math.round(known/Math.max(1,p.music)*100));panel.append(portraitEl('p','sv-portrait-note',(canCompare?'Динамика к прошлому периоду · ':'')+'Известно для '+coverage+'% времени музыки'));return panel;
  }
  grid.append(distribution('Жанры и изменение вкуса','genre',p.genres,p.genreKnown,previous.genres,previous.genreKnown));
  const sourcePanel=portraitPanel('Любимые источники музыки','По времени прослушивания');
  const sourceRows=Array.isArray(p.sources)?p.sources:[],sourceTotal=sourceRows.reduce((n,r)=>n+r.seconds,0);
  const oldSources=Array.isArray(previous.sources)?previous.sources:[],oldSourceTotal=oldSources.reduce((n,r)=>n+r.seconds,0);
  const unknownSource='Медиатека · без источника';
  const knownShare=(rows,total)=>total?1-(rows.find(r=>r.name===unknownSource)?.seconds||0)/total:0;
  const compareSources=sourceTotal>=600&&oldSourceTotal>=600&&sourceTotal>=p.total*.95&&oldSourceTotal>=previous.total*.95&&knownShare(sourceRows,sourceTotal)>=.6&&knownShare(oldSources,oldSourceTotal)>=.6;
  const oldSourceShares=new Map(oldSources.map(r=>[r.name,r.seconds/Math.max(1,oldSourceTotal)*100]));
  if(sourceTotal>0){
   const list=portraitEl('div','sv-portrait-source-list');
   const displayed=sourceRows.slice(0,6),rest=sourceTotal-displayed.reduce((n,r)=>n+r.seconds,0);
   if(rest>.5)displayed.push({name:'Другие источники',seconds:rest});
   displayed.forEach((r,i)=>{
    const row=portraitEl('div','sv-portrait-source-row'),head=portraitEl('div','sv-portrait-source-head');
    const share=r.seconds/sourceTotal*100;
    head.append(portraitEl('span','',r.name===unknownSource?'Моя медиатека':r.name),portraitEl('strong','',Math.round(share)+'%'));
    if(compareSources&&r.name!==unknownSource&&r.name!=='Другие источники'){const change=Math.round(share-(oldSourceShares.get(r.name)||0));if(change)head.append(portraitEl('small','sv-portrait-change '+(change>0?'up':'down'),(change>0?'+':'')+change+' п. п.'));}
    const track=portraitEl('div','sv-portrait-rhythm-track'),fill=portraitEl('i','');
    fill.style.width=share+'%';fill.style.background=portraitColors[i%portraitColors.length];track.append(fill);
    row.append(head,track,portraitEl('small','sv-portrait-source-time',portraitDuration(r.seconds)));list.append(row);
   });
   sourcePanel.append(list);
   if(sourceRows.some(r=>r.name===unknownSource))sourcePanel.append(portraitEl('p','sv-portrait-note','Моя медиатека — треки без указанного источника.'));
   if(compareSources)sourcePanel.append(portraitEl('p','sv-portrait-note','Изменения к прошлому периоду.'));
   if(sourceTotal<p.total*.99)sourcePanel.append(portraitEl('p','sv-portrait-note','Данные доступны не для всей истории прослушиваний.'));
  }else{sourcePanel.classList.add('is-empty');sourcePanel.append(portraitEl('p','sv-portrait-empty','Источники появятся с новыми прослушиваниями.'));}
  grid.append(sourcePanel);
  grid.append(distribution('Языки музыки','language',p.languages,p.languageKnown,previous.languages,previous.languageKnown));
  const times=portraitPanel('Твой музыкальный ритм');
  const bands=[['Утро',6,12],['День',12,18],['Вечер',18,24],['Ночь',0,6]].map(([name,a,b])=>({name,seconds:p.hours.slice(a,b).reduce((n,v)=>n+v,0)})),hourTotal=bands.reduce((a,r)=>a+r.seconds,0);
  if(hourTotal){const leader=[...bands].sort((a,b)=>b.seconds-a.seconds)[0];times.append(portraitEl('p','sv-portrait-rhythm-note',leader.name+' — твоё самое музыкальное время'));const rails=portraitEl('div','sv-portrait-rhythm');bands.forEach((r,i)=>{const row=portraitEl('div','sv-portrait-rhythm-row'),track=portraitEl('span','sv-portrait-rhythm-track'),fill=portraitEl('i','');fill.style.width=r.seconds/hourTotal*100+'%';fill.style.background=portraitColors[i];track.append(fill);row.append(portraitEl('span','',r.name),track,portraitEl('strong','',Math.round(r.seconds/hourTotal*100)+'%'));rails.append(row)});times.append(rails)}else{times.classList.add('is-empty');times.append(portraitEl('p','sv-portrait-empty','Сэйви изучает твой музыкальный ритм.'));}
  grid.append(times);
 }
 function animateReplay(out){
  if(view!=='replay'||document.hidden||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const nodes=[...out.querySelectorAll('.sv-replay-total,.sv-portrait-panel,.sv-music-section-title,.sv-replay-row')].slice(0,12);
  nodes.forEach((node,i)=>{
   if(typeof node.animate!=='function')return;
   node.animate([{opacity:.12,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:200,delay:Math.min(i,5)*22,easing:'cubic-bezier(.2,.7,.25,1)',fill:'backwards'});
  });
  const chart=out.querySelector('.sv-replay-chart-bar');
  if(typeof chart?.animate==='function')chart.animate([{opacity:.2,transform:'scaleX(.96)'},{opacity:1,transform:'scaleX(1)'}],{duration:220,easing:'ease-out'});
 }
 // The ranking is history: only exact canonical IDs enable playback.
 // Artwork may reuse an unambiguous title/artist match after a file restore,
 // but it must never turn a historical entry into a different playable song.
 function replayArtworkMatch(item,library,byKey){
  const key=canonicalId(String(item.key||'').replace(/^file:/,''));
  if(key&&byKey.has(key))return byKey.get(key);
  const title=plNorm(item.title),artist=plNorm(item.artist);
  if(!title||!artist||['моя музыка','неизвестный исполнитель','unknown artist','unknown','без исполнителя'].includes(artist))return null;
  const matches=library.filter(t=>plNorm(t.title)===title&&plNorm(t.artist)===artist);
  return matches.length===1?matches[0]:null;
 }
 function replayArtistArtwork(artist,library,ranked,byKey){
  const name=plNorm(artist),matches=library.filter(t=>plNorm(t.artist)===name);
  const heard=ranked.filter(t=>plNorm(t.artist)===name).map(t=>replayArtworkMatch(t,library,byKey)).filter(t=>t&&plNorm(t.artist)===name);
  return heard.find(t=>t.artwork)||matches.find(t=>t.artwork)||heard[0]||matches[0]||null;
 }
 function paintReplayCover(art,track,fallbackKey){
  // In the library, a track without embedded art gets the gallery scene
  // selected by its own index. Don't fall back to the old gradient note.
  const scene=Number.isInteger(track?.index)?track.index:coverHash(String(fallbackKey||'music'));
  if(!paintCover(art,track?.artwork))fallbackCover(art,{artKey:track?.artKey||fallbackKey,index:scene});
  if(track&&!track.artwork&&Number.isInteger(track.index)&&music()?.state?.().source!=='remote-pc'&&!page.dataset.connectTarget&&music()?.prepareTrackPreview){
   music().prepareTrackPreview(track.index).then(info=>{if(art.isConnected&&info?.artwork)paintCover(art,info.artwork)}).catch(()=>{});
  }
 }
 let replayMotionPeriod='';
 function renderReplay(scan=true,enter=false){
  const select=get('svMusicReplayPeriod'),out=get('svMusicReplayResults');if(!select||!out)return;
  if(!select.options.length){
   const now=new Date(),format=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric'});
   for(let i=0;i<24;i++){const d=new Date(now.getFullYear(),now.getMonth()-i,1),option=document.createElement('option');option.value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');option.textContent=format.format(d);select.append(option)}
   for(let i=0;i<3;i++){const y=now.getFullYear()-i,option=document.createElement('option');option.value=String(y);option.textContent='Итоги '+y+' года';select.append(option)}
  }
  syncPeriod();
  const data=music()?.replaySummary?.(select.value);out.replaceChildren();if(!data)return;
  const animate=enter||replayMotionPeriod!==select.value;replayMotionPeriod=select.value;
  const total=document.createElement('div');total.className='sv-replay-total';
  const minutes=Math.max(0,Math.floor(data.musicSeconds/60)),hours=Math.floor(minutes/60),value=document.createElement('strong');value.textContent=hours?hours.toLocaleString('ru-RU')+' ч '+(minutes%60)+' мин':minutes+' мин';
  const label=document.createElement('span');label.textContent='Время прослушивания музыки';total.append(value,label);out.append(total);
  const duration=s=>s<60?Math.floor(s)+' сек.':portraitDuration(s);
  if(!data.musicSeconds){emptyMusic(out,'replay');if(animate)animateReplay(out);return}
  const portrait=music()?.replayPortrait?.(select.value,true),previous=music()?.replayPortrait?.(priorPeriod(select.value),true);
  if(portrait&&previous)renderPortrait(out,portrait,previous,select.value,total);
  if(scan&&music()?.enrichReplayPortrait){const selected=select.value;music().enrichReplayPortrait().then(changed=>{if(changed&&view==='replay'&&select.value===selected)renderReplay(false)}).catch(()=>{})}
  const library=music()?.browseTracks?.()||[],libraryByKey=new Map(library.map(track=>[canonicalId(track.artKey),track]));
  const rankings=portraitEl('div','sv-replay-rankings');
  for(const [title,items] of [['Любимые исполнители',data.artists],['Любимые треки',data.tracks]]){
   if(!items.length)continue;
   const group=portraitPanel(title);group.classList.add('sv-replay-ranking');
   const rows=portraitEl('div','sv-replay-ranking-list');group.append(rows);rankings.append(group);
   for(const [i,item] of items.entries()){
    const key=title==='Любимые треки'?canonicalId(String(item.key||'').replace(/^file:/,'')):'';
    const match=key?libraryByKey.get(key):null;
    const row=document.createElement(match?'button':'div');row.className='sv-replay-row';
    if(match){
     row.type='button';row.classList.add('sv-replay-playable');
     row.setAttribute('aria-label','Воспроизвести: '+item.title+(item.artist?' — '+item.artist:''));
     row.addEventListener('click',()=>{
      const current=music()?.browseTracks?.().find(track=>canonicalId(track.artKey)===key);
      if(current&&music()?.playIndexFromSearch?.(current.index))show('player');
     });
    }const rank=document.createElement('span');rank.textContent=String(i+1);rank.className='sv-replay-rank';const copy=document.createElement('span');copy.className='sv-replay-copy';const name=document.createElement('strong');name.textContent=item.title;const sub=document.createElement('small');sub.textContent=item.artist||'';copy.append(name,sub);const time=document.createElement('span');time.textContent=duration(item.seconds);time.className='sv-replay-time';row.append(rank);
    if(title==='Любимые треки'){
     const art=document.createElement('span');art.className='sv-music-track-tile sv-replay-art';art.setAttribute('aria-hidden','true');
     paintReplayCover(art,match||replayArtworkMatch(item,library,libraryByKey),key||item.title);row.append(art);
    }
    if(title==='Любимые исполнители'){
     const art=document.createElement('span');art.className='sv-music-track-tile sv-replay-art sv-replay-artist-art';art.setAttribute('aria-hidden','true');
     paintReplayCover(art,replayArtistArtwork(item.title,library,data.tracks,libraryByKey),'artist:'+item.title);row.append(art);
    }
    if(!item.artist)sub.hidden=true;
    row.append(copy,time);rows.append(row)}
  }
  if(rankings.childElementCount)out.append(rankings);
  if(animate)animateReplay(out);
 }
 get('svMusicReplayPeriod')?.addEventListener('change',()=>renderReplay());
 document.getElementById('sayviMusicAudio')?.addEventListener('pause',()=>{if(view==='replay')renderReplay()});
 const more=get('svNowMore'),menu=get('svNowMenu'),queue=get('svNowQueue');
 function closeNowMenu(restore=false){
  if(!menu)return;menu.hidden=true;more?.setAttribute('aria-expanded','false');
  const mount=get('svNowSongActions');if(mount){mount.replaceChildren();mount.hidden=true}
  menu.querySelector(':scope > .sv-now-library-delete')?.remove();delete menu.dataset.trackActions;
  if(restore)(page.classList.contains('sv-queue-inline')?page.querySelector('.sv-queue-current-more')||more:more)?.focus({preventScroll:true});
 }
 more?.addEventListener('click',()=>{
  if(!menu)return;
  if(!menu.hidden){closeNowMenu(true);return}
  if(!page.classList.contains('sv-queue-inline'))music()?.closePanels?.();
  const mount=get('svNowSongActions'),anchor=page.classList.contains('sv-queue-inline')?page.querySelector('.sv-queue-current-more')||more:more;
  menu.querySelector(':scope > .sv-now-library-delete')?.remove();
  const hasTrack=!!music()?.renderCurrentMenu?.(mount,anchor);menu.dataset.trackActions=String(hasTrack);if(mount)mount.hidden=!hasTrack;
  const remove=mount?.querySelector('.sv-track-popover-action.is-danger');if(remove){remove.classList.add('sv-now-library-delete');menu.append(remove)}
  menu.hidden=false;menu.scrollTop=0;more.setAttribute('aria-expanded','true');
  const first=[...menu.querySelectorAll('button:not(:disabled)')].find(b=>b.getClientRects().length);first?.focus({preventScroll:true});
 });
 document.addEventListener('seyveo:music-player-mode',()=>{closeNowMenu();music()?.closeTrackContext?.()});
 function dismissNowMenu(){
  const standalone=page.dataset.sharedPlayerDetail==='settings';
  closeNowMenu(!standalone);
  if(standalone)closePlayer();
 }
 get('svNowMenuClose')?.addEventListener('click',dismissNowMenu);
 queue?.addEventListener('click',()=>{closeNowMenu();music()?.toggleQueue?.()});
 menu?.addEventListener('click',e=>{if(e.target.closest('.sv-now-menu-row'))closeNowMenu()});
 document.addEventListener('click',e=>{if(menu&&!menu.hidden&&!menu.contains(e.target)&&!more?.contains(e.target))dismissNowMenu()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu&&!menu.hidden){e.preventDefault();e.stopImmediatePropagation();dismissNowMenu()}},true);
 function cancelPageEntrances(){
  for(const id of Object.values(panels))for(const motion of get(id)?.getAnimations?.({subtree:true})||[])if(motion.id==='svMusicEnter'||motion.id==='svRadioEnter')motion.cancel();
 }
 function captureSharedReturn(){
  const key=view==='player'?last:view;
  if(!active||!Object.hasOwn(panels,key))return null;
  return {key,libraryMode,libraryFocus,libraryOverviewTop,libraryLimit,playlistOpen,playlistFromLibrary,playlistDirectFromLibrary,scrollTop:page.scrollTop};
 }
 function prepareSharedReturn(saved){
  if(!saved||!Object.hasOwn(panels,saved.key))return false;
  sharedReturn=saved;pending='shared-return';return true;
 }
 function show(key,details=false){
  if(key==='player'&&!details&&window.SEYVEO_HOME_MUSIC_WHEEL?.open)return window.SEYVEO_HOME_MUSIC_WHEEL.open();
  if(key!=='player')delete page.dataset.sharedPlayerDetail;
  if(!active||(!Object.hasOwn(panels,key)&&key!=='player'))return false;
  cancelPageEntrances();closeHomeCardMenu?.();resetBulk();closeHistoryMenu();closePeriod();closeNowMenu();music()?.closePanels?.();
  if(key==='library'&&view!=='player'&&view!=='library')libraryLimit=60;
  if(key!=='library'||playlistEditing)setPlaylistEditing(false);
  if(key!=='library')setPlaylistDetail(null);
  if(key!=='history')queueReturn=null;
  const changed=view!==key;view=key;if(key!=='player')last=key;
  page.dataset.musicView=key;root.classList.toggle('sv-music-browse',key!=='player');root.classList.toggle('sv-music-player-open',key==='player');
  for(const [name,id] of Object.entries(panels))get(id).hidden=name!==key;
  // The New Releases page has its own licensed-catalogue placeholder.
  const discovery=get('sayviDiscoveryPanel');if(discovery)discovery.hidden=true;
  get('sayviMusicDiscoveryToggle')?.setAttribute('aria-expanded',String(key==='new'));
  get('svMusicRadioToggle')?.setAttribute('aria-expanded',String(key==='radio'));
  for(const btn of nav.querySelectorAll('button')){const selected=btn.dataset.musicNav===(key==='podcasts'?'library':['radio-favorites','radio-archive'].includes(key)?'radio':['replay','history','moods'].includes(key)?'home':key);btn.setAttribute('aria-pressed',String(selected));if(selected)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current');/* V413: selected SVG ink survives shared blue dock rules. */const glyph=btn.querySelector('svg');if(glyph){for(const node of [glyph,...glyph.querySelectorAll('path,use,circle,ellipse,rect,line,polyline,polygon')]){if(selected){node.style.setProperty('color','var(--sv-music-tab-ink)'+ '', 'important');if(node.getAttribute('stroke')!=='none')node.style.setProperty('stroke','var(--sv-music-tab-ink)','important');}else{node.style.removeProperty('color');node.style.removeProperty('stroke');}}}}
  page.scrollTop=0;renderTracks();if(key==='replay')renderReplay(true,changed);music()?.refreshMini?.();
  // Navigation is an atomic paint; only content-local motion remains.

  document.dispatchEvent(new CustomEvent('seyveo:music-view',{detail:{view:key}}));
  return true;
 }
 function enter(){
  if(active)return;active=true;nav.hidden=false;dock.classList.add('seyveo-music-dock','sv-music-navigation-only');
  const details=typeof pending==='string'&&pending.startsWith('detail:')?pending.slice(7):'';
  const restored=pending==='shared-return'?sharedReturn:null;sharedReturn=null;
  const key=restored?.key||(details?'player':pending==='library'?'library':pending==='radio'?'radio':pending==='new'?'new':pending?'player':'home');pending=false;last='home';
  if(restored&&key==='library')({libraryMode,libraryFocus,libraryOverviewTop,libraryLimit,playlistOpen,playlistFromLibrary,playlistDirectFromLibrary}=restored);
  if(details)page.dataset.sharedPlayerDetail=details;
  show(key,!!details);
  if(restored)page.scrollTop=Number(restored.scrollTop)||0;
 }
 function leave(){
  closeHomeCardMenu?.();
  if(!active)return;cancelPageEntrances();queueReturn=null;cancelAnimationFrame(musicRenderFrame);musicRenderFrame=0;cancelAnimationFrame(recentFitFrame);recentFitFrame=0;resetBulk();setPlaylistEditing(false);setPlaylistDetail(null);closeHistoryMenu();closePeriod();closeNowMenu();stopCoverObserver();active=false;music()?.closePanels?.();libraryMode='overview';libraryFocus=null;libraryOverviewTop=0;playlistOpen='';nav.hidden=true;dock.classList.remove('seyveo-music-dock','sv-music-navigation-only');
  root.classList.remove('sv-music-browse','sv-music-player-open');delete page.dataset.musicView;delete page.dataset.sharedPlayerDetail;
  for(const id of Object.values(panels))get(id).hidden=true;
  const discovery=get('sayviDiscoveryPanel');if(discovery)discovery.hidden=true;
  document.dispatchEvent(new CustomEvent('seyveo:music-view',{detail:{view:null}}));
  document.dispatchEvent(new Event('seyveo:music-dock-exit'));window.SEYVEO_MAGNETIC_INK?.refresh?.();music()?.refreshMini?.();
 }
 let shownPlayerDetail='';
 function checkPlayerDetail(){
  const kind=page.dataset.sharedPlayerDetail;
  if(location.hash!=='#sayvi-music'||!['queue','lyrics'].includes(kind)){shownPlayerDetail='';return;}
  const visible=kind==='queue'?page.classList.contains('sv-queue-inline'):!get('svInlineKaraoke')?.hidden;
  if(visible){shownPlayerDetail=kind;return;}
  if(shownPlayerDetail!==kind)return;
  shownPlayerDetail='';closePlayer();
 }
 const detailObserver=new MutationObserver(checkPlayerDetail);
 detailObserver.observe(page,{attributes:true,attributeFilter:['class','data-shared-player-detail']});
 if(get('svInlineKaraoke'))detailObserver.observe(get('svInlineKaraoke'),{attributes:true,attributeFilter:['hidden']});
 function refresh(){if(inside())enter();else leave()}
 function openPlayer(){
  if(window.SEYVEO_HOME_MUSIC_WHEEL?.open)return window.SEYVEO_HOME_MUSIC_WHEEL.open();
  if(active)return show('player',true);pending=true;return music()?.open?.();
 }
 function openPlayerDetails(kind){
  if(active){page.dataset.sharedPlayerDetail=kind;return show('player',true);}
  pending='detail:'+kind;
  const ok=music()?.open?.();if(!ok)pending=false;return !!ok;
 }
 function openLibrary(){libraryMode='overview';libraryFocus=null;libraryOverviewTop=0;playlistOpen='';if(active)return show('library');pending='library';const ok=music()?.open?.();if(!ok)pending=false;return !!ok}
 function openRadio(){if(active)return show('radio');pending='radio';const ok=music()?.open?.();if(!ok)pending=false;return !!ok}
 function openNew(){if(active)return show('new');pending='new';const ok=music()?.open?.();if(!ok)pending=false;return !!ok}
 function closePlayer(){
  if(!active||view!=='player')return false;
  if(page.dataset.sharedPlayerDetail&&window.SEYVEO_HOME_MUSIC_WHEEL?.open)return window.SEYVEO_HOME_MUSIC_WHEEL.open({fromDetails:true});
  return show(last);
 }
 nav.addEventListener('click',e=>{const btn=e.target.closest('button[data-music-nav]');if(!btn)return;e.preventDefault();e.stopPropagation();if(btn.dataset.musicNav==='library'){libraryMode='overview';libraryFocus=null;libraryOverviewTop=0;playlistOpen='';setPlaylistEditing(false)}show(btn.dataset.musicNav)});
 // A playlist launched from Music returns directly to Music. Pinned lists
 // opened from the library keep their own parent and the queue keeps its player.
 function goBack(){
  if(view==='history'&&queueReturn){
   const from=queueReturn;queueReturn=null;
   if(!music()?.state?.().loaded){show('home');return}
   if(from.detail)page.dataset.sharedPlayerDetail=from.detail;
   show(from.view,true);last=from.last;music().openQueue();return;
  }
  if(view==='library'){
   if(playlistOpen&&libraryMode==='playlists'){
    playlistOpen='';resetBulk();
    if(playlistFromLibrary&&playlistDirectFromLibrary){playlistDirectFromLibrary=false;showLibraryCategory(playlistFromLibrary===true?'overview':playlistFromLibrary);return}
    renderTracks();page.scrollTop=0;return;
   }
   if(libraryMode!=='overview'&&(libraryMode!=='playlists'||playlistFromLibrary)){
    showLibraryCategory(libraryMode==='playlists'&&playlistFromLibrary!==true?playlistFromLibrary:'overview');return;
   }
  }
  if(view==='podcasts'&&!page.classList.contains('sv-vinyl-ready')){openLibrary();return}
  if(['radio-favorites','radio-archive'].includes(view)){show('radio');return}
  show('home');
 }
 page.addEventListener('click',e=>{
  const btn=e.target.closest('[data-music-view-action]');if(!btn)return;
  const key=btn.dataset.musicViewAction;
  if(key==='home'&&btn.classList.contains('sv-music-inner-back'))return goBack();
  if(key==='import')get('sayviMusicImport')?.click();
  else if(key==='favorites')get('sayviMusicFavoritesToggle')?.click();
  else if(key==='sources')get('sayviMusicSourcesToggle')?.click();
  else show(key);
 });
 // The playback engine rebuilds the queue when its order changes. Decorate
 // only its local track panel, leaving the picker and Favorites alone.
 const queuePanel=get('sayviMusicCollection');
 function mountQueueHistory(){
  if(queuePanel.hidden||queuePanel.dataset.collectionMode!=='tracks')return;
  const footer=queuePanel.querySelector('.sv-queue-footer:not(.sv-queue-picker-footer)');
  if(!footer||footer.querySelector('.sv-queue-history'))return;
  const heading=queuePanel.querySelector('.sv-queue-section-head > strong');
  if(heading&&heading.textContent==='Очередь')heading.textContent='Далее';
  const current=queuePanel.querySelector('.sv-queue-current-row');
  if(current&&!queuePanel.querySelector('.sv-direction-now')){
   const caption=document.createElement('strong');caption.className='sv-direction-now';caption.textContent='Сейчас играет';
   current.before(caption);
  }
  const link=document.createElement('button');link.type='button';
  link.className='sv-queue-footer-action sv-queue-history';
  link.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg><span>Недавно слушали</span>';
  link.addEventListener('click',()=>{
   const from={view,last,detail:page.dataset.sharedPlayerDetail};
   if(show('history'))queueReturn=from;
  });
  footer.append(link);
 }
 if(queuePanel){
  new MutationObserver(mountQueueHistory).observe(queuePanel,{childList:true,attributes:true,attributeFilter:['hidden']});
  mountQueueHistory();
 }
 window.addEventListener('resize',scheduleRecentFit,{passive:true});
 window.visualViewport?.addEventListener('resize',scheduleRecentFit,{passive:true});
 window.addEventListener('hashchange',refresh);window.addEventListener('seyveo:route-changed',refresh);
 new MutationObserver(refresh).observe(page,{attributes:true,attributeFilter:['hidden']});
 let musicRenderFrame=0;
 function queueMusicRender(){if(!active||!['home','history','library','moods'].includes(view)||document.hidden||musicRenderFrame)return;musicRenderFrame=requestAnimationFrame(()=>{musicRenderFrame=0;if(!active||document.hidden)return;
  if(view==='library'&&libraryMode==='overview'&&lastOverviewSignature===libraryOverviewSignature(music()?.browseTracks?.()||[]))return;
  renderTracks();})}
 document.addEventListener('seyveo:music-state',()=>{const wasActive=active;refresh();if(wasActive)queueMusicRender()});
 document.addEventListener('seyveo:adaptive-sound',()=>{if(active&&['home','moods'].includes(view))queueMusicRender()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(musicRenderFrame);musicRenderFrame=0;cancelAnimationFrame(recentFitFrame);recentFitFrame=0}else queueMusicRender()});
 window.SEYVEO_MUSIC_DOCK=Object.freeze({setMode:refresh,isActive:()=>active,show,openPlayer,openPlayerDetails,captureSharedReturn,prepareSharedReturn,openNew,openRadio,openLibrary,openPlaylists:()=>active&&openHomeCollections(),closePlayer,removeLibrary,searchTrackSwipe,addTrackToPlaylist,recommendLessTrack:id=>hideTaste([canonicalId(id)]),voiceRecommendations,voiceMoodRecommendations,isLibraryPinned,toggleLibraryPin,trackPinActions,browsePlaylists:()=>personalLists.map(p=>({id:p.id,name:p.name,ids:canonicalIds(p.ids)})),browsePickerCollections:()=>pickerCollections(music()?.browseTracks?.()||[]).map(p=>({id:p.id,name:p.name,ids:p.ids})),browseLibraryPickerSections:()=>libraryPickerSections(music()?.browseTracks?.()||[]),paintBrowsePlaylistCover:(el,id)=>{const p=personalLists.find(x=>x.id===id)||(String(id).startsWith('smart:')?pickerCollections(music()?.browseTracks?.()||[]).find(x=>x.id===id):null);if(!el||!p)return false;paintPlaylistCover(el,p);return true}});
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
/* Curated international radio; direct HTTPS playback uses the shared Music engine. */
(()=>{'use strict';
function initRadio(){
 const page=document.getElementById('sayviMusicPage'),audio=document.getElementById('sayviMusicAudio'),panel=document.getElementById('svMusicRadio'),toggle=document.getElementById('svMusicRadioToggle');
 if(!page||!audio||!panel||!toggle||panel.dataset.ready)return;
 panel.dataset.ready='true';
 const radioHeader=page.querySelector('.sv-music-head'),archiveButton=document.getElementById('svRadioArchiveOpenCatalog');
 if(radioHeader&&archiveButton){archiveButton.querySelectorAll('span').forEach(x=>x.remove());archiveButton.setAttribute('aria-label','История эфира Радио 107');archiveButton.title='История эфира · Радио 107';radioHeader.append(archiveButton)}
 const radioPolish=document.createElement('style');radioPolish.id='svRadioCataloguePolishV3';radioPolish.textContent=`
#sayviMusicPage #svRadioArchiveOpenCatalog{display:none!important}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head{grid-template-columns:132px minmax(0,1fr) 44px 44px 44px!important;column-gap:0!important}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>.sv-music-inner-title{grid-column:2!important;grid-row:1!important;justify-self:center;min-width:0;text-align:center}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>#svRadioArchiveOpenCatalog{display:grid!important;grid-column:3;grid-row:1;place-items:center;justify-self:center;box-sizing:border-box;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;padding:0!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;transform:none!important;color:var(--text)!important}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>#svRadioFavoritesOpen{grid-column:4!important}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>#svRadioSearchOpen{grid-column:5!important}
#sayviMusicPage #svRadioArchiveOpenCatalog svg{width:21px;height:21px}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]{overflow-y:auto!important;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch;padding-bottom:calc(max(8px,calc(env(safe-area-inset-bottom,0px) - 14px)) + 136px)!important;scroll-padding-bottom:144px!important}
#sayviMusicPage #svMusicRadio{max-height:none!important;overflow:visible!important}
#sayviMusicPage #svMusicRadio .sv-music-radio-list{max-height:none!important;overflow:visible!important}
@media(max-width:340px){html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head{grid-template-columns:132px minmax(0,1fr) 44px 44px 44px!important;padding-left:4px!important;padding-right:4px!important}}

html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>.sv-music-inner-back{grid-column:1!important;grid-row:1!important;justify-self:start}
html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head>:is(#svRadioArchiveOpenCatalog,#svRadioFavoritesOpen,#svRadioSearchOpen) svg{width:21px!important;height:21px!important}
@media(max-width:360px){html:root.sv-music-screen.sv-music-browse body #sayviMusicPage[data-music-view="radio"]>.sv-music-head{padding-left:4px!important;padding-right:4px!important}}
`;document.head.append(radioPolish);
 const raw=[["Россия","krd998","Радио Краснодар","Поп · хиты · городские новости","99.8 FM","https://icecast-radiokrasnodar.cdnvideo.ru/radiokrasnodar_tpr_01","","","https://tvkrasnodar.ru/radio/","#496e79","#9abeb5"],["Россия","krdpervoe","Первое радио Кубани","Поп · хиты · городские новости","102.7 FM","https://stream.pervoe.fm:8443/","","","https://pervoe.fm/","#566f91","#bbc8d8"],["Россия","krdkazak","Казак FM","Фолк · народная музыка · эстрада","105.2 FM","https://radio.kazak.fm/kazak_fm.mp3","","","https://kazak.fm/","#536f60","#c3b28e"],["Россия","krd107","Радио 107","Поп · танцевальная · хиты","107.7 FM",["127.0.0.1:8790","localhost:8790"].includes(location.host)?"/api/seyveo-radio-107?quality=256":"","128 MP3","/api/seyveo-radio-107?quality=128","https://www.radio107.ru/","#6a5978","#bca9ca"],["Россия","europaplus","Европа Плюс","Поп · танцевальная · хиты","256 MP3","https://ep256.hostingradio.ru:8052/europaplus256.mp3","","","https://europaplus.ru/","#31569a","#6f9dd0"],["Россия","dorognoe","Дорожное радио","Русский поп · хиты · шансон","MP3","https://dorognoe.hostingradio.ru/dorognoe","","","https://dorognoe.ru/","#976544","#e4b480"],["Россия","avtoradio","Авторадио","Поп · рок · хиты","64 AAC","https://srv21.gpmradio.ru:8443/stream/air/aac/64/100","","","https://www.avtoradio.ru/","#31536d","#7aadc5"],["Россия","dfm90","DFM Дискач 90-х","Танцевальная · электронная · ретро","96 AAC","https://dfm-disc90.hostingradio.ru/disc9096.aacp","","","https://dfm.ru/","#735c91","#c0a3ce"],["США","rp","Radio Paradise","Авторская подборка · рок · соул","320 AAC","https://stream.radioparadise.com/aac-320","128 AAC","https://stream.radioparadise.com/aac-128","https://radioparadise.com/listen","#354d60","#bd8f72"],["США","rp2050","Radio 2050","Современная музыка · открытия","128 AAC","https://stream.radioparadise.com/radio2050-128","","","https://radioparadise.com/listen","#38475e","#d6a17b"],["США","rprock","Radio Paradise Rock","Классический и современный рок","320 AAC","https://stream.radioparadise.com/rock-320","128 AAC","https://stream.radioparadise.com/rock-128","https://radioparadise.com/listen","#433e50","#a76c56"],["Швейцария","jazz","Radio Swiss Jazz","Джаз · соул · блюз","192 AAC","https://stream.srg-ssr.ch/srgssr/rsj/aac/192","128 MP3","https://stream.srg-ssr.ch/srgssr/rsj/mp3/128","https://www.radioswissjazz.ch/en/reception/internet","#365750","#a9b9a2"],["Швейцария","classic","Radio Swiss Classic","Классическая музыка","192 AAC","https://stream.srg-ssr.ch/srgssr/rsc_de/aac/192","128 MP3","https://stream.srg-ssr.ch/srgssr/rsc_de/mp3/128","https://www.radioswissclassic.ch/en/reception/internet","#657988","#d5c6b1"],["Швейцария","pop","Radio Swiss Pop","Поп · софт-рок","192 AAC","https://stream.srg-ssr.ch/srgssr/rsp/aac/192","128 MP3","https://stream.srg-ssr.ch/srgssr/rsp/mp3/128","https://www.radioswisspop.ch/en/reception/internet","#60735e","#d6b7a0"],["Германия","kultur","Deutschlandfunk Kultur","Музыка · культура","192 AAC","https://st02.sslstream.dlf.de/dlf/02/high/aac/stream.aac?aggregator=web","128 MP3","https://st02.sslstream.dlf.de/dlf/02/128/mp3/stream.mp3?aggregator=web","https://www.deutschlandfunkkultur.de/","#3d566e","#b8b0d0"],["Германия","nova","Deutschlandfunk Nova","Инди · поп · культура","192 AAC","https://st03.sslstream.dlf.de/dlf/03/high/aac/stream.aac?aggregator=web","128 MP3","https://st03.sslstream.dlf.de/dlf/03/128/mp3/stream.mp3?aggregator=web","https://www.deutschlandfunknova.de/","#4c5973","#d7ac80"],["Франция","fip","FIP","Джаз · мировая музыка · эклектика","192 AAC","","","","https://www.radiofrance.fr/fip","#66546b","#d8aaa5"],["Франция","fipjazz","FIP Jazz","Джаз · импровизация","192 AAC","","","","https://www.radiofrance.fr/fip/radio-jazz","#514969","#d2b798"],["Чехия","czjazz","ČRo Jazz","Джаз · соул","FLAC","","","","https://jazz.rozhlas.cz/","#405a6b","#b1c8b7"],["Чехия","czclassic","ČRo D-dur","Классическая музыка","FLAC","","","","https://d-dur.rozhlas.cz/","#53687a","#d9c9ad"],["Великобритания","bbc6","BBC Radio 6 Music","Альтернатива · инди","","","","","https://www.bbc.co.uk/sounds/play/live:bbc_6music","#4e526c","#ba9ca9"],["Великобритания","bbc3","BBC Radio 3","Классика · джаз","","","","","https://www.bbc.co.uk/sounds/play/live:bbc_radio_three","#514b64","#d1bfa0"],["Россия","record","Radio Record","Электронная музыка","","","","","https://www.radiorecord.ru/","#4e5974","#c1a8ca"],["Россия","jazzru","Радио JAZZ","Джаз · блюз · соул","","","","","https://radiojazzfm.ru/","#4c5f58","#d1bda0"]];
 const escArt=v=>String(v||'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[x]));
 const coverColors=[['#31566e','#7cbbb8'],['#535375','#b6a4cd'],['#576d53','#a7bc91'],['#85545e','#dba29e'],['#2d536d','#88afdb'],['#8d6743','#dfb67c']];
 const makeArt=(c,d,i,name='',quality='')=>{
  const label=String(name||'RADIO').trim().replace(/\s+/g,' '),words=label.split(' ');let lines=[''];
  for(const word of words){if(lines[lines.length-1]&&lines[lines.length-1].length+word.length>14&&lines.length<3)lines.push(word);else lines[lines.length-1]+=(lines[lines.length-1]?' ':'')+word}
  lines=lines.map(x=>x.length>24?x.slice(0,23)+'…':x);const size=Math.min(96,Math.floor(540/(Math.max(4,...lines.map(x=>Array.from(x).length))*.60)));
  const fm=String(quality||'').match(/^\s*(\d{2,3}(?:[.,]\d+)?)\s*FM\s*$/i);const freq=fm?fm[1].replace(',','.') : '';
  const marks=['<g fill="none" stroke="#fff" opacity=".18" stroke-width="2"><circle cx="300" cy="300" r="205"/><circle cx="300" cy="300" r="250"/></g>','<g stroke="#fff" opacity=".14" stroke-width="3"><path d="M0 430 Q150 310 300 430 T600 430"/><path d="M0 470 Q150 350 300 470 T600 470"/><path d="M0 510 Q150 390 300 510 T600 510"/></g>','<g fill="#fff" opacity=".12"><circle cx="500" cy="90" r="190"/><circle cx="500" cy="90" r="125"/></g>'];
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="'+c+'"/><stop offset="1" stop-color="'+d+'"/></linearGradient></defs><rect width="600" height="600" fill="url(#g)"/>'+marks[i%3]+'<g text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-weight="700" font-size="'+size+'">'+lines.map((line,j)=>'<text x="300" y="'+((fm?260:300)+size*.34+(j-(lines.length-1)/2)*(size*1.16))+'">'+escArt(line)+'</text>').join('')+'</g><text x="300" y="492" text-anchor="middle" fill="#fff" opacity=".95" font-family="Arial,sans-serif" font-size="'+(fm?65:29)+'" font-weight="'+(fm?600:500)+'" letter-spacing="2">'+escArt(freq)+'</text></svg>');
 };
 const officialLogos={krd107:'https://www.radio107.ru/images/logo.png'};

 const stations=raw.map(([country,id,name,genre,quality,stream,fallbackQuality,fallback,site,c,d],i)=>({radio:true,country,id,name,genre,quality,stream,fallbackQuality,fallback,site,city:id.startsWith('krd')?'Краснодар':'',artwork:makeArt(c,d,i,name,quality),logo:officialLogos[id]||'',color:c}));
 const countryCodes={'США':'US','Швейцария':'CH','Германия':'DE','Франция':'FR','Чехия':'CZ','Великобритания':'GB','Россия':'RU'};
 const norm=v=>String(v||'').toLocaleLowerCase().replace(/ё/g,'е').trim();
 const regionKey='seyveo-radio-region-v1',catalogKey='seyveo-radio-catalog-v1';
 function region(){
  let saved=null,city='';try{saved=JSON.parse(localStorage.getItem(regionKey)||'null');city=String(JSON.parse(localStorage.getItem('seyveo.agenda-weather.location.v1')||'null')?.name||'').trim().slice(0,80)}catch{}
  let code=/^[A-Z]{2}$/.test(saved?.code||'')?saved.code:'';
  const lang=navigator.language||'';const locale=lang.match(/[-_]([A-Z]{2})(?:-|$)/);
  if(!code&&locale)code=locale[1];
  if(!code){const tz=Intl.DateTimeFormat().resolvedOptions().timeZone||'';const zones={'Europe/Moscow':'RU','Europe/Helsinki':'FI','Europe/Berlin':'DE','Europe/Paris':'FR','Europe/London':'GB','Europe/Zurich':'CH','Europe/Prague':'CZ','Europe/Yerevan':'AM','America/New_York':'US','America/Los_Angeles':'US'};code=zones[tz]||''}
  if(!code&&/^ru\b/i.test(lang))code='RU';
  if(!saved&&code)try{localStorage.setItem(regionKey,JSON.stringify({code}))}catch{}
  // Known explicitly selected cities override the device-region hint.
  const cityCountries={'краснодар':'RU','москва':'RU','санкт-петербург':'RU','сочи':'RU','хельсинки':'FI','ереван':'AM','берлин':'DE','париж':'FR','лондон':'GB'};
  return {code:cityCountries[norm(city)]||code,city};
 }
 const countryName=code=>{try{return new Intl.DisplayNames(['ru'],{type:'region'}).of(code)||code}catch{return Object.keys(countryCodes).find(k=>countryCodes[k]===code)||code}};
 const regionInfo=region();
 const countryOf=s=>s.countrycode||countryCodes[s.country]||'';
 const safeHttps=v=>{try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}};
 function stationFrom(raw,i){
  const id=String(raw.stationuuid||'');if(!/^[a-f0-9-]{36}$/i.test(id))return null;
  const stream=safeHttps(raw.url_resolved)||safeHttps(raw.url),site=safeHttps(raw.homepage);
  if(!stream||!String(raw.name||'').trim())return null;
  const code=String(raw.countrycode||'').toUpperCase(),city=String(raw.state||'').trim().slice(0,80);
  const [c,d]=coverColors[Array.from(id).reduce((n,x)=>n+x.charCodeAt(0),0)%coverColors.length];
  return {radio:true,id:'rb-'+id,name:String(raw.name).trim().slice(0,120),country:countryName(code)||String(raw.country||''),countrycode:code,city,genre:String(raw.tags||'').slice(0,120),quality:[Number(raw.bitrate)>0?Number(raw.bitrate):'',String(raw.codec||'').slice(0,12)].filter(Boolean).join(' '),stream,site:site||stream,artwork:makeArt(c,d,i,raw.name,''),color:c};
 }
 function register(rows){
  const added=[];
  for(const [i,raw] of rows.entries()){const st=stationFrom(raw,i);if(!st)continue;const old=stations.find(s=>s.id===st.id||s.stream===st.stream);if(old){added.push(old);continue}stations.push(st);added.push(st)}
  return added;
 }
 let cached=[];try{const c=JSON.parse(localStorage.getItem(catalogKey)||'null');if(Array.isArray(c?.rows)&&c.region===regionInfo.code&&Date.now()-c.at<7*86400000)cached=c.rows.slice(0,120)}catch{}
 const regional=register(cached);
 const favoriteKey='seyveo-radio-favorites-v1';let favorites=[];
 // Save discovered stations as well as curated IDs so pins survive catalog refreshes.
 try{
  const saved=JSON.parse(localStorage.getItem(favoriteKey)||'[]');
  if(Array.isArray(saved))for(const item of saved.slice(0,200)){
   if(!item||typeof item.id!=='string')continue;
   let station=stations.find(s=>s.id===item.id);
   if(!station&&item.id.startsWith('rb-')&&item.snapshot){
    const raw=item.snapshot;if('rb-'+raw.stationuuid!==item.id)continue;
    station=register([raw])[0];
   }
   if(station&&!favorites.some(f=>f.id===station.id))favorites.push({id:station.id,snapshot:item.snapshot||null,liked:item.liked!==false});
  }
 }catch{}
 const hiddenKey='seyveo-radio-hidden-v1';let hiddenStations=new Set();
 try{const saved=JSON.parse(localStorage.getItem(hiddenKey)||'[]');if(Array.isArray(saved))hiddenStations=new Set(saved.filter(id=>typeof id==='string'))}catch{}
 const isHidden=id=>hiddenStations.has(id);
 const isFavorite=id=>!isHidden(id)&&favorites.some(f=>f.id===id&&f.liked!==false);
 const stationSnapshot=station=>station.id.startsWith('rb-')?{stationuuid:station.id.slice(3),name:station.name,countrycode:station.countrycode,country:station.country,state:station.city,tags:station.genre,url_resolved:station.stream,homepage:station.site,codec:station.quality.replace(/^\d+\s*/,''),bitrate:parseInt(station.quality,10)||0}:null;
 function rememberStation(id,liked=true){
  const station=stations.find(s=>s.id===id);if(!station?.stream)return false;
  const old=favorites.find(f=>f.id===id),alreadyPinned=!!old&&old.liked!==false;
  if(alreadyPinned&&!isHidden(id))return liked;
  const pins=favorites.filter(f=>f.id!==id&&f.liked!==false),others=favorites.filter(f=>f.id!==id&&f.liked===false);
  if(pins.length>=200){if(liked)status.textContent='Достигнут предел закреплённых станций.';return false}
  const entry={id,snapshot:stationSnapshot(station),liked:liked||alreadyPinned};
  const next=[...pins,entry,...others].slice(0,200);
  try{localStorage.setItem(favoriteKey,JSON.stringify(next))}catch{status.textContent='Не удалось сохранить станцию.';return false}
  favorites=next;if(isHidden(id)){hiddenStations.delete(id);try{localStorage.setItem(hiddenKey,JSON.stringify([...hiddenStations]))}catch{}}return true;
 }
 function setHidden(id,hidden){
  const next=new Set(hiddenStations);if(hidden)next.add(id);else next.delete(id);
  try{localStorage.setItem(hiddenKey,JSON.stringify([...next]))}catch{status.textContent='Не удалось сохранить изменение.';return false}
  hiddenStations=next;renderFavoritesMotion(id);return true;
 }
 function toggleFavorite(id){
  if(!isFavorite(id)){if(!rememberStation(id,true))return false;renderFavoritesMotion(id);return true}
  const entry=favorites.find(f=>f.id===id);
  const next=[...favorites.filter(f=>f.id!==id&&f.liked!==false),{...entry,liked:false},...favorites.filter(f=>f.id!==id&&f.liked===false)];
  try{localStorage.setItem(favoriteKey,JSON.stringify(next))}catch{status.textContent='Не удалось сохранить изменение.';return false}
  favorites=next;renderFavoritesMotion(id);return true;
 }
 const list=document.getElementById('svMusicRadioStations'),status=document.getElementById('svMusicRadioStatus');
 if(!list||!status)return;
 const buttons=new Map();let lastTap=null,pauseTimer=0,heartTimer=0;
 function cancelPause(){clearTimeout(pauseTimer);pauseTimer=0;lastTap=null}
 function favoriteGesture(id){cancelPause();if(!rememberStation(id))return;const cover=buttons.get(id);if(!cover?.isConnected){renderFavoritesMotion(id);return}cover.querySelector('.sv-radio-like-flash')?.remove();const flash=document.createElement('span');flash.className='sv-radio-like-flash';flash.setAttribute('aria-hidden','true');flash.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z"/></svg>';cover.append(flash);clearTimeout(heartTimer);heartTimer=setTimeout(()=>{flash.remove();renderFavoritesMotion(id)},620);}
 function tapStation(id,keyboard=false){const now=performance.now();if(!keyboard&&lastTap?.id===id&&now-lastTap.at<=320){favoriteGesture(id);return}if(pauseTimer)cancelPause();lastTap=keyboard?null:{id,at:now};const state=window.SEYVEO_MUSIC?.state?.();const playing=state?.source==='radio'&&state.stationId===id&&state.playing;const act=()=>{if(!openStation(id))status.textContent='Не удалось открыть эфир. Попробуйте позже.';else drawRadio()};if(playing&&!keyboard){pauseTimer=setTimeout(()=>{pauseTimer=0;lastTap=null;const current=window.SEYVEO_MUSIC?.state?.();if(current?.source==='radio'&&current.stationId===id&&current.playing)act()},330)}else act();}
 // Keep the last chosen radio independent of listening history and favorites.
 const lastStationKey='seyveo-radio-last-station-v1';let lastRadioId='';
 try{const saved=JSON.parse(localStorage.getItem(lastStationKey)||'null');if(typeof saved?.id==='string'){if(!stations.some(s=>s.id===saved.id)&&saved.snapshot&&'rb-'+saved.snapshot.stationuuid===saved.id)register([saved.snapshot]);if(stations.some(s=>s.id===saved.id&&s.stream))lastRadioId=saved.id}}catch{}
 function rememberLastRadio(id){const station=stations.find(s=>s.id===id&&s.stream);if(!station||lastRadioId===id)return;lastRadioId=id;try{localStorage.setItem(lastStationKey,JSON.stringify({id,snapshot:stationSnapshot(station)}))}catch{}}
 const historyKey='seyveo-radio-recent-v1',timeKey='seyveo-radio-recent-time-v1';let history=[],playedAt={};
 try{const saved=JSON.parse(localStorage.getItem(timeKey)||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))playedAt=saved}catch{}
 try{const saved=JSON.parse(localStorage.getItem(historyKey)||'[]');if(Array.isArray(saved))history=saved.filter(id=>typeof id==='string'&&stations.some(station=>station.id===id&&station.stream)).slice(0,6)}catch{}
 const recent=()=>history.map(id=>stations.find(x=>x.id===id)).filter(Boolean).map(station=>({radio:true,id:station.id,title:station.name,artist:station.city||station.country,artwork:station.artwork,playedAt:Number(playedAt[station.id])||0}));
 function removeRecentHistory(id=null){
  const next=id===null?[]:history.filter(key=>key!==id);
  const nextTimes=Object.fromEntries(next.map(key=>[key,playedAt[key]||0]));
  try{localStorage.setItem(historyKey,JSON.stringify(next));localStorage.setItem(timeKey,JSON.stringify(nextTimes))}catch{return false}
  history=next;playedAt=nextTimes;return true;
 }
 function openStation(id){
  const station=stations.find(s=>s.id===id);if(!station)return false;
  if(station.stream){const ok=!!window.SEYVEO_MUSIC?.playRadio?.(stations,id);if(ok)rememberLastRadio(id);return ok;}
  return false;
 }
 function localSearch(q){const terms=norm(q).split(/\s+/).filter(Boolean),match=window.SEYVEO_SEARCH_MATCH?.prepare(q);return stations.filter(s=>s.stream&&(match&&String(q||'').trim().length>=2?Math.max(match(s.name),match([s.name,s.country,s.city,s.genre,s.quality].join(' '),{fuzzy:false}))>0:terms.every(t=>norm([s.name,s.country,s.city,s.genre,s.quality].join(' ')).includes(t))))}
 const servers=['https://de1.api.radio-browser.info','https://nl1.api.radio-browser.info'];
 async function fetchStations(params,signal){
  for(const base of servers){try{const u=new URL('/json/stations/search',base);for(const [k,v] of Object.entries({hidebroken:'true',order:'clickcount',reverse:'true',limit:'40',...params}))u.searchParams.set(k,v);
   const res=await fetch(u,{signal,credentials:'omit',referrerPolicy:'no-referrer'});if(!res.ok)continue;const rows=await res.json();if(Array.isArray(rows))return rows.slice(0,100);
  }catch(e){if(signal?.aborted)throw e}}
  throw Error('catalog unavailable');
 }
 async function onlineSearch(q,signal){const term=String(q||'').trim().slice(0,100);if(term.length<2)return localSearch(term);const words=norm(term).split(/\s+/);const countries={'россия':'RU','финляндия':'FI','германия':'DE','франция':'FR','италия':'IT','испания':'ES','великобритания':'GB','сша':'US','армения':'AM','япония':'JP','бразилия':'BR','турция':'TR','греция':'GR','польша':'PL','швеция':'SE','норвегия':'NO','канада':'CA','австралия':'AU'};const languages={'русский':'russian','английский':'english','французский':'french','немецкий':'german','испанский':'spanish','итальянский':'italian','финский':'finnish','армянский':'armenian'};const country=words.find(w=>countries[w]),language=words.find(w=>languages[w]);const rest=words.filter(w=>w!==country&&w!==language&&w!=='радио').join(' ');const genres=window.SEYVEO_MUSIC?.genreTasteTags?.(rest)||[];const params={};if(country)params.countrycode=countries[country];if(language)params.language=languages[language];if(genres.length)params.tag=genres[0];else if(rest)params.name=country||language?rest:term;if(!Object.keys(params).length)params.name=term;const rows=await fetchStations(params,signal);return [...new Map([...localSearch(term),...register(rows)].map(s=>[s.id,s])).values()]}
 function currentStation(){const state=window.SEYVEO_MUSIC?.state?.();const station=state?.source==='radio'?stations.find(s=>s.id===state.stationId):null;return station?{id:station.id,name:station.name,quality:station.quality,location:station.city||station.country}:null}
 function playLast(){const state=window.SEYVEO_MUSIC?.state?.();if(state?.source==='radio'&&state.stationId){rememberLastRadio(state.stationId);if(state.playing&&!window.SEYVEO_ADAPTIVE_SOUND?.isPausing?.())return true;window.SEYVEO_MUSIC?.studioToggle?.();return true}const available=id=>stations.some(s=>s.id===id&&s.stream);const id=[lastRadioId,...history,...favorites.map(f=>f.id),...stations.filter(s=>countryOf(s)===regionInfo.code&&!isHidden(s.id)).map(s=>s.id),...stations.filter(s=>!isHidden(s.id)).map(s=>s.id)].find(available);return id?openStation(id):false}
 window.SEYVEO_RADIO=Object.freeze({recent,removeRecentHistory,play:openStation,playLast,currentStation,catalogue:()=>sortedStations().map(({id,name,quality})=>({id,name,quality})),search:localSearch,searchOnline:onlineSearch,isFavorite,isHidden,toggleFavorite});
 document.addEventListener('seyveo:music-state',()=>{const state=window.SEYVEO_MUSIC?.state?.();if(state?.source==='radio'&&state.stationId)rememberLastRadio(state.stationId)});
 audio.addEventListener('playing',()=>{const state=window.SEYVEO_MUSIC?.state?.();if(state?.source!=='radio'||!stations.some(x=>x.id===state.stationId))return;history=[state.stationId,...history.filter(id=>id!==state.stationId)].slice(0,6);playedAt[state.stationId]=Date.now();playedAt=Object.fromEntries(history.map(id=>[id,playedAt[id]||0]));try{localStorage.setItem(historyKey,JSON.stringify(history));localStorage.setItem(timeKey,JSON.stringify(playedAt))}catch{}if(isHidden(state.stationId))setHidden(state.stationId,false);document.dispatchEvent(new Event('seyveo:radio-history'))});
 document.dispatchEvent(new Event('seyveo:radio-history'));
 // Count actual advancing audio time, not time spent loading or paused.
 let radioListen=null;
 function resetRadioListen(){radioListen=null}
 function radioListenState(){const state=window.SEYVEO_MUSIC?.state?.();return state?.source==='radio'&&state.stationId?state:null}
 audio.addEventListener('playing',()=>{const state=radioListenState();if(!state)return;if(radioListen?.id!==state.stationId)radioListen={id:state.stationId,seconds:0,done:false,last:null};radioListen.last=Number(audio.currentTime)});
 audio.addEventListener('timeupdate',()=>{const state=radioListenState();if(!state||audio.paused||audio.seeking||audio.readyState<2)return;if(radioListen?.id!==state.stationId)radioListen={id:state.stationId,seconds:0,done:false,last:null};const track=radioListen;if(track.done)return;const now=Number(audio.currentTime);if(!Number.isFinite(now))return;const delta=track.last===null?0:now-track.last;track.last=now;if(delta>0&&delta<=3)track.seconds+=delta;if(track.seconds<20)return;track.done=true;if(isHidden(track.id)||isFavorite(track.id))return;if(favorites.find(f=>f.liked===false&&!isHidden(f.id))?.id===track.id)return;if(rememberStation(track.id,false))renderFavoritesMotion(track.id)});
 for(const event of ['pause','emptied','loadstart','error','ended'])audio.addEventListener(event,resetRadioListen);
 for(const event of ['waiting','seeking'])audio.addEventListener(event,()=>{if(radioListen)radioListen.last=null});
 function drawRadio(){
  const state=window.SEYVEO_MUSIC?.state?.();
  for(const [id,btn] of buttons){const selected=state?.source==='radio'&&state.stationId===id,playing=selected&&state.playing;btn.setAttribute('aria-pressed',String(!!playing));btn.closest('.sv-radio-station')?.classList.toggle('sv-radio-current',!!selected);btn.setAttribute('aria-label',(playing?'Пауза: ':'Слушать: ')+stations.find(x=>x.id===id).name);}
  status.textContent=state?.source==='radio'?(state.playing?'В эфире · ':'Выбрана станция · ')+(stations.find(x=>x.id===state.stationId)?.name||''):'';
 }

 function sortedStations(){
  let enabled=true,after='';try{const p=JSON.parse(localStorage.getItem('seyveo-discovery-music-v1')||'null');enabled=p?p.enabled===true:localStorage.getItem('seyveo-discovery-choice-v1')!=='1';after=p?.replayAfterMonth||''}catch{}
  const taste=enabled?(window.SEYVEO_MUSIC?.sharedGenreTaste?.(after)||[]):[];
  const top=Math.max(1,taste[0]?.score||0),weights=new Map(taste.map(t=>[t.tag,t.score/top]));
  const score=s=>{const local=regionInfo.code&&countryOf(s)===regionInfo.code;const city=norm(regionInfo.city);
   const tags=window.SEYVEO_MUSIC?.genreTasteTags?.(s.genre)||[];
   const match=Math.max(0,...tags.map(tag=>weights.get(tag)||0));
   return (local?1000:0)+match*100+(local&&city&&norm(s.name+' '+(s.city||'')).includes(city)?10:0);
  };
  const regionIds=new Set([...regional.map(s=>s.id),...history]),pins=new Map([...favorites.filter(f=>f.liked!==false),...favorites.filter(f=>f.liked===false)].map((f,i)=>[f.id,i]));
  return stations.filter(s=>s.stream&&!isHidden(s.id)&&(pins.has(s.id)||!s.id.startsWith('rb-')||regionIds.has(s.id))).sort((a,b)=>{
   const ai=pins.get(a.id),bi=pins.get(b.id);
   if(ai!==undefined||bi!==undefined)return (ai??Infinity)-(bi??Infinity);
   return score(b)-score(a);
  });
 }
 let radioMenu=null;
 function closeRadioMenu(restore=false){
  if(!radioMenu)return;
  const anchor=radioMenu.anchor;radioMenu.node.remove();radioMenu=null;
  if(restore&&anchor.isConnected)anchor.focus({preventScroll:true});
 }
 function openRadioMenu(row,station){
  if(panel.hidden||page.hidden||!row.isConnected)return;
  closeRadioMenu();
  const menu=document.createElement('div');menu.className='sv-radio-context-menu';menu.setAttribute('role','group');menu.setAttribute('aria-label',station.name);
  const title=document.createElement('span');title.className='sv-radio-context-title';title.textContent=station.name;
  const remove=document.createElement('button');remove.type='button';remove.className='sv-radio-context-remove';
  remove.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 6.5h15M9 6.5V4.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.7M6.5 6.5l.8 12.2a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.2M10.2 9.8v7.1m3.6-7.1v7.1"/></svg><span>Убрать из радио</span>';
  const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Отмена';
  remove.addEventListener('click',()=>{closeRadioMenu();setHidden(station.id,true)});
  cancel.addEventListener('click',()=>closeRadioMenu(true));
  const save=document.createElement('button');save.type='button';save.textContent=isFavorite(station.id)?'Открепить станцию':'Закрепить станцию';save.addEventListener('click',()=>{closeRadioMenu();if(isFavorite(station.id))toggleFavorite(station.id);else favoriteGesture(station.id)});
  menu.append(title,save,remove,cancel);document.body.append(menu);radioMenu={node:menu,anchor:row};
  const rect=row.getBoundingClientRect(),width=menu.offsetWidth,height=menu.offsetHeight;
  const left=Math.max(12,Math.min(rect.left,window.innerWidth-width-12));
  const top=Math.max(12,Math.min(rect.bottom+5,window.innerHeight-height-16));
  menu.style.left=left+'px';menu.style.top=top+'px';
  remove.focus({preventScroll:true});
 }
 function bindRadioHold(row,station){
  row.tabIndex=0;row.setAttribute('aria-label',station.name);row.setAttribute('aria-keyshortcuts','Delete Shift+F10 F');
  let timer=0,start=null;
  const clear=()=>{clearTimeout(timer);timer=0;start=null};
  row.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false||e.target.closest('a'))return;clear();start={x:e.clientX,y:e.clientY,id:e.pointerId};timer=setTimeout(()=>{clear();cancelPause();row.dataset.svHeld='1';openRadioMenu(row,station)},500)});
  row.addEventListener('pointermove',e=>{if(start&&start.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>9)clear()});
  for(const name of ['pointerup','pointercancel','pointerleave','lostpointercapture'])row.addEventListener(name,clear);
  row.addEventListener('contextmenu',e=>{if(e.target.closest('a'))return;e.preventDefault();clear();if(radioMenu?.anchor!==row)openRadioMenu(row,station)});
  row.addEventListener('keydown',e=>{if(e.target!==row&&!e.target.closest('.sv-radio-tile-cover'))return;if(e.key.toLowerCase()==='f'){e.preventDefault();favoriteGesture(station.id)}else if(e.key==='Delete'||e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();cancelPause();openRadioMenu(row,station)}});
 }
 document.addEventListener('pointerdown',e=>{if(radioMenu&&!radioMenu.node.contains(e.target))closeRadioMenu()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&radioMenu){e.preventDefault();closeRadioMenu(true)}});
 page.addEventListener('scroll',()=>closeRadioMenu(),{passive:true});
 window.addEventListener('resize',()=>closeRadioMenu(),{passive:true});
 function render(){
  closeRadioMenu();list.replaceChildren();buttons.clear();
  for(const station of sortedStations()){
   const row=document.createElement('article');row.className='sv-radio-station';row.dataset.stationId=station.id;
   const art=document.createElement('span');art.className='sv-radio-art';art.style.backgroundColor=station.color;art.style.backgroundImage='url("'+station.artwork+'")';art.setAttribute('aria-hidden','true');
   const cover=document.createElement('button');cover.type='button';cover.className='sv-radio-tile-cover';cover.append(art);
   if(station.logo&&!/\bFM\s*$/i.test(station.quality||'')){const logo=document.createElement('img');logo.className='sv-radio-logo';logo.alt='';logo.loading='lazy';logo.decoding='async';logo.referrerPolicy='no-referrer';logo.addEventListener('error',()=>logo.remove(),{once:true});logo.src=station.logo;cover.append(logo)}
   cover.addEventListener('pointerdown',()=>{delete row.dataset.svHeld});
   cover.setAttribute('aria-description','Двойное нажатие — сохранить станцию в начале списка');cover.addEventListener('click',e=>{if(row.dataset.svHeld){delete row.dataset.svHeld;return}tapStation(station.id,e.detail===0)});
   buttons.set(station.id,cover);
   const label=document.createElement('span');label.className='vin-station-name';label.textContent=station.name;
   const band=document.createElement('small');band.className='vin-band';band.textContent=(station.quality||'').replace(/\s*FM$/i,'');band.title=station.quality||'';
   cover.title=station.name;cover.append(label,band);
   const star=document.createElement('button');star.type='button';star.className='vin-radio-star';
   star.setAttribute('aria-label','Избранное · '+station.name);star.setAttribute('aria-pressed',String(isFavorite(station.id)));
   star.innerHTML='<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.55" stroke-linejoin="round" fill="none" aria-hidden="true"><path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z"/></svg>';
   star.addEventListener('pointerdown',e=>e.stopPropagation());
   star.addEventListener('click',()=>{cancelPause();if(toggleFavorite(station.id))buttons.get(station.id)?.nextElementSibling?.focus({preventScroll:true})});
   row.append(cover,star);bindRadioHold(row,station);list.append(row);
  }
  if(!list.children.length){const empty=document.createElement('p');empty.className='sv-radio-empty';empty.textContent='Станции не найдены';list.append(empty)}
  drawRadio();
 }
 function renderFavoritesMotion(id){
  if(panel.hidden||page.hidden){return}
  const focus=document.activeElement?.classList.contains('sv-radio-tile-cover');
  const motion=!document.hidden&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const before=new Map();
  if(motion)for(const node of Array.from(list.children).slice(0,24))before.set(node.dataset.stationId,node.getBoundingClientRect());
  render();
  for(const node of Array.from(list.children).slice(0,24)){
   if(focus&&node.dataset.stationId===id)node.querySelector('.sv-radio-tile-cover')?.focus({preventScroll:true});
   const old=before.get(node.dataset.stationId);if(!old||typeof node.animate!=='function')continue;
   const now=node.getBoundingClientRect(),dx=old.left-now.left,dy=old.top-now.top;
   if(Math.abs(dx)+Math.abs(dy)>0&&Math.abs(dy)<window.innerHeight)node.animate([{transform:'translate('+dx+'px,'+dy+'px)'},{transform:'translate(0,0)'}],{duration:240,easing:'cubic-bezier(.2,.7,.25,1)'});
  }
 }
 
 render();
 let radioVisible=false,regionalLoaded=false;
 async function loadRegional(){
  if(regionalLoaded||!regionInfo.code)return;regionalLoaded=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  try{
   const jobs=[fetchStations({countrycode:regionInfo.code,limit:'100'},controller.signal)];
   if(regionInfo.city)jobs.push(fetchStations({countrycode:regionInfo.code,name:regionInfo.city,limit:'20'},controller.signal));
   const batches=await Promise.all(jobs.map(p=>p.catch(()=>[])));const rows=[...batches.slice(1).flat(),...batches[0]];
   if(!rows.length){regionalLoaded=false;return}
   const unique=[...new Map(rows.map(x=>[x.stationuuid,x])).values()].slice(0,120);
   regional.splice(0,regional.length,...register(unique));
   try{localStorage.setItem(catalogKey,JSON.stringify({region:regionInfo.code,at:Date.now(),rows:unique}))}catch{}
   if(radioVisible)render()
  }finally{clearTimeout(timeout)}
 }
 document.addEventListener('seyveo:music-view',e=>{const next=e.detail?.view==='radio';if(next&&!radioVisible){render();void loadRegional()}if(!next){closeRadioMenu();cancelPause()}radioVisible=next});
 document.addEventListener('seyveo:music-state',drawRadio);
 // Song history is independent of pinned stations, local music and station history.
 const songBox=document.getElementById('svRadioSong'),songText=document.getElementById('svRadioSongTitle'),songLike=document.getElementById('svRadioSongLike'),songList=document.getElementById('svRadioSavedSongs');
 const songsKey='seyveo-radio-saved-songs-v1',heardKey='seyveo-radio-heard-songs-v1';
 const readRows=(key,max)=>{try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(x=>typeof x?.title==='string'&&x.title.length<=240).slice(0,max):[]}catch{return []}};
 let songs=readRows(songsKey,500),heard=readRows(heardKey,300),currentSong='',songTimer=0,songRequest=null,songGeneration=0,activeQuality='',activeEntry=null,lastSongAudio=null,lastHistorySave=0;
 const songKey=t=>String(t||'').trim().toLocaleLowerCase();
 const splitSong=t=>{const parts=t.split(/\s[-–—]\s/);return {artist:(parts.shift()||'').replace(/;\s*/g,', '),title:parts.join(' — ')}};
 const saveHistory=()=>{try{localStorage.setItem(heardKey,JSON.stringify(heard.slice(0,300)));lastHistorySave=Date.now()}catch{}};
 const heartPath='M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z';
 const liked=t=>songs.some(x=>songKey(x.title)===songKey(t));
 function heartButton(t){const btn=document.createElement('button');btn.type='button';btn.className='sv-radio-history-heart';btn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="'+heartPath+'"/></svg>';btn.setAttribute('aria-pressed',String(liked(t)));btn.setAttribute('aria-label',(liked(t)?'Убрать из избранного: ':'Сохранить: ')+t);btn.addEventListener('click',()=>toggleSong(t));return btn}
 function songRow(song,historyRow=false){const row=document.createElement('div');row.className='sv-radio-saved-song';const copy=document.createElement('div'),name=document.createElement('strong'),sub=document.createElement('small');const info=splitSong(song.title);name.textContent=info.title||song.title;sub.textContent=info.title?info.artist:song.station||'Радио';copy.append(name,sub);if(historyRow){const date=document.createElement('small');date.textContent=new Date(song.at).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});copy.append(date)}row.append(copy);row.append(heartButton(song.title));return row}
 function paintSavedSongs(){if(!songList)return;songList.hidden=false;songList.replaceChildren();if(!songs.length){const empty=document.createElement('p');empty.className='sv-radio-favorites-empty';empty.textContent='Сохраняйте понравившиеся песни звёздочкой во время эфира или из истории.';songList.append(empty);return}for(const song of songs) songList.append(songRow(song))}
 function paintSong(){if(!songBox||!songText||!songLike)return;songBox.hidden=!currentSong;const info=splitSong(currentSong);const name=document.createElement('span'),artist=document.createElement('span');name.className='sv-radio-song-name';artist.className='sv-radio-song-artist';name.textContent=info.title||currentSong;artist.textContent=info.title?info.artist:'';artist.hidden=!artist.textContent;songText.replaceChildren(name,artist);const yes=!!currentSong&&liked(currentSong);songLike.setAttribute('aria-pressed',String(yes));songLike.setAttribute('aria-label',yes?'Убрать песню из сохранённых':'Сохранить песню')}
 function toggleSong(t){if(!t)return;const key=songKey(t),next=liked(t)?songs.filter(x=>songKey(x.title)!==key):[{title:t,station:'Радио 107',at:Date.now()},...songs];try{localStorage.setItem(songsKey,JSON.stringify(next.slice(0,500)))}catch{return}songs=next.slice(0,500);paintSong();paintSavedSongs();paintArchive()}
 songLike?.addEventListener('click',()=>toggleSong(currentSong));
 function radioSongActive(){const state=window.SEYVEO_MUSIC?.state?.();return state?.source==='radio'&&state.stationId==='krd107'&&!audio.paused&&!audio.ended&&!audio.error&&['127.0.0.1:8790','localhost:8790'].includes(location.host)?state:null}
 // Bounded metadata polling runs during radio playback on any app screen.
 function stopSongPoll(){clearTimeout(songTimer);songTimer=0;songGeneration++;songRequest?.abort();songRequest=null;currentSong='';activeEntry=null;lastSongAudio=null;activeQuality='';saveHistory();paintSong()}
 function setSong(raw){if(raw===currentSong)return;saveHistory();currentSong=raw;lastSongAudio=null;activeEntry=null;if(raw){const key=songKey(raw),recent=heard[0];if(recent&&songKey(recent.title)===key&&Date.now()-recent.at<600000)activeEntry=recent;else{activeEntry={title:raw,station:'Радио 107',at:Date.now(),seconds:0};heard.unshift(activeEntry);heard=heard.slice(0,300)}saveHistory()}paintSong();}
 audio.addEventListener('timeupdate',()=>{if(!activeEntry||!radioSongActive()||audio.seeking||audio.readyState<2){lastSongAudio=null;return}const now=Number(audio.currentTime),prior=lastSongAudio;lastSongAudio=now;const delta=now-prior;if(prior!==null&&Number.isFinite(delta)&&delta>0&&delta<=3){activeEntry.seconds=(Number(activeEntry.seconds)||0)+delta;if(Date.now()-lastHistorySave>15000)saveHistory()}});
 for(const event of ['waiting','seeking','pause','ended','error','emptied'])audio.addEventListener(event,()=>{lastSongAudio=null;saveHistory()});
 async function pollSong(){songTimer=0;const state=radioSongActive();if(!state){stopSongPoll();return}const generation=songGeneration;const controller=new AbortController();songRequest=controller;const timeout=setTimeout(()=>controller.abort(),4000);try{const q=/128/.test(state.quality||'')?'128':'256';const result=await fetch('/api/seyveo-radio-107-now?quality='+q,{cache:'no-store',signal:controller.signal});if(!result.ok)throw Error('metadata');const data=await result.json();if(generation!==songGeneration||!radioSongActive())return;const raw=typeof data.title==='string'?data.title.trim().slice(0,240):'';setSong(/\s[-–—]\s/.test(raw)?raw:'')}catch{if(generation===songGeneration)setSong('')}finally{clearTimeout(timeout);if(generation===songGeneration){songRequest=null;if(radioSongActive())songTimer=setTimeout(pollSong,5000)}}}
 function syncSongPoll(){const state=radioSongActive();if(!state){if(songTimer||songRequest||currentSong)stopSongPoll();return}const q=String(state.quality||'');if(activeQuality&&activeQuality!==q)stopSongPoll();activeQuality=q;if(!songTimer&&!songRequest)void pollSong()}
 for(const name of ['playing','pause','error','emptied','ended'])audio.addEventListener(name,syncSongPoll);
 document.addEventListener('seyveo:music-state',syncSongPoll);
 for(const name of ['seyveo:music-view','visibilitychange'])document.addEventListener(name,()=>{syncSongPoll();});
 window.addEventListener('pagehide',stopSongPoll);
 // A separate station-wide archive, not personal history or listening statistics.
 const archiveList=document.getElementById('svRadioArchiveRows'),archiveDate=document.getElementById('svRadioArchiveDate'),archiveNote=document.getElementById('svRadioArchiveNote'),archiveOpen=document.getElementById('svRadioArchiveOpenPlayer');
 const archiveTrigger=document.getElementById('svRadioArchiveDateTrigger'),archiveMenu=document.getElementById('svRadioArchiveDateMenu'),archiveLabel=document.getElementById('svRadioArchiveDateLabel');
 const stationDay=at=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(at));
 const archiveOptions=()=>Array.from({length:7},(_,i)=>{const at=Date.now()-i*86400000;return {value:stationDay(at),label:i===0?'Сегодня':i===1?'Вчера':new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',day:'numeric',month:'long'}).format(new Date(at))}});
 function syncArchiveLabel(){if(archiveLabel&&archiveDate)archiveLabel.textContent=archiveOptions().find(x=>x.value===archiveDate.value)?.label||'Сегодня'}
 function closeArchiveDate(restore=false){if(!archiveMenu||!archiveTrigger)return;archiveMenu.hidden=true;archiveTrigger.setAttribute('aria-expanded','false');if(restore)archiveTrigger.focus({preventScroll:true})}
 function openArchiveDate(){if(!archiveMenu||!archiveTrigger||!archiveDate)return;archiveMenu.replaceChildren();const options=archiveOptions();archiveMenu.hidden=false;archiveTrigger.setAttribute('aria-expanded','true');
  const choose=value=>{archiveDate.value=value;syncArchiveLabel();closeArchiveDate(true);paintArchive()};
  if(window.SEYVEO_WHEEL?.mount){const wheel=document.createElement('div');wheel.setAttribute('aria-label','Дата эфира');const done=document.createElement('button');done.type='button';done.className='sv-radio-wheel-done';done.textContent='Готово';archiveMenu.append(wheel,done);const picker=window.SEYVEO_WHEEL.mount(wheel,options,archiveDate.value);done.addEventListener('click',()=>choose(picker.value));wheel.focus({preventScroll:true});return}
  for(const item of options){const btn=document.createElement('button');btn.type='button';btn.className='sv-radio-date-option';btn.textContent=item.label;btn.setAttribute('aria-pressed',String(item.value===archiveDate.value));btn.addEventListener('click',()=>choose(item.value));archiveMenu.append(btn)}
  archiveMenu.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
 }
 archiveTrigger?.addEventListener('click',()=>archiveMenu?.hidden?openArchiveDate():closeArchiveDate(true));
 document.addEventListener('click',e=>{if(archiveMenu&&!archiveMenu.hidden&&!archiveMenu.contains(e.target)&&!archiveTrigger?.contains(e.target))closeArchiveDate()});
 archiveMenu?.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeArchiveDate(true)}});
 let archiveRows=[],archiveStatus='idle',archiveTimer=0,archiveAbort=null,archiveGeneration=0;
 function paintArchive(){if(!archiveList||!archiveDate||page.dataset.musicView!=='radio-archive')return;archiveList.replaceChildren();if(archiveNote)archiveNote.textContent='Время Краснодара · архив с момента запуска сервера. Возможны пропуски.';
 const date=archiveDate.value,rows=archiveRows.filter(x=>stationDay(x.at)===date);
 if(!rows.length){const p=document.createElement('p');p.className='sv-radio-favorites-empty';p.textContent=archiveStatus==='loading'?'Загрузка эфира…':archiveStatus==='error'?'Архив пока недоступен.': 'За этот день пока нет записей.';archiveList.append(p);return}
 for(const song of rows){const row=document.createElement('div');row.className='sv-radio-saved-song sv-radio-archive-row';const time=document.createElement('time');time.textContent=new Intl.DateTimeFormat('ru-RU',{timeZone:'Europe/Moscow',hour:'2-digit',minute:'2-digit'}).format(new Date(song.at));time.dateTime=new Date(song.at).toISOString();const copy=document.createElement('div'),name=document.createElement('strong'),artist=document.createElement('small'),info=splitSong(song.title);name.textContent=info.title||song.title;artist.textContent=info.artist;copy.append(name,artist);row.append(time,copy,heartButton(song.title));archiveList.append(row)}
 }
 function stopArchive(){clearTimeout(archiveTimer);archiveTimer=0;archiveGeneration++;archiveAbort?.abort();archiveAbort=null}
 async function fetchArchive(){if(page.dataset.musicView!=='radio-archive'||document.hidden)return;clearTimeout(archiveTimer);archiveTimer=0;if(archiveAbort)return;const gen=archiveGeneration,ctrl=new AbortController();archiveAbort=ctrl;const timeout=setTimeout(()=>ctrl.abort(),6000);if(archiveStatus==='idle')archiveStatus='loading';paintArchive();try{const result=await fetch('/api/seyveo-radio-107-archive',{cache:'no-store',signal:ctrl.signal});if(!result.ok)throw Error('archive');const data=await result.json();if(gen!==archiveGeneration)return;archiveRows=Array.isArray(data.items)?data.items.filter(x=>typeof x?.title==='string'&&Number.isFinite(x.at)).slice(0,3000):[];archiveStatus='ready'}catch{if(gen===archiveGeneration)archiveStatus='error'}finally{clearTimeout(timeout);if(gen===archiveGeneration){archiveAbort=null;paintArchive();if(page.dataset.musicView==='radio-archive'&&!document.hidden)archiveTimer=setTimeout(fetchArchive,30000)}}}
 function syncArchive(){const state=window.SEYVEO_MUSIC?.state?.();if(archiveOpen)archiveOpen.hidden=state?.stationId!=='krd107';if(page.dataset.musicView!=='radio-archive'||document.hidden){closeArchiveDate();stopArchive();return}if(archiveDate){const options=archiveOptions();if(!options.some(x=>x.value===archiveDate.value))archiveDate.value=options[0].value;syncArchiveLabel()}if(!archiveTimer&&!archiveAbort)void fetchArchive()}
 archiveDate?.addEventListener('change',paintArchive);
 for(const event of ['seyveo:music-view','visibilitychange','seyveo:music-state'])document.addEventListener(event,syncArchive);
 window.addEventListener('pagehide',stopArchive);
 paintSavedSongs();syncSongPoll();syncArchive();
 for(const name of ['playing','pause','error','emptied'])audio.addEventListener(name,drawRadio);
 toggle.addEventListener('click',()=>{if(window.SEYVEO_MUSIC_DOCK?.show){window.SEYVEO_MUSIC_DOCK.show('radio');return}panel.hidden=!panel.hidden;toggle.setAttribute('aria-expanded',String(!panel.hidden));});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initRadio,{once:true});else initRadio();
})();
