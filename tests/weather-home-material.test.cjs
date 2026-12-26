const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const css=read('assets/seyveo-2030/interface.css'),js=read('assets/seyveo-2030/interface.js'),page=read('index.html');
test('weather back is an open stroked chevron in both palettes, not a filled triangle',()=>{
 assert.match(js,/arrow\.setAttribute\('fill','none'\);arrow\.setAttribute\('stroke','currentColor'\)/);
 assert.match(css,/\.s30-weather-back>svg path\{[\s\S]*?fill:none!important;stroke:currentColor!important/);
 assert.match(css,/\.s30-weather-back>svg\{width:26px!important;height:26px!important/);
});
test('day and night use original city renders, with the actual Home porcelain pass on daylight',()=>{
 assert.match(css,/\.s30-art \.s30-day\{[\s\S]*?background-image:url\("city.webp"\)/);
 assert.match(css,/\.s30-art \.s30-day\{[\s\S]*?city-sphere-day-mask.svg/);
 assert.match(css,/\.s30-art \.s30-night\{[\s\S]*?city-night-winter.webp/);
 assert.doesNotMatch(css,/data-s30-scene=day[^{}]*\.s30-night::after/);
 assert.match(css,/\.s30-art \.s30-day::after\{[\s\S]*?background:url\("sayvi-porcelain\.webp\?v=balanced-light-v6"\) center\/100% 100% no-repeat/);
 assert.match(css,/\.s30-art \.s30-day::after\{[\s\S]*?city-porcelain-mask\.svg[\s\S]*?mix-blend-mode:normal;opacity:\.96/);
 assert.doesNotMatch(css,/\.s30-art \.s30-day::before\{/);
});
test('one optical diameter and a separate forecast grid apply to both weather scenes',()=>{
 assert.match(css,/--s30-weather-optic:calc\(var\(--s30-hero-side\)\*\.905\)/);
 assert.match(css,/width:112\.871287%;height:110\.290237%/);
 assert.match(css,/width:134\.031414%;height:111\.386139%/);
 assert.match(js,/<span class="s30-weather-shell"><i class="s30-day"><\/i><i class="s30-night"><\/i><\/span>/);
 assert.match(css,/\.s30-weather-shell\{[\s\S]*?width:var\(--s30-weather-optic\);height:var\(--s30-weather-optic\)/);
 assert.match(css,/prefers-reduced-motion:no-preference\)[\s\S]*?animation:s30-weather-look 32s/);
 assert.equal(css.match(/grid-template-rows:calc\(8\.5% \+ var\(--s30-composition-drop\)\) 7\.5% 5\.5% 35% 9% 22\.5% calc\(12% - var\(--s30-composition-drop\)\)\!important/g).length,2);
 assert.match(css,/\[data-s30-scene=day\],\[data-s30-scene=night\]\) #homePage #stage #orbCluster\{grid-area:2\/1\/6\/2!important/);
 assert.match(css,/--s30-hero-side:min\(74vw/);
 assert.match(css,/\.s30-outlook-days\{display:grid;grid-auto-flow:column;grid-auto-columns:calc\(\(100% - 8px\)\/3\)/);
 assert.match(css,/scroll-snap-type:x mandatory/);
 assert.match(js,/Array\.from\(\{length:7\},\(\)=>\{/);
 assert.doesNotMatch(css,/\.s30-art\{\s*transform:translate\(-50%,-50%\) scale\(1\.11,1\.05\)/);
});
test('day and night share the same stationary Home relief and backing instead of moving a separate background',()=>{
 assert.match(js,/make\(home,'span','s30-weather-night-wash'\)/);
 assert.match(css,/background:var\(--sv-midnight,#062529\);opacity:0;transition:opacity .4s ease/);
 assert.match(css,/\[data-s30-scene=night\],\[data-s30-scene=hello\]\[data-theme=dark\]\) #homePage>\.s30-weather-night-wash\{opacity:1\}/);
 assert.match(css,/\[data-s30-scene=hello\],\[data-s30-scene=day\],\[data-s30-scene=night\]\) #homePage::before\{transition:opacity .4s ease/);
 assert.match(page,/interface\.css\?v=[^"\s]*living-city-v1/);
});

test('measured alpha bounds register each original image to the same optical square',()=>{
 const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,`${a} vs ${b}`);
 near(1.34031414*382/512,1);near(1.11386139*404/450,1);
 near(1.12871287*1111/1254,1);near(1.10290237*1137/1254,1);
 near(.50195313,(66+448)/2/512);near(.47555556,(12+416)/2/450);
 near(.49322169,(63+1174)/2/1254);near(.49641148,(54+1191)/2/1254);
});

test('night weather launchers and dock use dark player porcelain without changing the day palette',()=>{
 const world=read('assets/seyveo-world-axis.css');
 assert.match(world,/\.s30-home\[data-s30-scene=night\][^\n]*#svHomeFavorites/);
 assert.match(world,/stroke:url\("#sv-weather-pearl-24"\) #f1ece4!important/);
 assert.match(world,/stroke:url\("#sv-weather-pearl-64"\) #f1ece4!important/);
 assert.match(page,/id="sv-weather-pearl-24" href="#sv-signature-control-pearl" gradientUnits="userSpaceOnUse"/);
 assert.match(page,/id="sv-weather-pearl-64" href="#sv-signature-control-pearl" gradientUnits="userSpaceOnUse"/);
 assert.match(page,/seyveo-world-axis\.css\?v=20261224-night-weather-pearl-v15/);
});

test('city effects are restricted to separately registered masks inside the unchanged sphere',()=>{
 assert.match(js,/<clipPath id="s30-city-weather-day"><path d="M22/);
 assert.match(js,/<clipPath id="s30-city-weather-night"><path d="M24/);
 assert.match(css,/data-s30-scene=day\] \.s30-city-weather-window\{clip-path:url\("#s30-city-weather-day"\)/);
 assert.match(css,/data-s30-scene=night\] \.s30-city-weather-window\{clip-path:url\("#s30-city-weather-night"\)/);
 assert.match(css,/data-s30-scene=night\] \.s30-weather-shell>\.s30-city-weather\[data-weather-effect\]\{\s*--city-rain-ink:#a9d8e6/);
 assert.match(css,/\.s30-city-weather\[data-paused\] \*\{animation-play-state:paused!important\}/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{\.s30-city-weather \*\{animation:none!important\}/);
});
