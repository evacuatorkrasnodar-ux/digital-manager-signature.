const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const js=read('assets/seyveo-2030/interface.js');
const css=read('assets/seyveo-world-axis.css');
test('My World launchers reuse canonical artwork in the approved order',()=>{
 const ctx={window:{}};vm.runInNewContext(read('assets/seyveo-app-icons.js'),ctx);
 const icons=ctx.window.SEYVEO_APP_ICONS;
 const order=Array.from(js.match(/const worldOrder=\[(.*?)\]/)[1].matchAll(/'([^']+)'/g),m=>m[1]);
 assert.deepEqual(order,['tasks','calendar','notes','music','browser','mail','health','care','watch','family','smart-home','contacts','business','wallet','documents']);
 for(const id of order)assert.ok(icons.has(id==='notes'?'notebook':id),id);
 assert.match(js,/old\.find\(node=>node\.dataset\.appIcon===iconKey\)/);
 assert.match(js,/if\(node!==icon\)node\.remove\(\)/);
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
