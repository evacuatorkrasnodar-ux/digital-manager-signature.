const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/interface.js'),'utf8');
function section(start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert.ok(a>=0 && b>a,start);
 return source.slice(a,b);
}

// Exercise the production forecast, gesture handlers and agenda with a fixed clock.
function launch(){
 const node=()=>({dataset:{},attrs:{},events:{},focus(){},setPointerCapture(){},matches:()=>false,
  setAttribute(k,v){this.attrs[k]=v},getAttribute(k){return this.attrs[k]},
  toggleAttribute(k,v){this.attrs[k]=v},addEventListener(k,f){this.events[k]=f}});
 const timeDial=node(),timeHit=node(),timeKnob=node(),timeSolar=node(),cityWeather=node(),clock=node(),weather=node(),compactWeather=node();
 const sky=node(),label={firstChild:{},lastChild:{}};
 Object.assign(weather,{firstElementChild:sky,lastElementChild:label});
 Object.assign(compactWeather,{firstElementChild:node(),children:[{},{}],lastElementChild:{}});
 const parts={strong:{},span:{}},line={...node(),querySelector:key=>parts[key]};
 const outlook=node(),outlookTitle={},outlookButtons=Array.from({length:7},()=>({...node(),children:[{},{},{},{},{lastElementChild:{}},{lastElementChild:{}}]}));
 const app={now:new Date('2026-12-21T20:43:00Z'),feed:null,requests:0,plans:[]};
 const context={app,outlook,outlookTitle,outlookButtons,outlookDays:{scrollLeft:0},queueOutlookRange:()=>{},timeDial,timeHit,timeKnob,timeSolar,cityWeather,clock,weather,compactWeather,cityButton:node(),line,sky,
  timeFace:{getBoundingClientRect:()=>({width:300,height:300,top:0,left:0})},
  window:{addEventListener(){},dispatchEvent(){},SEYVEO_CALENDAR_PICKER_DATA:{voiceSchedule:()=>app.plans},
   SAYVI_WEATHER:{getStationData:()=>app.feed,getForecast:key=>app.days?.[key],getDailyDetails:key=>app.details?.[key],refresh:()=>app.requests++}},
  root:{classList:{contains:s=>s==='s30-home'},dataset:{}},document:{},Event,
  svg:kind=>kind,setting:null,discreet:()=>app.private,read:()=>null,visibility:'enabled',
  setTimeout:()=>1,clearTimeout(){},matchMedia:()=>({matches:true})};
 vm.runInNewContext([
  section('const arcStart=', 'const xy='),
  section('let weatherOpen=', 'if(setting)setting.addEventListener'),
  section('clock.onclick=','const status=home.querySelector'),
  "function refresh(){date=iso(app.now);mode='day';forecast(app.now);agenda(app.now)}",
  'Object.assign(app,{refresh,close:endWeather,selected:hourPreview,solar:()=>solarMarks,night:isNight})'
 ].join('\n'),context);
 return Object.assign(app,{outlook,outlookTitle,outlookButtons,open:compactWeather.onclick,clock,timeDial,timeHit,timeKnob,timeSolar,cityWeather,weather,sky,line,
  key:key=>timeDial.events.keydown({key,preventDefault(){}})});
}

test('no station data still gives 24 hours, a refresh request and a working return to now',()=>{
 const app=launch();app.open();
 assert.equal(app.timeDial.hidden,false);
 assert.equal(app.requests,1);
 assert.equal(app.timeDial.attrs['aria-valuemax'],'24');
 app.key('ArrowRight');
 assert.equal(app.selected().key,'2026-12-22T00:00');
 assert.equal(app.clock.textContent,'00:00');
 assert.match(app.timeDial.attrs['aria-valuetext'],/Нет прогноза/);
 assert.equal(app.sky.innerHTML,'');
 app.key('End');
 assert.equal(app.selected().key,'2026-12-22T23:00');
 app.clock.onclick();assert.equal(app.selected(),null);
 app.close();assert.equal(app.timeDial.hidden,true);
});

test('missing forecast hours never inherit current weather or shift a selection on refresh',()=>{
 const app=launch();
 app.feed={hourly:{time:['2026-12-21T23:00','2026-12-22T01:00'],temperature_2m:[14,8],weather_code:[3,0]}};
 app.open();assert.equal(app.requests,0);
 app.key('ArrowRight');assert.equal(app.weather.dataset.hourTemp,'');
 assert.equal(app.weather.lastElementChild.lastChild.textContent,'Нет прогноза');
 app.feed.hourly.time.push('2026-12-22T00:00');
 app.feed.hourly.temperature_2m.push(0);app.feed.hourly.weather_code.push(3);
 app.refresh();assert.equal(app.weather.dataset.hourTemp,'0');
 assert.equal(app.clock.textContent,'00:00');
 app.key('ArrowRight');assert.equal(app.weather.dataset.hourTemp,'8');
 app.now=new Date('2026-12-21T21:05:00Z');app.refresh();
 assert.equal(app.timeDial.attrs['aria-valuenow'],'1');
 app.now=new Date('2026-12-21T22:01:00Z');app.refresh();
 assert.equal(app.selected(),null);
});

