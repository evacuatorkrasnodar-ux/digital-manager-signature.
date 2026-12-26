const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const src = read('assets/seyveo-2030/music-sleeves.js');

// Exercise the actual controller with a deterministic playback clock.
class Surface {
 constructor(){
  this.attrs=new Map();this.children=[];this.dataset={};this.events={};
  this.style=new Map();
  this.style.setProperty=this.style.set;
  this.style.removeProperty=this.style.delete;
  this.classList={contains:cls=>(this.className||'').split(' ').includes(cls)};
 }
 addEventListener(type,fn){(this.events[type]??=[]).push(fn)}
 fire(type,details={}){
  const event={preventDefault(){this.cancelled=true},stopImmediatePropagation(){this.stopped=true},...details};
  for(const fn of this.events[type]||[])fn(event);
  return event;
 }
 append(...children){this.children.push(...children)}
 hasAttribute(k){return this.attrs.has(k)}
 setAttribute(k,v){this.attrs.set(k,v)}
 removeAttribute(k){this.attrs.delete(k)}
 toggleAttribute(k,on){if(on)this.setAttribute(k,'');else this.removeAttribute(k)}
}
function setup(useGallery=false){
 const [window,document,root,button,ocean,orbit,full,thumb,page,audio,motion]=Array.from({length:11},()=>new Surface());
 const state={source:'local-file',loaded:1,trackId:'a',playing:true};
 const track={title:'a',canNavigate:true};
 const calls=[],timers=new Map(),location={hash:'#sayvi-music'};
 const files='abcdefghi'.split('').map(name=>({name}));
 let now=0,id=0;
 const advance=ms=>{
  const end=now+ms;
  while(timers.size){
   const [key,t]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
   if(t.at>end)break;
   now=t.at;timers.delete(key);t.callback();
  }
  now=end;
 };
 page.dataset.musicView='home';ocean.append(orbit);
 document.documentElement=root;
 document.querySelector=k=>({'#svVinyl .vin-covers':button,'#orbCluster .s30-ocean':ocean})[k];
 document.getElementById=k=>({sayviMusicPage:page,sayviMusicAudio:audio,sayviMusicArtwork:full,sayviMusicMiniArtwork:thumb})[k];
 document.createElement=()=>new Surface();
 document.dispatchEvent=e=>document.fire(e.type);
 window.matchMedia=()=>motion;
 window.SEYVEO_MUSIC={state:()=>state,ambientTrack:()=>state.loaded?track:null,studioNavigate:d=>calls.push(['navigate',d]),studioQueue:()=>state.loaded?files:[],rhythmFile:()=>files.find(f=>f.name===state.trackId),queueSelect:file=>{calls.push(['play',file.name]);state.trackId=file.name;state.playing=true;document.fire('seyveo:music-state');return true}};
 class MutationObserver {
  constructor(callback){this.callback=callback}
  observe(target){target.changed=this.callback}
 }
 class FileReader{readAsDataURL(blob){this.result=blob.data;this.onload()}}
 class Image{set src(value){this.naturalWidth=this.naturalHeight=640;this.onload()}}
 if(useGallery)vm.runInNewContext(read('assets/seyveo-2030/music-gallery.js'),{window});
 vm.runInNewContext(src,{window,document,location,MutationObserver,FileReader,Image,Event:class{constructor(type){this.type=type}},performance:{now:()=>now},
  setTimeout(callback,ms){timers.set(++id,{callback,at:now+ms});return id},
  clearTimeout(key){timers.delete(key)}
 });
 const stage=button.children[0];
 const current=el=>el.children.find(c=>c.hasAttribute('data-current'));
 // Check the physical position, as the same nodes travel through the stack.
 const slot=i=>stage.children.find(n=>n.classList.contains('vin-'+['previous','front','middle','back','tail'][i+1]));
 const jacket=i=>slot(i).children.at(-1);
 const front=()=>current(jacket(0));
 const hero=()=>current(ocean.children.find(c=>c.className==='vin-landscape'));
 const sync=()=>document.fire('seyveo:music-state');
 const swipe=(dx,dy=0)=>{
  const e={pointerId:1,isPrimary:true,button:0,clientX:100,clientY:100};
  button.fire('pointerdown',e);
  e.clientX+=dx;e.clientY+=dy;
  button.fire('pointermove',e);button.fire('pointerup',e);
  return button.fire('click',{detail:1});
 };
 return {button,full,thumb,front,hero,window,document,location,root,ocean,orbit,page,state,track,sync,
  calls,motion,swipe,advance,timers,jacket,current,stage,slot,selection:()=>window.SEYVEO_MUSIC_SLEEVES.selection(),playSelected:()=>window.SEYVEO_MUSIC_SLEEVES.playSelection()};
}

