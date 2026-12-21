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
 const jacket=i=>stage.children[i].children.at(-1);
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
  calls,motion,swipe,advance,timers,jacket,current,stage};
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
