const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');

test('New releases are exclusively SEYVEO, no third-party cards or background fetches',async()=>{
 const source=read('assets/seyveo-discovery.js');assert.match(source,/const OWN_RELEASES_ONLY=true;/);
 // Execute actual guarded entry points without providing any network
 // adapter or legacy cache. They must return before accessing those.
 const blocks=[['async function check({force=false}={}){','function maybeCheck('],['function current(){','function postpone('],['async function checkSavedReleases(){','function ',true],['async function loadPublic(force=false){','// Navigation to the New tab']];
 for(const [start,end,short] of blocks){
  const at=source.indexOf(start);assert.ok(at>=0);
  // Only the first guard and actual return run; any missing return makes
  // the test throw because external state/fetch dependencies are absent.
  const body=source.slice(at,source.indexOf('\n',source.indexOf('\n',at)+1)+1)+'}';
  const name=start.match(/function (\w+)/)[1];
  const fn=new Function('OWN_RELEASES_ONLY',body+';return '+name+';')(true);
  assert.doesNotThrow(()=>fn());
  await fn();
 }
 assert.match(source,/function maybeCheck\(\)\{if\(OWN_RELEASES_ONLY\)return;/);
 assert.match(source,/async function preview\(r,anchor\)\{\s*if\(OWN_RELEASES_ONLY\)return;/);
 assert.match(source,/function pendingReminders\(\)\{\s*if\(OWN_RELEASES_ONLY\)return \[\];/);
 assert.match(source,/function listen\(payload\)\{\s*if\(!state\.enabled\)return false;/);
});
test('owned New page retains hero, uses clean light and dark canvas and shared dock mask',()=>{
 const index=read('index.html'),dock=read('assets/seyveo-music-dock.js'),css=read('assets/seyveo-2030/music-vinyl.css'),clear=read('assets/seyveo-2030/clear-dock.css');
 assert.match(index,/id="svMusicNew"[\s\S]*?class="sv-owned-release-intro"[\s\S]*?новая музыка артистов SEYVEO/);
 assert.match(dock,/const discovery=get\('sayviDiscoveryPanel'\);if\(discovery\)discovery.hidden=true;/);
 assert.match(css,/#sayviMusicPage\.sv-vinyl-ready\[data-music-view=new\]\{\s*--vin-page:var\(--sv-mint,#eaf5f2\);\s*background:var\(--vin-page\)!important;background-image:none!important;/);
 assert.match(css,/#sayviMusicPage\[data-music-view=new\] #sayviDiscoveryPanel\{display:none!important;visibility:hidden!important\}/);
 assert.match(clear,/\[data-music-view=new\],\[data-music-view=replay\]\)[\s\S]*?mask-image:var\(--sv-clear-dock-fade\)!important/);
 assert.match(clear,/body>#svVinylNav[\s\S]*?background:transparent!important;box-shadow:none!important/);
});
