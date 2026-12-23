const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');

test('personal playlist art remains in place while the native swipe actions move to the caption',()=>{
 const css=read('assets/seyveo-2030/music-vinyl.css');
 const fixed=css.slice(css.indexOf('/* Playlist tiles stay square'));
 assert.match(fixed,/sv-pl-manage-row\{\s*overflow:visible!important;/);
 assert.match(fixed,/sv-pl-manage-row>button\.sv-pl-card\{\s*width:100%!important;max-width:100%!important;overflow:visible!important;\s*transform:none!important;/);
 assert.match(fixed,/sv-history-remove:not\(\[hidden\]\)\{\s*top:auto!important;bottom:0!important;right:0!important;transform:none!important;/);
 assert.match(fixed,/is-moving>button\.sv-history-remove\{\s*pointer-events:none!important;/);
 const engine=read('assets/seyveo-music-dock.js');
 assert.match(engine,/historySwipe\(b,\{title:p.name\},grid/);
 assert.match(engine,/more\.className='sv-pl-row-more'/);
 assert.match(engine,/openPlaylistCardMenu\(more,p,library\)/);
 assert.match(read('index.html'),/music-vinyl\.css\?v=20261223-sayvi-playlist-signature-v1/);
});
