const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('Sayvi playlist has one live command field, three illustrated presets and one review action',()=>{
 const js=read('assets/seyveo-music-dock.js'),index=read('index.html');
 const source=js.slice(js.indexOf('  function renderSmart(){'),js.indexOf('  let editorError='));
 assert.equal((source.match(/createElement\('textarea'\)/g)||[]).length,1);
 assert.match(source,/field\.rows=1/);
 assert.match(source,/hero\.className='sv-pl-sayvi-hero'/);
 assert.match(source,/\['В дорогу','В дорогу, добавь рок и поп'/);
 assert.match(source,/\['Любимые песни','Создай плейлист из любимых песен'/);
 assert.match(source,/\['Для отдыха','Для отдыха, добавь джаз и классику'/);
 assert.match(source,/name=parsed\.name\|\|'Мой микс';chosen=new Set\(parsed\.ids\);smartMode=false;renderEditor\(\)/);
 assert.match(source,/submit\.disabled=!field\.value\.trim\(\)/);
 assert.match(source,/smartPlaylistPreview\(field\.value,library\)/);
 assert.match(index,/prefers-reduced-motion:reduce[^\n]*sv-pl-sayvi-record/);
 assert.match(index,/seyveo-music-dock\.js\?v=20261223-sayvi-playlist-car-v1/);
});
test('all three presets select only real library records and unrecognized commands never fabricate music',()=>{
 const js=read('assets/seyveo-music-dock.js');
 const parser=new Function('window',js.slice(js.indexOf(' const plNorm='),js.indexOf(' function clearBulkHeader'))+';return parseSmartPlaylistRequest;')({});
 const library=[{title:'One',genre:'rock',artKey:'r',favorite:true},{title:'Two',genre:'pop',artKey:'p'},{title:'Three',genre:'jazz',artKey:'j'},{title:'Four',genre:'classical',artKey:'c'}];
 for(const [request,name,ids] of [['В дорогу, добавь рок и поп','В дорогу',['r','p']],['Создай плейлист из любимых песен','Любимые песни',['r']],['Для отдыха, добавь джаз и классику','Для отдыха',['j','c']]]){
  const result=parser(request,library);assert.equal(result.name,name);assert.deepEqual([...result.ids],ids);
 }
 assert.equal(parser('Неизвестный жанр',library).ids.size,0);
 assert.equal(parser('В дорогу, добавь рок и поп',[]).ids.size,0);
});

test('preview uses the actual command matches, never duplicates artwork and never invents tracks',()=>{
 const js=read('assets/seyveo-music-dock.js'),index=read('index.html');
 const preview=new Function('window',js.slice(js.indexOf(' const plNorm='),js.indexOf(' function clearBulkHeader'))+';return smartPlaylistPreview;')({});
 const library=[{title:'One',genre:'rock',artKey:'r',favorite:true,addedAt:4,artist:'A',album:'A'},{title:'Two',genre:'pop',artKey:'p',addedAt:3,artist:'A',album:'A'},{title:'Three',genre:'jazz',artKey:'j',addedAt:2},{title:'Four',genre:'classical',artKey:'c',addedAt:1}];
 assert.deepEqual(preview('',library).tracks.map(t=>t.artKey),['r','j','c']);
 assert.equal(preview('В дорогу, добавь рок и поп',library).count,2);
 assert.deepEqual(preview('В дорогу, добавь рок и поп',library).tracks.map(t=>t.artKey),['r']);
 assert.deepEqual(preview('Для отдыха, добавь джаз и классику',library).tracks.map(t=>t.artKey),['j','c']);
 assert.deepEqual(preview('Создай плейлист из любимых песен',library).tracks.map(t=>t.artKey),['r']);
 assert.equal(preview('Неизвестный жанр',library).count,0);
 assert.equal(preview('',[]).tracks.length,0);
 const source=js.slice(js.indexOf('  function renderSmart(){'),js.indexOf('  let editorError='));
 assert.doesNotMatch(source,/sv-pl-sayvi-orb|playCollection|sv-pl-sayvi-wave/);
 assert.match(source,/renderPreview\(\);/);
 assert.match(index,/sv-pl-sayvi-art\.sv-track-fallback\[data-sv-gallery\]/);
});

test('command field uses reference pearl glass without altering voice hit target',()=>{
 const index=read('index.html');const css=index.match(/<style id="svPlaylistSayviV7">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/\.sv-pl-sayvi-input-wrap\{[^}]*border-radius:30px[^}]*box-shadow:inset[^}]*backdrop-filter:blur\(14px\)/);
 assert.match(css,/\.sv-pl-sayvi-input-wrap:focus-within\{outline:2px/);
 assert.match(css,/button\.sv-pl-sayvi-mic\{[^}]*width:44px!important;height:44px!important/);
 assert.match(css,/prefers-reduced-transparency:reduce/);
});

test('glass middle has a transparent layer, not a solid paint fill',()=>{
 const index=read('index.html');const css=index.match(/<style id="svPlaylistSayviV7">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/\.sv-pl-sayvi-input-wrap\{[^}]*rgba\(61,101,88,\.045\) 72%/);
 assert.match(css,/html\[data-theme=dark\][^\n]*\.sv-pl-sayvi-input-wrap\{[^}]*rgba\(195,241,234,\.05\) 40%/);
 assert.match(css,/textarea\.sv-pl-sayvi-input\{[^}]*background:transparent!important/);
});

test('optical glass has soft shoulder reflections and shadow while the middle remains translucent',()=>{
 const css=read('index.html').match(/<style id="svPlaylistSayviV7">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/\.sv-pl-sayvi-input-wrap\{[^}]*radial-gradient\(ellipse at 50% 45%,transparent 55%/);
 assert.match(css,/\.sv-pl-sayvi-input-wrap\{[^}]*rgba\(255,255,255,\.78\) 0%[^}]*rgba\(61,101,88,\.045\) 72%/);
});

test('capsule typography and microphone match reference proportions without growing touch control',()=>{
 const css=read('index.html').match(/<style id="svPlaylistSayviV7">([\s\S]*?)<\/style>/)[1];
 assert.match(css,/textarea\.sv-pl-sayvi-input\{[^}]*font:400 clamp\(16px,5.05vw,21px\)/);
 assert.match(css,/button\.sv-pl-sayvi-mic svg\{width:28px;height:28px/);
 assert.match(css,/@media\(max-width:350px\)[^\n]*font-size:15px!important/);
});

test('road preset shares the visible professional Profile Lab car and preview count is visually hidden',()=>{
 const js=read('assets/seyveo-music-dock.js'),runtime=read('assets/seyveo-soundlab-runtime.js'),index=read('index.html');
 const icon=js.match(/const roadCarIcon='(<svg[^']+<\/svg>)'/)[1];
 assert.match(icon,/viewBox="0 0 52 34"/);
 const path=icon.match(/<path[^>]+>/)[0];
 assert.ok(runtime.includes(path.replaceAll('"','\\"')));
 const css=index.match(/<style id="svPlaylistSayviV7">([\s\S]*?)<\/style>/)[1];
 assert.doesNotMatch(css,/\.sv-pl-sayvi-records::before/);
 assert.match(css,/\.sv-pl-sayvi-preview-label\{position:absolute;width:1px;height:1px/);
 assert.match(css,/\[data-count="0"\]\) \.sv-pl-sayvi-preview-label\{position:static/);
});