test('dragging without a feed still previews allowed plans and respects discreet mode',()=>{
 const app=launch();app.open();
 // Start on the right, inside the active arc, then drag down to six o'clock.
 const finger={button:0,pointerId:1,isPrimary:true,clientX:273,clientY:150,preventDefault(){}};
 app.timeHit.events.pointerdown(finger);
 const first=app.selected().ms;
 app.timeHit.events.pointermove({...finger,clientX:150,clientY:273});
 app.timeHit.events.pointerup({...finger,clientX:150,clientY:273});
 assert.ok(app.selected().ms>first);
 const selected=new Date(app.selected().ms);
 const date=[selected.getFullYear(),selected.getMonth()+1,selected.getDate()].join('-');
 app.plans=[{date,time:'23:55',title:'Private',privateBusy:true},{date,time:'23:59',title:'Call'}];
 app.refresh();assert.equal(app.line.title,'23:59 · Call');
 app.private=true;app.refresh();assert.match(app.line.title,/^Открыть календарь(?:,|$)/);assert.doesNotMatch(app.line.title,/Private|Call/);
});

test('the upper-right bead and every hour align with the touch arc in both directions',()=>{
 const app=launch();app.open();
 const location=step=>{
  const a=(-44+270*step/24)*Math.PI/180;
  const tilt=-28*Math.PI/180,c=Math.cos(tilt),s=Math.sin(tilt);
  const x=41*Math.cos(a),y=41*Math.sin(a);
  const u=(x*c+y*s)*1.018,v=(-x*s+y*c)*.901;
  return [50+c*u-s*v,50+s*u+c*v];
 };
 const point=step=>{
  const [x,y]=location(step);
  return {button:0,pointerId:7,isPrimary:true,preventDefault(){},
   clientX:3*x,clientY:3*y};
 };
 const atBead=step=>{
  const [x,y]=location(step);
  assert.equal(app.timeKnob.attrs.transform,'translate('+x.toFixed(3)+' '+y.toFixed(3)+')');
 };
 app.timeHit.events.pointerdown(point(0));
 assert.equal(app.selected(),null);
 atBead(0);
 for(let i=1;i<=24;i++){
  app.timeHit.events.pointermove(point(i));
  assert.equal(app.timeDial.attrs['aria-valuenow'],String(i));
  atBead(i);
  assert.equal(app.selected().ms,Date.parse('2026-12-21T20:00:00Z')+i*3600000);
 }
 for(let i=23;i>=0;i--){
  app.timeHit.events.pointermove(point(i));
  assert.equal(app.timeDial.attrs['aria-valuenow'],String(i));
  atBead(i);
 }
 app.timeHit.events.pointerup(point(0));assert.equal(app.selected(),null);
 app.timeHit.events.pointermove(point(5));assert.equal(app.selected(),null);
});

test('only the active pointer can end the hour marks, and closing also clears them',()=>{
 for(const end of ['pointerup','pointercancel','lostpointercapture','close']){
  const app=launch();app.open();
  const finger={button:0,pointerId:9,isPrimary:true,clientX:273,clientY:150,preventDefault(){}};
  app.timeHit.events.pointerdown(finger);
  assert.equal(app.timeDial.attrs['data-dragging'],true);
  app.timeHit.events.pointerup({...finger,pointerId:1});
  assert.equal(app.timeDial.attrs['data-dragging'],true);
  if(end==='close')app.close();else app.timeHit.events[end](finger);
  assert.equal(app.timeDial.attrs['data-dragging'],false,end);
 }
});

