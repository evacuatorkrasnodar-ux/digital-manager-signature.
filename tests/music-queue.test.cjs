const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const engine=read('assets/seyveo-music.js'),dock=read('assets/seyveo-music-dock.js');
const queue=read('assets/seyveo-2030/music-queue.js');
function section(src,a,b){
 const start=src.indexOf('function '+a+'('),end=src.indexOf('function '+b+'(',start);
 assert.ok(start>=0&&end>start);return src.slice(start,end);
}
// Small DOM adapter. Render the actual playback engine's list, including
// the pre-existing queue actions and history, before applying the page view.
class Node {
 constructor(tag='div'){
  this.tag=tag;this.children=[];this.handlers={};this.attrs={};this.dataset={};this.value='';
  this.className='';this.classList={add:(...args)=>{this.className+=' '+args.join(' ')},remove:cls=>{this.className=this.className.replace(cls,'')},contains:cls=>this.className.split(/\s+/).includes(cls),toggle(cls,force){const has=this.contains(cls),on=force===undefined?!has:!!force;if(on&&!has)this.add(cls);if(!on&&has)this.remove(cls);return on}};
  this.style={setProperty:(name,value)=>{this.style[name]=value}};
 }
 setAttribute(k,v){this.attrs[k]=String(v)}
 getAttribute(k){return this.attrs[k]??null}
 hasAttribute(k){return this.getAttribute(k)!==null}
 append(...nodes){for(const node of nodes)this.insertBefore(node,null)}
 insertBefore(node,ref){node.remove();node.parent=this;this.children.splice(ref?this.children.indexOf(ref):this.children.length,0,node)}
 replaceChildren(...nodes){this.children=[];this.append(...nodes)}
 before(node){this.parent.insertBefore(node,this)}
 after(node){this.parent.insertBefore(node,this.parent.children[this.parent.children.indexOf(this)+1])}
 remove(){if(this.parent){this.parent.children.splice(this.parent.children.indexOf(this),1);this.parent=null}}
 cloneNode(){const copy=new Node(this.tag);copy.id=this.id;return copy}
 removeAttribute(k){delete this.attrs[k]}
 matches(q){
  if(q==='[data-queue-index]')return this.dataset.queueIndex!==undefined;
  if(q.includes('[data-mode-source]'))return !!this.dataset.modeSource;
  if(q.includes(':not('))return this.matches(q.split(':')[0])&&!this.matches(q.split('(')[1].slice(0,-1));
  return q.startsWith('.')?this.className.split(/\s+/).includes(q.slice(1)):q===this.tag;
 }
 querySelectorAll(q){
  if(q.includes(' > ')){const [parent,child]=q.split(' > ');return this.querySelector(parent)?.querySelectorAll(child)||[]}
  return this.children.flatMap(n=>[...(n.matches(q)?[n]:[]),...n.querySelectorAll(q)]);
 }
 querySelector(q){return this.querySelectorAll(q)[0]||null}
 addEventListener(type,fn){(this.handlers[type]??=[]).push(fn)}
 fire(type){for(const fn of this.handlers[type]||[])fn({target:this,stopPropagation(){}})}
 click(){if(!this.disabled){this.fire('click');this.onclick?.()}}
 focus(){this.focused=true}
 showModal(){this.open=true}
 close(){this.open=false}
}
function fixture(){
 const document=new Node(),panel=new Node(),audio=new Node(),page=new Node(),nativeMix=new Node(),callbacks=[],calls=[];nativeMix.hidden=true;
 document.createElement=t=>new Node(t);document.body=new Node();document.documentElement=new Node('html');
 document.getElementById=id=>({sayviMusicCollection:panel,sayviMusicAudio:audio,sayviMusicPage:page,svNowMixing:nativeMix})[id];
 const tracks=['A','B','C'].map((title,i)=>({title,artist:'Artist '+i}));
 const clock={duration:200,position:50,playing:false};
 const player={studioQueue:()=>env.tracks,playbackPosition:()=>clock,studioSeek:v=>calls.push(['seek',v]),state:()=>({playing:clock.playing}),studioToggle:()=>{calls.push('toggle');clock.playing=!clock.playing;document.fire('seyveo:music-state')}};
 const source=id=>Object.assign(new Node('button'),{id,onclick:()=>calls.push(id)});
 const noop=()=>{};
 const env={
  document,window:{SEYVEO_MUSIC:player,SEYVEO_MUSIC_DOCK:{openLibrary:()=>calls.push('library')}},
  MutationObserver:class{
   constructor(fn){this.fn=fn}
   observe(){callbacks.push(this.fn)}
   disconnect(){callbacks.splice(callbacks.indexOf(this.fn),1)}
  },
  collection:panel,queuePanel:panel,collectionMode:'tracks',queueOpen:true,queuePicking:false,
  localTracks:[],tracks,index:0,shuffleButton:source('shuffle'),repeatButton:source('repeat'),
  trackThumbnails:new Map([[tracks[1],'real.jpg']]),libraryAddedAt:new Map([[tracks[0],2],[tracks[1],1]]),collectionCoverPalettes:[['#fff','#000']],
  remoteDevice:()=>null,isCatalogPreview:()=>false,favoriteId:f=>f.title,infoFor:f=>f,queueOrder:()=>env.tracks,
  favoriteButton:null,autoMix:true,autoplayNext:false,isFavorite:()=>false,isRadio:()=>false,
  $:()=>null,queuePicked:new Set(),favorites:new Set(),mixCancel:noop,persistModes:noop,syncResume:noop,
  syncModes:noop,renderChapters:noop,syncQueueToggle:noop,requestAnimationFrame:noop,bindQueueContext:noop,
  renderQueuePicker:()=>calls.push('pick'),queueSelect:file=>calls.push(file.title),hidePanels:()=>{panel.hidden=true},
  bindQueueGesture:(b,handle,file)=>{if(handle)handle.dragFile=file},
  prepareTrackPreview:async()=>null,openTrackContext:file=>calls.push(['more',file.title]),
  switchTrack:(index,play)=>calls.push(['track',index,play]),playCollection:(ids,key,reveal)=>calls.push(['collection',Array.from(ids),key,reveal]),removeFavoriteFromList:id=>calls.push(['forget',id]),
  fileInput:{click:()=>calls.push('reimport')},metadata:null,
  queueFileAction:(file,op)=>calls.push(op),view:'home',last:'home',page,
  show:view=>calls.push(view),toggleAutoplayNext:()=>calls.push('auto')
 };
 vm.runInNewContext([
  section(engine,'collectionFallbackArt','renderMiniCover'),
  section(engine,'queueHeading','openTrackContext'),
  section(engine,'queueMixButton','renderQueuePicker'),
  section(engine,'collectionRender','switchTrack'),
  section(engine,'renderDeviceQueue','paintDevice'),
  dock.slice(dock.indexOf('function mountQueueHistory('),dock.indexOf('if(queuePanel){'))
 ].join('\n'),env);
 vm.runInNewContext(queue,env);
 const draw=()=>{env.collectionRender();env.mountQueueHistory();callbacks.forEach(cb=>cb())};
 draw();
 const find=q=>panel.querySelector(q),dialog=document.body.children[0];
 function menu(label){
  find('.vq-more').click();assert.ok(dialog.open);
  const target=dialog.querySelectorAll('.vq-option').find(b=>b.getAttribute('aria-label')===label);
  assert.ok(target,label);target.click();assert.equal(dialog.open,false);
 }
 return {find,env,draw,panel,audio,clock,calls,menu,dialog,nativeMix,refresh:()=>callbacks.forEach(cb=>cb())};
}
test('local queue retains native art, reorder handles, row selection and back action',()=>{
 const f=fixture();f.refresh();
 assert.equal(f.panel.dataset.vq,'page');
 assert.equal(f.panel.querySelectorAll('.vq-seek').length,1);
 assert.equal(f.find('.sv-direction-now').textContent,'Сейчас играет');
 assert.equal(f.find('.sv-queue-section-head > strong').textContent,'Далее');
 const rows=f.panel.querySelectorAll('[data-queue-index]');
 assert.equal(rows[0].querySelector('.sv-collection-art').dataset.vqPrint,'lake');
 assert.equal(rows[1].querySelector('.sv-collection-art').style.backgroundImage,'url("real.jpg")');
 assert.equal(rows[1].querySelector('.sv-queue-handle').dragFile,f.env.tracks[1]);
 rows[1].click();assert.deepEqual(f.calls,['B']);
 f.find('.sv-music-panel-close').click();f.refresh();assert.equal(f.panel.dataset.vq,undefined);
});
test('queue transport is a separate button, follows playback state and remains unique after rebuilding',()=>{
 const f=fixture(), t=()=>f.find('.vq-transport');
 assert.equal(t().getAttribute('aria-label'),'Воспроизвести');
 assert.equal(f.panel.querySelectorAll('.vq-record').length,1);
 assert.equal(f.find('.sv-queue-current-row').dataset.vqPlaying,'false');
 assert.equal(t().parent.className.includes('sv-queue-current-row'),true);
 t().click();assert.equal(t().getAttribute('aria-label'),'Пауза');
 assert.equal(f.find('.sv-queue-current-row').dataset.vqPlaying,'true');
 t().click();assert.equal(t().getAttribute('aria-label'),'Воспроизвести');
 assert.equal(f.find('.sv-queue-current-row').dataset.vqPlaying,'false');
 assert.deepEqual(f.calls,['toggle','toggle']);
 f.clock.playing=true;f.audio.fire('play');
 assert.equal(t().getAttribute('aria-label'),'Пауза');
 f.draw();f.refresh();assert.equal(f.panel.querySelectorAll('.vq-transport').length,1);
 assert.equal(f.panel.querySelectorAll('.vq-record').length,1);
 assert.equal(f.find('.sv-queue-current-row').dataset.vqPlaying,'true');
 assert.equal(t().getAttribute('aria-label'),'Пауза');
 assert.equal(f.find('.sv-queue-mix').getAttribute('aria-label'),'Adaptive Mix');
 assert.equal(f.find('.sv-collection-list').querySelector('.sv-queue-swipe-delete').textContent,'Убрать');
});
test('seek previews elapsed and remaining, commits once and follows a rebuilt track',()=>{
 const f=fixture(),[elapsed,input,left]=f.find('.vq-seek').children;
 assert.equal(elapsed.textContent,'0:50');assert.equal(left.textContent,'−2:30');
 input.value='750';input.fire('input');f.audio.fire('timeupdate');
 assert.equal(elapsed.textContent,'2:30');assert.equal(left.textContent,'−0:50');assert.deepEqual(f.calls,[]);
 input.fire('change');assert.deepEqual(f.calls,[['seek',.75]]);
 f.env.index=1;f.clock.duration=Infinity;f.draw();f.refresh();
 assert.equal(f.find('.vq-seek').children[1].disabled,true);
 assert.equal(f.panel.querySelectorAll('.vq-more').length,1);
 f.clock.duration=90;f.clock.position=80;f.audio.fire('durationchange');
 assert.equal(f.find('.vq-seek').children[2].textContent,'−0:10');
});
test('mix, clear and overflow commands delegate to the engine and history',()=>{
 const f=fixture();const mix=f.find('.sv-queue-mix');
 mix.click();assert.equal(f.env.autoMix,false);assert.equal(mix.getAttribute('aria-pressed'),'false');
 f.find('.sv-queue-section-action').click();
 const [shuffle,repeat]=f.panel.querySelectorAll('.sv-queue-mode[data-mode-source]');
 shuffle.click();repeat.click();f.find('.sv-queue-autoplay').click();
 for(const label of ['Недавно слушали','Добавить из медиатеки'])f.menu(label);
 assert.deepEqual(f.calls,['clear','shuffle','repeat','auto','history','pick']);
 f.refresh();assert.equal(f.panel.dataset.vq,undefined);
});
test('empty favorites shows the library action without queue controls',()=>{
 const f=fixture();f.env.collectionMode='favorites';f.draw();
 assert.equal(f.panel.dataset.vq,'favorites');assert.equal(f.find('.vq-more'),null);
 assert.equal(f.find('.vq-seek'),null);
 assert.equal(f.find('.vf-search'),null);
 f.find('.sv-music-favorites-note').querySelector('button').click();
 assert.deepEqual(f.calls,['library']);
});
function favorites(){
 const f=fixture();
 f.env.tracks[0].title='Тёплый свет';f.env.tracks[1].artist='Моя группа';
 f.env.collectionMode='favorites';f.env.localTracks=f.env.tracks.slice();
 f.env.favorites=new Set(['Тёплый свет','B','lost|150|1']);f.draw();
 return f;
}
test('favorites keeps thumbnail, playback, more, removal and missing-file actions',()=>{
 const f=favorites(),rows=f.panel.querySelectorAll('.sv-queue-slide');
 assert.equal(rows.length,3);assert.ok(rows[0].querySelector('.sv-track-fallback').dataset.vqPrint);
 assert.equal(rows[1].querySelector('.sv-collection-art').style.backgroundImage,'url("real.jpg")');
 rows[1].querySelector('.sv-music-favorites-row').click();
 rows[0].querySelector('.sv-track-more').click();
 rows[0].querySelector('.sv-queue-swipe-delete').click();
 rows[2].querySelector('.sv-music-favorites-unavailable').click();
 assert.deepEqual(f.calls,[['collection',['Тёплый свет','B'],'B',false],['more','Тёплый свет'],['forget','Тёплый свет'],'reimport']);
});
test('favorite search matches title or artist, survives a rebuild, then resets on Back',()=>{
 const f=favorites();const input=()=>f.find('.vf-filter').querySelector('input');
 const enter=value=>{input().value=value;input().fire('input')};
 const visible=()=>f.panel.querySelectorAll('.sv-queue-slide').filter(r=>!r.hidden).map(r=>r.querySelector('strong').textContent);
 assert.ok(f.find('.vf-filter').hidden);f.find('.vf-search').click();assert.ok(input().focused);
 enter('ТЕПЛЫЙ');assert.deepEqual(visible(),['Тёплый свет']);
 enter('группа моя');assert.deepEqual(visible(),['B']);
 f.env.favorites.delete('Тёплый свет');
 f.draw();f.refresh();assert.equal(input().value,'группа моя');assert.deepEqual(visible(),['B']);
 assert.equal(f.panel.querySelectorAll('.vf-filter').length,1);
 enter('zzzzz');assert.deepEqual(visible(),[]);assert.equal(f.find('.vf-filter').querySelector('span').hidden,false);
 f.find('.sv-music-panel-close').click();f.refresh();f.draw();
 assert.equal(input().value,'');assert.equal(visible().length,2);assert.equal(f.panel.querySelectorAll('.vf-search').length,1);
 f.env.collectionMode='tracks';f.draw();assert.equal(f.find('.vf-filter'),null);assert.ok(f.find('.vq-seek'));
});
test('PC favorites filter only the displayed songs and retain the remote select action',()=>{
 const f=fixture(),device={online:true,library:[
  {favorite:true,id:'01',title:'Прилив',artist:'Сэйви'},
  {favorite:false,id:'02',title:'Другая песня'},
  {favorite:true,id:'03',title:'Дорога',artist:'SEYVEO'}
 ]};
 Object.assign(f.env,{collectionMode:'favorites',remoteDevice:()=>device,remoteControl:(...args)=>f.calls.push(args)});
 f.draw();
 const rows=f.panel.querySelectorAll('.sv-music-track-row');
 assert.equal(rows.length,2);
 f.find('.vf-search').click();
 const input=f.find('.vf-filter').querySelector('input');input.value='seyveo';input.fire('input');
 assert.ok(rows[0].hidden);assert.ok(!rows[1].hidden);
 rows[1].querySelector('.sv-music-library-track').click();
 assert.deepEqual(f.calls,[['select',null,'03']]);
});

