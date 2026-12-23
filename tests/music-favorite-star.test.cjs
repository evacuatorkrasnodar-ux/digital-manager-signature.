const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('Music uses the actual SOUND SIGNATURE star geometry for the library, decks, queue, context and radio',()=>{
 const home=read('assets/seyveo-home-music.js');
 const reference=home.match(/favorite\.innerHTML='<svg[^']*?<path d="([^"]+)"/)[1];
 assert.ok(reference.startsWith('M11.78 3.08 Q12 2.56'));
 for(const file of ['index.html','assets/seyveo-music.js','assets/seyveo-music-dock.js','assets/seyveo-2030/music-vinyl.js','assets/seyveo-2030/music-queue.js','assets/seyveo-podcasts-v14.js']){
  const content=read(file);assert.ok(content.includes(reference),file);
  assert.doesNotMatch(content,/m12 2\.4 3\.06 6\.24|m12 2\.5 2\.9 6\.2|m12 3 2\.8 5\.7/,file);
 }
 const index=read('index.html');
 assert.match(index,/<svg class="sv-library-favorites-star" viewBox="0 0 24 24" fill="none" stroke="currentColor"/);
 assert.ok(index.indexOf('music-favorite-star.css')<index.indexOf('music-vinyl.css'));
});
test('thin outlines are distinct from selected emerald/pearl stars across the same visual scopes',()=>{
 const css=read('assets/seyveo-2030/music-favorite-star.css');
 assert.match(css,/fill:none!important;stroke:var\(--sv-star-outline\)!important;stroke-width:1\.5!important/);
 assert.match(css,/\[aria-pressed=true\]/);
 assert.match(css,/fill:var\(--sv-star-fill\)!important;stroke:var\(--sv-star-fill\)!important;stroke-width:1\.5!important/);
 assert.match(css,/sv-music-favorite-jade/);assert.match(css,/sv-music-favorite-pearl/);
 assert.match(css,/#svPodcastViewport/);assert.match(css,/\.sv-track-popover/);
});
