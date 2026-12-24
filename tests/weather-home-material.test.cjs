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
test('day and night use independent original renders, with the Home porcelain reflection only on day',()=>{
 assert.match(css,/\.s30-art \.s30-day\{[\s\S]*?background-image:url\("city.webp"\)/);
 assert.match(css,/\.s30-art \.s30-day\{[\s\S]*?city-sphere-day-mask.svg/);
 assert.match(css,/\.s30-art \.s30-night\{[\s\S]*?city-night-winter.webp/);
 assert.doesNotMatch(css,/data-s30-scene=day[^{}]*\.s30-night::after/);
 assert.match(css,/\.s30-art \.s30-day::after\{[\s\S]*?sayvi-porcelain.webp\?v=balanced-light-v6/);
 assert.match(css,/\.s30-art \.s30-day::before,\.s30-art \.s30-day::after\{[\s\S]*?city-porcelain-mask.svg/);
});
test('one Home optical diameter and stationary content grid apply to both weather scenes',()=>{
 assert.match(css,/--s30-weather-optic:calc\(var\(--s30-hero-side\)\*\.905\)/);
 assert.match(css,/width:calc\(var\(--s30-weather-optic\)\*1\.1287\);height:calc\(var\(--s30-weather-optic\)\*1\.1029\)/);
 assert.match(css,/width:calc\(var\(--s30-weather-optic\)\*1\.3403\);height:calc\(var\(--s30-weather-optic\)\*1\.10294\)/);
 assert.equal(css.match(/grid-template-rows:calc\(8\.5% \+ var\(--s30-composition-drop\)\) 7\.5% 5\.5% 35% 9% 22\.5% calc\(12% - var\(--s30-composition-drop\)\)\!important/g).length,2);
 assert.match(css,/\[data-s30-scene=day\],\[data-s30-scene=night\]\) #homePage #stage #orbCluster\{grid-area:2\/1\/6\/2!important/);
 assert.doesNotMatch(css,/\.s30-art\{\s*transform:translate\(-50%,-50%\) scale\(1\.11,1\.05\)/);
});
test('day and night share the same stationary Home relief and backing instead of moving a separate background',()=>{
 assert.match(js,/make\(home,'span','s30-weather-night-wash'\)/);
 assert.match(css,/background:var\(--sv-midnight,#062529\);opacity:0;transition:opacity .4s ease/);
 assert.match(css,/\[data-s30-scene=night\],\[data-s30-scene=hello\]\[data-theme=dark\]\) #homePage>\.s30-weather-night-wash\{opacity:1\}/);
 assert.match(css,/\[data-s30-scene=hello\],\[data-s30-scene=day\],\[data-s30-scene=night\]\) #homePage::before\{transition:opacity .4s ease/);
 assert.match(page,/interface\.css\?v=20261224-weather-one-material-v1/);
});
