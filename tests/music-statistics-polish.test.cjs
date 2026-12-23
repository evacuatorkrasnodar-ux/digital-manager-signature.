const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('statistics has a dedicated mint/jade surface and full-period chart, without changing its source data',()=>{
 const css=read('assets/seyveo-2030/music-statistics.css'),index=read('index.html'),js=read('assets/seyveo-music-dock.js');
 assert.match(index,/music-statistics\.css\?v=20261224-replay-jade-v1/);
 assert.match(css,/data-music-view=replay/);
 assert.match(css,/background:var\(--sv-stats-total\)/);
 assert.match(css,/background:var\(--sv-stats-panel\)/);
 assert.match(css,/grid-auto-columns:minmax\(0,1fr\)!important/);
 assert.match(css,/data-theme=dark/);
 assert.match(js,/portraitColors=\['#6688bc','#8a81bb','#69a4a4','#be91ad','#a4aabf','#b5a17b'\]/);
 assert.match(js,/col\.disabled=!e\.known/);
 assert.match(js,/col\.addEventListener\('click',\(\)=>\{detail\.textContent/);
 assert.match(js,/Часть прежних прослушиваний учтена только в общем итоге/);
});
