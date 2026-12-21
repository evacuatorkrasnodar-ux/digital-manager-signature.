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
function setup(){
 const [window,document,root,button,ocean,orbit,full,thumb,page,audio,motion]=Array.from({length:11},()=>new Surface());
 const state={source:'local-file',loaded:1,trackId:'a',playing:true};
 const track={title:'a',canNavigate:true};
 const calls=[],timers=new Map(),location={hash:'#sayvi-music'};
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
 window.matchMedia=()=>motion;
 window.SEYVEO_MUSIC={state:()=>state,ambientTrack:()=>state.loaded?track:null,studioNavigate:d=>calls.push(d)};
 class MutationObserver {
  constructor(callback){this.callback=callback}
  observe(target){target.changed=this.callback}
 }
 vm.runInNewContext(src,{window,document,location,MutationObserver,performance:{now:()=>now},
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
  calls,motion,swipe,advance,timers,jacket,current,stage,slot};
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

test('both screens share all nine prints and keep the original progress indicator',()=>{
 const s=setup();
 const names=new Set();
 for(let i=0;i<9;i++){
  const name=s.front().dataset.print;
  assert.equal(s.hero().dataset.print,name);
  assert.ok(s.ocean.children.includes(s.orbit));
  names.add(name);
  for(let n=0;n<5;n++)s.sync();
  assert.equal(s.timers.size,1);
  s.advance(40000);
 }
 assert.equal(names.size,9);
 assert.equal(s.front().dataset.print,'lake');
});

test('remaining time survives pause, navigation and backgrounding',()=>{
 const s=setup();
 assert.ok(s.button.hasAttribute('data-spinning'));
 s.advance(17000);s.state.playing=false;s.sync();
 assert.ok(!s.button.hasAttribute('data-spinning'));
 s.advance(90000);s.state.playing=true;s.sync();
 s.page.hidden=true;s.page.changed();
 assert.equal(s.timers.size,0);
 s.advance(70000);
 s.root.className='s30-home';s.root.dataset.s30Scene='song';s.root.setAttribute('data-s30-ocean','');s.root.changed();
 s.advance(10000);s.document.hidden=true;s.document.fire('visibilitychange');
 s.advance(90000);s.document.hidden=false;s.document.fire('visibilitychange');
 s.advance(12999);assert.equal(s.hero().dataset.print,'lake');
 s.advance(1);assert.equal(s.hero().dataset.print,'ocean');
 s.root.removeAttribute('data-s30-ocean');s.root.changed();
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
 assert.equal(s.timers.size,1);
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

test('horizontal gestures and keys use the existing transport once, taps still open the player',()=>{
 const s=setup();
 assert.ok(s.swipe(-70).stopped);
 assert.ok(s.swipe(68).cancelled);
 assert.ok(!s.swipe(2).cancelled);
 s.swipe(-42,88);
 s.button.fire('keydown',{key:'ArrowRight'});
 s.button.fire('keydown',{key:'ArrowLeft'});
 s.button.fire('keydown',{key:'ArrowLeft',repeat:true});
 assert.deepEqual(s.calls,[1,-1,1,-1]);
 assert.ok(!s.stage.style.has('--drag'));
});

test('reduced motion stops automatic animation, manual change remains available for a single track',()=>{
 const s=setup();
 s.track.canNavigate=false;s.sync();s.motion.matches=true;s.motion.fire('change');
 assert.equal(s.timers.size,0);assert.ok(!s.button.hasAttribute('data-spinning'));
 s.advance(100000);assert.equal(s.front().dataset.print,'lake');
 s.swipe(-80);assert.equal(s.hero().dataset.print,'ocean');
 s.swipe(80);assert.equal(s.hero().dataset.print,'lake');
 assert.deepEqual(s.calls,[]);
});

// Drive requestAnimationFrame explicitly. The transport emits a synchronous
// music-state event just like switchTrack(), independent of animation time.
function carousel(){
 const s=setup();
 const frames=new Map();
 let seq=0,now=0;
 s.window.requestAnimationFrame=fn=>{frames.set(++seq,fn);return seq};
 s.window.cancelAnimationFrame=id=>frames.delete(id);
 s.frame=ms=>{
  s.advance(ms);now+=ms;
  for(const [id,fn] of [...frames]){frames.delete(id);fn(now)}
 };
 s.player=s.window.SEYVEO_MUSIC;
 s.player.studioNavigate=d=>{
  s.calls.push(d);
  s.state.trackId=String.fromCharCode(s.state.trackId.charCodeAt(0)+d);
  s.sync();return true;
 };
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
 assert.deepEqual(s.calls,[1]);
 s.frame(85);assert.notEqual(s.pose(0),mid);assert.equal(s.slot(0),one);
 s.frame(450);
 assert.equal(s.slot(0),two);assert.equal(s.slot(1),three);
 assert.equal(s.pose(0),start[0]);
 assert.equal(s.front().dataset.print,'ocean');
 s.swipe(90);s.frame(480);
 assert.equal(s.slot(0),one);assert.equal(s.front().dataset.print,'lake');
 assert.deepEqual(s.calls,[1,-1]);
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
 assert.deepEqual(s.calls,[1]);
 s.point('down',190);s.point('move',90);s.point('move',280);s.point('up',280);s.frame(440);
 assert.deepEqual(s.calls,[1,-1]);
});
test('fast repeated swipes reuse five nodes and never advance music on a vertical scroll',()=>{
 const s=carousel();
 for(let i=0;i<8;i++){s.swipe(-76);s.frame(70)}
 s.frame(500);
 assert.equal(s.calls.length,8);
 assert.equal(s.stage.children.length,5);
 assert.equal(s.front().dataset.print,'forest');
 s.swipe(-10,120);s.frame(500);assert.equal(s.calls.length,8);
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
 s.player.sleeveWindow=()=>files.slice(s.state.trackId==='a'?0:1,s.state.trackId==='a'?5:6);
 const reads=[];
 s.player.sleeveCover=async file=>{reads.push(file);return images[file.name]};
 s.sync();await flush();
 const url=i=>s.current(s.jacket(i)).style.get('--sleeve-image');
 assert.equal(url(0),'url("'+images.a+'")');assert.equal(url(1),'url("'+images.b+'")');
 assert.equal(url(2),undefined);
 const next=s.slot(1);s.swipe(-110);await flush();
 assert.equal(url(0),'url("'+images.a+'")');
 s.frame(450);assert.equal(s.slot(0),next);
 assert.equal(url(0),'url("'+images.b+'")');
 assert.equal(s.hero().style.get('--sleeve-image'),url(0));
 assert.equal(url(-1),'url("'+images.a+'")');
 assert.equal(s.timers.size,0);
 assert.equal(reads.filter(f=>f.name==='b').length,1);
});
test('late artwork from a replaced queue is discarded, including on a rejected navigation',async()=>{
 const s=carousel(),old={},fresh={};
 let current=old,resolve;
 s.player.sleeveWindow=()=>[null,current,null,null,null];
 s.player.sleeveCover=file=>file===old?new Promise(r=>resolve=r):Promise.resolve('data:image/jpeg;base64,Qg==');
 s.sync();current=fresh;s.state.trackId='b';s.sync();
 resolve('data:image/jpeg;base64,QQ==');await flush();
 const front=s.slot(0);
 assert.equal(s.front().style.get('--sleeve-image'),'url("data:image/jpeg;base64,Qg==")');
 s.player.studioNavigate=()=>false;
 s.swipe(90);s.frame(450);assert.equal(front,s.slot(0));
 assert.equal(s.front().style.get('--sleeve-image'),'url("data:image/jpeg;base64,Qg==")');
});
const engine=read('assets/seyveo-music.js');
function engineWindow(){
 const ctx={tracks:['a','b','c','d','e'],index:1,shuffle:false,shuffleOrder:['d','b','a','e','c'],shufflePosition:1,
  remoteDevice:()=>null,isRadio:()=>false,chapterRows:[],audio:{currentTime:0},chapterAt:()=>1};
 vm.runInNewContext(engine.slice(engine.indexOf('function makeTrackThumbnail'),engine.indexOf('function prepareTrackPreview')),ctx);
 return ctx;
}
test('real queue window follows reordered music, shuffle, chapters and local-only limits',()=>{
 const e=engineWindow(),names=()=>Array.from(e.sleeveWindow());
 assert.deepEqual(names(),['a','b','c','d','e']);
 e.tracks=['a','b','d','e','c'];assert.deepEqual(names(),['a','b','d','e','c']);
 e.shuffle=true;assert.deepEqual(names(),['d','b','a','e','c']);
 e.chapterRows=[0,1,2];assert.deepEqual(names(),['b','b','b','a','e']);
 e.chapterRows=[];e.index=2;e.shufflePosition=0;
 assert.deepEqual(names(),[null,'d','b','a','e']);
 e.remoteDevice=()=>({});assert.deepEqual(names(),[]);
 e.remoteDevice=()=>null;e.isRadio=()=>true;assert.deepEqual(names(),[]);
});
test('original covers are retained up to 900px, larger ones use a high quality sample and list thumbnails remain 112px',async()=>{
 const e=engineWindow(),sizes=[];
 const value='data:image/png;base64,QQ==';
 let side=640;
 e.FileReader=class{readAsDataURL(){this.result=value;this.onload()}};
 e.Image=class{set src(url){this.naturalHeight=this.naturalWidth=side;this.onload()}};
 e.document={createElement:()=>({getContext:()=>({drawImage(){}}),toDataURL(type,q){sizes.push([this.width,this.height,q]);return 'scaled'}})};
 const artwork={type:'image/png',size:999};
 e.trackDescriptions=new Map([['b',{artwork}]]);
 assert.equal(await e.sleeveCover('b'),value);
 side=1600;assert.equal(await e.sleeveCover('b'),'scaled');
 await e.makeTrackThumbnail(artwork);
 assert.deepEqual(sizes,[[900,900,.96],[112,112,.84]]);
 assert.equal(await e.makeTrackThumbnail({type:'image/svg+xml',size:90},true),null);
 assert.equal(await e.makeTrackThumbnail({type:'image/jpeg',size:1800001},true),null);
});