test('each weather scene has a contrasting, non-scaling rim and a separate wide touch target',()=>{
 const css=fs.readFileSync(path.join(__dirname,'../assets/seyveo-2030/interface.css'),'utf8');
 const luminance=hex=>{
  const [r,g,b]=hex.slice(1).match(/../g).map(pair=>parseInt(pair,16)/255)
    .map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
 };
 // Keep the palette per scene. A stronger shared visibility selector used to
 // apply daylight bronze on top of the night background.
 assert.equal(css.match(/--time-rim:/g).length,2);
 for(const [scene,surface] of [['day','#eef2f1'],['night','#103942']]){
  const block=css.split('[data-s30-scene='+scene+'] #orbCluster .s30-time-dial{')[1]?.split('}')[0];
  const rim=block?.match(/--time-rim:(#[\da-f]{6})/i)?.[1];
  assert.ok(rim,scene);
  const a=luminance(rim),b=luminance(surface);
  assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=3,scene);
 }
 assert.match(css,/\.s30-time-dial path\{[^}]*vector-effect:non-scaling-stroke/);
 assert.match(css,/\.s30-time-track\{stroke:var\(--time-rim\);stroke-width:[1-9][.\d]*px/);
 assert.match(css,/\.s30-time-hit\{[^}]*stroke-width:44px[^}]*pointer-events:stroke/);
 assert.match(css,/\.s30-time-dial\{touch-action:none\}/);
});


test('seven-day swipe outlook uses real dates and detailed forecast values, never invented',()=>{
 const app=launch();app.days={'2026-12-21':{max:5,min:-2,code:0},'2026-12-23':{max:3,min:0,code:95}};app.details={'2026-12-21':{rain:58,wind:3,direction:1},'2026-12-23':{rain:0,wind:0,direction:null}};app.open();
 assert.equal(app.outlook.hidden,false);assert.equal(app.outlookButtons.length,7);
 assert.equal(app.outlookButtons[0].dataset.date,'2026-12-21');assert.equal(app.outlookButtons[2].dataset.date,'2026-12-23');assert.equal(app.outlookButtons[6].dataset.date,'2026-12-27');assert.match(app.outlookButtons[6].attrs['aria-label'],/предварительный/);
 assert.equal(app.outlookButtons[0].children[2].textContent,'5°');assert.equal(app.outlookButtons[0].children[3].textContent,'−2°');
 assert.equal(app.outlookButtons[0].children[4].lastElementChild.textContent,'до 58%');assert.equal(app.outlookButtons[0].children[5].lastElementChild.textContent,'до 3 м/с · СВ');
 assert.equal(app.outlookButtons[2].children[4].lastElementChild.textContent,'до 0%');assert.equal(app.outlookButtons[2].children[5].lastElementChild.textContent,'до 0 м/с');
 assert.equal(app.outlookButtons[1].children[4].lastElementChild.textContent,'—');assert.equal(app.outlookButtons[1].disabled,true);assert.equal(app.outlookButtons[1].children[2].textContent,'—');
 assert.equal(app.outlookButtons[2].disabled,false);app.days={};app.refresh();
 assert.equal(app.outlookTitle.textContent,'Прогноз пока недоступен');app.close();assert.equal(app.outlook.hidden,true);
});

test('real sunrise and sunset mark exact forecast instants and determine illumination',()=>{
 const app=launch();
 app.now=new Date('2026-12-22T04:43:00Z'); // Moscow 07:43; sunrise 08:01
 app.feed={daily:{time:['2026-12-22','2026-12-23'],sunrise:['2026-12-22T08:01','2026-12-23T08:02'],sunset:['2026-12-22T16:48','2026-12-23T16:49']}};
 app.open();
 const marks=app.solar();assert.equal(marks.length,2);
 assert.equal(marks[0].kind,'sunrise');assert.equal(marks[0].time,'08:01');
 assert.ok(Math.abs(marks[0].fraction-(1+1/60)/24)<.00001);
 assert.equal(marks[1].kind,'sunset');assert.equal(marks[1].time,'16:48');
 assert.match(app.timeSolar.innerHTML,/data-solar="sunrise"/);assert.match(app.timeSolar.innerHTML,/data-solar="sunset"/);
 assert.match(app.timeDial.attrs['aria-label'],/восход.*08:01.*закат.*16:48/);
 assert.equal(app.night(),true);app.key('ArrowRight');assert.equal(app.selected().time,'08:00');assert.equal(app.night(),true);
 app.key('ArrowRight');assert.equal(app.selected().time,'09:00');assert.equal(app.night(),false);
 app.key('Home');app.now=new Date('2026-12-22T06:00:00Z');app.refresh();
 assert.equal(app.night(),false);assert.equal(app.solar()[0].kind,'sunset');assert.equal(app.solar()[1].time,'08:02');
 app.feed=null;app.refresh();assert.equal(app.solar().length,0);assert.equal(app.timeSolar.innerHTML,'');
});

test('city weather uses selected real WMO forecast and clears when unavailable or closed',()=>{
 const app=launch();app.now=new Date('2026-12-22T06:00:00Z');
 app.feed={hourly:{time:['2026-12-22T09:00','2026-12-22T10:00','2026-12-22T11:00','2026-12-22T12:00','2026-12-22T13:00','2026-12-22T14:00','2026-12-22T15:00'],temperature_2m:[3,4,0,3,7,5,4],weather_code:[3,61,73,45,0,95,51]},daily:{time:['2026-12-22'],sunrise:['2026-12-22T08:01'],sunset:['2026-12-22T16:48']}};
 app.open();assert.equal(app.cityWeather.dataset.weatherEffect,'cloud');
 for(const kind of ['rain','snow','fog','sun','storm','drizzle']){app.key('ArrowRight');assert.equal(app.cityWeather.dataset.weatherEffect,kind)}
 app.key('ArrowRight');assert.equal(app.cityWeather.dataset.weatherEffect,undefined);
 app.key('Home');assert.equal(app.cityWeather.dataset.weatherEffect,'cloud');app.close();assert.equal(app.cityWeather.dataset.weatherEffect,undefined);
});
