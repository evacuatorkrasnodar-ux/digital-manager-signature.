'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const dock=read('assets/seyveo-music-dock.js');
function span(start,end){
 const a=dock.indexOf(start),b=dock.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,start);return dock.slice(a,b);
}
class Element {
 constructor(){this.children=[];this.handlers={};this.attrs={};this.className='';this.dataset={};}
 append(...nodes){this.children.push(...nodes)}
 prepend(...nodes){this.children.unshift(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 addEventListener(name,fn){this.handlers[name]=fn}
 setAttribute(key,value){this.attrs[key]=value}
 click(){if(!this.disabled)this.handlers.click()}
 querySelector(selector){
  if(this.className.split(' ').includes(selector.slice(1)))return this;
  for(const node of this.children){const found=node.querySelector(selector);if(found)return found}
  return null;
 }
}
const document={createElement:()=>new Element()};
test('library has one recent shelf and pinned section before the five browsing destinations',()=>{
 const html=read('index.html');
 const start=html.indexOf('class="sv-library-overview-list"');
 const list=html.slice(start,html.indexOf('<div class="sv-music-library-actions"',start));
 assert.ok(html.indexOf('id="svLibraryAddedGrid"')>0&&html.indexOf('id="svLibraryAddedGrid"')<start);
 assert.deepEqual([...list.matchAll(/data-(?:library-mode|music-view-action)="([^"]+)"/g)].map(m=>m[1]),
  ['favorites','artists','albums','tracks','genres','downloads','playlists']);
 assert.ok(html.indexOf('id="svLibraryPinnedGrid"')<start&&html.indexOf('id="svLibraryPinnedGrid"')>html.indexOf('id="svLibraryAddedGrid"'));
 const {libraryOverviewEntries}=vm.runInNewContext(span('function libraryOverviewEntries(','function showLibraryCategory(')+';({libraryOverviewEntries})');
 const items=libraryOverviewEntries([
  {artist:'A',album:'One',addedAt:2,index:0},
  {artist:'B',album:'One',addedAt:3,index:1},
  {title:'Single',addedAt:4,index:2},
  {artist:'a',album:'one',artwork:'real.jpg',addedAt:5,index:3}
 ],[]);
 assert.deepEqual(Array.from(items,i=>[i.kind,i.title,i.tracks.length]),[['album','One',2],['track','Single',1],['album','One',1]]);
 assert.equal(items[0].cover.artwork,'real.jpg');
});
const tracks=[
 {artKey:'genre',genreTags:['jazz'],artist:'A'},
 {artKey:'excluded',artist:'B'},
 {artKey:'artist',artist:' B '},
 {artKey:'unmatched',artist:'C'}
];
function fixture(library=tracks){
 const root=new Element(),calls=[],page=new Element(),player={
  sharedGenreTaste:()=>[{tag:'jazz',score:2}],discoveryTaste:()=>[{key:'b',seconds:10,weight:1}],
  playCollection:(ids,id)=>{calls.push([Array.from(ids),id]);return true},
  state:()=>({loaded:true}),openQueue:()=>calls.push('queue')
 };
 const ctx={page,document,music:()=>player,canonicalIds:ids=>ids,tasteHidden:new Set(['excluded']),
  personalLists:[],playlistOpen:'',playlistEditing:false,playlistFromLibrary:false,playlistDirectFromLibrary:false,libraryMode:'playlists',
  view:'library',last:'home',queueReturn:null,coverGeneration:0,trackCountLabel:n=>n+' tracks',
  localStorage:{getItem:()=>null,setItem(){}},HIDDEN_SMART_KEY:'hidden',
  setPlaylistDetail:p=>{ctx.detail=p},show:(view)=>{calls.push(view);ctx.view=view;return true},
  renderTracks:()=>ctx.renderPlaylists(root,library),paintCover:()=>true,playlistCredit:()=>null,
  historySwipe:b=>b,addTrackMore:r=>r,paintPlaylistCover(){},markPlaying(){},watchCover(){},
  resetBulk(){},bulkUI:()=>null,showLibraryCategory:mode=>calls.push(mode),
  get:id=>({click:()=>calls.push(id)}),openHomeCardMenu:(b,title,sub,actions)=>{ctx.menu=actions}};
 vm.runInNewContext([
  span('const smartIds=','function voiceRecommendations('),
  span('function playlistButton(','function setPlaylistEditing('),
  span('function directionCard(','const coverPalettes='),
  span('function goBack()',"page.addEventListener('click'"),
  span('function mountQueueHistory()','if(queuePanel){')
 ].join('\n'),ctx);
 ctx.renderTracks();
 return {root,calls,ctx,player,find:cls=>root.querySelector('.'+cls)};
}
test('Твоё направление ranks songs from the existing listening profile, with exclusions and live refresh',()=>{
 const {root,find,calls,ctx,player}=fixture();
 assert.equal(root.children[0],find('sv-direction'));
 assert.equal(find('sv-direction-play').attrs['aria-label'],'Слушать «Твоё направление»');
 find('sv-direction-play').click();
 assert.deepEqual(calls,[[['artist','genre'],undefined],'player']);
 player.discoveryTaste=()=>[];
 ctx.view='library';ctx.renderTracks();
 find('sv-direction-open').click();
 assert.equal(ctx.detail.id,'smart:taste');assert.equal(ctx.detail.name,'Твоё направление');
 assert.deepEqual(Array.from(ctx.detail.ids),['genre']);
 find('sv-music-library-track').click();
 assert.deepEqual(calls[2],[['genre'],'genre']);
 assert.equal(ctx.personalLists.length,0);
});
test('empty profile gives an action instead of playing unrelated songs',()=>{
 for(const library of [[],[tracks[3]]]){
  const {find,calls}=fixture(library);
  assert.equal(find('sv-direction-play'),null);
  find('sv-direction-open').click();
  assert.equal(find('sv-pl-primary'),null);
  find('sv-pl-apple-add').click();
  assert.deepEqual(calls,[library.length?'tracks':'sayviMusicImport']);
 }
});
test('the recommendation can be hidden and restored, and Back returns through Playlists',()=>{
 const {find,ctx,calls}=fixture();
 find('sv-direction-open').click();find('sv-pl-more').click();
 ctx.menu.find(a=>a.key==='hide').run();
 assert.equal(find('sv-direction'),null);
 find('sv-direction-restore').click();find('sv-direction-open').click();
 ctx.goBack();assert.ok(find('sv-direction'));assert.equal(ctx.playlistOpen,'');
 ctx.goBack();assert.deepEqual(calls,['home']);
});
test('history appears once in the track queue and returns to the same queue',()=>{
 const {ctx,calls}=fixture(),footer=new Element(),heading={textContent:'Очередь'},captions=[];
 const current={before:node=>captions.push(node.textContent)};
 ctx.view='player';ctx.page.dataset.sharedPlayerDetail='queue';
 ctx.queuePanel={hidden:false,dataset:{collectionMode:'favorites'},querySelector:selector=>({
  '.sv-queue-footer:not(.sv-queue-picker-footer)':footer,
  '.sv-queue-section-head > strong':heading,'.sv-queue-current-row':current
 })[selector]};
 ctx.mountQueueHistory();assert.equal(footer.children.length,0);
 ctx.queuePanel.dataset.collectionMode='tracks';ctx.mountQueueHistory();ctx.mountQueueHistory();
 assert.equal(heading.textContent,'Далее');assert.deepEqual(captions,['Сейчас играет']);
 assert.equal(footer.children.length,1);footer.children[0].click();
 delete ctx.page.dataset.sharedPlayerDetail;
 ctx.goBack();
 assert.deepEqual(calls,['history','player','queue']);
 assert.equal(ctx.page.dataset.sharedPlayerDetail,'queue');
});

test('personal fallback covers are stable, different from the Sayvi direction and never replace uploaded photos',()=>{
 const ctx={document,validPhoto:photo=>photo||'',coverArtwork:()=> 'original.jpg',coverTheme:()=>['abstract'],playlistArtwork:{abstract:'original.jpg'}};
 vm.runInNewContext(span('function coverHash(','function coverTheme(')+'\n'+span('function paintPlaylistCover(','function playlistCredit('),ctx);
 const el=()=>{const t=new Element();t.classList={add:cls=>{t.className+=' '+cls}};return t};
 const cover=el(),again=el(),direction=el(),surf=el();
 ctx.paintPlaylistCover(cover,{name:'123',id:'a'});ctx.paintPlaylistCover(again,{name:'123',id:'b'});
 assert.ok(['peaks','moon','aurora','forest','city','dunes'].includes(cover.dataset.vinylCover));
 assert.equal(cover.dataset.vinylCover,again.dataset.vinylCover);
 ctx.paintPlaylistCover(direction,{name:'Твоё направление',id:'smart:taste'});assert.match(direction.className,/sv-direction-art/);
 assert.equal(direction.dataset.vinylCover,undefined);
 ctx.paintPlaylistCover(surf,{name:'Море',id:'sea'});assert.equal(surf.dataset.vinylCover,'surf');
 ctx.paintPlaylistCover(cover,{name:'123',id:'a',photo:'data:image/jpeg;base64,QQ=='});
 assert.equal(cover.dataset.vinylCover,undefined);assert.equal(cover.children[0].src,'data:image/jpeg;base64,QQ==');
});

test('the library overview scrolls vertically; horizontal pins preserve all entries and the larger back glyph',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/\[data-music-view=library\]:has\(#svMusicLibrary\.sv-library-overview-active\):not\(\[hidden\],\.sv-music-bulk,\.sv-pl-editor-open,\.sv-pl-detail-open\)\{[^}]*height:100dvh!important;[^}]*overflow-y:auto!important/s);
 assert.match(css,/#svMusicLibrary\.sv-library-overview-active #svLibraryPinnedGrid:not\(\[hidden\]\)\{[^}]*display:flex!important;[^}]*overflow-x:auto!important;overflow-y:hidden!important/s);
 assert.match(css,/\.sv-music-back-mask\{[^}]*width:26px!important;height:26px!important;[^}]*M15\.5 4 7\.5 12l8 8/s);
 assert.match(read('assets/seyveo-2030/music-vinyl.js'),/libraryNotice=visible\('library'\).*sv-library-playlists-active/);
 const grid=new Element();grid.scrollLeft=156;
 const elements={svLibraryPins:new Element(),svLibraryPinnedGrid:grid,svLibraryPinHint:new Element(),svLibraryPinnedHeading:new Element()};
 const entries=[{title:'one'},{title:'two'},{title:'three'},{title:'four'}];
 const context={get:id=>elements[id],pinnedLibraryEntries:()=>entries,pinHintDismissed:false,libraryContextOpen:()=>null,renderLibraryCard:(g,entry)=>g.append(entry)};
 vm.runInNewContext(span('function renderLibraryPins(','function decorateLibrarySleeve('),context);
 context.renderLibraryPins([],1);
 assert.deepEqual(grid.children,entries);
 assert.equal(grid.scrollLeft,156);
});

test('scrolling library categories use a quiet surface and a count instead of a duplicate title',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/#svMusicLibrary:not\(\.sv-library-overview-active,\.sv-library-playlists-active\)\):not\(\.sv-pl-detail-open,\.sv-pl-editor-open\)\{[^}]*--vin-page:var\(--sv-mint,#eaf5f2\)/s);
 assert.match(css,/\.sv-music-library-track\.sv-bulk-row::after\{[^}]*left:86px!important/);
 assert.match(css,/\.sv-music-inner-back>\.sv-music-back-mask\{[^}]*width:26px!important/s);
 assert.match(dock,/title\.firstChild\.textContent=libraryMode==='playlists'\?libraryModes\[libraryMode\]\+' ':''/);
 const ctx={trackCountLabel:n=>n+' треков'};
 vm.runInNewContext(span('function libraryCountLabel(',"document.addEventListener('click'"),ctx);
 assert.equal(ctx.libraryCountLabel('artists',1),'1 исполнитель');
 assert.equal(ctx.libraryCountLabel('albums',3),'3 альбома');
 assert.equal(ctx.libraryCountLabel('genres',12),'12 жанров');
 assert.equal(ctx.libraryCountLabel('artists',21),'21 исполнитель');
 assert.equal(ctx.libraryCountLabel('downloads',12),'12 треков');
});

test('shelves group real artists, albums and genres, keep homonymous albums separate, and downloads contain only saved music',()=>{
 const ctx={pinNorm:v=>String(v||'').trim().toLowerCase(),albumPinKey:t=>JSON.stringify([String(t.artist||'').toLowerCase(),String(t.album||'').toLowerCase()]),compareLibrary:(a,b)=>a.localeCompare(b),trackCountLabel:n=>n+' tracks'};
 vm.runInNewContext(span('function libraryShelfKey(','function showLibraryCategory('),ctx);
 const data=[
  {artKey:'a',title:'A',artist:'Alpha',album:'One',genre:'Rock',addedAt:4,saved:true},
  {artKey:'b',title:'B',artist:'alpha',album:'one',genre:'Rock',addedAt:3},
  {artKey:'c',title:'C',artist:'Beta',album:'One',genre:'Jazz',saved:true},
  {artKey:'d',title:'D',artist:'Beta',album:'',genre:'Jazz'}
 ];
 assert.equal(ctx.libraryShelfEntries('artists',data).length,2);
 const albums=ctx.libraryShelfEntries('albums',data);assert.equal(albums.length,2);
 assert.deepEqual(Array.from(albums,x=>x.tracks.length),[2,1]);
 assert.equal(ctx.libraryShelfEntries('genres',data).length,2);
 assert.deepEqual(Array.from(ctx.libraryShelfEntries('downloads',data),x=>x.cover.artKey),['a','c']);
 assert.equal(ctx.libraryShelfEntries('tracks',data).length,4);
 assert.equal(ctx.libraryShelfKey('albums',data[0]),ctx.libraryShelfKey('albums',data[1]));
 assert.notEqual(ctx.libraryShelfKey('albums',data[0]),ctx.libraryShelfKey('albums',data[2]));
});
test('all nine shelves link to complete lists, group cards open the real filtered records and track cards play the category queue',()=>{
 const index=read('index.html');
 const overview=index.slice(index.indexOf('id="svLibraryOverview"'),index.indexOf('<div class="sv-music-library-actions"',index.indexOf('id="svLibraryOverview"')));
 assert.deepEqual([...overview.matchAll(/data-(?:library-mode|music-view-action)="([^"]+)"/g)].map(m=>m[1]),['added','pinned','favorites','artists','albums','tracks','genres','downloads','playlists']);
 const {libraryOverviewEntries}=vm.runInNewContext(span('function libraryOverviewEntries(','function libraryShelfKey(')+';({libraryOverviewEntries})');
 const items=Array.from({length:75},(_,i)=>({title:'T'+i,index:i}));
 assert.equal(libraryOverviewEntries(items,[]).length,12);
 assert.equal(libraryOverviewEntries(items,[],Infinity).length,75);
 assert.match(dock,/libraryShelfKey\(libraryMode,t\)===libraryFocus\.key/);
 assert.match(dock,/showLibraryCategory\(mode,\{key:item\.key,title:item\.title\}\)/);
 assert.match(dock,/playCollection\?\.\(canonicalIds\(items\.map\(x=>x\.cover\.artKey\)\),item\.cover\.artKey\)/);
 assert.match(dock,/libraryRecentItems\(library,Infinity\)/);
});

test('playback ticks leave shelf positions stable, but real collection changes invalidate the shelf snapshot',()=>{
 const ctx={music:()=>({state:()=>({libraryLoading:false})}),pinHintDismissed:false,libraryPins:[],personalLists:[],hiddenSmart:new Set(),tasteHidden:new Set()};
 vm.runInNewContext(span('function libraryOverviewSignature(','function renderLibraryOverview('),ctx);
 const a={artKey:'a',title:'Song',artist:'Artist',album:'Release',genre:'Rock',addedAt:2,saved:false,index:0};
 assert.equal(ctx.libraryOverviewSignature([a]),ctx.libraryOverviewSignature([{...a,playedAt:10,currentTime:3}]));
 assert.notEqual(ctx.libraryOverviewSignature([a]),ctx.libraryOverviewSignature([{...a,saved:true}]));
 assert.notEqual(ctx.libraryOverviewSignature([a]),ctx.libraryOverviewSignature([{...a,favorite:true}]));
 assert.notEqual(ctx.libraryOverviewSignature([a]),ctx.libraryOverviewSignature([{...a,artwork:'new-image'}]));
 const before=ctx.libraryOverviewSignature([a]);ctx.libraryPins.push({kind:'track',key:'a'});
 assert.notEqual(before,ctx.libraryOverviewSignature([a]));
});

test('favorites shelf reads the same star flag, retains a native list action and includes no merely pinned tracks',()=>{
 const ctx={pinNorm:v=>String(v||'').trim().toLowerCase(),albumPinKey:t=>JSON.stringify([t.artist,t.album]),compareLibrary:(a,b)=>a.localeCompare(b),trackCountLabel:n=>n+' tracks'};
 vm.runInNewContext(span('function libraryShelfKey(','function showLibraryCategory('),ctx);
 const data=[{artKey:'a',title:'Loved',favorite:true,addedAt:2},{artKey:'b',title:'Pinned',favorite:false,pinned:true,addedAt:3},{artKey:'c',title:'Also loved',favorite:true,addedAt:1}];
 assert.deepEqual(Array.from(ctx.libraryShelfEntries('favorites',data),item=>item.cover.artKey),['a','c']);
 assert.equal(ctx.libraryShelfEntries('favorites',[data[1]]).length,0);
 const index=read('index.html');
 assert.match(index,/sv-library-favorites-shelf[\s\S]*?data-music-view-action="favorites"/);
 assert.match(dock,/else if\(key==='favorites'\)get\('sayviMusicFavoritesToggle'\)\?\.click\(\)/);
 assert.match(dock,/mode==='tracks'\|\|mode==='downloads'\|\|mode==='favorites'\)decorateLibrarySleeve/);
});
test('fallback artist illustrations are unique, two regular then one Sayvi, and actual art is never changed',()=>{
 const galleryCtx={window:{}};
 vm.runInNewContext(read('assets/seyveo-2030/music-gallery.js'),galleryCtx);
 const gallery=galleryCtx.window.SEYVEO_MUSIC_GALLERY;
 const ctx={coverHash:()=>0};
 vm.runInNewContext(span('function artistShelfPrints(','function libraryOverviewSignature('),ctx);
 const artists=Array.from({length:13},(_,i)=>({key:'artist'+i,title:'Artist '+i,cover:{artwork:i===3?'original.jpg':null}}));
 const a=ctx.artistShelfPrints(artists,gallery);assert.equal(a.size,12);assert.equal(new Set(a.values()).size,12);assert.ok(!a.has('artist3'));
 assert.deepEqual(Array.from(a.values(),(name)=>gallery.isSayvi(name)),[false,false,true,false,false,true,false,false,true,false,false,true]);
 assert.deepEqual(Array.from(ctx.artistShelfPrints(artists,gallery)),Array.from(a));
});

test('library headings and All actions use restrained light and dark relief without modifying shelf geometry',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 const finish=css.slice(css.indexOf('/* Final library finish:'));
 assert.match(finish, /--library-title-relief:0 -\.65px/);
 assert.match(finish, /html\[data-theme=dark\]/);
 assert.match(finish, /sv-library-shelf-head h3,[\s\S]*?text-shadow:var\(--library-title-relief\)!important/);
 assert.match(finish, /button\.sv-library-all\{\s*text-shadow:var\(--library-action-relief\)!important/);
 assert.match(finish, /forced-colors:active[\s\S]*?--library-title-relief:none/);
 assert.doesNotMatch(finish,/\b(?:height|width|margin|padding|gap|overflow|font-weight|background):/);
 assert.match(read('index.html'),/music-vinyl\.css\?v=20261223-playlist-detail-unified-v1/);
});

test('library single-song previews start their real listening context rather than an empty one-song queue',()=>{
 const ctx={canonicalIds:ids=>[...new Set(ids)],libraryShelfEntries:(mode,lib)=>lib.map(cover=>({cover}))};
 vm.runInNewContext(span('function libraryContextIds(','function libraryContextOpen('),ctx);
 const a={artKey:'a'},b={artKey:'b'},c={artKey:'c'},library=[a,b,c],entries=[{kind:'album',tracks:[a]},{kind:'track',tracks:[b]},{kind:'track',tracks:[c]}];
 assert.deepEqual(Array.from(ctx.libraryContextIds(entries[0],library,'added',entries)),['a','b','c']);
 assert.deepEqual(Array.from(ctx.libraryContextIds(entries[1],library,'pinned',entries)),['a','b','c']);
 assert.deepEqual(Array.from(ctx.libraryContextIds({kind:'album',tracks:[b,c]},library,'added',entries)),['b','c']);
});
test('queue and playlist selection request the same live library sections, not a separate catalogue',()=>{
 assert.match(dock,/shared\.mount\(\{root:el,search,results:list,sections:libraryPickerSections\(library\)/);
 assert.match(dock,/browseLibraryPickerSections:\(\)=>libraryPickerSections\(music\(\)\?\.browseTracks\?\.\(\)\|\|\[\]\)/);
 const source=read('assets/seyveo-music.js');assert.match(source,/sections:dock\.browseLibraryPickerSections\(\),library,selected:queuePicked/);
 assert.match(source,/if\(favoriteView\)playCollection\(entries\.filter\(entry=>entry\.match\)\.map\(entry=>entry\.key\),key,false\)/);
 assert.match(read('index.html'),/music-library-picker\.js\?v=20261223-picker-group-select-v1/);
});

test('playlists shelf is derived from existing playlists, and both library modes share the exact same section order',()=>{
 const ctx={canonicalIds:ids=>[...new Set(ids)],trackCountLabel:n=>n+' tracks',pickerCollections:()=>[{id:'smart:taste',name:'Твоё направление',ids:['a','b']},{id:'smart:favorites',name:'Избранное',ids:['b']},{id:'p',name:'123',ids:['b','missing']},{id:'empty',name:'Empty',ids:[]}]};
 vm.runInNewContext(span('function libraryPlaylistEntries(','function libraryPickerSections('),ctx);
 const entries=ctx.libraryPlaylistEntries([{artKey:'a'},{artKey:'b',artwork:'cover'}]);
 assert.deepEqual(Array.from(entries,x=>x.key),['smart:taste','p','empty']);
 assert.deepEqual(Array.from(entries,x=>x.tracks.length),[2,1,0]);
 assert.equal(entries[0].cover.artKey,'b');assert.equal(entries[1].playlist.id,'p');
 assert.match(dock,/librarySectionOrder=Object.freeze\(\['favorites','artists','albums','tracks','genres','downloads','playlists'\]\)/);
 assert.equal((dock.match(/for\(const mode of librarySectionOrder\)/g)||[]).length,2);
 assert.match(dock,/btn\.dataset\.libraryMode==='playlists'&&libraryMode==='overview'\)openHomeCollections\(\)/);
 assert.match(dock,/b\.addEventListener\('click',\(\)=>openHomeCollections\(item\.playlist\.id\)\)/);
});
test('Back from a playlist opened in the library list goes to that list, while a direct library tile returns to the library',()=>{
 const f=fixture();f.ctx.playlistFromLibrary='overview';f.ctx.playlistDirectFromLibrary=false;f.ctx.playlistOpen='smart:taste';
 f.ctx.goBack();assert.equal(f.ctx.playlistOpen,'');assert.deepEqual(f.calls,[]);
 f.ctx.goBack();assert.deepEqual(f.calls,['overview']);
 f.ctx.playlistOpen='smart:taste';f.ctx.playlistDirectFromLibrary=true;f.ctx.goBack();assert.deepEqual(f.calls,['overview','overview']);
});

test('recently added single-track releases display the same song in overview and queue selection',()=>{
 const ctx=vm.runInNewContext(span('function libraryOverviewEntries(','function libraryShelfKey(')+';({libraryRecentItems})');
 const library=[{title:'Song title',album:'Release title',artist:'Artist',index:0,addedAt:2}];
 const entry=ctx.libraryRecentItems(library)[0];assert.equal(entry.kind,'track');assert.equal(entry.title,'Song title');assert.equal(entry.cover.title,'Song title');
});
