const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('statistics has a dedicated mint/jade surface and full-period chart, without changing its source data',()=>{
 const css=read('assets/seyveo-2030/music-statistics.css'),index=read('index.html'),js=read('assets/seyveo-music-dock.js');
 assert.match(index,/music-statistics\.css\?v=20261224-replay-gallery-v3/);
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

test('all lower statistics groups share the same data-first panel and retain playable real tracks',()=>{
 const js=read('assets/seyveo-music-dock.js'),css=read('assets/seyveo-2030/music-statistics.css');
 assert.match(js,/const rankings=portraitEl\('div','sv-replay-rankings'\)/);
 assert.match(js,/const group=portraitPanel\(title\);group.classList.add\('sv-replay-ranking'\)/);
 assert.match(js,/if\(rankings.childElementCount\)out.append\(rankings\)/);
 assert.match(js,/music\(\)\?\.playIndexFromSearch\?\.\(current.index\)/);
 assert.match(js,/const duration=s=>s<60\?Math.floor\(s\)\+' сек\.':portraitDuration\(s\)/);
 assert.match(css,/sv-replay-ranking-list>\.sv-replay-row\+/);
 assert.match(css,/sv-portrait-legend-row\{/);
 assert.match(css,/sv-portrait-source-head\{/);
 assert.match(css,/\.sv-portrait-rhythm-row\)/);
 assert.match(css,/sv-replay-artist-art\{/);
 assert.match(css,/sv-music-browse-caption\{margin:16px/);
});

test('rankings use the same embedded artwork and indexed gallery as the media library',()=>{
 const js=read('assets/seyveo-music-dock.js'),css=read('assets/seyveo-2030/music-statistics.css');
 assert.match(js,/const scene=Number\.isInteger\(track\?\.index\)\?track\.index:coverHash/);
 assert.match(js,/fallbackCover\(art,\{artKey:track\?\.artKey\|\|fallbackKey,index:scene\}\)/);
 assert.match(js,/paintReplayCover\(art,match\|\|replayArtworkMatch/);
 assert.match(js,/paintReplayCover\(art,replayArtistArtwork/);
 assert.match(js,/matches.length===1\?matches\[0\]:null/);
 assert.match(js,/libraryByKey=new Map\(library.map\(track=>\[canonicalId\(track.artKey\),track\]\)\)/);
 assert.match(js,/if\(art.isConnected&&info\?\.artwork\)paintCover/);
 assert.match(css,/sv-replay-art\.sv-track-fallback\[data-sv-gallery\]\{background-image:var\(--sv-gallery-image\)/);
 assert.match(css,/sv-replay-art\.sv-track-fallback\[data-sv-gallery\]>svg\{display:none!important/);
 assert.doesNotMatch(css,/sv-replay-artist-art\{[^}]*background:var\(--sv-stats-center\)/);
});
