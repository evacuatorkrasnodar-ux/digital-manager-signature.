const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const page=read('index.html');
const controller=page.match(/<script id="sv-route-paint-controller">([\s\S]*?)<\/script>/)[1];
test('route paint fence survives rapid navigation and commits only the latest two-frame handoff',()=>{
 const dataset={},root={dataset,hasAttribute:k=>k==='data-sv-route-pending'&&'svRoutePending'in dataset},location={hash:'#home'};
 const frames=new Map(),timers=new Map(),handlers={},window={addEventListener:(name,fn)=>handlers[name]=fn};
 let id=0;
 vm.runInNewContext(controller,{window,location,document:{documentElement:root},
  requestAnimationFrame:fn=>{frames.set(++id,fn);return id},cancelAnimationFrame:i=>frames.delete(i),
  setTimeout:fn=>{timers.set(++id,fn);return id},clearTimeout:i=>timers.delete(i)});
 const paint=window.SEYVEO_ROUTE_PAINT,frame=()=>{const work=[...frames.values()];frames.clear();work.forEach(fn=>fn())};
 location.hash='#sayvi-music';handlers.hashchange();assert.equal(dataset.svRouteTarget,'music');assert.ok('svRoutePending'in dataset);
 paint.commit();frame();assert.ok('svRoutePending'in dataset);
 const stale=[...frames.values()][0];
 location.hash='#agenda';handlers.hashchange();assert.equal(dataset.svRouteTarget,'tasks');stale();assert.ok('svRoutePending'in dataset);
 paint.commit();frame();assert.ok('svRoutePending'in dataset);frame();assert.ok(!('svRoutePending'in dataset));
 location.hash='#home';paint.begin();paint.commit();frame();frame();assert.equal(dataset.svRouteTarget,'home');assert.ok(!('svRoutePending'in dataset));
 assert.equal(paint.page('#manage-feedback'),'manage');assert.equal(paint.page('#calendar'),'calendar');
});
test('router gates before page visibility and releases after controllers update; retired cascade stays removed',()=>{
 const sync=page.slice(page.indexOf('function syncAppPage(){'),page.indexOf('function goHome(){'));
 assert.ok(sync.indexOf('SEYVEO_ROUTE_PAINT?.begin')<sync.indexOf("$('homeHeader').hidden"));
 assert.ok(sync.indexOf('SEYVEO_ROUTE_PAINT?.commit')>sync.indexOf("window.dispatchEvent(new Event('seyveo:route-changed'))"));
 assert.ok(page.indexOf('sv-route-paint-guard')<page.indexOf('assets/seyveo-2030/surfaces.css'));
 const old=read('assets/living-space.js'),oldCss=read('assets/living-space.css');
 assert.doesNotMatch(old,/classList\.add\('sv-cascade'\)/);assert.doesNotMatch(oldCss,/\.sv-cascade/);
 assert.match(old,/hash==='#calendar'\|\|hash==='#agenda'/);
});

test('shared music player intent fences the ordinary Home scene and skips the signature flight',()=>{
 const wheel=read('assets/seyveo-home-music.js'),signature=read('assets/seyveo-signature-r162.js'),city=read('assets/seyveo-2030/interface.js');
 assert.match(wheel,/root.dataset.svSharedPlayerHandoff='opening'[\s\S]*?navigatePlayerRoute\('#home'\)/);
 assert.match(wheel,/function finishHandoff\(\)[\s\S]*?root.dataset.s30Scene!=='song'[\s\S]*?clearHandoff\(\)/);
 assert.match(wheel,/if\(handoff\)\{if\(!finishHandoff\(\)\)schedule\(\)/);
 assert.match(city,/document.addEventListener\('seyveo:shared-player-ready',sync\)/);
 assert.match(signature,/active&&previous===false&&!toPlayer/);
 assert.match(signature,/wasAway&&!toPlayer\)queueHomeFlight\('in',from\)/);
 assert.match(signature,/homeRoot.matches\('\.sv-home-music-wheel,\[data-sv-shared-player-handoff\]'\)/);
 assert.match(page,/html\[data-sv-shared-player-handoff\] body :is\(#homeHeader,#homePage[\s\S]*?opacity:0!important/);
 assert.match(page,/SEYVEO_COMMIT_SHARED_PLAYER_ROUTE=\(\)=>\{if\(lastSpaceRoute/);
});
test('all browse pages commit without old entrance fades, and native player/portals have explicit owners',()=>{
 const dock=read('assets/seyveo-music-dock.js'),pod=read('assets/seyveo-podcasts-v14.js');
 assert.doesNotMatch(dock,/motion.id='svMusicEnter'|motion.id='svRadioEnter'|function animateRadio/);
 assert.match(dock,/function cancelPageEntrances\(\)/);
 assert.match(dock,/active=false;music\(\)\?\.closePanels\?\.\(\)/);
 assert.match(dock,/function captureSharedReturn\(\)/);
 assert.match(dock,/const restored=pending==='shared-return'\?sharedReturn:null/);
 assert.match(dock,/if\(restored\)page.scrollTop/);
 assert.match(page,/#sayviMusicPage:not\(\[data-music-view=player\]\)>:is\(\.sv-now-ambient,\.sv-now-backdrop,#sayviMusicStage/);
 assert.match(page,/data-sv-route-target=music\]\) body :is\(#svPodcastViewport,#svVinylNav\)/);
 assert.match(pod,/else\{closePopups\(\);closeCatalogueContext\(\);clearTimeout\(appearanceNoticeTimer\)/);
});

test('retired black in-catalogue podcast player styles are removed, the portalled player owns its surface',()=>{
 assert.doesNotMatch(page,/#svMusicPodcasts\.sv-podcast-full-open[^{}]*\{[^}]*#151515/);
 assert.doesNotMatch(page,/#svMusicPodcasts #svPodcastPlayer:not\(\[hidden\]\)/);
 assert.match(page,/@layer svHeaderBlend,svRoutePaint;/);
});
