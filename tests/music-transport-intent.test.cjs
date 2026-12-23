const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const engine=read('assets/seyveo-music.js');
const native=engine.slice(engine.indexOf('function navigateTrack('),engine.indexOf('shuffleButton?.addEventListener'));
assert.ok(native.includes('function navigateTrack('));
function fixture(opts={}){
 const tracks=['a','b','c'];const called=[];
 const env={tracks,index:1,miniDismissed:false,shuffle:false,shuffleOrder:tracks.slice(),shufflePosition:1,repeat:'off',autoplayNext:false,chapterRows:[],mix:null,audio:{paused:true,ended:false,currentTime:12},pausing:false,radio:false,remote:false,...opts,
 remoteDevice:()=>env.remote,remoteControl:action=>{called.push(['remote',action]);return true},mixEngine:()=>({isPausing:()=>env.pausing}),mixCancel:()=>{env.pausing=false},isRadio:()=>env.radio,isCatalogPreview:()=>false,chapterAt:()=>1,jumpChapter:(at,play=true)=>{called.push(['chapter',at,play]);return true},ensureShuffle:()=>{},resetShuffle:()=>{env.shuffleOrder=[env.tracks[env.index],...env.tracks.filter(f=>f!==env.tracks[env.index])]},continueLocalQueue:()=>{called.push(['continue']);return true},switchTrack:(at,play,fromNavigation=false)=>{called.push(['switch',at,play,fromNavigation]);env.index=((at%env.tracks.length)+env.tracks.length)%env.tracks.length;env.audio.paused=!play;env.audio.ended=false;return true}};
 vm.runInNewContext(native,env);return {env,called};
}
test('manual arrows select silently before Play and play while active',()=>{const f=fixture();f.env.navigateTrack(-1);f.env.navigateTrack(1);f.env.audio.paused=false;f.env.navigateTrack(1);f.env.navigateTrack(-1);assert.deepEqual(f.called,[['switch',0,false,true],['switch',1,false,true],['switch',2,true,true],['switch',1,true,true]])});
test('pause transition stays silent',()=>{const f=fixture({pausing:true,audio:{paused:false,ended:false,currentTime:12}});f.env.navigateTrack(1);f.env.navigateTrack(-1);assert.deepEqual(f.called,[['switch',2,false,true],['switch',1,false,true]])});
test('manual skip during audible Adaptive Mix handoff remains audible except when pausing',()=>{const f=fixture({mix:{phase:'handoff',deck:{paused:false,ended:false}}});f.env.navigateTrack(1);assert.deepEqual(f.called,[['switch',2,true,true]]);const p=fixture({pausing:true,mix:{phase:'handoff',deck:{paused:false,ended:false}}});p.env.navigateTrack(1);assert.deepEqual(p.called,[['switch',2,false,true]])});
test('automatic end and repeat stay audible',()=>{let f=fixture({audio:{paused:true,ended:true,currentTime:12}});f.env.navigateTrack(1,true);assert.deepEqual(f.called,[['switch',2,true,true]]);f=fixture({repeat:'one',audio:{paused:true,ended:true,currentTime:12}});f.env.navigateTrack(1,true);assert.deepEqual(f.called,[['switch',1,true,true]])});
test('shuffle preserves playback state',()=>{const f=fixture({index:2,shuffle:true,shufflePosition:2});f.env.navigateTrack(1);assert.deepEqual(f.called,[['switch',0,false,true]]);f.env.audio.paused=false;f.env.navigateTrack(1);assert.deepEqual(f.called.at(-1),['switch',1,true,true])});
test('chapter arrows preserve state',()=>{const f=fixture({chapterRows:[{start:0},{start:12},{start:20}]});f.env.navigateTrack(-1);f.env.audio.paused=false;f.env.navigateTrack(1);assert.deepEqual(f.called,[['chapter',0,false],['chapter',2,true]])});
test('radio arrows and remote commands preserve paths',()=>{let f=fixture({radio:true});f.env.navigateTrack(1);f.env.audio.paused=false;f.env.navigateTrack(-1);assert.deepEqual(f.called,[['switch',2,false,false],['switch',1,true,false]]);f=fixture({remote:true});f.env.navigateTrack(-1);f.env.navigateTrack(1);assert.deepEqual(f.called,[['remote','previous'],['remote','next']])});
test('all player arrows use shared transport',()=>{const radial=read('assets/seyveo-home-music.js'),karaoke=read('assets/seyveo-2030/music-karaoke.js');assert.match(engine,/previous\.addEventListener\('click',\(\)=>navigateTrack\(-1\)\)/);assert.match(engine,/next\.addEventListener\('click',\(\)=>navigateTrack\(1\)\)/);assert.match(engine,/studioNavigate:direction=>navigateTrack\(direction,false\)/);assert.match(engine,/bind\('previoustrack',\(\)=>navigateTrack\(-1\)\)/);assert.match(engine,/bind\('nexttrack',\(\)=>navigateTrack\(1\)\)/);assert.match(radial,/studioNavigate\?\.\(direction\)/);assert.doesNotMatch(karaoke,/\.play\(\)|studioNavigate/)});
