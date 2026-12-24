const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const js=read('assets/seyveo-2030/interface.js');
const css=read('assets/seyveo-world-axis.css');
test('My World keeps eleven original glyphs and uses four selected Home designs',()=>{
 const expected={'smart-home':'smart-home',contacts:'contacts',notes:'notebook',music:'music'};
 const libCtx={window:{}};vm.runInNewContext(read('assets/seyveo-app-icons.js'),libCtx);
 const original=libCtx.window.SEYVEO_APP_ICONS;
 const library={has:original.has,svg(key){
  const accents=[];
  const markup=original.glyphs[key];
  if(markup.includes('data-ink="accent"'))accents.push({fill:'original',setAttribute(k,v){if(k==='fill')this.fill=v}});
  return {key,markup,accents,classList:{add(){}},querySelectorAll(){return accents}};
 }};
 const keys=['tasks','calendar','notes','music','browser','mail','health','care','watch','family','smart-home','contacts','business','wallet','documents'];
 const buttons=new Map(keys.map(key=>{
  const label={textContent:key};
  const item={icons:[],label,style:{setProperty(){}},querySelector(){return label},querySelectorAll(){return item.icons.slice()},insertAdjacentHTML(position,markup){assert.equal(position,'afterbegin');item.icons.push(markup)},prepend(icon){item.icons.unshift(icon)}};
  item.icons=[{remove(){item.icons.splice(item.icons.indexOf(this),1)}},{remove(){item.icons.splice(item.icons.indexOf(this),1)}}];
  return [key,item];
 }));
 const world={querySelector(selector){return buttons.get(selector.match(/"([^"]+)"/)[1])}};
 const defs=js.slice(js.indexOf('const calendarOutline'),js.indexOf('function make',js.indexOf('const calendarOutline')));
 const init=js.slice(js.indexOf('const worldOrder='),js.indexOf('// The original page title'));
 vm.runInNewContext(defs+init,{window:{SEYVEO_APP_ICONS:library},world});
 for(const key of keys){
  const button=buttons.get(key);
  assert.equal(button.icons.length,1,key);
  if(expected[key])assert.equal(button.icons[0].key,expected[key]);
  else assert.match(button.icons[0],/class="s30-glyph".*viewBox="0 0 24 24"/);
 }
 assert.equal((buttons.get('care').icons[0].match(/transform="rotate\(/g)||[]).length,6);
 assert.match(buttons.get('documents').icons[0],/M1\.6 18\.5V5\.8/);
 assert.match(buttons.get('contacts').icons[0].markup,/rect x="11" y="6"/);
 assert.match(buttons.get('smart-home').icons[0].markup,/M20 36c7-7 17-7 24 0/);
 assert.match(buttons.get('notes').icons[0].markup,/M17 42c5-8/);
 assert.equal(buttons.get('music').icons[0].accents.length,1);
 assert.equal(buttons.get('music').icons[0].accents[0].fill,'none');
 assert.match(css,/svg\[data-app-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
 assert.match(buttons.get('calendar').icons[0],/data-day=""/);
 assert.equal(buttons.get('smart-home').label.textContent,'Дом');
 assert.doesNotMatch(js,/const worldBrand=make/);
});
test('world header and home/world dock retain common geometry',()=>{
 assert.match(css,/grid-template-columns:44px minmax\(0,1fr\) 44px/);
 assert.match(css,/--sv-work-dock-bottom/);
 assert.match(css,/--sv-work-dock-gutter/);
 assert.match(css,/\.s30-mini>img\{\s*width:40px!important;height:40px!important/);
 assert.match(css,/\.s30-nav-search\{right:0!important/);
 assert.match(css,/\.s30-nav-note\{right:44px!important/);
 assert.match(css,/\.s30-nav-grid\{left:0!important/);
 assert.match(css,/\.s30-nav-settings\{left:44px!important/);
});

test('only the four selected World glyphs have the lighter relief',()=>{
 assert.match(css,/>svg:is\(\[data-app-icon="smart-home"\],\[data-app-icon="contacts"\],\[data-app-icon="notebook"\],\[data-app-icon="music"\]\)\{\s*stroke-width:1\.45px!important;\s*filter:var\(--sv-world-icon-relief\)!important/);
 assert.match(css,/vector-effect:non-scaling-stroke!important;stroke-width:1\.45px!important/);
 assert.match(css,/>svg\.s30-glyph\{\s*stroke:url\("#sv-world-relief-24"\) currentColor!important;stroke-width:1\.65!important/);
 assert.match(css,/svg\[data-app-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
});

test('World enamel paint includes the original glyphs, four selected icons, back and static dock only',()=>{
 assert.match(css,/stroke:url\("#sv-world-relief-64"\)/);
 assert.match(css,/stroke:url\("#sv-world-relief-24"\)/);
 assert.match(css,/\.s30-world\.s30-world body>\.s30-nav :is\(\.s30-nav-grid,\.s30-nav-settings,\.s30-nav-search\)>svg/);
 assert.match(css,/@layer svHeaderBlend \{\s*html:root\.s30-world body #lifePage#lifePage/);
 assert.match(css,/vector-effect:non-scaling-stroke!important;stroke-width:1\.45px!important/);
 assert.match(css,/svg\[data-app-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
});

test('calendar-quality launchers stay pure SVG, without offscreen bevel or blurred edges',()=>{
 const html=read('index.html');
 assert.doesNotMatch(html,/id="sv-launcher-bevel"/);
 assert.doesNotMatch(css,/sv-launcher-bevel/);
 assert.match(css,/--sv-world-icon-relief:none/);
 assert.match(css,/filter:var\(--sv-world-icon-relief\)!important;-webkit-filter:none!important;shape-rendering:geometricPrecision!important/);
 assert.match(html,/class="sv-world-lit-edge" stop-color="#297c6a"/);
 assert.match(css,/vector-effect:non-scaling-stroke!important;stroke-width:1\.45px!important/);
 assert.match(css,/svg\[data-app-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
});

test('light My World shares the exact approved light Home/player paint and optical weights',()=>{
 const css=read('assets/seyveo-world-axis.css');
 assert.equal((css.match(/--sv-home-player-relief:/g)||[]).length,1);
 assert.match(css,/html:root\[data-theme=light\]\.s30-world body #calendarSpaces[^\n]*>svg:is\(\.s30-glyph,\.s30-world-glyph,\.sv-app-source-icon\)/);
 assert.match(css,/html:root\[data-theme=light\]\.s30-world body #calendarSpaces[^\n]*>svg\.s30-glyph :is\([^\n]*stroke-width:1\.60px!important/);
 assert.match(css,/html:root\[data-theme=light\]\.s30-world body #calendarSpaces[^\n]*>svg\[data-app-icon\] :is\([^\n]*stroke-width:1\.62px!important/);
 assert.match(css,/html:root\[data-theme=light\]\.s30-world[^\n]*#lifeBack#lifeBack\.life-back>svg\{[^}]*--sv-home-player-relief/);
});
