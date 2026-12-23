const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
test('playlist playback controls choose ordered, shuffled and explicitly selected collections',()=>{
 const engine=read('assets/seyveo-music.js'),start=engine.indexOf('function playCollection('),end=engine.indexOf('function playFromSearch(',start);
 const a={id:'a'},b={id:'b'},c={id:'c'},calls=[];let remote=false,randomCalls=0,modeWrites=0;
 const env={remoteDevice:()=>remote,remoteControl:()=>{calls.push('remote');return true},localTracks:[a,b,c],favoriteId:t=>t.id,canonicalTrackId:x=>x,tracks:[],shuffle:true,persistModes:()=>modeWrites++,open:()=>{},switchTrack:(at,play)=>{calls.push([at,play]);return true},syncModes(){},Math:{floor:Math.floor,random:()=>{randomCalls++;return .8}}};
 vm.runInNewContext(engine.slice(start,end),env);
 assert.equal(env.playCollection(['a','b','a','c'],null,true,false),true);assert.equal(env.shuffle,false);assert.deepEqual(Array.from(env.tracks,x=>x.id),['a','b','c']);assert.deepEqual(calls.at(-1),[0,true]);
 assert.equal(env.playCollection(['a','b','c'],null,true,true),true);assert.equal(env.shuffle,true);assert.deepEqual(calls.at(-1),[2,true]);assert.equal(randomCalls,1);
 assert.equal(env.playCollection(['c','a'],'a',true,false),true);assert.deepEqual(Array.from(env.tracks,x=>x.id),['c','a']);assert.deepEqual(calls.at(-1),[1,true]);assert.equal(modeWrites,3);
 remote=true;assert.equal(env.playCollection(['a','b'],null,true,false),false);assert.notEqual(calls.at(-1),'remote');
});
test('playlist actions share the real context menu and use non-destructive membership removal',()=>{
 const js=read('assets/seyveo-music-dock.js'),detail=js.slice(js.indexOf(' function renderPlaylists('),js.indexOf('  const create=document.createElement',js.indexOf(' function renderPlaylists(')));
 assert.match(detail,/openPlaylistCardMenu\(more,selected,library,false\)/);
 assert.doesNotMatch(detail,/sv-pl-more-menu|historySwipe\(button,t,el|removeLibrary/);
 assert.match(detail,/saveLists\(personalLists\.map\(p=>p.id===scope\?\{\.\.\.p,ids:p.ids.filter\(id=>!keys.has\(canonicalId\(id\)\)\)\}:p\)\)/);
 assert.match(detail,/ids=>playPlaylistSongs\(ids\)/);
 assert.match(detail,/песни останутся в медиатеке/);
 assert.match(js,/if\(await remove\(chosen\)===false\)return;resetBulk\(\)/);
 assert.match(js,/if\(view==='library'&&libraryMode==='playlists'&&playlistOpen===p.id\)\{playlistEditor/);
 assert.match(js,/view==='library'&&\['overview','added','pinned','playlists'\].includes\(libraryMode\)/);
});
test('the reference glass menu and scrolling headers share canonical material',()=>{
 const vinyl=read('assets/seyveo-2030/music-vinyl.css'),index=read('index.html');
 assert.match(vinyl,/\.sv-track-popover:not\(\.sv-track-popover-embedded\)\{[\s\S]*?background:var\(--sv-frost-menu/);
 assert.match(vinyl,/Same header material as Tvoe napravlenie; only browsing\/list routes/);
 assert.match(vinyl,/sv-library-overview-active\)>header\.sv-music-head\{[\s\S]*?background:var\(--sv-frost-header/);
 assert.match(vinyl,/sv-bulk-row\[aria-pressed=true\] \.sv-bulk-mark\{[\s\S]*?color:#fff!important/);
 assert.match(index,/svPlaylistUnifiedGlassMenus/);
});
test('playlist detail has centered controls, independent count and accessible cover attribution',()=>{
 const js=read('assets/seyveo-music-dock.js'),css=read('assets/seyveo-2030/music-vinyl.css');
 assert.match(js,/el\.append\(cover,count,actions\)/);
 assert.doesNotMatch(js,/actions\.append\(count\)/);
 assert.match(js,/openHomeCardMenu\(b,p.name,trackCountLabel\(ids.length\),actions,includePlay\?null:playlistCredit\(p\)\)/);
 assert.match(js,/head\.append\(name,sub\);if\(credit\)head\.append\(credit\)/);
 assert.match(js,/a\.href=c\.source;.*a\.rel='noopener noreferrer'/);
 assert.match(css,/\.sv-pl-actions\{\s*display:flex!important;align-items:center!important;justify-content:center!important;flex-wrap:nowrap!important/);
 assert.match(css,/\.sv-pl-detail-count\{\s*display:block;align-self:center;text-align:center/);
 assert.match(css,/button\.sv-pl-apple-add\{color:var\(--vin-jade\)!important;font-weight:550!important;border-top:0!important\}/);
});
