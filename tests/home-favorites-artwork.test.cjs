const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

function loadIcons(){
 const days=[];const document={querySelectorAll:s=>s==='[data-app-calendar-day]'?days:[],addEventListener(){},
  createElementNS(){
   const attrs={},accent={attrs:{},setAttribute(k,v){this.attrs[k]=v}},day={attrs:{},textContent:'',setAttribute(k,v){this.attrs[k]=v}};
   return {attrs,dataset:{},innerHTML:'',setAttribute(k,v){attrs[k]=v},
    querySelector(s){return s==='[data-day]'&&this.innerHTML.includes('data-day')?day:s==='[data-app-calendar-day]'&&this.innerHTML.includes('data-app-calendar-day')?day:null},
    querySelectorAll(s){return s==='[data-ink="accent"]'&&this.innerHTML.includes('data-ink="accent"')?[accent]:[]},
    get day(){return day},get accent(){return accent}};
  }
 };
 const window={};vm.runInNewContext(read('assets/seyveo-app-icons.js'),{window,document});return window.SEYVEO_APP_ICONS;
}
test('Home and My World use one approved launcher factory, separate from Cards and tools',()=>{
 const script=read('assets/seyveo-home-favorites.js'),world=read('assets/seyveo-2030/interface.js'),lib=loadIcons();
 const keys=['tasks','calendar','notes','music','browser','mail','health','care','watch','family','smart-home','contacts','business','wallet','documents'];
 const selected=new Set(['notes','music','smart-home','contacts']);
 const source=world.slice(world.indexOf('const calendarOutline'),world.indexOf('function make',world.indexOf('const calendarOutline')));
 const approved=vm.runInNewContext(source+'\n;glyph',{window:{}});
 for(const key of keys){
  const node=lib.launcherSvg(key),home=lib.launcherSvg(key==='notes'?'notebook':key);
  assert.equal(node.innerHTML,home.innerHTML,key);
  assert.equal(node.attrs.viewBox,selected.has(key)?'0 0 64 64':'0 0 24 24',key);
  if(!selected.has(key))assert.equal(node.innerHTML,approved[key],key+' original');
  assert.match(node.innerHTML,/<(?:path|rect|circle|ellipse)/);
  assert.doesNotMatch(node.innerHTML,/<svg\b/);
 }
 assert.equal(lib.launcherSvg('music').accent.attrs.fill,'none');
 assert.equal(lib.launcherSvg('calendar').day.attrs['data-app-calendar-day'],'');
 assert.ok(lib.launcherSvg('calendar').day.textContent);
 assert.equal(lib.launcherSvg('cards'),null);assert.equal(lib.launcherSvg('note-scan'),null);
 assert.match(lib.glyphs.music,/data-ink="accent"[^>]+fill="var\(/);
 assert.match(script,/lib\.launcherSvg\?\.\(id\)\|\|lib\.svg/);
 assert.match(world,/lib\?\.launcherSvg\?\.\(key\)/);
});
test('Home rail preserves existing layout and shares optical outline and enamel styling',()=>{
 const css=read('assets/seyveo-world-axis.css'),homeCSS=read('assets/seyveo-home-favorites.css');
 assert.match(homeCSS,/\.sv-home-favorite-icon svg\{\s*width:36px;height:36px/);
 assert.match(css,/#svHomeFavorites#svHomeFavorites \.sv-home-favorite:not\(\[aria-pressed=true\]\) \.sv-home-favorite-icon>svg\[data-launcher-icon\]\[data-launcher-art="24"\].*\{\s*vector-effect:non-scaling-stroke!important;stroke-width:1\.60px!important/);
 assert.match(css,/#svHomeFavorites#svHomeFavorites \.sv-home-favorite:not\(\[aria-pressed=true\]\) \.sv-home-favorite-icon>svg\[data-launcher-icon\]\[data-launcher-art="64"\].*\{\s*vector-effect:non-scaling-stroke!important;stroke-width:1\.62px!important/);
 assert.match(css,/#svHomeFavorites[^\n]*\[data-launcher-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
});

test('Home and its dock have calendar-like optical weight without filters or geometry changes',()=>{
 const css=read('assets/seyveo-world-axis.css');
 assert.match(css,/--sv-world-icon-relief:none/);
 assert.match(css,/\.s30-home:is\(\[data-s30-scene=hello\],\[data-s30-scene=day\],\[data-s30-scene=night\]\) body>\.s30-nav :is\(\.s30-nav-grid,\.s30-nav-settings,\.s30-nav-search\)>svg\{stroke-width:1\.72px!important\}/);
 assert.match(css,/stroke-width:1\.45px!important/); // World remains unchanged
});

test('light Home uses the actual light player dock relief, rather than a new blur effect',()=>{
 const css=read('assets/seyveo-world-axis.css'),player=read('assets/seyveo-2030/interface.css');
 const source=player.match(/body>\.s30-nav :is\(\.s30-player-library,\.s30-nav-search,\.s30-nav-note,\.s30-fold\)>svg\{\s*color:#075e49!important;stroke:url\("#sv-dock-glass-ink"\) #075e49!important;\s*filter:([^;]+)!important;/);
 assert.ok(source);
 assert.ok(css.includes('--sv-home-player-relief:'+source[1]+';'));
 assert.match(css,/\[data-launcher-art="24"\],[\s\S]*?stroke:url\("#sv-dock-glass-ink"\) #075e49!important/);
 assert.match(css,/\[data-launcher-art="64"\]\{stroke:url\("#sv-world-app-ink"\) #075e49!important/);
 assert.match(css,/filter:var\(--sv-home-player-relief\)!important;-webkit-filter:var\(--sv-home-player-relief\)!important/);
 assert.match(css,/--sv-world-icon-relief:none/);
});
