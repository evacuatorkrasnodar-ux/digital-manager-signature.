const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const js=read('assets/seyveo-weather-peek.js'),css=read('assets/seyveo-weather-peek.css');
const ctx={};vm.runInNewContext(js.slice(js.indexOf(' function magneticLevel(kp){'),js.indexOf(' function open({anchor,date,origin,rebuild=false}={}')),ctx);
test('NOAA magnetic storm levels and missing values remain geophysical not medical',()=>{
 assert.equal(ctx.magneticLevel(null).level,'unknown');assert.equal(ctx.magneticLevel(9.1).level,'unknown');assert.equal(ctx.magneticLevel(-1).level,'unknown');
 assert.equal(ctx.magneticLevel(0).level,'quiet');assert.equal(ctx.magneticLevel(3.67).level,'quiet');assert.equal(ctx.magneticLevel(4).level,'active');assert.equal(ctx.magneticLevel(4.67).level,'active');
 for(let g=1;g<=5;g++){const state=ctx.magneticLevel(g+4);assert.equal(state.level,'storm');assert.match(state.label,new RegExp('^G'+g+' ·'))}
 assert.match(js,/Kp не является медицинским показателем и не предсказывает самочувствие/);
});
test('Home uses content-sized bottom sheet, not circle, with explicit close and preserved full station',()=>{
 assert.match(js,/panel.className=homeMode\?'sv-weather-sheet':'sv-weather-peek'/);
 assert.match(js,/panel.setAttribute\('aria-modal','true'\)/);
 assert.match(js,/closeButton.addEventListener\('click',\(\)=>close\(\)\)/);
 assert.match(js,/details.addEventListener\('click',openDetails\)/);
 assert.match(css,/\.sv-weather-sheet\{[\s\S]*?height:auto;[\s\S]*?border-radius:26px 26px 0 0/);
 assert.match(css,/sv-weather-sheet-in .36s/);
 assert.match(read('assets/seyveo-2030/interface.css'),/sv-home-weather-preview:not\(\.sv-home-weather-sheet-open\) #stage #orbCluster/);
});
