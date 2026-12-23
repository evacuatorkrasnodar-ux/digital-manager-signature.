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
 assert.match(index,/sv-pl-sayvi-form:has\(\.sv-pl-sayvi-mic\[aria-pressed=true\]\)/);
 assert.match(index,/prefers-reduced-motion:reduce[^\n]*sv-pl-sayvi-wave/);
 assert.match(index,/seyveo-music-dock\.js\?v=20261223-sayvi-playlist-calm-v1/);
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

test('idle hero is calm and decoration responds only to dictation; selection is not play',()=>{
 const js=read('assets/seyveo-music-dock.js'),index=read('index.html');
 const source=js.slice(js.indexOf('  function renderSmart(){'),js.indexOf('  let editorError='));
 assert.match(source,/sv-pl-sayvi-rings"><i><\/i><i><\/i><\/span>/);
 assert.match(index,/\.sv-pl-sayvi-wave\{[^}]*opacity:0/);
 assert.match(index,/\.sv-pl-sayvi-rings i\{[^}]*opacity:0/);
 assert.match(index,/\.sv-pl-sayvi-mic\[aria-pressed=true\][^\n]*\{opacity:1\}/);
 assert.match(source,/submit\.textContent='Подобрать'/);
 assert.doesNotMatch(source,/M8 5v14l12-7z/);
});