test('Adaptive Mix reuses the linked-loop glyph while add-by-link uses a globe plus',()=>{
 const f=fixture(),mix=f.find('.sv-queue-mix'),index=read('index.html');
 assert.match(mix.innerHTML,/m10 13\.5 4-4M8\.5 15/);
 assert.match(mix.innerHTML,/transform="rotate\(-8 12 12\)"/);
 assert.equal(mix.getAttribute('aria-label'),'Adaptive Mix');
 assert.match(index,/<button type="button" id="svPodcastAddLink"><svg[^>]*><circle cx="10\.4" cy="10\.4" r="7\.5"\/>/);
 assert.match(index,/music-queue\.js\?v=20261224-home-picker-fullscreen-v1/);
 assert.match(read('assets/seyveo-2030/music-queue.css'),/\.sv-queue-mix>svg,/);
});

test('queue mode commands use source identity even when mode order changes',()=>{
 const f=fixture(),[shuffle,repeat]=f.panel.querySelectorAll('.sv-queue-mode[data-mode-source]');
 shuffle.parent.insertBefore(repeat,shuffle);
 shuffle.click();repeat.click();
 assert.deepEqual(f.calls,['shuffle','repeat']);
});

test('queue menu exposes only add and history; native song context remains on each song',()=>{
 const f=fixture();f.find('.vq-more').click();
 assert.deepEqual(f.dialog.querySelectorAll('.vq-option').map(b=>b.getAttribute('aria-label')),['Добавить из медиатеки','Недавно слушали']);
 assert.match(engine,/bindQueueContext\(btn,match\.file,slide\)/);
 assert.match(engine,/btn\.addEventListener\('contextmenu',open\)/);
 assert.match(engine,/btn\.addEventListener\('pointerdown',[\s\S]*?timer=setTimeout/);
});
test('queue settings are a compact anchored popover, without a second modal sheet',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/#svQueueOptions\[open\]\{[^}]*width:min\(216px,calc\(100vw - 24px\)\)!important/s);
 assert.match(css,/#svQueueOptions\[open\]\{[^}]*border-radius:24px!important/s);
 assert.match(css,/#svQueueOptions::backdrop\{background:transparent!important/);
 assert.match(css,/animation:vq-popover-in \.18s/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{#svQueueOptions\[open\]/);
 assert.match(queue,/anchor\?\.getBoundingClientRect\?\.\(\)/);
});

test('holding the primary mouse button opens song actions, never selects the queued track on release',()=>{
 const src=section(engine,'bindQueueContext','removeFavoriteFromList');
 const handlers={},docHandlers={},timers=new Map(),calls=[];let serial=0;
 const btn={dataset:{},addEventListener(type,fn){(handlers[type]??=[]).push(fn)}};
 const document={addEventListener(type,fn){(docHandlers[type]??=[]).push(fn)},removeEventListener(type,fn){docHandlers[type]=(docHandlers[type]||[]).filter(f=>f!==fn)}};
 const env={document,openTrackContext:file=>{calls.push(file.title);return true},setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial},clearTimeout:id=>timers.delete(id),btn,file:{title:'queued song'}};
 vm.runInNewContext(src+';bindQueueContext(btn,file);',env);
 const ev=(over={})=>({pointerType:'mouse',button:0,isPrimary:true,pointerId:1,clientX:80,clientY:100,detail:1,target:{closest:()=>false},preventDefault(){this.prevented=true},stopPropagation(){},stopImmediatePropagation(){this.stopped=true},...over});
 const fire=(type,e)=>{for(const fn of handlers[type]||[])fn(e);return e};
 fire('pointerdown',ev());assert.equal([...timers.values()].find(x=>x.ms===520)?.ms,520);
 const hold=[...timers.values()].find(x=>x.ms===520);hold.fn();
 assert.deepEqual(calls,['queued song']);assert.equal(btn.dataset.queueContextHold,'true');
 fire('pointerup',ev());const release=fire('click',ev());assert.ok(release.prevented&&release.stopped);
 const overMenu=ev();[...(docHandlers.click||[])].forEach(fn=>fn(overMenu));assert.ok(overMenu.prevented&&overMenu.stopped);
 fire('pointerdown',ev());fire('pointerup',ev());assert.equal(fire('click',ev()).prevented,undefined);
 fire('pointerdown',ev());fire('pointermove',ev({clientX:100}));assert.equal([...timers.values()].some(t=>t.ms===520),false);
 fire('pointerdown',ev({target:{closest:()=>true}}));assert.equal([...timers.values()].some(t=>t.ms===520),false);
});

test('each local queued song has its own ellipsis outside playback and drag targets',()=>{
 const f=fixture(),dots=f.panel.querySelectorAll('.sv-queue-track-more');
 assert.equal(dots.length,2);
 assert.equal(dots[0].parent.querySelector('.sv-music-track-row').querySelector('.sv-queue-track-more'),null);
 dots[0].click();assert.deepEqual(f.calls,[['more','B']]);
 f.find('.sv-queue-current-more').click();assert.deepEqual(f.calls,[['more','B'],['more','A']]);
 assert.match(engine,/!anchor\.closest\?\.\('#sayviMusicCollection:is\(\[data-vq="page"\],\[data-vqi="inline"\]\)'\)/);
 assert.match(engine,/swipeDelete\.addEventListener\('click',\(\)=>queueFileAction\(match\.file,'remove'\)\)/);
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/\.sv-queue-slide:is\(\.sv-queue-open,\.sv-queue-sliding\)>\.sv-queue-track-more\{display:none!important/);
});

test('track actions offer only meaningful moves in the upcoming queue',()=>{
 const start=engine.indexOf(' const canQueue=',engine.indexOf('function openTrackContext(')),end=engine.indexOf(' if(position>at&&',start);
 assert.ok(start>=0&&end>start);
 const source=engine.slice(start,end);
 const collect=(order,at,file,radio=false)=>{
  const choices=[];
  const add=key=>{choices.push(key);return {classList:{add(){}},querySelector(){return {append(){}}}}};
  vm.runInNewContext(source,{order,at,file,position:order.indexOf(file),tracks:order,index:at,isRadio:()=>radio,add,queueFileAction:()=>true,sayviMessage(){},infoFor:f=>({title:f}),document:{createElement:()=>({})}});
  return choices;
 };
 assert.deepEqual(collect(['a','b'],0,'b'),[]);
 assert.deepEqual(collect(['a','b','c'],0,'b'),['last']);
 assert.deepEqual(collect(['a','b','c'],0,'c'),['next']);
 assert.deepEqual(collect(['a','b','c','d'],0,'c'),['next','last']);
 assert.deepEqual(collect(['a'],0,'x'),['next']);
 assert.deepEqual(collect(['a','b'],0,'x'),['next','last']);
 assert.deepEqual(collect(['a','b'],0,'a'),[]);
 assert.deepEqual(collect(['a','b'],0,'b',true),[]);
 assert.deepEqual(collect(['a','b','c','d'],1,'c'),['last']);
 assert.match(engine,/if\(\(action==='next'&&from===at\+1\)\|\|\(action==='last'&&from===order\.length-1\)\)return true/);
});

test('adding songs opens the dedicated full-page picker and returns to the same queue',()=>{
 const f=fixture(),extra={title:'New song',artist:'New artist'};
 f.env.localTracks=[...f.env.tracks,extra];f.env.trackDescriptions=new Map();f.env.safeName=x=>x.title;
 f.env.queueCollection=(ids,action)=>{const selected=f.env.localTracks.filter(x=>ids.includes(x.title));f.env.tracks.push(...selected);f.env.collectionRender();f.calls.push([action,...ids]);return true};
 vm.runInNewContext(section(engine,'renderQueuePicker','collectionRender'),f.env);
 f.menu('Добавить из медиатеки');f.refresh();
 assert.equal(f.panel.dataset.vq,'picker');
 const picker=f.find('.sv-queue-picker-panel');assert.ok(picker);
 const back=picker.querySelector('.sv-queue-picker-action');
 assert.equal(back.getAttribute('aria-label'),'Назад в очередь');
 const rows=picker.querySelectorAll('.sv-queue-picker-row');
 assert.equal(rows.length,4);assert.equal(rows[0].disabled,true);assert.match(rows[0].getAttribute('aria-label'),/текущий трек/);
 assert.equal(rows[1].disabled,false);assert.equal(rows[1].getAttribute('aria-pressed'),'false');
 const added=rows.find(row=>row.getAttribute('aria-label').startsWith('New song'));
 assert.ok(added&&!added.disabled);added.click();
 assert.equal(added.getAttribute('aria-pressed'),'true');
 const done=picker.querySelectorAll('.sv-queue-picker-action').at(-1);assert.equal(done.disabled,false);
 done.click();f.refresh();assert.equal(f.panel.dataset.vq,'page');
 assert.equal(f.env.tracks.at(-1),extra);assert.equal(f.env.tracks[f.env.index].title,'A');
 f.menu('Добавить из медиатеки');f.refresh();assert.equal(f.panel.dataset.vq,'picker');
 f.find('.sv-queue-picker-panel').querySelector('.sv-queue-picker-action').click();f.refresh();
 assert.equal(f.panel.dataset.vq,'page');assert.equal(f.env.tracks.length,4);
});
test('Add Music uses varied stable gallery art, retains embedded covers and repaints filtered results',()=>{
 const f=fixture(),extra=[{title:'New song',artist:'New artist'},{title:'Another',artist:'New artist'},{title:'Final',artist:'New artist'}];
 f.env.localTracks=[...f.env.tracks,...extra];f.env.trackDescriptions=new Map();f.env.safeName=x=>x.title;
 const prints=['coast','headphones','lake','piano','poppy','aurora'];
 f.env.window.SEYVEO_MUSIC_GALLERY={prints,at:i=>prints[i%prints.length],apply:(art,print)=>{art.dataset.svGallery=print}};
 f.env.window.SEYVEO_MUSIC.recognitionLibrary=()=>f.env.localTracks;
 vm.runInNewContext(section(engine,'renderQueuePicker','collectionRender'),f.env);
 f.menu('Добавить из медиатеки');f.refresh();
 const picker=f.find('.sv-queue-picker-panel'),rows=()=>picker.querySelectorAll('.sv-queue-picker-row');
 const original=rows().map(row=>row.querySelector('.sv-collection-art'));
 assert.equal(original[1].style.backgroundImage,'url("real.jpg")');
 assert.equal(original[1].dataset.svGallery,undefined);
 assert.equal(original[0].dataset.svGallery,'coast');
 assert.deepEqual(original.slice(2).map(art=>art.dataset.svGallery),['lake','piano','poppy','aurora']);
 const search=picker.querySelector('.sv-queue-picker-search');
 search.value='Another';search.fire('input');f.refresh();
 assert.equal(rows().length,1);assert.equal(rows()[0].querySelector('.sv-collection-art').dataset.svGallery,'poppy');
 rows()[0].click();assert.equal(rows()[0].getAttribute('aria-pressed'),'true');
 search.value='';search.fire('input');f.refresh();
 assert.equal(rows()[4].querySelector('.sv-collection-art').dataset.svGallery,'poppy');
 assert.equal(rows()[4].getAttribute('aria-pressed'),'true');
});

test('picker hides old header and scrolls the results in its own full viewport',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(queue,/if\(picker\)\{\s*current=picker;panel.dataset.vq='picker'/);
 assert.match(css,/#sayviMusicCollection\[data-vq=picker\]\[data-collection-mode=tracks\]>.sv-collection-head\{display:none!important\}/);
 assert.match(css,/#sayviMusicCollection\[data-vq=picker\] .sv-queue-picker-results\{[^}]*overflow-y:auto!important/s);
 assert.match(css,/padding:0 0 calc\(var\(--vin-bottom\) \+ 10px\)!important/);
});

test('opening queue from the player uses the native single transport and compact list',()=>{
 const f=fixture();f.env.page.dataset.musicView='player';f.env.page.classList.add('sv-queue-inline');f.draw();f.refresh();
 assert.equal(f.panel.dataset.vqi,'inline');assert.equal(f.panel.dataset.vq,undefined);
 assert.equal(f.find('.sv-music-panel-close').getAttribute('aria-label'),'Назад к плееру');
 assert.ok(f.find('.sv-queue-current-row'));assert.equal(f.find('.vq-transport'),null);assert.equal(f.find('.vq-seek'),null);
 assert.equal(f.find('.vq-record'),null);assert.ok(f.find('.sv-queue-mix'));assert.ok(f.find('.sv-queue-track-more'));
 f.env.page.dataset.musicView='home';f.env.page.classList.remove('sv-queue-inline');f.draw();f.refresh();
 assert.equal(f.panel.dataset.vqi,undefined);assert.equal(f.panel.dataset.vq,'page');
 assert.equal(f.panel.querySelectorAll('.vq-transport').length,1);
});
test('inline queue uses original native seek waveform and clear compact list',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(queue,/wheel.syncWave\(inlineWave,file,clock.duration,'regular'\)/);
 assert.match(css,/#sayviMusicCollection\[data-vqi=inline\]>.sv-collection-list\{[^}]*flex:1 1 0!important/s);
 assert.match(css,/#sayviMusicCollection\[data-vqi=inline\] .sv-queue-track-more\{/);
 assert.match(css,/#sayviMusicSeek\[data-vqi-wave\]::-webkit-slider-runnable-track\{[^}]*--vqi-wave-image/s);
});

test('inline queue replaces the old sheet header and owns its visible palette',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/\.sv-music-head,\.sv-now-ambient,\.sv-now-backdrop,#svMusicRadioToggle,\.sv-radio-air-status\)\{display:none!important\}/);
 assert.match(css,/\.sv-collection-head>h2\{[^}]*clip-path:none!important/s);
 assert.match(css,/\.sv-queue-inline:has\(>#sayviMusicCollection\[data-vqi=inline\]:not\(\[hidden\]\)\)\{[^}]*position:fixed!important/s);
});

test('Signature queue moves the original collection into the artwork host and restores it',()=>{
 const f=fixture(),host=new Node(),api=f.env.window.SEYVEO_QUEUE_EMBED;
 f.env.page.append(f.panel);
 f.env.window.SEYVEO_MUSIC.openQueue=()=>{f.env.queueOpen=true;f.env.collectionRender();return true};
 f.env.window.SEYVEO_MUSIC.closePanels=()=>{f.env.queueOpen=false;f.panel.hidden=true;f.panel.replaceChildren()};
 assert.ok(api.toggle(host));assert.equal(f.panel.parent,host);assert.ok(host.hasAttribute('data-home-queue'));
 assert.equal(f.panel.dataset.vqi,'inline');assert.equal(f.panel.dataset.vq,undefined);
 assert.equal(f.find('.vq-transport'),null);assert.equal(f.find('.vq-seek'),null);
 f.panel.querySelectorAll('[data-queue-index]')[1].click();assert.ok(f.calls.includes('B'));
 assert.ok(api.toggle(host));assert.equal(f.panel.parent,f.env.page);assert.ok(f.panel.hidden);assert.ok(!host.hasAttribute('data-home-queue'));
 assert.ok(api.toggle(host));assert.ok(api.close());assert.equal(f.panel.parent,f.env.page);
});
test('the actual Signature queue button no longer routes to Music details',()=>{
 const home=read('assets/seyveo-home-music.js');
 assert.match(home,/layer\.querySelector\('\[data-mw="queue"\]'\)\.onclick=\(\)=>\{window\.SEYVEO_QUEUE_EMBED\?\.toggle\(cluster\);\}/);
 assert.match(home,/function radialClose\(instant=false\)\{if\(!radial\)return;window\.SEYVEO_QUEUE_EMBED\?\.close\(\)/);
});

test('all queue back arrows have complete explicit SVG coordinates',()=>{
 assert.equal((queue.match(/glyph\('M15\.5 4 L7\.5 12 L15\.5 20'\)/g)||[]).length,4);
 assert.doesNotMatch(queue,/glyph\('m15\.5 4-8 8 8/);
});

test('Signature keeps gallery artwork and compact icons when native rows leave the Music page',()=>{
 const css=read('assets/seyveo-2030/music-queue.css'),gallery=read('assets/seyveo-2030/music-gallery.css');
 assert.match(gallery,/#sayviMusicCollection\[data-vqi=inline\] \.sv-collection-art\.sv-track-fallback\[data-sv-gallery\]/);
 assert.match(css,/#sayviMusicCollection\[data-vqi=inline\] \.sv-collection-action\{display:none!important/);
 assert.match(css,/\.sv-queue-current-star>svg>path\{fill:none!important;stroke:currentColor!important/);
 assert.match(css,/\.sv-queue-current-star\[aria-pressed=true\]>svg>path\{fill:currentColor!important/);
});

test('upcoming song ellipses are discreet until desktop hover or keyboard focus',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 const rules=css.slice(css.indexOf('/* Keep the upcoming queue visually calm.'));
 assert.match(rules,/\.sv-queue-slide>\.sv-queue-track-more\{\s*opacity:0!important;pointer-events:none!important/);
 assert.match(rules,/@media\(hover:hover\) and \(pointer:fine\)\{[\s\S]*:hover>\.sv-queue-track-more\{\s*opacity:1!important/);
 assert.match(rules,/:has\(>:focus-visible\)>\.sv-queue-track-more\{\s*opacity:1!important/);
 assert.doesNotMatch(rules,/sv-queue-current-more/);
});

test('standalone queue displays Mixing only during the actual deck handoff',()=>{
 const f=fixture(),status=()=>f.find('.vq-mixing');
 assert.equal(status().hidden,true);
 f.nativeMix.hidden=false;f.env.document.fire('seyveo:mix-state');assert.equal(status().hidden,false);
 f.draw();f.refresh();assert.equal(status().hidden,false);
 f.nativeMix.hidden=true;f.env.document.fire('seyveo:mix-state');assert.equal(status().hidden,true);
});

test('queue and playlist use the same Signature picker controls while respecting distinct destinations',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(queue,/title\.textContent='Добавить в очередь'/);
 const picker=section(dock,'renderPicker','save');
 assert.match(picker,/title\.textContent='Добавить в плейлист'/);
 for(const cls of ['sv-queue-picker-field','sv-queue-picker-tabs','sv-queue-picker-results','sv-queue-picker-row','sv-queue-picker-mark'])assert.ok(picker.includes(cls),cls);
 assert.match(picker,/\[\['songs','Песни'\],\['artists','Исполнители'\],\['albums','Альбомы'\],\['playlists','Плейлисты'\]\]/);
 assert.match(picker,/draft\.add\(id\)/);assert.match(picker,/draft\.delete\(id\)/);assert.match(dock,/page\.classList\.remove\('sv-pl-picker-open'\)/);
 assert.match(css,/:is\(#sayviMusicCollection\[data-vq=picker\],#sayviMusicPage\.sv-pl-picker-open\) \.sv-queue-picker-field/);
 assert.match(css,/--picker-water:linear-gradient/);
});

test('picker capsule casts a rounded shadow without an intermediate clipping rectangle',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/#sayviMusicCollection\[data-vq=picker\]>\.sv-queue-picker-panel\{[^}]*overflow:visible!important/s);
 assert.match(css,/#sayviMusicPage\.sv-pl-picker-open #svMusicLibrary:not\(\[hidden\]\)\{[^}]*overflow:visible!important/s);
 assert.match(css,/#sayviMusicPage\.sv-pl-picker-open #svMusicLibraryTracks\{[^}]*overflow:visible!important/s);
 assert.match(css,/#sayviMusicPage\.sv-pl-picker-open #svMusicLibraryTracks \.sv-queue-picker-results\{[^}]*overflow-y:auto!important/s);
 assert.match(css,/--picker-capsule-shadow:[^;]*0 4px 8px #503a2622;/);
});

test('heading relief and raised picker marks are shared without changing their geometry',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/--vq-title-relief:0 -\.55px \.25px #ffffffe0/);
 assert.match(css,/sv-queue-picker-head h3,[\s\S]*?\.sv-music-inner-title,\.sv-pl-header-done\)\{\s*text-shadow:none!important/);
 assert.match(css,/background:var\(--picker-ring\)!important;box-shadow:var\(--picker-ring-shadow\)!important/);
});

test('picker artwork has fine edge highlights and a soft cast shadow, not a raised row',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(css,/--picker-art-lift:inset 0 \.7px 1px #ffffff80[^;]*0 3px 6px #123b302c;/);
 assert.match(css,/\.sv-queue-picker-row \.sv-collection-art\{[^}]*box-shadow:var\(--picker-art-lift\)!important/s);
 assert.match(css,/\.sv-picker-group-thumb\{[^}]*box-shadow:var\(--picker-art-lift\)!important/s);
 assert.match(css,/\.sv-queue-picker-results \.sv-queue-picker-row\{[^}]*background:transparent!important;box-shadow:none!important/s);
});

test('native picker shows existing collections and preserves order, with queued songs available to move',()=>{
 const f=fixture(),extra={title:'D',artist:'Artist 3'};
 f.env.localTracks=[...f.env.tracks,extra];f.env.trackDescriptions=new Map();f.env.safeName=x=>x.title;f.env.canonicalTrackId=x=>x;
 f.env.window.SEYVEO_MUSIC_DOCK.browsePickerCollections=()=>[{name:'Твоё направление',ids:['C','B','A']},{name:'Избранное',ids:['D','B']},{name:'123',ids:['B','D']}];
 let saved;f.clock.playing=true;
 f.env.applyQueueOrder=order=>{saved=order.map(t=>t.title);return true};
 vm.runInNewContext(section(engine,'queueCollection','toggleAutoplayNext'),f.env);
 vm.runInNewContext(section(engine,'renderQueuePicker','collectionRender'),f.env);
 f.menu('Добавить из медиатеки');f.refresh();
 const picker=f.find('.sv-queue-picker-panel');
 picker.querySelector('.sv-queue-picker-tabs').children[3].click();f.refresh();
 const groups=picker.querySelectorAll('.sv-queue-picker-group');
 assert.deepEqual(groups.map(g=>g.children[0].textContent),['Твоё направление','Избранное','123']);
 groups[0].click();f.refresh();
 const rows=picker.querySelectorAll('.sv-queue-picker-row');
 assert.deepEqual(rows.map(r=>r.querySelector('strong').textContent),['C','B','A']);
 assert.equal(rows[0].disabled,false);assert.equal(rows[2].disabled,true);
 rows[0].click();rows[1].click();assert.equal(rows[0].getAttribute('aria-pressed'),'true');
 assert.match(rows[0].querySelector('small').textContent,/В конец очереди/);
 picker.querySelectorAll('.sv-queue-picker-action').at(-1).click();
 assert.deepEqual(saved,['A','C','B']);assert.equal(f.env.index,0);assert.equal(f.clock.playing,true);assert.equal(f.clock.position,50);
});
test('shared collection picker exposes live favorites, recommendations and existing playlists',()=>{
 const start=dock.indexOf(' function pickerCollections('),end=dock.indexOf(' // Explicit voice requests',start);
 assert.ok(start>=0&&end>start);
 const context={smartLists:()=>[{id:'smart:taste',name:'Твоё направление',ids:['b','a']},{id:'smart:favorites',name:'Любимые песни',ids:['a']}],hiddenSmart:new Set(),personalLists:[{id:'p',name:'123',ids:['c','b']}],canonicalIds:ids=>ids};
 vm.runInNewContext(dock.slice(start,end),context);
 assert.deepEqual(Array.from(context.pickerCollections([]),p=>p.name),['Твоё направление','Избранное','123']);
 assert.deepEqual(Array.from(context.pickerCollections([])[0].ids),['b','a']);
 context.hiddenSmart.add('smart:taste');assert.deepEqual(Array.from(context.pickerCollections([]),p=>p.name),['Избранное','123']);
 assert.match(dock,/groups=pickerCollections\(library\)\.map/);
});

test('playlist menus send the native queue destination without starting playback',()=>{
 const start=dock.indexOf(' function playlistQueueActions('),end=dock.indexOf(' function openPlaylistCardMenu(',start);
 const calls=[],state={trackId:'a',source:'local-file'};
 const ctx={music:()=>({state:()=>state,queueCollection:(ids,dest)=>{calls.push([Array.from(ids),dest]);return true}}),canonicalId:x=>x,playlistRemote:()=>false,window:{alert:()=>assert.fail('queue failed')}};
 vm.runInNewContext(dock.slice(start,end),ctx);
 const actions=ctx.playlistQueueActions(['a','c','b']);assert.equal(actions[0].disabled,false);
 actions[0].run();actions[1].run();assert.deepEqual(calls,[[['a','c','b'],'next'],[['a','c','b'],'last']]);
 assert.equal(ctx.playlistQueueActions(['a'])[0].disabled,true);state.source='radio';assert.equal(ctx.playlistQueueActions(['b'])[0].disabled,true);
 assert.match(dock,/openPlaylistCardMenu\(more,selected,library,false\)/);
});

test('Signature add-music is portalled out of the artwork host, returns to queue on Back/Done and cleans up on close',()=>{
 const f=fixture(),host=new Node(),home=new Node(),api=f.env.window.SEYVEO_QUEUE_EMBED,body=f.env.document.body,root=f.env.document.documentElement;
 const extra={title:'New song',artist:'New artist'};
 home.inert=false;home.append(host);body.append(home);host.closest=q=>q==='#homePage'?home:null;
 f.env.page.append(f.panel);
 f.env.localTracks=[...f.env.tracks,extra];f.env.trackDescriptions=new Map();f.env.safeName=x=>x.title;
 f.env.queueCollection=(ids,dest)=>{f.calls.push([dest,...ids]);f.env.tracks.push(...f.env.localTracks.filter(x=>ids.includes(x.title)));f.env.collectionRender();return true};
 vm.runInNewContext(section(engine,'renderQueuePicker','collectionRender'),f.env);
 f.env.window.SEYVEO_MUSIC.openQueue=()=>{f.env.queueOpen=true;f.env.collectionRender();return true};
 f.env.window.SEYVEO_MUSIC.closePanels=()=>{f.env.queueOpen=false;f.panel.hidden=true;f.panel.replaceChildren()};
 assert.ok(api.toggle(host));f.refresh();assert.equal(f.panel.parent,host);assert.equal(f.panel.dataset.vqi,'inline');
 const open=()=>{f.find('.sv-queue-footer-action').click();f.refresh();assert.equal(f.panel.parent,body);assert.equal(f.panel.dataset.vq,'picker');assert.equal(f.panel.dataset.vqi,undefined);assert.equal(home.inert,true);assert.equal(root.classList.contains('sv-home-queue-picker'),true)};
 const restored=()=>{assert.equal(f.panel.parent,host);assert.equal(f.panel.dataset.vqi,'inline');assert.equal(home.inert,false);assert.equal(root.classList.contains('sv-home-queue-picker'),false)};
 open();f.find('.sv-queue-picker-action').click();f.refresh();restored();assert.deepEqual(f.calls,[]);
 open();f.find('.sv-queue-picker-panel').querySelectorAll('.sv-queue-picker-row').at(-1).click();f.find('.sv-queue-picker-panel').querySelectorAll('.sv-queue-picker-action').at(-1).click();f.refresh();restored();
 assert.deepEqual(f.calls,[['last','New song']]);assert.equal(f.env.index,0);assert.equal(f.clock.position,50);
 open();assert.ok(api.close());f.refresh();assert.equal(f.panel.parent,f.env.page);assert.equal(f.panel.hidden,true);assert.equal(home.inert,false);assert.equal(root.classList.contains('sv-home-queue-picker'),false);
});
test('embedded picker cannot be clipped by the artwork host or expose another transport underneath',()=>{
 const css=read('assets/seyveo-2030/music-queue.css');
 assert.match(queue,/placeHomePicker\(!!\(home&&picker\)\)/);
 assert.match(queue,/document\.body\.append\(panel\)/);
 assert.match(css,/body>#sayviMusicCollection\[data-vq=picker\]:not\(\[hidden\]\)\{[\s\S]*?position:fixed!important;inset:0!important/);
 assert.match(css,/body>\.s30-nav\{\s*z-index:2001!important/);
 assert.doesNotMatch(css,/#orbCluster\[data-home-queue\]>#sayviMusicCollection\[data-vq=picker\]/);
});
