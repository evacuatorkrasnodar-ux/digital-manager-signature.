const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/seyveo-agenda-weather.js'),'utf8');
const code=source.slice(source.indexOf(' function dailyDetails(date){'),source.indexOf(' function paint(){',source.indexOf(' function dailyDetails(date){')));
function read(data,date='2026-12-26'){
 const ctx={getStationDataSafe:()=>data};vm.runInNewContext(code,ctx);
 return JSON.parse(JSON.stringify(ctx.dailyDetails(date)));
}
test('daily forecast uses published max probability and wind speed in m/s, bearing of strongest hour',()=>{
 const data={daily:{time:['2026-12-26','2026-12-27'],precipitation_probability_max:[58,25],wind_speed_10m_max:[10.8,7.2]},hourly:{time:['2026-12-26T01:00','2026-12-26T08:00','2026-12-27T14:00'],precipitation_probability:[15,58,25],wind_speed_10m:[3.6,10.8,7.2],wind_direction_10m:[180,45,270]}};
 assert.deepEqual(read(data),{rain:58,wind:3,direction:1});
 assert.deepEqual(read(data,'2026-12-27'),{rain:25,wind:2,direction:6});
});
test('hourly fallback, unit conversion, calm, incomplete and missing forecasts',()=>{
 const data={daily:{time:['2026-12-26'],precipitation_probability_max:[null]},hourly_units:{wind_speed_10m:'m/s'},hourly:{time:['2026-12-26T01:00','2026-12-26T08:00'],precipitation_probability:[0,80],wind_speed_10m:[0,2.4],wind_direction_10m:[90,360]}};
 assert.deepEqual(read(data),{rain:80,wind:2.4,direction:0});
 data.daily.wind_speed_10m_max=[36];assert.deepEqual(read(data),{rain:80,wind:10,direction:null});
 data.daily.wind_speed_10m_max=[0];data.hourly.wind_speed_10m=[0,0];assert.deepEqual(read(data),{rain:80,wind:0,direction:null});
 assert.deepEqual(read(null),{rain:null,wind:null,direction:null});
 assert.deepEqual(read(data,'2026-12-28'),{rain:null,wind:null,direction:null});
});
