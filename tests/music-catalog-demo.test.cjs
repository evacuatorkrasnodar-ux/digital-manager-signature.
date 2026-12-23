const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const code=read('assets/seyveo-music.js');
test('native temporary preview uses the same switchTrack and restores the local selection without ingestion',()=>{
 const old={name:'Local'},file=new File(['fake'],'test.wav',{type:'audio/wav'});
 const calls=[],env={File,WeakMap,location:{protocol:'http:',host:'127.0.0.1:8790'},tracks:[old],localTracks:[old],index:0,catalogPreviewMeta:new WeakMap(),catalogPreviewBefore:null,audio:{currentTime:42,pause(){calls.push('pause')},removeAttribute(){},load(){}},shuffleOrder:[old],shufflePosition:0,homeMusicSession:true,hasPlayed:true,miniDismissed:false,libraryLoading:false,trackDescriptions:new Map(),remoteDevice:()=>null,Number,Array,previous:{},next:{},stopDiscoveryListen(){},mixCancel(){},safeRelease(){},resetChapters(){},setPlayerTitle(){},artist:{},updateFavorite(){},updatePlay(){},syncResume(){},hidePanels(){},switchTrack(at,autoplay,nav,seconds){calls.push([at,autoplay,seconds]);env.index=at;return true}};
 env.isCatalogPreview=()=>env.catalogPreviewMeta.has(env.tracks[env.index]);env.catalogDemoHost=()=>env.location.host==='127.0.0.1:8790';
 const start=code.indexOf('function studioPreviewCatalog('),end=code.indexOf('// Shared transport API',start);
 vm.runInNewContext(code.slice(start,end),env);
 assert.equal(env.studioPreviewCatalog(file,{id:'demo',title:'Demo',artists:['Artist']}),true);
 assert.equal(env.tracks[0],file);assert.deepEqual(env.localTracks,[old]);assert.equal(env.trackDescriptions.get(file).title,'Demo');assert.equal(env.isCatalogPreview(),true);
 assert.equal(env.closeCatalogPreview(),true);assert.equal(env.tracks[0],old);assert.equal(env.localTracks[0],old);assert.deepEqual(calls,[[0,true,undefined],'pause',[0,false,42]]);
 env.location.host='example.com';assert.equal(env.studioPreviewCatalog(file,{id:'demo',title:'Demo'}),false);
 assert.match(code,/file\.radio\|\|catalogPreviewMeta\.has\(file\)\|\|!Number\.isFinite\(seconds\)/);
 assert.match(code,/if\(file&&!file\.radio&&!catalogPreviewMeta\.has\(file\)\)\{recentFiles=/);
 assert.match(code,/function navigateTrack\(direction,automatic=false\)\{\s*if\(isCatalogPreview\(\)\)return false/);
 assert.doesNotMatch(code.slice(start,end),/\bingest\(|saveLibraryFiles\(|localTracks\.push\(/);
});
test('demo connector uses explicit loopback allowlist, native preview, measured progress and no storage',()=>{
 const source=read('assets/seyveo-2030/music-catalog-demo.js'),index=read('index.html');
 assert.match(source,/location\.protocol!=='http:'\|\|!\['127\.0\.0\.1:8790','localhost:8790'\]/);
 assert.match(source,/studioPreviewCatalog\?\.\(file,result\.track\)/);
 assert.match(source,/advance<=elapsed\*rate\+140/);
 assert.match(source,/audio\.addEventListener\('ended',\(\)=>\{if\(active\)void finish\(true\)\}\)/);
 assert.doesNotMatch(source,/localStorage|indexedDB|studioImport/);
 assert.match(index,/music-catalog-demo\.js\?v=20261223-catalog-port-v2/);
});

test('local app CSP permits only the fixed listener API path, not arbitrary loopback requests',()=>{
 const source=read('server/real-app-local.mjs');
 assert.match(source,/const localCatalogPilot='http:\/\/127\.0\.0\.1:8792\/api\/listener\/ http:\/\/localhost:8792\/api\/listener\/'/);
 assert.match(source,/medicalCatalog\+' '\+localCatalogPilot/);
});

test('catalog pilot never occupies the authenticated mobile gateway port',()=>{
 const demo=read('server/music-catalog/artist-demo.mjs'),gateway=read('server/iphone-private-gateway.mjs'),connector=read('assets/seyveo-2030/music-catalog-demo.js');
 assert.match(gateway,/SEYVEO_IPHONE_GATEWAY_PORT\|\|8791/);
 assert.match(demo,/startArtistDemo\(\{port:8792,sample:/);
 assert.match(connector,/u\.port!=='8792'/);
 assert.match(read('server/real-app-local.mjs'),/const HOST='127\.0\.0\.1',PORT=8790/);
 assert.match(read('server/real-app-local.mjs'),/if\(!localOrigin\(req\)\)return false/);
});
