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
 assert.match(js,/Макс\. Kp — не показатель здоровья/);
});
test('Home uses content-sized bottom sheet, not circle, with one close control and no duplicate station link',()=>{
 assert.match(js,/panel.className=homeMode\?'sv-weather-sheet':'sv-weather-peek'/);
 assert.match(js,/panel.setAttribute\('aria-modal','true'\)/);
 assert.match(js,/closeButton.addEventListener\('click',\(\)=>close\(\)\)/);
 assert.doesNotMatch(js,/sv-weather-sheet-more/);assert.doesNotMatch(js,/sv-weather-sheet-handle/);assert.match(js,/panel.addEventListener\('click',openDetails\)/);
 assert.match(css,/\.sv-weather-sheet\{[\s\S]*?height:auto;[\s\S]*?border-radius:26px 26px 0 0/);
 assert.match(css,/sv-weather-sheet-in .36s/);
 assert.match(read('assets/seyveo-2030/interface.css'),/sv-home-weather-preview:not\(\.sv-home-weather-sheet-open\) #stage #orbCluster/);
});

test('unique weather metrics use real source data, same reference pressure and valid missing state',()=>{
 const ctx={};vm.runInNewContext(js.slice(js.indexOf(' const weatherMetricNumber='),js.indexOf(' let solarSerial=')),ctx);
 const data={current:{time:'2026-12-26T06:15',apparent_temperature:2.9,relative_humidity_2m:73,pressure_msl:1017.1},daily:{time:['2026-12-26','2026-12-27'],apparent_temperature_min:[2,3],apparent_temperature_max:[5,9],sunrise:['2026-12-26T08:01','2026-12-27T08:01'],sunset:['2026-12-26T16:48','2026-12-27T16:48']},hourly:{time:['2026-12-27T00:00','2026-12-27T12:00'],relative_humidity_2m:[60,80],pressure_msl:[1000,1020]}};
 const live=ctx.extraWeatherReadings(data,'2026-12-26',true);
 assert.equal(live.mode,'На 06:15');assert.equal(live.feels,'3');assert.equal(live.humidity,'73');assert.equal(live.pressure,'763');
 const day=ctx.extraWeatherReadings(data,'2026-12-27',false);
 assert.equal(day.mode,'За день');assert.equal(day.feels,'3–9');assert.equal(day.humidity,'60–80');assert.equal(day.pressure,'750–765');
 assert.equal(day.rise,'2026-12-27T08:01');assert.equal(day.set,'2026-12-27T16:48');
 const missing=ctx.extraWeatherReadings(null,'2026-12-27',false);assert.equal(missing.feels,'—');assert.equal(missing.pressure,'—');assert.equal(missing.humidity,'—');
});
