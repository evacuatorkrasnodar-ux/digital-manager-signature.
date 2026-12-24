const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('one Home chooser stylesheet owns the complete curtain and native scrollport',()=>{
 const old=read('assets/seyveo-home-favorites.css'),css=read('assets/seyveo-home-chooser.css'),html=read('index.html');
 assert.doesNotMatch(old,/#svHomeFavoritesEditor|\.sv-home-favorites-(?:editor|pinned|views|tabs|auto|group-label)/);
 assert.match(html,/@layer svHomeChooser,svHeaderBlend,svRoutePaint,svNotebookSignature;/);
 assert.equal((html.match(/<link[^>]*seyveo-home-chooser\.css/g)||[]).length,1);
 assert.match(css,/@layer svHomeChooser\s*\{/);
 assert.match(css,/\.sv-home-favorites-views\{[^}]*overflow:auto!important/);
 assert.match(css,/\.sv-home-favorites-tabs:not\(\[data-sv-motion-ready\]\)>button\[aria-selected=true\]/);
 assert.match(css,/\.sv-home-favorites-tabs\[data-sv-motion-ready\]>button\{background:transparent!important/);
});

test('same lightweight launchers, pinned counter and scrolling focus preserve selection',()=>{
 const js=read('assets/seyveo-home-favorites.js'),css=read('assets/seyveo-home-chooser.css');
 assert.match(js,/pinned.append\(head,tabbar,options\);views.append\(grid\)/);
 assert.match(js,/views.scrollTop=scrollTop/);
 assert.match(js,/dialog.show\(\);pinned.focus\(\{preventScroll:true\}\)/);
 assert.match(js,/\['Блокнот',noteTools\]/);
 assert.match(js,/dataset.shortcutId=app.id/);
 assert.match(css,/stroke-width:1\.42px!important;vector-effect:non-scaling-stroke!important/);
 assert.match(css,/svg\[data-launcher-icon="music"\] \[data-ink="accent"\]\{fill:none!important\}/);
});
