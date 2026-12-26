const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const player = read('assets/seyveo-home-music.js');
const city = read('assets/seyveo-2030/interface.js');
const page = read('index.html');
const extract = (source,start,end) => {
 const from=source.indexOf(start),to=source.indexOf(end,from+1);
 assert.ok(from>=0&&to>from,start);
 return source.slice(from,to);
};
function node(){
 const attrs=new Set(),styles=new Map();
 return {
  attrs,styles,dataset:{},
  setAttribute(name,value){this[name]=value},
  toggleAttribute(name,on){if(on)attrs.add(name);else attrs.delete(name)},
  hasAttribute(name){return attrs.has(name)},
  removeAttribute(name){attrs.delete(name)},
  style:{
   setProperty(name,value){styles.set(name,value)},
   getPropertyValue(name){return styles.get(name)||''},
   removeProperty(name){styles.delete(name)}
  }
 };
}
function controls(){
 const context={};
 vm.runInNewContext(player.match(/const fmt=n=>[^\n]+/)[0]+'\n'+
  extract(player,'function syncOceanDial(','function radialSync('),context);
 const host=node(),seek=node(),wave=node(),elapsed=node(),remaining=node();
 const layer={parentElement:{querySelector:()=>host},querySelector:sel=>({
  '.sv-mw-scrub':wave,'[data-mw-now]':elapsed,'[data-mw-end]':remaining
 })[sel]};
 function sync(position,duration,dragging=false){
  seek.value=duration?String(Math.round(position/duration*1000)):'0';
  seek.dataset.dragging=String(dragging);
  context.syncTimeline(layer,seek,position,duration);
  return parseFloat(host.styles.get('--ocean-angle'));
 }
 return {host,seek,wave,elapsed,remaining,sync};
}
test('the dial uses the same elapsed and remaining time as the seek control',()=>{
 const {host,seek,wave,elapsed,remaining,sync}=controls();
 assert.equal(sync(0,200),-131.4);
 assert.equal(sync(100,200),0);
 assert.equal(wave.styles.get('--sv-mw-progress'),'50%');
 assert.equal(remaining.textContent,'−1:40');
 assert.equal(elapsed.textContent,'1:40');
 assert.equal(seek['aria-valuetext'],'1:40 из 3:20');
 assert.equal(sync(200,200),131.4);
 assert.equal(sync(202,200),131.4);
 assert.equal(sync(-2,200),-131.4);
 assert.ok(host.hasAttribute('data-ocean-timed'));
});
test('only small forward ticks glide, dragging and track changes are immediate',()=>{
 const {host,sync}=controls();
 sync(60,200);sync(60.25,200);
 assert.ok(host.hasAttribute('data-ocean-advancing'));
 sync(60.5,200,true);
 assert.ok(!host.hasAttribute('data-ocean-advancing'));
 sync(80,200);
 assert.ok(!host.hasAttribute('data-ocean-advancing'));
 sync(0,121);
 assert.ok(!host.hasAttribute('data-ocean-advancing'));
});
test('live radio and unavailable time clear the dial without starting a timer',()=>{
 const {host,remaining,sync}=controls();
 for(const duration of [0,NaN,Infinity]){
  sync(40,100);sync(0,duration);
  assert.ok(!host.hasAttribute('data-ocean-timed'));
  assert.ok(!host.styles.has('--ocean-angle'));
  assert.equal(remaining.textContent,'—');
 }
});
function scene(localStorage){
 const root=node(),rows=[],calls=[],events={};let wanted=false;
 const env={root,localStorage,playerMenu:{},glyph:{sun:'<circle/>'},closePlayerMenu:()=>calls.push('close'),
  $:id=>id==='svSmartSleepLabel'?{textContent:'Таймер сна · 10 мин'}:null,
  make:()=>{const b=node(),children={span:{},small:{}};b.querySelector=q=>children[q];b.classList={add(){}};rows.push(b);return b},
  window:{addEventListener:(k,fn)=>events[k]=fn,SEYVEO_MUSIC_SMART:{openHomeSound:()=>calls.push('sound'),sleepSheet:()=>calls.push('sleep')},
   SEYVEO_SCREEN_AWAKE:{enabled:()=>wanted,active:()=>wanted,supported:()=>true,toggle:()=>{wanted=!wanted;calls.push('awake');events['seyveo:screen-awake-state']?.()}}}};
 vm.runInNewContext(extract(city,'const playerMenuGlyph=',"window.addEventListener('seyveo:home-player-options'")+'\nsyncPlayerMenu();',env);
 return {root,button:rows.find(b=>b.dataset.playerOption==='appearance'),rows,calls};
}
test('Signature settings contain four useful direct actions, with no legacy player route',()=>{
 const sceneState=scene({getItem:()=>null,setItem(){}});
 const {rows,calls}=sceneState;
 assert.deepEqual(rows.map(b=>b.dataset.playerOption),['sound','appearance','sleep','awake']);
 assert.equal(rows[2].querySelector('small').textContent,'10 мин');
 rows[0].onclick();rows[2].onclick();rows[3].onclick();
 assert.deepEqual(calls,['close','sound','close','sleep','awake']);
 assert.equal(rows[3]['aria-pressed'],'true');assert.equal(rows[3].querySelector('small').textContent,'Вкл.');
 assert.match(player,/#svSmartMusicSheet\[data-music-sheet=sleep\]/);
 assert.match(city,/#svSmartMusicSheet\[data-music-sheet=sleep\]/);
});
test('switching scenes persists only the ocean preference, including after reload',()=>{
 const values=new Map([['seyveo-music-appearance-v2','light']]);
 const storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 const first=scene(storage);
 assert.ok(first.root.hasAttribute('data-s30-ocean'));
 first.button.onclick();
 const second=scene(storage);
 assert.ok(!second.root.hasAttribute('data-s30-ocean'));
 assert.equal(second.button.querySelector('small').textContent,'Обложки');
 second.button.onclick();
 assert.ok(scene(storage).root.hasAttribute('data-s30-ocean'));
 assert.equal(values.get('seyveo-music-appearance-v2'),'light');
 assert.equal(values.size,2);
});
test('storage restrictions do not block access to the standard player',()=>{
 const deny=()=>{throw Error('Storage disabled')};
 const {root,button}=scene({getItem:deny,setItem:deny});
 button.onclick();
 assert.ok(!root.hasAttribute('data-s30-ocean'));
});
test('Android uses the ocean edge only in this player and restores other surfaces',()=>{
 const root=node(),meta={dataset:{androidLight:'#eaf2ef'}},classes=new Set(['s30-home']);
 root.classList={contains:name=>classes.has(name)};
 root.dataset={theme:'light',s30Scene:'song',s30PlayerTheme:'light'};
 root.toggleAttribute('data-sv-android-system-bars',true);
 root.toggleAttribute('data-s30-ocean',true);
 const env={document:{documentElement:root,querySelector:()=>meta}};
 vm.runInNewContext(extract(page,'function syncSeyveoSystemBars()','/* Restore the selected appearance'),env);
 for(const [section,color] of [['song','#032426'],['hello','#e1f3ee'],['day','#eaf2ef'],['night','#062529']]){
  root.dataset.s30Scene=section;env.syncSeyveoSystemBars();
  assert.equal(meta.content,color);
 }
 root.dataset.s30Scene='hello';root.dataset.theme='dark';
 env.syncSeyveoSystemBars();assert.equal(meta.content,'#062529');
 root.dataset.theme='light';classes.add('sv-global-search-open');
 env.syncSeyveoSystemBars();assert.equal(meta.content,'#e1f3ee');
 classes.delete('sv-global-search-open');
 root.dataset.s30Scene='song';root.toggleAttribute('data-s30-ocean',false);
 env.syncSeyveoSystemBars();assert.equal(meta.content,'#ffffff');
});
test('system bars follow paper, search, dark mode and a return to the ocean',()=>{
 const root=node(),meta={dataset:{androidLight:'#eaf2ef'}},classes=new Set();
 root.classList={contains:name=>classes.has(name)};
 root.dataset={theme:'light',s30Scene:'song'};
 root.toggleAttribute('data-sv-android-system-bars',true);
 root.toggleAttribute('data-s30-ocean',true);
 let surface='#f7f3ed';
 const env={document:{documentElement:root,querySelector:()=>meta},
  getComputedStyle:target=>{
   assert.equal(target,root);
   return {getPropertyValue:key=>key==='--sv-route-edge'?' '+surface+' ':''};
  }};
 vm.runInNewContext(extract(page,'function syncSeyveoSystemBars()','/* Restore the selected appearance'),env);
 function check(edge){
  env.syncSeyveoSystemBars();
  assert.equal(meta.content,edge);
  assert.equal(root.style.getPropertyValue('--s30-edge-color'),edge);
 }
 check('#f7f3ed');
 classes.add('sv-global-search-open');check('#e1f3ee');
 classes.delete('sv-global-search-open');check('#f7f3ed');
 root.dataset.theme='dark';surface='#062529';check('#062529');
 classes.add('s30-world');check('#062529');
 classes.delete('s30-world');classes.add('s30-home');check('#032426');
 root.dataset.s30Scene='hello';check('#062529');
 root.dataset.s30Scene='day';check('#eaf2ef');
 root.dataset.s30Scene='night';check('#062529');
 root.toggleAttribute('data-sv-android-system-bars',false);
 root.dataset.s30Scene='song';env.syncSeyveoSystemBars();
 assert.equal(meta.content,'#032426');
 assert.equal(root.style.getPropertyValue('--s30-edge-color'),'#062529');
});

test('Ocean pearl polish keeps the live orbit geometry and only styles enabled glyphs',()=>{
 const css=read('assets/seyveo-2030/interface.css');
 assert.match(city,/id="sv-ocean-pearl"/);
 assert.match(city,/id="sv-ocean-active-jade"/);
 assert.match(css,/--ocean-image-height:calc\(var\(--ocean-art\)\*1\.249554367\)/);
 assert.match(css,/top:calc\(100% - var\(--ocean-art\)\*\.613156328\)/);
 assert.match(css,/\.sv-mw-control:not\(:disabled\)>svg\{\s*--sv-mw-ink:url\(#sv-ocean-pearl\)/);
 assert.match(css,/\.sv-mw-control\[data-mw\]:disabled\{opacity:\.36!important\}/);
});
test('Signature title replaces idle status only in music; night Weather supplies the glyph material',()=>{
 const css=read('assets/seyveo-2030/interface.css'),frost=read('assets/seyveo-mint-frost.css');
 assert.match(city,/make\(status,'span','s30-player-signature','SOUND SIGNATURE'\)/);
 assert.match(css,/\[data-s30-scene=song\][^{}]*\[data-sv-sayvi-state=online\][^{}]*\.s30-player-signature\{/);
 assert.match(css,/\.s30-player-signature\{display:none!important\}/);
 for(const token of ['#fffefa','#f1ece4','#c3bdb3','rgba(255,249,238,.56)','rgba(10,18,17,.57)','url("#sv-dock-glass-ink") currentColor','url("#sv-ocean-active-jade") #8ef0cd'])assert.ok(frost.includes(token));
 assert.match(frost,/\[data-s30-scene="night"\],\[data-s30-scene="song"\]:is\(\[data-s30-ocean\],\[data-s30-player-theme="dark"\]\)/);
 assert.match(page,/interface\.js\?v=20261224-music-atomic-handoff-v2/);
 assert.match(page,/seyveo-mint-frost\.css\?v=20261224-seamless-headers-v1/);
});
test('golden arc maps real SVG coordinates to track position and keeps endpoints stable through the gap',()=>{
 const env={};
 vm.runInNewContext(extract(player,'function oceanFraction(','const boundOcean='),env);
 const rect={left:35,top:70,width:390,height:487.3125};
 const point=angle=>{
  const rad=angle*Math.PI/180;
  return [rect.left+(550+445*Math.sin(rad))/1122*rect.width,rect.top+(714-445*Math.cos(rad))/1402*rect.height];
 };
 for(const [angle,ratio] of [[-131.4,0],[-65.7,.25],[0,.5],[65.7,.75],[131.4,1]]){
  assert.ok(Math.abs(env.oceanFraction(rect,...point(angle))-ratio)<1e-8);
 }
 assert.equal(env.oceanFraction(rect,...point(175),.95),1);
 assert.equal(env.oceanFraction(rect,...point(-175),.95),1);
 assert.equal(env.oceanFraction(rect,...point(-175),.03),0);
 assert.equal(env.oceanFraction(rect,rect.left+550/1122*rect.width,rect.top+714/1402*rect.height),null);
});
test('Ocean uses an accessible narrow hit arc and preserves the decorative image',()=>{
 const css=read('assets/seyveo-2030/interface.css');
 assert.match(city,/class="s30-ocean-seek-arc"[^>]+stroke="transparent"[^>]+stroke-width="44"/);
 assert.match(city,/class="s30-ocean-seek-handle" role="slider"/);
 assert.match(css,/\.s30-ocean-seek-arc\{\s*pointer-events:stroke/);
 assert.match(css,/#orb#orb \*\{\s*visibility:hidden!important;pointer-events:none!important/);
 assert.match(player,/if\(commit&&next&&next.seek===state.seek&&next.identity===state.identity&&state.ratio!==null\)next.player.studioSeek/);
});

test('Ocean track metadata aligns to the waveform and reserves the favorite target',()=>{
 const css=read('assets/seyveo-2030/interface.css');
 assert.match(css,/\[data-s30-ocean\] #svHomeMusicWheel \.sv-mw-meta\{[^}]*padding:0 50px 0 5px!important;text-align:left!important/s);
 assert.match(css,/\.sv-mw-favorite:not\(\[hidden\]\)\{[^}]*width:44px;height:44px/s);
});
test('karaoke follows the high contrast Ocean and Pearl player appearances without changing their preference',()=>{
 const css=read('assets/seyveo-2030/music-karaoke.css');
 assert.match(css,/@layer svSurfaces/);
 assert.match(css,/\.sv-karaoke-active\{[^}]*#032426!important;color:var\(--karaoke-ink\)/s);
 assert.match(css,/\[data-player-appearance=light\]\.sv-karaoke-active\{[^}]*background:var\(--sv-porcelain-page,#fbf6f4\)!important/s);
 assert.match(css,/\.sv-smart-lyric\.is-current\{\s*color:var\(--karaoke-current\)!important/);
 assert.match(css,/--karaoke-current:#06583f/);
 assert.match(css,/\.is-current \.sv-lyric-word\{\s*background-image:linear-gradient\(90deg,var\(--karaoke-current\) var\(--sv-sung,0%\)/);
 assert.match(css,/#sayviMusicSeek::-webkit-slider-runnable-track\{\s*height:3px!important/);
 const root=node(),meta={dataset:{androidLight:'#eaf2ef'}};
 root.classList={contains:name=>name==='sv-music-player-open'};root.dataset={theme:'light',s30PlayerTheme:'light'};
 let karaoke=true;
 const playerPage={dataset:{playerAppearance:'light'},classList:{contains:name=>name==='sv-karaoke-active'&&karaoke}};
 const env={location:{hash:'#sayvi-music'},document:{documentElement:root,querySelector:()=>meta,getElementById:id=>id==='sayviMusicPage'?playerPage:null},getComputedStyle:()=>({getPropertyValue:()=> '#fbf6f4'})};
 vm.runInNewContext(extract(page,'function syncSeyveoSystemBars()','/* Restore the selected appearance'),env);
 env.syncSeyveoSystemBars();assert.equal(meta.content,'#fbf6f4');
 playerPage.dataset.playerAppearance='dark';root.dataset.s30PlayerTheme='dark';
 env.syncSeyveoSystemBars();assert.equal(meta.content,'#032426');
 playerPage.dataset.playerAppearance='light';root.dataset.s30PlayerTheme='light';
 karaoke=false;env.syncSeyveoSystemBars();assert.equal(meta.content,'#fbf6f4');
 assert.equal(root.dataset.s30PlayerTheme,'light');
});
test('karaoke reuses the native seek and cached Ocean waveform, then restores the native layout',()=>{
 const js=read('assets/seyveo-2030/music-karaoke.js');
 const css=read('assets/seyveo-2030/music-karaoke.css');
 assert.match(js,/seek.before\(wave\);wave.append\(seek\)/);
 assert.match(js,/wave.replaceWith\(seek\)/);
 assert.match(js,/syncWave\?\.\(wave,music\?\.rhythmFile\?\.\(\),position\?\.duration\|\|0\)/);
 assert.match(js,/Number\(seek.value\)\/10/);
 assert.match(css,/#svKaraokeWave\[data-wave-ready=true\] > svg:nth-child\(2\)[^{]*\{[^}]*clip-path:inset\(0 calc\(100% - var\(--karaoke-progress,0%\)\)/);
 assert.match(css,/#sayviMusicMinimize > \.sv-player-close-handle\{\s*display:none!important/);
 assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
 assert.match(page,/music-karaoke\.js\?v=20261223-karaoke-text-only-v1/);
});
test('karaoke moves the existing direct text settings button and hides only its shared player menu',()=>{
 const js=read('assets/seyveo-2030/music-karaoke.js');
 const css=read('assets/seyveo-2030/music-karaoke.css');
 assert.match(js,/if\(lyricTools\)header\?\.append\(lyricTools\)/);
 assert.match(js,/lyricToolsHome\?\.append\(lyricTools\)/);
 assert.match(js,/get\('svNowMenuClose'\)\?\.click\(\)/);
 assert.doesNotMatch(js,/svKaraokeMenuRows|menuAction\(/);
 assert.match(css,/> \.sv-now-tools\{\s*display:none!important/);
 assert.match(css,/:is\(#svNowMore,#svNowMenu\)\{\s*display:none!important/);
 assert.match(css,/> \.sv-music-head > #svInlineKaraokeTools\{\s*display:grid!important/);
});

test('karaoke has a single title and draft quality remains in text settings',()=>{
 const js=read('assets/seyveo-2030/music-karaoke.js'),css=read('assets/seyveo-2030/music-karaoke.css');
 assert.match(js,/title.textContent='КАРАОКЕ'/);
 assert.match(js,/get\('svInlineKaraokeSettings'\)\?\.insertBefore\(quality,get\('svInlineKaraokeOptions'\)\)/);
 assert.match(css,/#svInlineKaraoke > \.sv-inline-karaoke-head \{display:none!important/);
 assert.match(js,/if\(value==='ТЕКСТ · ЧЕРНОВИК'\)draft=true/);
});
test('ordinary music switches use the Studio ceramic reference while Profile Lab retains metal',()=>{
 const css=read('assets/seyveo-2030/music-switches.css'),studio=read('assets/seyveo-2030/music-studio.css'),lab=read('assets/seyveo-soundlab-runtime.js'),karaoke=read('assets/seyveo-2030/music-karaoke.css');
 for(const token of ['#20a789 0%,#079877 27%,#04765b 68%,#05654d 100%','radial-gradient(circle at 34% 22%,#fff 0%,#fcfcfa 44%,#e8e9e3 96%)']){assert.ok(css.includes(token));assert.ok(studio.includes(token));}
 for(const token of ['#svNowSoundLabSwitch','#svSoundQuickSwitch','.sv-queue-mix','.sv-connect-switch','#svPowerSaverDialog','data-sv-awake-active=true'])assert.ok(css.includes(token));
 assert.ok(!css.includes('seyveo-chrome-slider-thumb.webp'));
 assert.ok(!karaoke.includes('seyveo-chrome-slider-thumb.webp'));
 assert.ok(lab.includes('seyveo-chrome-slider-thumb.webp'));
 assert.match(css,/transform:translateX\(22px\)/);
 assert.match(css,/transform:translate\(22px,-50%\)/);
 assert.match(page,/music-switches\.css\?v=20261222-pearl-switch-v1/);
 // Share remains in the normal player's menu; the whole menu is hidden in Karaoke.
 assert.match(karaoke,/:is\(#svNowMore,#svNowMenu\)\{\s*display:none!important/);
 assert.match(page,/id="svNowMenu"[\s\S]*?id="svSmartShare"/);
});
test('sound quick sheet uses one switch through existing music-mode buttons, with studio diagnostics kept separate',()=>{
 const js=read('assets/seyveo-2030/music-sound-quick.js'),css=read('assets/seyveo-2030/music-sound-quick.css');
 assert.match(js,/s\.musicPure\?\?s\.pure/);
 assert.match(js,/get\('svModePure'\):get\('svModeAdaptive'\)\)\?\.click/);
 assert.match(js,/setAttribute\('role','switch'\)/);
 assert.match(js,/if\(label.textContent==='Pure Sound'\)label.textContent='Без коррекции'/);
 assert.match(js,/seyveo:studio-ready/);
 assert.match(js,/engine\.mountInPlayer\(reportHost\)/);
 assert.match(js,/report\.addEventListener\('close',\(\)=>engine\.restore/);
 assert.match(css,/#svSmartMusicBody>:is\([^}]*#svAdaptiveModes[^}]*\)\{\s*display:none!important/);
 assert.match(css,/--sq-bg:#103735/);
 assert.match(page,/music-sound-quick\.js\?v=20261223-studio-stable-row-v1/);
});

test('one current track menu includes all four native player preferences',()=>{
 const calls=[],anchor={},labels=['Звучание','Оформление','Таймер сна','Не гасить экран'];
 const sources=labels.map(label=>({querySelector:()=>({textContent:label}),click:()=>calls.push(label)}));
 const menu={},env={songActionAnchor:null,playerMenu:{hidden:true},closePlayerMenu:()=>calls.push('close'),openPlayerPreferences:a=>calls.push(a),syncPlayerMenu:()=>calls.push('sync'),unifiedPreferenceSources:()=>sources,decorateUnifiedSongMenu:m=>calls.push(m),document:{querySelector:()=>menu},window:{SEYVEO_MUSIC:{state:()=>({trackId:'track'}),openTrackContextById:(id,a,extras)=>{assert.equal(id,'track');assert.equal(a,anchor);assert.equal(JSON.stringify(extras.map(x=>x.label)),JSON.stringify(labels));extras.forEach(x=>x.action());return true}}}};
 vm.runInNewContext(extract(city,'function openSongActions(anchor){',' // Native playlist selection'),env);
 assert.equal(env.openSongActions(anchor),true);assert.deepEqual(calls,['sync',...labels,menu]);
 env.window.SEYVEO_MUSIC.openTrackContextById=()=>false;env.openSongActions(anchor);assert.equal(calls.at(-1),anchor);
 assert.match(city,/menu.dataset.s30Unified='true'/);assert.match(city,/button.dataset.playerOption=source.dataset.playerOption/);
 assert.match(player,/layer\.append\(options\)/);assert.match(read('assets/seyveo-2030/interface.css'),/\.sv-queue-current-more\) #svHomeMusicWheel>\.sv-mw-song-options\{display:none!important\}/);
});

test('Signature ellipsis belongs to the actual wheel and the header does not create one',()=>{
 assert.match(player,/options\.className='sv-mw-song-options'/);
 assert.match(player,/layer\.append\(options\)/);
 assert.match(player,/new CustomEvent\('seyveo:home-player-options'/);
 assert.doesNotMatch(city,/morePlayer=make\(/);
 assert.match(city,/window\.addEventListener\('seyveo:home-player-options'/);
 assert.match(read('assets/seyveo-2030/interface.css'),/#stage>\.s30-player-more\{display:none!important;visibility:hidden!important/);
 assert.match(page,/seyveo-home-music\.js\?v=20261224-music-atomic-handoff-v2/);
});

test('ordinary player shows the actual gallery sleeve, native album art wins, no standalone sphere',()=>{
 const gallery={has:n=>['classic-car','butterfly','coast'].includes(n),at:()=> 'coast'};
 const songCover={style:{backgroundImage:''},dataset:{},hasAttribute(name){return name==='data-sv-gallery'&&!!this.dataset.svGallery}};
 const art=node(),approvedCover={hidden:true,style:{backgroundImage:''}};
 const actual={dataset:{svGallery:'classic-car'},style:{getPropertyValue:()=>''}};
 const env={songCover,art,approvedCover,ocean:{querySelector:()=>actual},window:{SEYVEO_MUSIC_GALLERY:gallery}};
 vm.runInNewContext(extract(city,'function syncSongCover(){',' if(approvedCover)new MutationObserver'),env);
 env.syncSongCover();assert.equal(songCover.dataset.svGallery,'classic-car');assert.ok(art.hasAttribute('data-song-cover'));
 actual.dataset.svGallery='butterfly';env.syncSongCover();assert.equal(songCover.dataset.svGallery,'butterfly');
 approvedCover.hidden=false;approvedCover.style.backgroundImage='url("album.jpg")';env.syncSongCover();assert.equal(songCover.style.backgroundImage,'url("album.jpg")');assert.equal(songCover.dataset.svGallery,undefined);
 approvedCover.hidden=true;env.syncSongCover();assert.equal(songCover.style.backgroundImage,'');assert.equal(songCover.dataset.svGallery,'butterfly');
 assert.match(read('assets/seyveo-2030/interface.css'),/\.s30-song-cover\[data-sv-gallery\]\{\s*background-image:var\(--sv-gallery-image\)!important/);
});

test('only the current ordinary player sleeve reveals its vinyl while playing',()=>{
 const css=read('assets/seyveo-2030/interface.css');
 assert.match(city,/class="s30-song-record" aria-hidden="true"/);
 assert.match(city,/art\.toggleAttribute\('data-song-playing',!!playing&&music\?\.source!=='radio'\)/);
 assert.match(css,/\.s30-song-record\{[^}]*background:var\(--sv-record-surface,url\("vinyl-reference\.webp"\)/s);
 assert.match(css,/\.s30-song-record::before\{[^}]*--sv-record-reflection[^}]*animation:s30-sleeve-turn 4\.8s linear infinite paused/s);
 assert.doesNotMatch(css,/\.s30-song-record::before\{[^}]*vinyl-reference\.webp/s);
 assert.match(css,/\[data-song-playing\] \.s30-song-record::before\{animation-play-state:running\}/);
});

test('Signature Mixing follows real native crossfade state, including opening during a transition',()=>{
 const label={hidden:true},status={hidden:true},context={$:id=>id==='svNowMixing'?label:null},layer={querySelector:s=>s==='[data-mw-mixing]'?status:null};
 vm.runInNewContext(extract(player,'function syncMixingStatus(','function radialSync('),context);
 const update=(source='local',trackIndex=0)=>context.syncMixingStatus(layer,{source,trackIndex});
 update();assert.equal(status.hidden,true);
 label.hidden=false;update();assert.equal(status.hidden,false);
 update('radio');assert.equal(status.hidden,true);
 update('remote-pc');assert.equal(status.hidden,true);
 update('local',-1);assert.equal(status.hidden,true);
 label.hidden=true;update();assert.equal(status.hidden,true);
 assert.match(player,/'seyveo:audio-route','seyveo:mix-state'\]\)document.addEventListener\(name,radialSync\)/);
});

test('Profile Lab uses the existing advanced button and keeps the technical report inside the professional console',()=>{
 const js=read('assets/seyveo-2030/music-sound-quick.js'),start=js.indexOf(" d.addEventListener('seyveo:studio-ready'"),end=js.indexOf('\n });',start);
 assert.ok(start>=0&&end>start);
 let handle,opened=0,reportOpened=0,moved=null,inserted=null;
 const attributes=new Map(),native={onclick:()=>opened++,hasAttribute:key=>attributes.has(key),setAttribute:(key,value)=>attributes.set(key,value),removeAttribute:key=>attributes.delete(key),style:{setProperty(){}}};
 const adaptive={after:button=>{moved=button}},quick={querySelector:key=>key==='[data-studio-adaptive]'?adaptive:null};
 const diagnostic={after:button=>{inserted=button}};
 const root={querySelector(key){return key==='.sv-quick-studio-body'?quick:key==='[data-studio-advanced]'?native:key==='.sv-lab-diagnostic-action:not([data-studio-diagnostic])'?diagnostic:key==='[data-studio-diagnostic]'?inserted:null}};
 const d={addEventListener:(event,fn)=>{handle=fn},createElement:()=>({children:[],setAttribute(){},addEventListener(){},append(...nodes){this.children.push(...nodes)}})};
 vm.runInNewContext(js.slice(start,end+5),{d,window:{SEYVEO_SOUND_LAB:{mountInPlayer(){}}},openDiagnostics:()=>reportOpened++,profileControl:null,profileLink:null,profileNative:()=>null,paintProfile(){}});
 handle({detail:root});const report=inserted;handle({detail:root});
 assert.equal(moved.children[0],native);assert.equal(moved.children.length,2);assert.equal(inserted,report);assert.match(native.innerHTML,/>Profile Lab</);assert.match(native.innerHTML,/Профессиональная настройка звука/);
 native.onclick();report.onclick();assert.equal(opened,1);assert.equal(reportOpened,1);
 assert.equal(report.textContent,'Технический отчёт');
});

test('Ocean menus share the exact podcast frost independently of the selected app theme',()=>{
 const frost=read('assets/seyveo-mint-frost.css'),pod=read('assets/seyveo-2030/music-podcasts.css'),css=read('assets/seyveo-2030/interface.css');
 assert.match(frost,/--sv-ocean-menu-face:rgba\(23,58,54,\.82\)/);
 assert.match(frost,/--sv-ocean-menu-filter:blur\(16px\) saturate\(108%\)/);
 assert.match(frost,/--sv-ocean-menu-shadow:0 12px 30px #00191968/);
 assert.match(frost,/--sv-ocean-menu-face:Canvas/);
 assert.match(pod,/--pod-player-menu-face:var\(--sv-ocean-menu-face\)/);
 assert.match(pod,/--pod-player-menu-shadow:var\(--sv-ocean-menu-shadow\)/);
 assert.match(page,/--sv-frost-menu:var\(--sv-ocean-menu-face\);--sv-frost-line:var\(--sv-ocean-menu-line\);--sv-frost-filter:var\(--sv-ocean-menu-filter\)/);
 assert.match(css,/s30-song-actions\{[\s\S]*?background:var\(--sv-ocean-menu-face\)!important/);
 assert.match(css,/box-shadow:var\(--sv-ocean-menu-shadow\)!important/);
});

test('both dark scenes use the bottom-aligned original art plane and one calibrated live orbit',()=>{
 const css=read('assets/seyveo-2030/music-sleeves.css'),dock=read('assets/seyveo-live-sayvi-docks.css');
 assert.match(css,/\.vin-landscape\{[^}]*inset:auto 0 0;width:100%;aspect-ratio:1122\/1402/);
 assert.match(css,/\.s30-ocean\[data-prints\]\{--sv-ocean-orbit-scale:1\.045\}/);
 assert.match(css,/data-dark-print=lake\]\)\{--sv-ocean-orbit-scale:\.80\}/);
 assert.match(css,/transform-box:view-box;transform-origin:49\.019608% 50\.927247%;transform:scale\(var\(--sv-ocean-orbit-scale\)\)/);
 assert.match(css,/width:calc\(79\.322638% \* var\(--sv-ocean-orbit-scale\)\)!important/);
 assert.match(dock,/\.s30-home\[data-s30-scene=song\] body>\.s30-nav>\.s30-mini\[data-sv-live-dock\]\{\s*position:absolute!important;left:50%!important;right:auto!important;transform:translateX\(-50%\)!important/);
 const env={};
 vm.runInNewContext(extract(player,'function oceanFraction(','const boundOcean='),env);
 const rect={left:35,top:70,width:390,height:487.3125};
 for(const scale of [1.045,.80])for(const [angle,fraction] of [[-131.4,0],[-65.7,.25],[0,.5],[65.7,.75],[131.4,1]]){
  const rad=angle*Math.PI/180;
  const x=rect.left+(550+445*scale*Math.sin(rad))/1122*rect.width;
  const y=rect.top+(714-445*scale*Math.cos(rad))/1402*rect.height;
  assert.ok(Math.abs(env.oceanFraction(rect,x,y)-fraction)<1e-8);
 }
});