test('music page loads sleeves once, after the vinyl and ocean controllers',()=>{
 const html=read('index.html');
 for(const ext of ['css','js']){
  const name='assets/seyveo-2030/music-sleeves.'+ext;
  assert.equal(html.split(name).length,2);
  assert.ok(html.indexOf('music-vinyl.'+ext)<html.indexOf(name));
 }
 assert.ok(html.indexOf('seyveo-2030/interface.js')<html.indexOf('music-sleeves.js'));
 const css=read('assets/seyveo-2030/music-sleeves.css');
 for(const m of css.matchAll(/url\("([^"]+)"\)/g)){
  assert.match(m[1],/^[a-z-]+\.webp$/);
  assert.ok(fs.existsSync(path.join(__dirname,'../assets/seyveo-2030',m[1])));
 }
});

test('the original-reference material is reused by every vinyl surface',()=>{
 const css=read('assets/seyveo-2030/music-sleeves.css');
 assert.match(css,/--sv-record-surface:\s*url\("vinyl-reference\.webp"\)/);
 assert.match(css,/#svVinyl \.vin-record,#orbCluster \.vin-landscape \.vin-print\[data-print=small\]::before\{[^}]*background:var\(--sv-record-surface\)/s);
 assert.match(css,/#sayviMusicCollection\[data-vq=page\] \.vq-record\{background:var\(--sv-record-surface\)/);
 assert.match(css,/#svLibraryAddedGrid button\[data-sleeve\]::before\{background:var\(--sv-record-surface\)/);
 const file=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/vinyl-reference.webp'));
 assert.equal(file.toString('ascii',0,4),'RIFF');
 assert.equal(file.toString('ascii',8,12),'WEBP');
 assert.ok(file.length<100000);
});

test('both screens share nine prints across tracks, and never rotate a playing track on a clock',()=>{
 const s=setup();
 const names=new Set();
 for(let i=0;i<9;i++){
  const name=s.front().dataset.print;
  assert.equal(s.hero().dataset.print,name);
  assert.ok(s.ocean.children.includes(s.orbit));
  names.add(name);
  for(let n=0;n<5;n++)s.sync();
  assert.equal(s.timers.size,0);
  s.advance(40000);
  assert.equal(s.front().dataset.print,name);
  assert.equal(s.hero().dataset.print,name);
  s.state.trackId='track-'+i;s.sync();
 }
 assert.equal(names.size,9);
 assert.equal(s.front().dataset.print,'lake');
});

test('one playing sleeve is marked; pause and navigation preserve the same artwork',()=>{
 const s=setup();
 assert.ok(s.button.hasAttribute('data-spinning'));
 assert.ok(s.button.hasAttribute('data-record-playing'));
 const css=read('assets/seyveo-2030/music-sleeves.css');
 assert.match(css,/\[data-record-playing\] \.vin-front \.vin-record\{opacity:1/);
 for(const slot of s.stage.children)assert.ok(!slot.children[0].style.has('opacity'));
 s.advance(17000);s.state.playing=false;s.sync();
 assert.ok(!s.button.hasAttribute('data-spinning'));
 assert.ok(!s.button.hasAttribute('data-record-playing'));
 s.advance(90000);s.state.playing=true;s.sync();
 assert.equal(s.front().dataset.print,'lake');
 s.page.hidden=true;s.page.changed();
 assert.ok(!s.button.hasAttribute('data-record-playing'));
 s.advance(70000);
 s.root.className='s30-home';s.root.dataset.s30Scene='song';s.root.setAttribute('data-s30-ocean','');s.root.changed();
 s.advance(10000);s.document.hidden=true;s.document.fire('visibilitychange');
 s.advance(90000);s.document.hidden=false;s.document.fire('visibilitychange');
 assert.equal(s.hero().dataset.print,'lake');
 s.state.trackId='next';s.sync();
 assert.equal(s.hero().dataset.print,'ocean');
 assert.equal(s.front().dataset.print,'ocean');
 assert.equal(s.timers.size,0);
});

test('approved artwork wins over the small local preview and never rotates',()=>{
 const s=setup(),big='url("data:image/png;base64,QUJD")',small='url("data:image/jpeg;base64,QQ==")';
 s.thumb.className='sv-track-cover';s.thumb.style.backgroundImage=small;s.thumb.changed();
 assert.equal(s.hero().dataset.print,'small');
 s.full.style.backgroundImage=big;s.full.changed();
 assert.equal(s.timers.size,0);s.advance(200000);
 for(const face of [s.front(),s.hero()]){
  assert.equal(face.dataset.print,'album');assert.equal(face.style.get('--sleeve-image'),big);
 }
 assert.ok(s.button.hasAttribute('data-spinning'));
 s.full.hidden=true;s.thumb.hidden=true;s.state.trackId='b';s.sync();
 assert.equal(s.hero().dataset.print,'ocean');
 for(const layer of s.jacket(0).children)assert.ok(!layer.style.has('--sleeve-image'));
 assert.equal(s.timers.size,0);
});

test('radio, disconnected PC and empty library do not reuse a local cover',()=>{
 const s=setup();
 s.full.style.backgroundImage='url("https://example.invalid/art.jpg")';s.full.changed();
 assert.equal(s.hero().dataset.print,'lake');
 s.full.style.backgroundImage='url("data:image/jpeg;base64,QUJD")';s.full.changed();
 s.state.source='radio';s.sync();assert.notEqual(s.front().dataset.print,'album');
 s.state.source='remote-pc';s.state.connectedServices=0;s.sync();
 assert.equal(s.timers.size,0);s.swipe(-60);assert.deepEqual(s.calls,[]);
 s.state.loaded=0;s.sync();
 assert.deepEqual([0,1,2].map(i=>s.current(s.jacket(i)).dataset.print),['coast','peaks','moon']);
 assert.ok(!s.button.hasAttribute('data-spinning'));
});

test('paused horizontal gestures and keys browse without touching transport, taps still open the player',()=>{
 const s=setup();s.state.playing=false;s.sync();
 assert.ok(s.swipe(-70).stopped);
 assert.ok(s.swipe(68).cancelled);
 assert.ok(!s.swipe(2).cancelled);
 s.swipe(-42,88);
 s.button.fire('keydown',{key:'ArrowRight'});
 s.button.fire('keydown',{key:'ArrowLeft'});
 s.button.fire('keydown',{key:'ArrowLeft',repeat:true});
 assert.deepEqual(s.calls,[]);
 assert.equal(s.selection(),null);
 assert.ok(!s.stage.style.has('--drag'));
});

test('the floor reflection follows swipe direction and settles without a timer',()=>{
 const s=setup();
 const event={pointerId:1,isPrimary:true,button:0,clientX:160,clientY:100};
 assert.equal(s.stage.style.get('--vin-light-x'),'0.00%');
 s.button.fire('pointerdown',event);s.button.fire('pointermove',{...event,clientX:105});
 assert.ok(parseFloat(s.stage.style.get('--vin-light-x'))<0);
 assert.ok(parseFloat(s.stage.style.get('--vin-shadow-x'))<0);
 assert.ok(parseFloat(s.stage.style.get('--vin-floor-opacity'))<1);
 s.button.fire('pointercancel',{...event,clientX:105});
 assert.equal(s.stage.style.get('--vin-light-x'),'0.00%');
 assert.equal(s.stage.style.get('--vin-floor-opacity'),'1.000');
 assert.equal(s.timers.size,0);
 s.state.trackId='b';s.sync();s.state.trackId='c';s.sync();
 assert.equal(s.stage.dataset.floorTone,'cool');
 s.motion.matches=true;s.motion.fire('change');
 s.button.fire('pointerdown',event);s.button.fire('pointermove',{...event,clientX:105});
 assert.equal(s.stage.style.get('--vin-light-x'),'0.00%');
 s.button.fire('pointercancel',event);
});

test('reduced motion stops the visible animation and a single loaded track keeps its picture',()=>{
 const s=setup();
 s.track.canNavigate=false;s.window.SEYVEO_MUSIC.studioQueue=()=>[s.window.SEYVEO_MUSIC.rhythmFile()];s.sync();s.motion.matches=true;s.motion.fire('change');
 assert.equal(s.timers.size,0);assert.ok(!s.button.hasAttribute('data-spinning'));
 assert.ok(s.button.hasAttribute('data-record-playing'));
 s.advance(100000);assert.equal(s.front().dataset.print,'lake');
 s.swipe(-80);assert.equal(s.hero().dataset.print,'lake');
 s.swipe(80);assert.equal(s.hero().dataset.print,'lake');
 assert.deepEqual(s.calls,[]);
});

// Drive requestAnimationFrame explicitly. The transport emits a synchronous
// music-state event just like switchTrack(), independent of animation time.
function carousel(useGallery=false){
 const s=setup(useGallery);s.state.playing=false;s.sync();
 const frames=new Map();
 let seq=0,now=0;
 s.window.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq};
 s.window.cancelAnimationFrame=id=>frames.delete(id);
 s.frame=ms=>{
  s.advance(ms);now+=ms;
  for(const [id,fn] of [...frames]){frames.delete(id);fn(now)}
 };
 s.player=s.window.SEYVEO_MUSIC;
 s.player.studioNavigate=d=>{s.calls.push(['navigate',d]);return true};
 s.point=(type,x,y=100)=>s.button.fire('pointer'+type,{pointerId:1,isPrimary:true,button:0,clientX:x,clientY:y});
 s.pose=i=>s.slot(i).style.get('transform');
 return s;
}
test('the actual second sleeve becomes the first, and a reverse drag brings the previous track back',()=>{
 const s=carousel(),one=s.slot(0),two=s.slot(1),three=s.slot(2);
 const start=[s.pose(0),s.pose(1),s.pose(2)];
 s.point('down',260);s.point('move',173);
 assert.deepEqual(s.calls,[]);
 for(let i=0;i<3;i++)assert.notEqual(s.pose(i),start[i]);
 const mid=s.pose(0);
 s.point('up',173);
 assert.equal(s.pose(0),mid);
 assert.deepEqual(s.calls,[]);
 assert.equal(s.selection().title,'b');
 s.frame(85);assert.notEqual(s.pose(0),mid);assert.equal(s.slot(0),one);
 s.frame(450);
 assert.equal(s.slot(0),two);assert.equal(s.slot(1),three);
 assert.equal(s.pose(0),start[0]);
 assert.equal(s.front().dataset.print,'ocean');
 s.swipe(90);s.frame(480);
 assert.equal(s.slot(0),one);assert.equal(s.front().dataset.print,'lake');
 assert.deepEqual(s.calls,[]);
 assert.equal(s.selection(),null);
 assert.equal(s.stage.children.length,5);
});
test('short drag and lost capture return smoothly, fast flick advances exactly once',()=>{
 const s=carousel(),start=s.pose(0);
 s.point('down',210);s.point('move',185);s.point('up',185);
 assert.notEqual(s.pose(0),start);
 assert.ok(s.button.fire('click',{detail:1}).stopped);
 s.frame(440);assert.equal(s.pose(0),start);
 s.point('down',190);s.point('move',80);s.point('cancel',80);s.frame(440);
 assert.deepEqual(s.calls,[]);assert.equal(s.pose(0),start);
 s.point('down',240);s.frame(28);s.point('move',209);s.point('up',209);s.frame(440);
 assert.deepEqual(s.calls,[]);
 assert.equal(s.selection().title,'b');
 s.point('down',190);s.point('move',90);s.point('move',280);s.point('up',280);s.frame(440);
 assert.deepEqual(s.calls,[]);
 assert.equal(s.selection(),null);
});
test('fast repeated swipes reuse five nodes and never advance music on a vertical scroll',()=>{
 const s=carousel();
 for(let i=0;i<8;i++){s.swipe(-76);s.frame(70)}
 s.frame(500);
 assert.equal(s.calls.length,0);
 assert.equal(s.stage.children.length,5);
 assert.equal(s.front().dataset.print,'forest');
 s.swipe(-10,120);s.frame(500);assert.equal(s.calls.length,0);
 for(const i of [-1,0,1,2,3])assert.doesNotMatch(s.pose(i),/undefined|NaN/);
});
test('no music loaded allows previewing the artwork without touching playback',()=>{
 const s=carousel();s.state.loaded=0;s.sync();
 assert.equal(s.front().dataset.print,'coast');
 s.swipe(-120);s.frame(500);assert.equal(s.front().dataset.print,'peaks');
 s.swipe(95);s.frame(500);assert.equal(s.front().dataset.print,'coast');
 assert.deepEqual(s.calls,[]);
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('queue artwork travels with its own sleeve, missing art uses a local scene',async()=>{
 const s=carousel(),files=['z','a','b','c','d','e'].map(name=>({name}));
 const images={a:'data:image/png;base64,QQ==',b:'data:image/jpeg;base64,Qg==',z:'data:image/png;base64,Wg=='};
 s.player.studioQueue=()=>files;
 s.player.rhythmFile=()=>files.find(f=>f.name===s.state.trackId);
 const reads=[];
 s.window.SEYVEO_MUSIC_METADATA={readId3:async file=>{
  reads.push(file);const data=images[file.name];
  return {artwork:data&&{type:data.split(/[:;]/)[1],size:99,data}};
 }};
 s.sync();await flush();
 const url=i=>s.current(s.jacket(i)).style.get('--sleeve-image');
 assert.equal(url(0),'url("'+images.a+'")');assert.equal(url(1),'url("'+images.b+'")');
 assert.equal(url(2),undefined);
 const next=s.slot(1);s.swipe(-110);await flush();
 assert.equal(url(0),'url("'+images.a+'")');
 s.frame(450);assert.equal(s.slot(0),next);
 assert.equal(url(0),'url("'+images.b+'")');
 assert.equal(s.hero().style.get('--sleeve-image'),'url("'+images.a+'")');
 assert.equal(url(-1),'url("'+images.a+'")');
 assert.equal(s.timers.size,0);
 assert.equal(reads.filter(f=>f.name==='b').length,1);
});
test('late artwork from a replaced queue is discarded, including on a rejected navigation',async()=>{
 const s=carousel(),old={},fresh={};
 await flush();
 let current=old,resolve;
 s.player.studioQueue=()=>[current];s.player.rhythmFile=()=>current;
 const picture=data=>({artwork:{data,type:'image/jpeg',size:99}});
 s.window.SEYVEO_MUSIC_METADATA={readId3:file=>file===old?new Promise(r=>resolve=r):Promise.resolve(picture('data:image/jpeg;base64,Qg=='))};
 s.sync();current=fresh;s.state.trackId='b';s.sync();
 resolve(picture('data:image/jpeg;base64,QQ=='));await flush();
 const front=s.slot(0);
 assert.equal(s.front().style.get('--sleeve-image'),'url("data:image/jpeg;base64,Qg==")');
 s.player.studioNavigate=()=>false;
 s.swipe(90);s.frame(450);assert.equal(front,s.slot(0));
 assert.equal(s.front().style.get('--sleeve-image'),'url("data:image/jpeg;base64,Qg==")');
});
test('public Studio queue supplies ordered sleeves, shuffle and compilation chapters without transport changes',()=>{
 const ctx={document:{getElementById:()=>({textContent:ctx.label})}};
 vm.runInNewContext(src.slice(src.indexOf('function sleeveWindow('),src.indexOf('async function sleeveCover(')),ctx);
 const state={source:'local-file',shuffle:false};
 let order=['a','b','c','d','e'],current='b';
 const player={studioQueue:()=>order,rhythmFile:()=>current};
 const names=()=>Array.from(ctx.sleeveWindow(player,state));
 assert.deepEqual(names(),['a','b','c','d','e']);
 order=['a','b','d','e','c'];assert.deepEqual(names(),['a','b','d','e','c']);
 state.shuffle=true;order=['d','b','a','e','c'];assert.deepEqual(names(),['d','b','a','e','c']);
 ctx.label='Сборник · 2 из 3';assert.deepEqual(names(),['b','b','b','a','e']);
 ctx.label='';current='d';assert.deepEqual(names(),[null,'d','b','a','e']);
 state.source='remote-pc';assert.deepEqual(names(),[]);
 state.source='radio';assert.deepEqual(names(),[]);
});
test('original covers are retained up to 900px and larger ones use a high quality sample',async()=>{
 const sizes=[],file={};
 const value='data:image/png;base64,QQ==';
 let side=640,artwork={type:'image/png',size:999};
 const ctx={files:[file],availableCover:f=>f===file,window:{SEYVEO_MUSIC_METADATA:{readId3:async()=>({artwork})}}};
 ctx.FileReader=class{readAsDataURL(){this.result=value;this.onload()}};
 ctx.Image=class{set src(url){this.naturalHeight=this.naturalWidth=side;this.onload()}};
 ctx.document={createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL(type,q){sizes.push([this.width,this.height,q]);return 'scaled'}})};
 vm.runInNewContext(src.slice(src.indexOf('async function sleeveCover('),src.indexOf('const covers=')),ctx);
 assert.equal(await ctx.sleeveCover(file),value);
 side=1600;assert.equal(await ctx.sleeveCover(file),'scaled');
 assert.deepEqual(sizes,[[900,900,.96]]);
 artwork={type:'image/svg+xml',size:90};assert.equal(await ctx.sleeveCover(file),'');
 artwork={type:'image/jpeg',size:1800001};assert.equal(await ctx.sleeveCover(file),'');
});
test('a player without the optional file accessors still shows the existing artwork and supports navigation',()=>{
 const s=carousel();
 delete s.player.rhythmFile;delete s.player.studioQueue;
 s.full.style.backgroundImage='url("data:image/png;base64,QQ==")';s.full.changed();
 assert.equal(s.front().dataset.print,'album');
 s.swipe(-100);s.frame(500);assert.deepEqual(s.calls,[]);
});

test('while paused, browsing is silent; explicit Play starts the selected recording once',()=>{
 const s=carousel(),actual=s.hero().dataset.print;
 s.swipe(-90);s.frame(500);
 assert.equal(s.state.trackId,'a');assert.equal(s.state.playing,false);
 assert.equal(s.selection().title,'b');assert.equal(s.hero().dataset.print,actual);
 assert.ok(!s.button.hasAttribute('data-record-playing'));assert.deepEqual(s.calls,[]);
 assert.equal(s.playSelected(),true);assert.equal(s.state.trackId,'b');assert.equal(s.state.playing,true);
 assert.deepEqual(s.calls,[['play','b']]);assert.equal(s.selection(),null);
 assert.ok(s.button.hasAttribute('data-record-playing'));assert.equal(s.hero().dataset.print,'ocean');
});
test('while playing, a committed swipe immediately plays the next sleeve, including reverse and repeated gestures',()=>{
 const s=carousel();s.state.playing=true;s.sync();
 const second=s.slot(1);s.point('down',260);s.point('move',173);
 assert.deepEqual(s.calls,[]);s.point('up',173);assert.equal(s.state.trackId,'b');assert.equal(s.state.playing,true);
 assert.deepEqual(s.calls,[['play','b']]);s.frame(500);
 assert.equal(s.slot(0),second);assert.equal(s.selection(),null);assert.ok(s.button.hasAttribute('data-record-playing'));
 s.swipe(-90);s.frame(500);assert.equal(s.state.trackId,'c');s.swipe(90);s.frame(500);assert.equal(s.state.trackId,'b');
 assert.deepEqual(s.calls,[['play','b'],['play','c'],['play','b']]);
 // Now pause and preview; the current audio stays paused on b.
 s.state.playing=false;s.sync();s.swipe(-90);s.frame(500);assert.equal(s.state.trackId,'b');assert.equal(s.selection().title,'c');assert.equal(s.calls.length,3);
 assert.equal(s.playSelected(),true);assert.equal(s.state.trackId,'c');assert.equal(s.state.playing,true);assert.equal(s.selection(),null);
});
test('a cancelled or vertical gesture while playing never switches audio',()=>{
 const s=carousel();s.state.playing=true;s.sync();
 s.point('down',200);s.point('move',155);s.point('cancel',155);s.frame(500);
 s.swipe(-10,120);s.frame(500);assert.deepEqual(s.calls,[]);assert.equal(s.state.trackId,'a');assert.equal(s.state.playing,true);
});

test('a removed preview is cleared and leaving the browser does not start music',()=>{
 const s=carousel(),files=s.player.studioQueue();
 s.state.playing=false;s.sync();s.swipe(-85);s.frame(500);
 assert.equal(s.selection().title,'b');
 s.player.studioQueue=()=>files.filter(f=>f.name!=='b');s.sync();
 assert.equal(s.selection(),null);
 s.swipe(-85);s.frame(500);assert.equal(s.selection().title,'c');
 s.page.dataset.musicView='player';s.page.changed();
 assert.equal(s.selection(),null);assert.equal(s.state.trackId,'a');assert.equal(s.state.playing,false);
 assert.deepEqual(s.calls,[]);
});

test('the 54-cover gallery has a strict two ordinary, one Sayvi sequence including the wrap',()=>{
 const window={};vm.runInNewContext(read('assets/seyveo-2030/music-gallery.js'),{window});
 const {prints,at,isSayvi}=window.SEYVEO_MUSIC_GALLERY;
 assert.equal(prints.length,54);assert.equal(new Set(prints).size,54);
 for(let i=0;i<prints.length*2;i++)assert.equal(isSayvi(at(i)),i%3===2);
 assert.equal(at(-1),prints.at(-1));assert.equal(at(54),prints[0]);
 const css=read('assets/seyveo-2030/music-gallery.css');
 for(const name of prints)assert.ok(css.includes('[data-sv-gallery="'+name+'"]'));
 for(let i=1;i<=5;i++){
  const file=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/music-gallery-'+i+'.webp'));
  assert.equal(file.toString('ascii',8,12),'WEBP');assert.ok(file.length>100000&&file.length<1500000);
 }
});
test('new gallery aligns the queue, selected sleeves and actual Ocean art without starting playback',()=>{
 const s=carousel(true),gallery=s.window.SEYVEO_MUSIC_GALLERY;
 const order=s.player.studioQueue(),artFor=s.window.SEYVEO_MUSIC_SLEEVES.artFor;
 assert.deepEqual(order.slice(0,6).map(artFor),Array.from(gallery.prints.slice(0,6)));
 assert.equal(s.front().dataset.svGallery,'coast');
 assert.equal(s.hero().dataset.svGallery,'coast');
 s.state.playing=false;s.sync();
 s.swipe(-85);s.frame(500);assert.equal(s.front().dataset.svGallery,'headphones');
 s.swipe(-85);s.frame(500);assert.equal(s.front().dataset.svGallery,'lake');
 assert.equal(s.hero().dataset.svGallery,'coast');assert.deepEqual(s.calls,[]);
 s.playSelected();assert.equal(s.hero().dataset.svGallery,'lake');assert.equal(artFor(order[2]),'lake');
 assert.equal(artFor(order[3]),'piano');
 s.full.style.backgroundImage='url("data:image/png;base64,QQ==")';s.full.changed();
 assert.equal(s.front().dataset.svGallery,undefined);assert.equal(s.front().dataset.print,'album');
});

test('sleeves have no redundant upper caption; browsing still exposes correct track metadata without changing playback',()=>{
 const s=carousel(),files=s.player.studioQueue();
 const clear=()=>{assert.equal(s.stage.children.flatMap(n=>n.children).some(c=>c.className==='vin-sleeve-caption'),false);assert.ok(!s.button.hasAttribute('data-caption'))};
 s.track.title='Actual title';s.track.artist='Actual artist';
 s.player.recognitionLibrary=()=>files.map(f=>({file:f,title:'Title '+f.name,artist:'Artist '+f.name}));
 s.sync();clear();assert.equal(s.selection(),null);
 s.swipe(-85);s.frame(500);clear();assert.equal(s.selection().title,'Title b');assert.equal(s.selection().artist,'Artist b');
 assert.equal(s.state.trackId,'a');assert.equal(s.state.playing,false);assert.deepEqual(s.calls,[]);
 s.swipe(-85);s.frame(500);clear();assert.equal(s.selection().title,'Title c');assert.equal(s.selection().artist,'Artist c');
 s.swipe(85);s.frame(500);assert.equal(s.selection().title,'Title b');
 s.swipe(85);s.frame(500);assert.equal(s.selection(),null);
 s.state.loaded=0;s.sync();clear();
});

test('the artwork uses its original full canvas without a caption reservation',()=>{
 const css=read('assets/seyveo-2030/music-sleeves.css');
 assert.doesNotMatch(css,/vin-sleeve-caption|data-caption|vin-caption-artist/);
 assert.match(css,/\.vin-crate\{[^}]*top:50%/s);
 assert.match(read('assets/seyveo-2030/music-headers.css'),/vin-covers\[data-turntable\]\{min-height:106px!important\}/);
});

test('silent browsing, explicit Play and shared next arrow agree on the selected track',()=>{
 const s=carousel(),files=s.player.studioQueue(),fromEngine=read('assets/seyveo-music.js');
 const native=fromEngine.slice(fromEngine.indexOf('function navigateTrack('),fromEngine.indexOf('shuffleButton?.addEventListener'));
 const ctx={remoteDevice:()=>false,mixEngine:()=>null,mixCancel:()=>{},tracks:files,index:0,audio:{paused:true,ended:false},miniDismissed:false,isRadio:()=>false,isCatalogPreview:()=>false,chapterRows:[],mix:null,repeat:'off',shuffle:false,switchTrack:(at,play)=>{s.state.trackId=files[at].name;s.state.playing=play;ctx.audio.paused=!play;ctx.index=at;s.calls.push(['switch',files[at].name,play]);s.sync();return true}};
 vm.runInNewContext(native,ctx);
 s.state.playing=false;s.sync();s.swipe(-90);s.frame(500);
 assert.equal(s.selection().title,'b');assert.equal(s.state.trackId,'a');assert.deepEqual(s.calls,[]);
 assert.equal(s.playSelected(),true);assert.equal(s.state.trackId,'b');
 ctx.index=files.findIndex(f=>f.name===s.state.trackId);ctx.audio.paused=!s.state.playing;
 s.player.studioNavigate=d=>ctx.navigateTrack(d);
 s.player.studioNavigate(1);assert.equal(s.state.trackId,'c');assert.equal(s.state.playing,true);
 ctx.audio.paused=true;s.state.playing=false;s.sync();s.player.studioNavigate(-1);
 assert.equal(s.state.trackId,'b');assert.equal(s.state.playing,false);
 assert.deepEqual(s.calls,[['play','b'],['switch','c',true],['switch','b',false]]);
});

test('a Pause transition stays silent even while the old deck fades, an audible handoff still switches',()=>{
 const s=carousel();s.state.playing=true;s.sync();s.window.SEYVEO_ADAPTIVE_SOUND={isPausing:()=>true};
 s.swipe(-90);s.frame(500);assert.deepEqual(s.calls,[]);assert.equal(s.selection().title,'b');
 s.state.playing=false;s.sync();assert.equal(s.selection().title,'b');
 const h=carousel();h.state.playing=false;h.sync();h.player.diagnostics=()=>({mixPhase:'handoff',activeDecks:1});
 h.swipe(-90);h.frame(500);assert.deepEqual(h.calls,[['play','b']]);assert.equal(h.state.trackId,'b');
});

test('the dark Signature scene alternates only two original pictures independently of the library',()=>{
 const s=setup(true);
 const sequence=['a','b','c','d','e','f','g','h','i','a'];
 for(let i=0;i<sequence.length;i++){
  s.state.trackId=sequence[i];s.sync();
  const expected=i%2?'lake':'ocean';
  assert.equal(s.hero().dataset.darkPrint,expected);
  assert.equal(s.front().dataset.darkPrint,undefined);
  assert.equal(s.hero().dataset.svGallery,s.front().dataset.svGallery);
  // Neither repeated state events nor pause nor an elapsed clock changes it.
  s.state.playing=false;s.sync();s.advance(60000);s.sync();
  assert.equal(s.hero().dataset.darkPrint,expected);
 }
 s.full.style.backgroundImage='url("data:image/png;base64,QUJD")';s.full.changed();
 assert.equal(s.hero().dataset.darkPrint,'lake');
 assert.equal(s.front().dataset.print,'album');
 assert.equal(s.hero().style.get('--sleeve-image'),s.front().style.get('--sleeve-image'));
 s.state.loaded=0;s.sync();
 assert.equal(s.hero().dataset.darkPrint,'ocean');
 const css=read('assets/seyveo-2030/music-sleeves.css');
 assert.match(css,/\.vin-print\[data-dark-print=ocean\]\{[^}]*url\("player-ocean\.webp"\)/s);
 assert.match(css,/\.vin-print\[data-dark-print=lake\]\{[^}]*url\("sound\.webp"\)/s);
 assert.match(css,/\.vin-print\[data-dark-print\]::after\{content:none!important;display:none!important\}/);
});
