const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('the audio output sheet and PC consent use the approved shared frost surface',()=>{
 const js=read('assets/seyveo-music-smart.js'),css=js.slice(js.indexOf('/* Same matte material'),js.indexOf('d.head.append(style);d.body.append(routeDialog)'));
 assert.match(css,/:is\(#svSharedAudioOutput,\.sv-mconnect-dialog\)/);
 assert.match(css,/background:var\(--sv-frost-menu/);
 assert.match(css,/backdrop-filter:var\(--sv-frost-filter/);
 assert.match(css,/data-theme=dark/);
 assert.match(css,/sv-route-row\+\.sv-route-row\{border-top:1px solid var\(--sv-output-rule\)/);
 assert.match(css,/sv-route-body\{overflow-y:auto;min-height:0/);
 assert.match(css,/sv-route-row>svg\{[^}]*drop-shadow/);
 assert.match(css,/forced-colors:active/);
 assert.match(read('index.html'),/seyveo-music-smart\.js\?v=20261224-studio-volume-icon-v1/);
});
test('Connect retains native pairing guidance, explicit remote switching and output consent',()=>{
 const js=read('assets/seyveo-music-smart.js');
 assert.match(js,/if\(connect\.selectedDevice\?\.\(\)==='pc'\)\{routeMessage\(''\);connect\.selectDevice\('local'\);return\}/);
 assert.match(js,/connect\.selectDevice\('pc',state\)/);
 assert.match(js,/routeRow\('headphones','Колонки и наушники','Bluetooth · настройки устройства',\(\)=>routeMessage\(outputHelp\(\)\)\)/);
 assert.match(js,/audio\.webkitShowPlaybackTargetPicker\(\)/);
 assert.match(js,/mediaDevices\.selectAudioOutput\(\)/);
 assert.match(js,/routeOpener\?\.focus\?\.\(\{preventScroll:true\}\)/);
});
