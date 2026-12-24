const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const source=read('assets/seyveo-signature-r162.js'),css=read('assets/seyveo-2030/home-handoff.css'),page=read('index.html');
test('the flight gates both home visuals and every real docking surface without changing layout',()=>{
 assert.match(css,/\[data-sv-home-flight\][^{}]*#assistantButton[^{}]*#svVinylNav[^{}]*#svCalSayvi[^{}]*\{\s*clip-path:inset\(100%\)/);
 assert.match(css,/\[data-sv-home-flight\][^{}]*#orbCluster\{\s*opacity:0!important/);
 assert.match(css,/\[data-sv-home-flight=in\][^{}]*\.s30-quick-weather[^{}]*\.s30-agenda[^{}]*#svHomeFavorites[^{}]*\{\s*opacity:0!important/);
 assert.match(css,/canvas\[data-seyveo-signature=home\]:not\(\[data-signature-painted\]\)\{opacity:0/);
 assert.match(css,/canvas\[data-signature-painted\]\) \.s30-art \.s30-hello\{\s*opacity:0!important;visibility:hidden/);
});
test('route flight takes the current moving bounds on back and preserves the dock source through hash/layout race',()=>{
 assert.match(source,/const interrupted=homeFlight\?rectFor\(homeFlight.wrapper\):pendingFlight\?\.from\|\|null/);
 assert.match(source,/const from=interrupted\|\|\(active\?dockRect:homeRect\)/);
 assert.match(source,/if\(routeAway\)awayRoute=true;else if\(active\)awayRoute=false/);
 assert.match(source,/queueHomeFlight\('out',from\)/);
 assert.match(source,/queueHomeFlight\('in',from\)/);
 assert.match(source,/if\(homeFlight\)finishHomeFlight\(homeFlight,false,false\)/);
 assert.match(source,/if\(Math.hypot\(fx-tx,fy-ty\)<2&&Math.abs\(a-b\)<2\)return false/);
});
test('the flying image has a bounded lifetime and accepts a cached native frame or the existing porcelain artwork',()=>{
 assert.match(source,/if\(landing\?\.hasAttribute\('data-signature-painted'\)/);
 assert.match(source,/qualityContext\(visual\).drawImage\(landing,0,0\)/);
 assert.match(source,/visual=document.createElement\('img'\);visual.src=porcelainURL/);
 assert.match(source,/pendingFlight=null;homeFlight=f/);
 assert.match(source,/f.animation\?\.cancel\(\);f.wrapper.remove\(\);\s*clearFlightGate\(\)/);
 assert.doesNotMatch(source,/result.push\(homeFlight.target\)/);
 assert.match(source,/matchMedia\('\(prefers-reduced-motion: reduce\)'\).matches/);
 assert.match(page,/home-handoff\.css\?v=20261224-calendar-porcelain-dock-v1/);
 assert.match(page,/id="svCalSayvi" aria-label="Говорить с Сэйви"/);
 assert.match(page,/id="svNotebookDockSayvi" type="button" aria-label="Говорить с Сэйви"/);
});

test('Home miniature uses the exact Calendar porcelain face without resizing its button or changing flight gates',()=>{
 assert.match(css,/s30-home:not\(\[data-s30-scene=song\]\)[^{}]*\.s30-mini>img\{[\s\S]*?width:40px!important;height:40px!important/);
 assert.match(css,/#svCalendarTools>#svCalSayvi>img\{display:block;width:40px;height:40px;object-fit:contain/);
 assert.match(page,/id="svCalSayvi"[^>]*><img src="assets\/seyveo-2030\/sayvi-porcelain\.webp\?v=balanced-light-v6"/);
 assert.match(source,/const porcelainURL=new URL\('seyveo-2030\/sayvi-porcelain\.webp\?v=balanced-light-v6'/);
});
test('Normal shared dock paints only one resting porcelain and restores live canvas on presence',()=>{
 assert.match(source,/const animated=voiceUntil>performance.now\(\)&&!!voicePhase\|\|lastState==='music'\|\|pulseUntil>performance.now\(\)/);
 assert.match(source,/toggleAttribute\('data-r162-porcelain-rest',mode==='dock'&&!animated&&!!restingImage\?\.complete&&restingImage.naturalWidth>0\)/);
 assert.match(css,/#assistantButton#assistantButton\[data-r162-porcelain-rest\]>.sv-r162-dock-porcelain\{[\s\S]*?display:block!important/);
 assert.match(css,/#assistantButton#assistantButton\[data-r162-porcelain-rest\]>canvas\[data-seyveo-signature\]\{clip-path:inset\(100%\)!important\}/);
});
