const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const js=read('assets/seyveo-2030/interface.js');
const css=read('assets/seyveo-world-axis.css');
test('My World preserves the original 15 glyphs, not Home/Card artwork',()=>{
 const keys=['tasks','calendar','notes','music','browser','mail','health','care','watch','family','smart-home','contacts','business','wallet','documents'];
 const buttons=new Map(keys.map(key=>{
  const label={textContent:key};
  const item={icons:[],label,style:{setProperty(){}},querySelector(){return label},querySelectorAll(){return item.icons.slice()},insertAdjacentHTML(position,markup){assert.equal(position,'afterbegin');item.icons.push(markup)}};
  item.icons=[{remove(){item.icons.splice(item.icons.indexOf(this),1)}},{remove(){item.icons.splice(item.icons.indexOf(this),1)}}];
  return [key,item];
 }));
 const world={querySelector(selector){return buttons.get(selector.match(/"([^"]+)"/)[1])}};
 const defs=js.slice(js.indexOf('const calendarOutline'),js.indexOf('function make',js.indexOf('const calendarOutline')));
 const init=js.slice(js.indexOf('const worldOrder='),js.indexOf('// The original page title'));
 vm.runInNewContext(defs+init,{window:{},world});
 for(const key of keys){
  const button=buttons.get(key);
  assert.equal(button.icons.length,1,key);
  assert.match(button.icons[0],/class="s30-glyph".*viewBox="0 0 24 24"/);
 }
 assert.equal((buttons.get('care').icons[0].match(/transform="rotate\(/g)||[]).length,6);
 assert.match(buttons.get('documents').icons[0],/M1\.6 18\.5V5\.8/);
 assert.match(buttons.get('contacts').icons[0],/circle cx="12" cy="7" r="4\.4"/);
 assert.match(buttons.get('smart-home').icons[0],/m3 11 9-8\.5 9 8\.5/);
 assert.match(buttons.get('music').icons[0],/ellipse cx="5\.6"/);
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
