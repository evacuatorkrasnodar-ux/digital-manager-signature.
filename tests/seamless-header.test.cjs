const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('seamless material has early cascade priority without altering native header geometry',()=>{
 const index=read('index.html'),css=read('assets/seyveo-mint-frost.css'),js=read('assets/seyveo-scroll-glass.js');
 assert.ok(index.indexOf('@layer svHeaderBlend;')<index.indexOf('music-podcasts.css'));
 assert.match(index,/seyveo-scroll-glass\.js\?v=20261224-seamless-headers-v1/);
 assert.match(css,/@layer svHeaderBlend\s*\{/);
 assert.match(css,/\[data-sv-blended-header\]\{[\s\S]*?background:transparent!important/);
 assert.match(css,/\.sv-seamless-header-material\{[\s\S]*?pointer-events:none!important[\s\S]*?opacity:var\(--sv-header-opacity,0\)!important/);
 assert.match(css,/mask-image:linear-gradient\(to bottom,#000 0,#000 calc\(100% - 13px\),transparent 100%\)/);
 assert.match(js,/data-music-view=home\],\[data-music-view=player\]/);
 assert.match(js,/record\.material\?\.remove\(\)/);
 assert.match(js,/phase=top=>String\(Math\.max\(0,Math\.min\(1,top\/12\)\)\)/);
 assert.match(js,/if\(port\.contains\(record\.head\)\)return \['sticky','fixed'\]/);
});
test('queue picker and full measured headers keep one material and respond to native scroll',()=>{
 const queue=read('assets/seyveo-2030/music-queue.css'),nav=read('assets/seyveo-navigation-glass.css'),js=read('assets/seyveo-scroll-glass.js');
 assert.match(queue,/background:var\(--sv-picker-frost\)!important;[\s\S]*?opacity:var\(--sv-header-opacity,0\)!important/);
 assert.match(nav,/opacity:var\(--sv-full-glass-opacity,0\)!important/);
 assert.match(js,/if\(e.target===lastPort\)paintFull\(\)/);
 assert.match(js,/record\.port===port\|\|overlapping\(record,port\)/);
 assert.match(js,/ownership\.observe\(root,\{attributes:true,attributeFilter:\['class'\]\}\)/);
});
