const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const code=read('assets/seyveo-2030/music-vinyl.js');
const engine=read('assets/seyveo-music.js');
const library=read('assets/seyveo-music-dock.js');
const index=read('index.html');
function extract(src,start,end){
 const a=src.indexOf(start), b=src.indexOf(end,a+1);
 assert.ok(a>=0&&b>a,start);return src.slice(a,b);
}
// The view binds to the same exposed transport as Sound Lab. Exercise its
// registered events with an in-memory page. No browser, accounts or network.
function fixture(){
 const calls=[],ids={},timers=new Set();
 class Element{
  constructor(){
   this.dataset={};this.handlers={};this.children=[];this.parts={};this.classList={add(){}};
   this.style={setProperty:(name,val)=>{this.style[name]=val}};
   this.attrs={};this.textContent='';this.hidden=false;
  }
  set id(v){ids[v]=this;this.name=v}
  set innerHTML(html){
   this.markup=html;
   if(this.name==='svVinyl'){
    const signal=this.querySelector('.vin-signal');signal.children=[new Element(),new Element()];
   }
  }
  querySelector(q){return this.parts[q]??=new Element()}
  querySelectorAll(){return []}
  append(...els){this.children.push(...els)}
  prepend(el){this.children.unshift(el)}
  before(el){this.sibling=el}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]}
  hasAttribute(k){return Object.hasOwn(this.attrs,k)}
  toggleAttribute(k,v){if(v)this.attrs[k]='';else delete this.attrs[k]}
  addEventListener(type,listener){(this.handlers[type]??=[]).push(listener)}
  fire(type,more={}){for(const listener of this.handlers[type]||[])listener({target:this,...more})}
  insertAdjacentHTML(where,text){this.markup+=text}
  showModal(){this.open=true}
  close(){this.open=false}
  click(){calls.push(this.name)}
 }
 const document=new Element();
 document.documentElement=new Element();document.body=new Element();
 for(const [,name] of index.matchAll(/\sid="([\w-]+)"/g))new Element().id=name;
 document.createElement=document.createElementNS=()=>new Element();
 document.getElementById=k=>ids[k];
 const page=ids.sayviMusicPage;page.dataset.musicView='home';
 const state={loaded:1,libraryCount:3,trackId:'id',playing:false,source:'local-file'};
 const track={title:'<b>Self Aware</b>',artist:'Temper City',favorite:false};
 const clock={duration:180,position:30};
 const log=k=>()=>calls.push(k);
 const stations=[{name:'One',id:'1'},{name:'Радио 107',id:'krd107'}];
 const window={
  SEYVEO_MUSIC:{
   state:()=>state,ambientTrack:()=>state.loaded?track:null,playbackPosition:()=>clock,
   studioSeek:v=>calls.push(['seek',v]),studioToggle:log('toggle'),openQueue:log('queue'),
   toggleCurrentFavorite(){track.favorite=!track.favorite},minimize:log('back')
  },
  SEYVEO_MUSIC_DOCK:{show:k=>calls.push(k),openPlaylists:log('lists'),openLibrary:log('library'),openPlayer:log('player')},
  SEYVEO_RADIO:{catalogue:()=>stations,currentStation:()=>null,play:id=>calls.push(id)},
  SEYVEO_STUDIO_VOICE_DRAFT:{open:log('studio')},
  SEYVEO_CONVERSATION_TOGGLE_VOICE:log('voice'),SEYVEO_GLOBAL_SEARCH:{open:log('search')},SEYVEO_AUDIO_OUTPUT:{open:()=>{calls.push('connect');return true}}
 };
 const env={window,document,location:{hash:'#sayvi-music'},MutationObserver:class{observe(){}},
  setInterval:fn=>{timers.add(fn);return fn},clearInterval:id=>timers.delete(id),setTimeout,clearTimeout};
 vm.runInNewContext(code,env);
 const vinyl=ids.svVinyl;
 function click(action,inside=vinyl){
  assert.ok(inside.markup.includes('data-vkey="'+action+'"'),action);
  const target=inside.querySelector('[data-vkey="'+action+'"]');
  target.dataset.vkey=action;target.closest=()=>target;
  inside.fire('click',{target});
 }
 return {ids,document,calls,click,vinyl,clock,track,state,timers,page,window,seek:vinyl.querySelector('input'),
  update:()=>document.fire('seyveo:music-state')};
}
test('one tap between track and favorite opens the same queue without changing playback',()=>{
 const f=fixture(),queue=f.vinyl.querySelector('[data-vkey="queue"]');
 const row=extract(f.vinyl.markup,'<div class="vin-track">','</div>');
 assert.deepEqual([...row.matchAll(/data-vkey="(\w+)"/g)].map(m=>m[1]),['player','queue','star']);
 assert.match(row,/aria-label="Очередь воспроизведения"/);
 assert.equal(queue.attrs['aria-controls'],'sayviMusicCollection');
 f.click('queue');assert.deepEqual(f.calls,['queue']);
 assert.equal(f.track.favorite,false);
 f.state.playing=true;f.update();f.click('queue');f.click('star');
 assert.deepEqual(f.calls,['queue','queue']);assert.equal(f.track.favorite,true);
 f.state.loaded=0;f.update();f.click('queue');assert.equal(f.calls.at(-1),'library');
 f.state.libraryLoading=true;f.update();f.click('queue');assert.equal(f.calls.length,3);
 f.state.loaded=1;f.state.libraryLoading=false;f.state.source='remote-pc';f.state.connectedServices=false;
 f.update();f.click('queue');assert.equal(f.calls.length,3);
 f.state.connectedServices=true;f.update();f.click('queue');assert.equal(f.calls.at(-1),'queue');
});
test('real metadata is text; opening the album never starts or restarts music',()=>{
 const f=fixture();
 assert.equal(f.vinyl.querySelector('strong').textContent,f.track.title);
 assert.equal(f.vinyl.querySelector('small').textContent,'Temper City');
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'0:30');
 f.click('player');f.click('toggle');f.click('star');
 assert.deepEqual(f.calls,['player','toggle']);
 assert.equal(f.vinyl.querySelector('[data-vkey="star"]').attrs['aria-pressed'],'true');
 assert.doesNotMatch(code,/new Audio|createObjectURL|\.currentTime\s*=|\.play\(\)|\bfetch\(/);
});
test('scrubbing previews only, commits once on release, resets on cancel',()=>{
 const f=fixture(),seek=f.seek;
 assert.equal(seek.value,'167');
 seek.value='500';seek.fire('input');
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'1:30');
 f.ids.sayviMusicAudio.fire('timeupdate');
 assert.equal(seek.value,'500');assert.deepEqual(f.calls,[]);
 seek.fire('change');assert.deepEqual(f.calls,[['seek',.5]]);
 seek.value='0';seek.fire('input');
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'0:00');
 seek.fire('pointercancel');assert.equal(seek.value,'167');
});
test('radio and infinite durations block seeking, radio has station controls',()=>{
 const f=fixture();f.clock.duration=Infinity;f.update();
 assert.equal(f.seek.disabled,true);
 f.clock.duration=230;f.state.source='radio';f.update();
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'Эфир');
 f.seek.fire('change');f.click('star');assert.deepEqual(f.calls,[]);
 f.page.dataset.musicView='radio';f.update();
 const radio=f.ids.svVinylRadio;assert.equal(f.ids.svMusicRadioStations.sibling,radio);
 assert.equal(radio.querySelector('strong').textContent,'Радио 107');
 for(const k of ['air','next','prev','archive'])f.click(k,radio);
 assert.deepEqual(f.calls,['krd107','1','1','radio-archive']);
});
test('Connect follows remote time only while visible, offline actions are disabled',()=>{
 const f=fixture();f.state.source='remote-pc';f.state.connectedServices=1;f.update();f.update();
 assert.equal(f.timers.size,1);
 f.seek.value='800';f.seek.fire('change');
 assert.deepEqual(f.calls,[['seek',.8]]);
 f.document.hidden=true;f.document.fire('visibilitychange');assert.equal(f.timers.size,0);
 f.document.hidden=false;f.state.connectedServices=0;f.update();
 f.click('star');f.click('toggle');f.seek.fire('change');
 assert.equal(f.seek.disabled,true);assert.equal(f.timers.size,0);assert.equal(f.calls.length,1);
});
test('add, podcasts, playlists, navigation, studio, voice and search use application actions',()=>{
 const f=fixture();
 f.click('add');assert.ok(f.ids.svVinylSections.open);
 assert.match(f.ids.svVinylSections.markup,/Загрузить с устройства/);assert.match(f.ids.svVinylSections.markup,/Источники музыки/);
 assert.deepEqual(f.calls,[]);
 f.click('import',f.ids.svVinylSections);
 f.ids.svVinylLibraryAdd.fire('click');assert.ok(f.ids.svVinylSections.open);
 f.click('sources',f.ids.svVinylSections);
 for(const k of ['lists','library','podcasts','studio','radio','new','back'])f.click(k);
 f.click('sections',f.ids.svVinylNav);assert.ok(f.ids.svVinylSections.open);
 assert.deepEqual([...f.ids.svVinylSections.markup.matchAll(/data-vkey="(\w+)"/g)].map(m=>m[1]),['dismiss','history','moods','replay','recognize','connect']);
 assert.doesNotMatch(f.ids.svVinylSections.markup,/d="undefined"/);
 assert.doesNotMatch(f.ids.svVinylSections.markup,/data-vkey="podcasts"/);f.click('dismiss',f.ids.svVinylSections);assert.ok(!f.ids.svVinylSections.open);
 for(const key of ['history','moods','replay','recognize','connect']){f.click('sections',f.ids.svVinylNav);f.click(key,f.ids.svVinylSections);assert.ok(!f.ids.svVinylSections.open);}
 f.click('sayvi',f.ids.svVinylNav);f.click('search',f.ids.svVinylNav);
 assert.deepEqual(f.calls,['sayviMusicImport','sayviMusicSourcesToggle','lists','library','podcasts','studio','radio','new','back','history','moods','replay','svMusicRecognizeHome','connect','voice','search']);
 assert.match(library,/openPlaylists:\(\)=>active&&openHomeCollections\(\)/);
 assert.match(index,/SEYVEO_STUDIO_VOICE_DRAFT=Object\.freeze\(\{\s+open:/);
 assert.match(engine,/studioToggle:play/);
});
test('library reuses the established upright-record sign and queue differs from playlists',()=>{
 const f=fixture(),oldLibrary='M5 5v14M9 5v14M13 5v14M16.5 5.5l4 13';
 const libraryRow=f.vinyl.markup.match(/data-vkey="library"[\s\S]*?<\/button>/)[0];
 const queueRow=f.vinyl.markup.match(/data-vkey="queue"[\s\S]*?<\/button>/)[0];
 const listRow=f.vinyl.markup.match(/data-vkey="lists"[\s\S]*?<\/button>/)[0];
 assert.ok(libraryRow.includes(oldLibrary));
 assert.ok(index.includes(oldLibrary)&&library.includes(oldLibrary));
 assert.notEqual(queueRow.match(/<path d="([^"]+)"/)[1],listRow.match(/<path d="([^"]+)"/)[1]);
 assert.ok(index.includes(queueRow.match(/<path d="([^"]+)"/)[1]));
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/#svVinyl \.vin-panel \.vin-row::after\{content:none!important/);
 assert.match(css,/stroke:url\("#sv-dock-glass-ink"\)/);
});

test('Music home is a stationary canvas with non-scrolling status feedback',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/\.sv-vinyl-ready\[data-music-view=home\]:not\(\[hidden\]\)\{[^}]*overflow:hidden!important/s);
 assert.match(css,/#svMusicHome:not\(\[hidden\]\)\{[^}]*height:100%!important;max-height:100%!important;overflow:hidden!important;overflow:clip!important/s);
 assert.match(css,/#sayviMusicStatus:not\(\[hidden\]\)\{[^}]*position:absolute!important/s);
 assert.match(css,/#sayviMusicStatus\[data-vin-notice\]/);
 assert.match(code,/noticeTimer=setTimeout\(clearNotice,4500\)/);
 assert.match(css,/#svVinylNav\{[^}]*background:transparent!important;box-shadow:none!important;border:0!important;[^}]*backdrop-filter:none!important/s);
 assert.match(css,/#svVinyl \.vin-strip > button\[data-vkey=toggle\],\s*#svMusicLibraryTracks \.sv-direction-play\{/);
 assert.match(css,/#svVinyl \.vin-track strong\{[^}]*color:#111111!important;[^}]*text-shadow:/s);
});

test('music-only dock uses the note with three dots, not the My World grid',()=>{
 const f=fixture(),nav=f.ids.svVinylNav;
 const icon=nav.markup.match(/data-vkey="sections"[\s\S]*?<path d="([^"]+)"/)[1];
 assert.match(icon,/M9\.3 17\.1V4\.5/);
 assert.equal((icon.match(/a\.62\.62 0 1 0 1\.24 0/g)||[]).length,3);
 assert.equal((code.match(/key\('sections','Дополнительные разделы музыки','musicMore'\)/g)||[]).length,2);
 f.click('sections',nav);assert.ok(f.ids.svVinylSections.open);
 assert.ok(index.includes('id="navPicture"'));
});

test('compact player uses the Family input material on the established silhouette, with live controls',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.doesNotMatch(css,/\.vin-strip::after\s*\{/);
 assert.match(css,/\.vin-strip::before\{[\s\S]*?inset:\.3px -\.3px 1px 6\.7px/);
 assert.match(css,/border:1px solid #fff9;border-radius:22px \/ 26\.5px/);
 assert.match(css,/background:var\(--pearl-face,linear-gradient\(167deg,#fffdfaeb,#f5f2ef\)\)/);
 assert.match(css,/box-shadow:var\(--pearl-shadow,inset 0 1px 2px #fff,0 1px 2px #30261412,0 5px 13px #3a241018\)/);
 assert.match(read('assets/seyveo-2030/porcelain.css'),/#svfChatForm\{[^}]*background:var\(--pearl-face\)!important[^}]*box-shadow:var\(--pearl-shadow\)!important/);
 assert.match(css,/\.vin-strip::before\{[\s\S]*?filter:none;/);
 assert.match(css,/background:transparent url\("mini-jade-reference\.webp"\) center\/100% 100% no-repeat/);
 assert.match(css,/url\("mini-jade-reference\.webp"\)[^}]*box-shadow:inset 0 1px 1\.4px #effff7bc[^}]*0 3px 6px #164c3940!important;/s);
 // The supplied reference contains 48 bars; retain the waveform's actual
 // sampled RMS dynamics and the large player's own 80-bin representation.
 const wave=read('assets/seyveo-home-music.js');
 const fn=vm.runInNewContext(extract(wave,'function wavePath(','function syncWave(')+';wavePath');
 const pcm=new Float32Array(480);for(let i=0;i<pcm.length;i++)pcm[i]=Math.sin(i*.25)*((i%93)/93);
 const buffer={numberOfChannels:1,length:pcm.length,getChannelData:()=>pcm};
 assert.equal((fn(buffer,true).match(/M/g)||[]).length,48);
 assert.equal((fn(buffer,false).match(/M/g)||[]).length,80);
 assert.match(code,/const count=48, step=240\/count/);

 for(const name of ['mini-porcelain-matte.webp','mini-jade-reference.webp']){
  const bytes=fs.readFileSync(path.join(__dirname,'..','assets/seyveo-2030',name));
  assert.equal(bytes.toString('ascii',8,12),'WEBP');assert.ok(bytes.length<50000);
 }
 const f=fixture();f.click('toggle');assert.deepEqual(f.calls,['toggle']);
});

test('empty library and restored library are distinct states',()=>{
 const f=fixture();f.state.loaded=0;f.state.libraryCount=0;f.clock.duration=0;f.update();
 assert.equal(f.vinyl.querySelector('strong').textContent,'Добавить музыку');
 f.click('star');f.click('toggle');
 f.state.libraryCount=8;f.update();f.click('toggle');
 assert.deepEqual(f.calls,['toggle','library']);
});
test('studio enhances a mounted shadow tree once; controls and disabled state survive',()=>{
 const f=fixture(),root=f.document.createElement(),panel=root.querySelector('.sv-quick-studio');
 const fields=['bass','vocal','treble'].map((name,i)=>{
  const el=f.document.createElement();el.parentElement=f.document.createElement();
  el.disabled=true;el.value=['3','-1.5','2'][i];el.dataset.studioControl=name;
  el.before=n=>el.parentElement.parts['.vin-level']=n;return el;
 });
 panel.querySelectorAll=()=>fields;
 for(let i=0;i<2;i++)f.document.fire('seyveo:studio-ready',{detail:root});
 assert.equal(root.children.length,1);
 assert.match(root.children[0].href,/music-studio\.css/);
 assert.equal(fields.every(x=>x.disabled),true);
 assert.deepEqual(fields.map(el=>el.parentElement.parts['.vin-level'].textContent),['+3','-1,5','+2']);
 const wave=panel.querySelector('.sv-quick-studio-wave');
 const svg=wave.markup;
 assert.match(wave.children[0].attrs.href,/studio-emerald-ribbon\.webp/);
 const fallback=wave.querySelector('.sv-studio-vector');
 fallback.remove=()=>{fallback.removed=true};
 wave.children[0].fire('load');
 assert.equal(fallback.removed,true);
 assert.equal(svg.match(/<path /g).length,89);assert.doesNotMatch(svg,/NaN|undefined/);
});
test('real engine sends a fraction to Connect and clamps local elapsed time',()=>{
 const calls=[],env={remoteDevice:()=>null,remoteControl:(...args)=>calls.push(args),audio:{duration:200},index:0,
  isRadio:()=>false,mixCancel(){},clearTimeout(){},seekTimer:0,seekPreview:0,updateTime(){},savePosition(){}};
 vm.runInNewContext(extract(engine,'function studioSeek(','function restartCurrentQueue('),env);
 assert.equal(env.studioSeek(.75),true);assert.equal(env.audio.currentTime,150);
 env.studioSeek(2);assert.equal(env.audio.currentTime,200);
 env.remoteDevice=()=>({});env.studioSeek(.25);
 assert.deepEqual(calls,[['seek',.25]]);assert.equal(env.audio.currentTime,200);
});
test('shuffle is temporary and preserves every saved ID',()=>{
 const env={getTracks:p=>p,music:()=>({playCollection:ids=>env.played=Array.from(ids)}),show(){}};
 vm.runInNewContext(extract(library,'const play=(p,t,random=false)=>','if(selected){')+'this.start=play',env);
 const list=['a','b','c','d'].map(artKey=>Object.freeze({artKey}));
 env.start(Object.freeze(list),null,true);assert.deepEqual(env.played.sort(),['a','b','c','d']);
 env.start(list);assert.deepEqual(env.played,['a','b','c','d']);
});

test('a browsed sleeve has its own title, Play and favorite, never scrubs the paused track',()=>{
 const f=fixture(),file={name:'b'};
 f.state.playing=false;
 f.window.SEYVEO_MUSIC_SLEEVES={selection:()=>({file,title:'Preview title',artist:'Preview artist',favorite:false}),playSelection:()=>{f.calls.push('play-selection');return true}};
 f.window.SEYVEO_MUSIC.queueFileAction=(target,action)=>f.calls.push([target.name,action]);
 f.document.fire('seyveo:vinyl-selection');
 assert.equal(f.vinyl.querySelector('strong').textContent,'Preview title');
 assert.equal(f.vinyl.querySelector('small').textContent,'Preview artist');
 assert.equal(f.vinyl.querySelector('[data-vkey="toggle"]').dataset.playing,'false');
 assert.equal(f.seek.disabled,true);
 f.ids.sayviMusicAudio.fire('timeupdate');f.seek.fire('change');
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'0:00');
 assert.deepEqual(f.calls,[]);
 f.click('star');f.click('toggle');
 assert.deepEqual(f.calls,[['b','favorite'],'play-selection']);
});

test('browsing during playback keeps the real track, time and Pause button in the mini-player',()=>{
 const f=fixture(),file={name:'b'};
 f.state.playing=true;
 f.window.SEYVEO_MUSIC_SLEEVES={selection:()=>({file,title:'Preview title',artist:'Preview artist',favorite:false}),playSelection:()=>{f.calls.push('play-selection');return true}};
 f.window.SEYVEO_MUSIC.queueFileAction=(target,action)=>f.calls.push([target.name,action]);
 f.window.SEYVEO_MUSIC.studioToggle=()=>{f.calls.push('toggle');f.state.playing=!f.state.playing;f.update()};
 f.document.fire('seyveo:vinyl-selection');
 const play=f.vinyl.querySelector('[data-vkey="toggle"]');
 assert.equal(play.dataset.playing,'true');assert.equal(play.attrs['aria-label'],'Пауза');
 assert.equal(f.vinyl.querySelector('strong').textContent,f.track.title);
 assert.equal(f.vinyl.querySelector('small').textContent,f.track.artist);
 assert.equal(f.seek.disabled,false);assert.equal(f.vinyl.querySelector('.vin-time').textContent,'0:30');
 f.clock.position=35;f.ids.sayviMusicAudio.fire('timeupdate');
 assert.equal(f.vinyl.querySelector('.vin-time').textContent,'0:35');
 assert.deepEqual(f.calls,[]);
 f.click('star');assert.equal(f.track.favorite,true);
 f.click('toggle');assert.deepEqual(f.calls,['toggle']);assert.equal(f.state.playing,false);
 assert.equal(play.dataset.playing,'false');assert.equal(f.vinyl.querySelector('strong').textContent,'Preview title');assert.equal(f.seek.disabled,true);
 f.click('toggle');assert.deepEqual(f.calls,['toggle','play-selection']);
});

test('mini waveform uses two distinct jade colors and progress follows the real clock',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css'),f=fixture(),signal=f.vinyl.querySelector('.vin-signal');
 assert.match(css,/--wave-played:#075f3b;--wave-unplayed:#83b5a2/);
 assert.match(css,/svg:first-child\{color:var\(--wave-unplayed\)/);
 assert.match(css,/color:var\(--wave-played\);clip-path:inset/);
 assert.equal(signal.style['--played'],'16.7%');
 f.clock.position=31;f.ids.sayviMusicAudio.fire('timeupdate');
 assert.equal(signal.style['--played'],'17.2%');assert.equal(signal.dataset.progressMoving,'true');
 f.seek.value='750';f.seek.fire('input');
 assert.equal(signal.style['--played'],'75%');assert.equal(signal.dataset.progressMoving,'false');
 f.seek.fire('change');assert.deepEqual(f.calls,[['seek',.75]]);
 f.clock.position=0;f.state.trackId='new';f.update();
 assert.equal(signal.style['--played'],'0%');assert.equal(signal.dataset.progressMoving,'false');
});

test('Sphere is a single informational concept only in the optional music sections',()=>{
 const f=fixture(),menu=f.ids.svVinylSections;
 assert.doesNotMatch(f.vinyl.markup,/vin-sphere-concept/);
 f.state.playing=true;
 f.click('sections',f.ids.svVinylNav);
 assert.equal(menu.open,true);
 assert.equal((menu.markup.match(/<figure class="vin-sphere-concept"/g)||[]).length,1);
 const card=extract(menu.markup,'<figure class="vin-sphere-concept"','</figure>');
 assert.match(card,/sphere-concept-dock\.webp/);
 assert.match(card,/width="1200" height="675"/);
 assert.match(card,/Концепт/);
 assert.doesNotMatch(card,/<a\s|autoplay|data-vkey=/);
 assert.match(card,/data-sphere-variant="charge"/);assert.match(card,/data-sphere-variant="smart"/);
 assert.match(code,/sphere-concept-charge\.webp/);assert.match(code,/Поворотная станция ориентирует Сэйви на положение человека/);
 assert.deepEqual(f.calls,[]);
 f.click('dismiss',menu);
 f.click('add');
 assert.doesNotMatch(menu.markup,/vin-sphere-concept/);
 assert.equal(f.state.playing,true);
 assert.deepEqual(f.calls,[]);
 assert.match(index,/music-vinyl\.js\?v=20261224-studio-volume-icon-v1/);
});

test('music multiselect uses jade controls, red deletion and shared matte dock without changing Music home',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 const selection=index.slice(index.indexOf('<style id="svSmartPlaylistPolish">'),index.indexOf('</style>',index.indexOf('<style id="svSmartPlaylistPolish">')));
 const entry=index.slice(index.indexOf('<style id="svMusicVisibleSelection">'),index.indexOf('</style>',index.indexOf('<style id="svMusicVisibleSelection">')));
 assert.doesNotMatch((selection+entry).split('\n').filter(l=>l.includes('.sv-bulk')).join('\n'),/#007aff/i);
 assert.match(selection,/sv-bulk-close\{[^}]*color:var\(--vin-jade,#216D68\)/);
 assert.match(selection,/sv-bulk-mark\{[^}]*color:var\(--vin-jade,#216D68\)/);
 assert.match(entry,/sv-bulk-play\{[^}]*color:var\(--vin-jade,#216D68\)/);
 assert.match(index,/sv-bulk-trash\{color:var\(--sv-destructive-ink\)!important\}/);
 assert.match(css,/height:var\(--vin-bottom\)!important;background:var\(--sv-frost-dock,var\(--vin-low\)\)!important/);
 assert.match(css,/backdrop-filter:var\(--sv-frost-filter,none\)!important/);
 assert.match(css,/#svVinylNav\{[^}]*background:transparent!important;box-shadow:none!important;border:0!important/);
});

test('music headers share the same 44px action axis, including narrow radio, queue and Studio',()=>{
 const css=read('assets/seyveo-2030/music-headers.css');
 assert.match(index,/music-headers\.css\?v=20261223-sleeve-clean-v1/);
 assert.match(css,/--sv-mh-side:12px/);
 assert.match(css,/--sv-mh-top:calc\(8px \+ env\(safe-area-inset-top,0px\)\)/);
 assert.match(css,/\.vin-head\{[^}]*position:absolute!important[^}]*grid-template-columns:44px minmax\(0,1fr\) 44px!important/s);
 assert.match(css,/\[data-music-view=radio\]:has\(#svVinylRadio:not\(\[hidden\]\) \[data-vkey=archive\]\)>header\.sv-music-head>#svRadioArchiveOpenCatalog\{display:none!important\}/);
 assert.match(code,/row\('archive','История эфира'/);
 assert.match(css,/#sayviMusicCollection\[data-vq\][^\n]*>\.sv-collection-head\{[^}]*height:var\(--sv-mh-row\)!important/s);
 assert.match(css,/\.s30-player-back\{left:var\(--sv-mh-viewport-left\)!important/);
 assert.doesNotMatch(read('assets/seyveo-back-axis.js'),/'#homePage #stage \.s30-player-back'/);
 assert.match(read('assets/seyveo-2030/music-studio.css'),/padding:var\(--sv-mh-top,/);
 assert.match(css,/\.sv-karaoke-active>\.sv-music-head\{[^}]*width:calc\(100vw - var\(--sv-mh-viewport-left\) - var\(--sv-mh-viewport-right\)\)!important/s);
});

test('radio catalogue uses the reference artwork proportions, clear transport and real station destinations',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(index,/radio-design\.css\?v=20261223-radio-favorites-v1/);
 assert.match(code,/class="vin-radio-beacon"/);
 assert.match(css,/\.vin-stadium\{[^}]*aspect-ratio:2\.2!important/s);
 assert.match(css,/\[data-vkey=air\]>svg path\{fill:#fff!important;stroke:none!important\}/);
 assert.match(css,/sv-radio-tile-cover>\.sv-radio-art::before\{[^}]*mask:var\(--radio-glyph\)/s);
 assert.match(library,/station\.quality\|\|''\)\.replace\(\/\\s\*FM\$\/i,''\)/);
 assert.match(code,/row\('archive','История эфира','clock'\)/);
 assert.match(code,/case 'archive':return views\.show\('radio-archive'\)/);
 assert.match(code,/radio\.play\(choices\[/);
 assert.match(library,/star\.addEventListener\('click',\(\)=>\{cancelPause\(\);if\(toggleFavorite\(station\.id\)\)/);
 assert.match(css,/svRadioFavoritesOpen\{[^}]*grid-column:3!important/s);
});

test('radio artwork follows the selected station and only the catalogue scrolls',()=>{
 const f=fixture(), CSS=read('assets/seyveo-2030/radio-design.css');
 f.page.dataset.musicView='radio';
 for(const [id,art] of [['krd107','krasnodar'],['rp2050','future'],['jazz','jazz'],['rp','neutral']]){
  f.window.SEYVEO_RADIO.currentStation=()=>({id,name:id,quality:'128 AAC'});
  f.update();assert.equal(f.ids.svVinylRadio.dataset.radioArt,art);
  assert.equal(f.ids.svVinylRadio.querySelector('strong').textContent,id);
 }
 assert.match(CSS,/data-music-view=radio[^{}]*\{[^}]*height:100dvh!important[^}]*overflow:clip!important/s);
 assert.match(CSS,/#svMusicRadioStations\{[^}]*overflow-y:auto!important/s);
 assert.match(CSS,/header\.sv-music-head\{[^}]*background:transparent!important[^}]*backdrop-filter:none!important/s);
 assert.match(CSS,/data-radio-art=future[^{}]*\{\s*background:url\("music-gallery-4.webp"\)/);
 assert.match(CSS,/--radio-relief-face:linear-gradient/);
 assert.match(CSS,/vin-radio-star\[aria-pressed=true\] svg\{fill:url/);
});

test('radio pearl and jade glyphs cast shadows outside their masks and retain the standard sections note',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(css,/sv-music-inner-title\{\s*text-shadow:var\(--radio-title-relief\)/);
 assert.match(css,/vin-radio-beacon::before\{[^}]*background:linear-gradient[^}]*mask:var/s);
 assert.match(css,/sv-radio-art\{[^}]*mask:none!important;[^}]*filter:var\(--radio-relief-shadow\)/s);
 assert.doesNotMatch(css,/data-vkey=sections\]>svg\{display:none/);
 assert.match(code,/key\('sections','Дополнительные разделы музыки','musicMore'\)/);
});

test('radio has a quiet background and a glass-free dock above a fixed canvas',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(css,/data-music-view=radio[^{}]*\{\s*--vin-page:var\(--sv-mint/);
 assert.match(css,/#svVinylNav\{[^}]*background:transparent!important[^}]*backdrop-filter:none!important/s);
 assert.match(css,/#svVinylRadio:not\(\[hidden\]\)\{[^}]*padding:clamp\(6px,1\.8vw,10px\)/s);
});

test('radio archive preserves server note, date and favorites with stationary controls and a separate list',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(index,/<details class="sv-radio-archive-information">.*?<summary aria-label="Об архиве эфира".*?id="svRadioArchiveNote"/s);
 assert.match(css,/data-music-view=radio-archive[^{}]*\{\s*--vin-page:var\(--sv-mint/);
 assert.match(css,/#svRadioArchiveRows\{[^}]*overflow-y:auto!important/s);
 assert.match(css,/sv-radio-history-heart\[aria-pressed=true\]>svg\{\s*fill:url/);
 assert.match(library,/fetch\('\/api\/seyveo-radio-107-archive'/);
});

test('transparent radio docks allow the list to pass beneath them with a fade and final-row clearance',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(css,/data-music-view=radio[^{}]*\{[^}]*height:100dvh!important[^}]*padding-bottom:0!important/s);
 assert.match(css,/#svRadioArchiveRows\{[^}]*padding-bottom:calc\(var\(--vin-bottom\) \+ 4px\)!important[^}]*mask-image:var\(--radio-dock-fade\)/s);
 assert.match(css,/--radio-dock-fade:linear-gradient\(to bottom/);
});

test('saved radio songs use the same material and transparent scroll canvas as the history',()=>{
 const css=read('assets/seyveo-2030/radio-design.css');
 assert.match(css,/data-music-view=radio-favorites[^{}]*\{\s*--vin-page:var\(--sv-mint/);
 assert.match(css,/#svRadioSavedSongs\{[^}]*overflow-y:auto!important/s);
 assert.match(css,/#svRadioSavedSongs \.sv-radio-history-heart\[aria-pressed=true\]>svg\{\s*fill:url/);
 assert.match(css,/data-music-view=radio-favorites[^{}]*#svRadioSavedSongs,[^{}]*\{[^}]*--radio-dock-fade:linear-gradient/s);
 assert.match(library,/function paintSavedSongs\(\)/);
});

test('sections keep five row separators and compact concept card with full original art',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/#svVinylSections:has\(\.vin-sphere-concept\)>\.vin-row::after\{[^}]*inset:auto 0 0 43px!important/s);
 assert.match(css,/vin-head>h2\{\s*text-shadow:var\(--section-title-relief\)/);
 assert.match(css,/vin-sphere-concept\{[^}]*width:min\(100%,360px\)!important/s);
 assert.match(css,/vin-sphere-concept>img\{[^}]*aspect-ratio:16\/9!important;object-fit:contain!important/s);
 assert.match(css,/vin-sphere-variants button\[aria-pressed=true\]\{[^}]*background:linear-gradient/s);
 assert.match(index,/music-vinyl\.css\?v=20261223-track-popover-v1/);
});

test('sections enter gently from the bottom and honor reduced motion',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/animation:sv-sections-enter \.32s cubic-bezier/);
 assert.match(css,/animation:sv-sections-shade \.28s/);
 assert.match(css,/@keyframes sv-sections-enter\{[^}]*translate3d\(0,30px,0\)/s);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{[^}]*svVinylSections\[open\][^}]*animation:none!important/s);
});

test('recent listening history has a transparent dock, relief dots and station-specific radio artwork',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/data-music-view=history[^{}]*\{\s*--vin-page:var\(--sv-mint/);
 assert.match(css,/#svMusicHistoryTracks\{[^}]*mask-image:var\(--history-dock-fade\)/s);
 assert.match(css,/#svMusicHistoryTracks .sv-track-more>svg\{[^}]*fill:url/s);
 assert.match(css,/data-radio-station=rp2050\]\{\s*background:url\("music-gallery-4.webp"\)/);
 assert.match(library,/if\(view==='history'&&item.radio\)art.dataset.radioStation=item.id/);
});

test('all ten mood collections use approved art and a transparent scroll canvas without changing classification',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/data-music-view=moods[^{}]*\{\s*--vin-page:var\(--sv-mint/);
 assert.match(css,/#svMusicMoods:not\(\[hidden\]\)\{[^}]*mask-image:var\(--mood-dock-fade\)/s);
 for(const id of ['energy','calm','road','night','love','summer','bass','space','workout','sleep'])assert.match(css,new RegExp('data-home-mood='+id+'\\]\\{--mood-art:url'));
 assert.match(library,/function availableMoodCollections\(library,lists\)/);
 assert.match(css,/var\(--mood-art\) var\(--mood-art-pos\)\/var\(--mood-art-size\)/);
});


test('podcasts use one dock shortcut rather than a floating player',()=>{
 const css=read('assets/seyveo-2030/podcasts-design.css'),pod=read('assets/seyveo-podcasts-v14.js'),vin=read('assets/seyveo-2030/music-vinyl.js'),home=read('assets/seyveo-2030/interface.js');
 assert.match(index,/podcasts-design\.css\?v=20261223-podcast-separate-v1/);
 assert.match(css,/#svPodcastMini\{display:none!important\}/);
 assert.match(css,/--pod-clearance:var\(--vin-bottom\)/);
 assert.match(pod,/mini.hidden=true;mini.inert=true/);
 assert.match(pod,/podcastOwnsAudio=false;fullOpen=false;syncPodcastView/);
 assert.match(vin,/case 'sections':return showMenu\(false\)/);
 assert.match(vin,/case 'podcast-player':return window\.SEYVEO_PODCAST_DOCK\?\.open\?\.\(\)/);
 assert.match(read('assets/seyveo-2030/music-vinyl.css'),/#svVinylNav \[data-vkey=podcast-player\]\[hidden\]\{display:none!important\}/);
 assert.match(home,/podcastDock.glyph/);
 assert.match(home,/transportActive=!!playing\|\|podcastActive/);
 assert.match(pod,/get\('svPodcastForward'\).addEventListener\('click',\(\)=>jump\(30\)\)/);
});

test('podcast dock active, paused, navigation, and music takeover follow the same episode',()=>{
 const pod=read('assets/seyveo-podcasts-v14.js');
 const source=pod.slice(pod.indexOf('let lastDockState='),pod.indexOf('const collapseHandle='));
 const makeClassList=()=>{const set=new Set();return {toggle(k,v){if(v)set.add(k);else set.delete(k)},remove(k){set.delete(k)},contains(k){return set.has(k)}}};
 const events=[],listeners=new Map(),root={classList:makeClassList()},page={dataset:{musicView:'home'}},panel={classList:makeClassList(),hidden:true},mini={hidden:false},overlay={},player={};
 const location={hash:'#home'};let musicActive=false;
 const document={dispatchEvent(e){events.push(e);for(const cb of listeners.get(e.type)||[])cb(e)},addEventListener(k,cb){listeners.set(k,[...(listeners.get(k)||[]),cb])},removeEventListener(k,cb){listeners.set(k,(listeners.get(k)||[]).filter(f=>f!==cb))},querySelector(){return null}};
 const window={SEYVEO_MUSIC_DOCK:{isActive:()=>musicActive,show(view){page.dataset.musicView=view;panel.hidden=false;return true}}};
 const context={window,document,root,page,panel,mini,overlay,player,location,current:{id:'episode'},podcastOwnsAudio:true,fullOpen:false,audio:{paused:false,ended:false},get:()=>({focus(){}}),openSearch(){},resetTools(){},renderHighlights(){},closePopups(){},setTimeout,clearTimeout,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}}};
 vm.runInNewContext(source+';globalThis.sync=syncPodcastView;globalThis.close=closeFull;',context);
 context.sync();const api=window.SEYVEO_PODCAST_DOCK;
 assert.equal(mini.hidden,true);assert.equal(api.active(),true);assert.equal(api.playing(),true);
 context.audio.paused=true;context.sync();assert.equal(api.active(),true);assert.equal(api.playing(),false);
 assert.equal(api.open(),true);assert.equal(location.hash,'#sayvi-music');
 musicActive=true;document.dispatchEvent({type:'seyveo:music-view'});assert.equal(page.dataset.musicView,'podcasts');assert.equal(player.hidden,false);
 context.close();assert.equal(player.hidden,true);assert.equal(api.active(),true);
 context.podcastOwnsAudio=false;context.sync();assert.equal(api.active(),false);assert.equal(root.classList.contains('sv-podcast-dock-active'),false);
 assert.ok(events.some(e=>e.type==='seyveo:podcast-dock'&&e.detail.active===false));
});

test('the porcelain shell retains a clean mirrored rim without the old printed button',()=>{
 for(const name of ['mini-porcelain-reference','mini-porcelain-matte']){
  const svg=read('assets/seyveo-2030/'+name+'-clean.svg');
  assert.match(svg,/clipPath id="right"><rect x="431" width="431"/);
  assert.match(svg,/translate\(862 0\) scale\(-1 1\)/);
  assert.match(svg,/data:image\/webp;base64,/);
 }
});


test('the note remains a sections button while the separate podcast indicator opens the episode',()=>{
 const f=fixture(),nav=f.ids.svVinylNav,key=nav.querySelector('[data-vkey="podcast-player"]'),note=nav.querySelector('[data-vkey="sections"]');
 assert.equal(key.hidden,true);
 let active=true;f.window.SEYVEO_PODCAST_DOCK={active:()=>active,playing:()=>active,open:()=>f.calls.push('podcast')};
 f.document.fire('seyveo:podcast-dock');assert.equal(key.hidden,false);
 assert.equal(note.hasAttribute('data-podcast'),false);
 f.click('sections',nav);assert.equal(f.ids.svVinylSections.open,true);
 f.ids.svVinylSections.close();f.click('podcast-player',nav);assert.equal(f.calls.at(-1),'podcast');
 active=false;f.document.fire('seyveo:podcast-dock');assert.equal(key.hidden,true);
 f.click('sections',nav);assert.equal(f.ids.svVinylSections.open,true);
});

test('podcasts rely on the dock search and have no duplicate header search affordance',()=>{
 const pod=read('assets/seyveo-podcasts-v14.js'),globalSearch=read('assets/seyveo-global-search.js');
 assert.match(index,/<button id="svPodcastSearchOpen" hidden type="button"/);
 assert.match(index,/#svPodcastSearchOpen\{display:none!important\}/);
 assert.doesNotMatch(index,/#svPodcastSearchOpen\{display:grid!important/);
 assert.match(globalSearch,/if\(podcastContext\(\)\)\{close\(\);window\.SEYVEO_PODCAST_SEARCH\?\.search\(raw\)/);
 assert.match(pod,/openSearch\(false\);document\.querySelector\('#svVinylNav \[data-vkey=search\]'\)\?\.focus/);
});

test('track actions share the same pearl menu and raised icons across Music routes',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(css,/html\.sv-vinyl\.sv-music-browse body \.sv-track-popover:not\(\.sv-track-popover-embedded\)\{[^}]*background:var\(--sv-frost-menu,var\(--vin-panel\)\)!important/s);
 assert.match(css,/\.sv-track-popover:not\(\.sv-track-popover-embedded\) \.sv-track-popover-action:not\(\.is-danger\)>svg\{[^}]*filter:var\(--track-menu-relief\)!important/s);
 assert.match(css,/\.sv-track-popover-action\.is-danger\{\s*color:var\(--sv-destructive-ink/);
 assert.match(index,/music-vinyl\.css\?v=20261223-track-popover-v1/);
});

test('green slider beads share the same rendered glass asset; Ocean keeps pearl',()=>{
 const asset=fs.readFileSync(path.join(__dirname,'..','assets/seyveo-2030/emerald-glass-thumb.webp'));
 assert.equal(asset.subarray(0,4).toString(),'RIFF');assert.equal(asset.subarray(8,12).toString(),'WEBP');
 const ui=read('assets/seyveo-2030/interface.css'),queue=read('assets/seyveo-2030/music-queue.css'),studio=read('assets/seyveo-2030/music-studio.css');
 assert.match(ui,/--mw-volume-thumb:url\("emerald-glass-thumb\.webp"\)/);
 assert.match(ui,/--mw-volume-thumb:radial-gradient\(circle at 34% 26%,white/);
 assert.match(queue,/--vqi-knob:url\("emerald-glass-thumb\.webp"\)/);
 assert.match(queue,/--vq-knob:url\("emerald-glass-thumb\.webp"\)/);
 assert.match(studio,/--qs-slider-knob:url\("emerald-glass-thumb\.webp"\)/);
});

test('My Music has exactly four primary sections, with podcasts moved out of overflow and favorites retained in the library',()=>{
 const f=fixture();
 const matches=[...f.vinyl.markup.matchAll(/class="vin-row" data-vkey="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(matches,['library','lists','podcasts','studio']);
 f.click('podcasts');assert.deepEqual(f.calls,['podcasts']);
 assert.match(f.vinyl.markup,/data-vkey="star"/);
 f.click('sections',f.ids.svVinylNav);assert.doesNotMatch(f.ids.svVinylSections.markup,/data-vkey="podcasts"/);
 assert.match(index,/sv-library-favorites-shelf[\s\S]*?data-music-view-action="favorites"/);
});

test('recognition shortcuts reuse the concentric orb and seven-line wave from the recognizer',()=>{
 const smart=read('assets/seyveo-music-smart.js');
 const orb=smart.match(/const recognitionOrbMarkup='([^']+)'/)[1];
 const glyph=code.match(/const recognitionGlyph='([^']+)'/)[1];
 const rings=s=>[...s.matchAll(/<circle[^>]* r="([^"]+)"/g)].map(m=>m[1]);
 assert.deepEqual(rings(glyph),rings(orb));
 assert.equal(glyph.match(/<path d="([^"]+)"/)[1],orb.match(/<path d="([^"]+)"/)[1]);
 assert.match(code,/row\('recognize','Распознать музыку','recognize'\)/);
 assert.match(code,/case 'recognize':return \$\('svMusicRecognizeHome'\)\?\.click\(\)/);
 for(const id of ['svMusicRecognizeHome','svRadioRecognizeQuick','svMusicRecognizeQuick']){
  const start=index.indexOf('id="'+id+'"'),end=index.indexOf('</svg>',start)+6;
  assert.ok(index.slice(start,end).includes(glyph),id);
 }
});

test('Studio shortcut uses the spatial sound symbol already inside Studio, distinct from recognition and Profile Lab',()=>{
 const glyph=code.match(/const studioVolumeGlyph='([^']+)'/)[1];
 const heading=code.match(/heading\.innerHTML='(<svg[^']+<\/svg>)Объёмный звук';/)[1];
 assert.equal(glyph.match(/<path[^>]+d="([^"]+)"/)[1],heading.match(/<path[^>]+d="([^"]+)"/)[1]);
 assert.equal(glyph.match(/<circle[^>]+r="([^"]+)"/)[1],heading.match(/<circle[^>]+r="([^"]+)"/)[1]);
 assert.match(code,/row\('studio','Студия звука','studio'\)/);
 assert.ok(read('assets/seyveo-music-smart.js').includes(glyph+'<span>Студия звука</span>'));
 assert.match(code,/row\('recognize','Распознать музыку','recognize'\)/);
});
