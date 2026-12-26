/* SEYVEO / Sayvi Weather for the compact agenda.
   Same-origin weather feed works inside previews with connect-src 'self'.
   Weather data is refreshed upstream; the browser never fabricates temperatures. */
(()=>{
 'use strict';
 const CACHE_KEY='seyveo.agenda-weather.cache.v2';
 const LOCATION_KEY='seyveo.agenda-weather.location.v1';
 const FEED_URL='assets/seyveo-weather-krasnodar.json';
 const REFRESH_MS=75*60*1000;
 // Keep a verified forecast available through a short scheduled-feed outage.
 const STALE_MS=36*60*60*1000;
 const DEFAULT_LOCATION=Object.freeze({name:'Краснодар',latitude:45.0355,longitude:38.9753});
 let location=readLocation();
 let days=new Map();
 let station=null;
 let geomagnetic=null;
 let updatedAt=0;
 let lastAttemptAt=0;
 let inFlight=null;
 let sourcePopover=null;
 const touchWeather=window.matchMedia?.('(hover: none) and (pointer: coarse)');

 function closeSourcePopover(){
  if(!sourcePopover)return;
  sourcePopover.badge.setAttribute('aria-expanded','false');
  sourcePopover.node.remove();
  sourcePopover=null;
 }
 function toggleSourcePopover(badge){
  if(sourcePopover?.badge===badge){closeSourcePopover();return;}
  closeSourcePopover();
  const bubble=document.createElement('div');
  bubble.className='sv-agenda-weather-popover';
  bubble.setAttribute('role','dialog');
  bubble.setAttribute('aria-label','Источник прогноза погоды');
  const label=document.createElement('span');
  label.className='sv-agenda-weather-popover-label';
  label.textContent='Источник прогноза';
  const links=document.createElement('div');
  links.className='sv-agenda-weather-popover-links';
  const provider=document.createElement('a');
  provider.href='https://open-meteo.com/';
  provider.target='_blank';provider.rel='noopener noreferrer';
  provider.textContent='Open-Meteo ↗';
  const license=document.createElement('a');
  license.href='https://creativecommons.org/licenses/by/4.0/';
  license.target='_blank';license.rel='noopener noreferrer';
  license.textContent='CC BY 4.0';
  links.append(provider,license);bubble.append(label,links);
  document.body.append(bubble);
  const rect=badge.getBoundingClientRect();
  const edge=Math.max(10,window.innerWidth-rect.right);
  bubble.style.right=edge+'px';
  bubble.style.top=(rect.bottom+bubble.offsetHeight+8>window.innerHeight?
   Math.max(8,rect.top-bubble.offsetHeight-7):rect.bottom+7)+'px';
  badge.setAttribute('aria-expanded','true');
  sourcePopover={badge,node:bubble};
 }
 function enableMobileSource(badge){
  if(!touchWeather?.matches||badge.dataset.weatherSourceReady)return;
  badge.dataset.weatherSourceReady='true';
  badge.setAttribute('role','button');
  badge.setAttribute('tabindex','0');
  badge.setAttribute('aria-haspopup','dialog');
  badge.setAttribute('aria-expanded','false');
  badge.addEventListener('click',event=>{
   event.preventDefault();event.stopPropagation();toggleSourcePopover(badge);
  });
  badge.addEventListener('keydown',event=>{
   if(event.key==='Enter'||event.key===' '){
    event.preventDefault();event.stopPropagation();toggleSourcePopover(badge);
   }
  });
 }

 function enableTodayPeek(badge,heading){
  if(badge.dataset.svTodayWeatherReady)return;
  badge.dataset.svTodayWeatherReady='1';
  badge.setAttribute('role','button');
  badge.setAttribute('tabindex','0');
  badge.setAttribute('aria-haspopup','dialog');
  badge.setAttribute('aria-expanded','false');
  const activate=()=>{
   if(heading.dataset.today!=='true')return;
   window.SEYVEO_WEATHER_PEEK?.open?.({
    anchor:badge,date:heading.dataset.weatherDate,origin:'agenda'
   });
  };
  badge.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();activate();});
  badge.addEventListener('keydown',event=>{
   if(event.key==='Enter'||event.key===' '){
    event.preventDefault();event.stopPropagation();activate();
   }
  });
 }
 function validLocation(input){
  if(!input||typeof input.name!=='string'||!input.name.trim()||
    !Number.isFinite(input.latitude)||!Number.isFinite(input.longitude)||
    Math.abs(input.latitude)>90||Math.abs(input.longitude)>180)return null;
  return {name:input.name.trim().slice(0,80),latitude:input.latitude,longitude:input.longitude};
 }
 function readLocation(){
  try{return validLocation(JSON.parse(localStorage.getItem(LOCATION_KEY)))||DEFAULT_LOCATION;}
  catch(_){return DEFAULT_LOCATION;}
 }
 function locationId(loc){return loc.latitude.toFixed(4)+','+loc.longitude.toFixed(4);}
 function validStation(value){
  const current=value?.current,hourly=value?.hourly;
  return current&&Number.isFinite(current.temperature_2m)&&
   typeof current.time==='string'&&
   Array.isArray(hourly?.time)&&hourly.time.length>=24&&
   Array.isArray(hourly.temperature_2m)&&
   hourly.temperature_2m.length===hourly.time.length&&
   Array.isArray(hourly.weather_code)&&
   hourly.weather_code.length===hourly.time.length&&
   typeof hourly.time[0]==='string';
 }
 function validGeomagnetic(value){
  const timestamp=Date.parse(value?.fetched_at||'');
  return value?.source==='NOAA SWPC'&&Number.isFinite(timestamp)&&
   Date.now()-timestamp>=-300000&&Date.now()-timestamp<STALE_MS&&
   Array.isArray(value.days)&&value.days.length>0&&value.days.length<13&&
   value.days.every(item=>item&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&
    Number.isFinite(item.kp)&&item.kp>=0&&item.kp<=9&&
    ['observed','estimated','predicted'].includes(item.status));
 }
 function readCache(){
  try{
   const cached=JSON.parse(localStorage.getItem(CACHE_KEY));
   if(!cached||cached.location!==locationId(location)||!Array.isArray(cached.days)||
      !Number.isFinite(cached.updatedAt)||Date.now()-cached.updatedAt>STALE_MS)return;
   days=new Map(cached.days.filter(pair=>Array.isArray(pair)&&/^\d{4}-\d{2}-\d{2}$/.test(pair[0])&&
    Number.isFinite(pair[1]?.max)&&Number.isFinite(pair[1]?.min)&&Number.isFinite(pair[1]?.code)));
   station=validStation(cached.station)?cached.station:null;
   geomagnetic=validGeomagnetic(cached.geomagnetic)?cached.geomagnetic:null;
   updatedAt=cached.updatedAt;
  }catch(_){/* storage disabled or outdated */}
 }
 function saveCache(){
  try{localStorage.setItem(CACHE_KEY,JSON.stringify({location:locationId(location),updatedAt,days:[...days],station,geomagnetic}));}
  catch(_){/* weather still works without storage */}
 }
 function condition(code){
  if(code===0)return ['sun','ясно'];
  if(code===1||code===2)return ['partly','переменная облачность'];
  if(code===3)return ['cloud','облачно'];
  if(code===45||code===48)return ['fog','туман'];
  if(code>=51&&code<=67||code>=80&&code<=82)return ['rain','дождь'];
  if(code>=71&&code<=77||code>=85&&code<=86)return ['snow','снег'];
  if(code>=95)return ['storm','гроза'];
  return ['partly','переменная облачность'];
 }
 function iconSVG(kind){
  const sun='<circle cx="8.5" cy="8.5" r="3.7" fill="#FFD34E" stroke="#EAB42A" stroke-width="1"/>'+
   '<path d="M8.5 1.6v2M8.5 13.5v2M1.6 8.5h2M13.5 8.5h2M3.6 3.6l1.5 1.5M11.9 11.9l1.5 1.5M13.4 3.6l-1.5 1.5M5.1 11.9l-1.5 1.5" stroke="#F2C13A" stroke-width="1.55" stroke-linecap="round"/>';
  const cloud='<path d="M6.7 19.1h11a4.1 4.1 0 0 0 .3-8.2 6 6 0 0 0-11.4-1.2 4.8 4.8 0 0 0 .1 9.4Z" fill="#F5F7FA" stroke="#8798A8" stroke-width="1.35" stroke-linejoin="round"/>';
  const pieces={
   sun:'<g transform="translate(3.4 3.4)">'+sun+'</g>',
   partly:sun+cloud,
   cloud:cloud,
   fog:cloud+'<path d="M4 21h15M7 23h11" stroke="#A8B4C0" stroke-width="1.4" stroke-linecap="round"/>',
   rain:cloud+'<path d="m8 21-1 2m5-2-1 2m5-2-1 2" stroke="#4D9ED8" stroke-width="1.7" stroke-linecap="round"/>',
   snow:cloud+'<path d="M8 21v2m-1-1h2m5-1v2m-1-1h2" stroke="#6EBBE9" stroke-width="1.35" stroke-linecap="round"/>',
   storm:cloud+'<path d="m13 19-2.3 3.5h2l-1 2" fill="none" stroke="#E0B42C" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'
  };
  return '<svg viewBox="0 0 26 26" width="23" height="23" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">'+pieces[kind]+'</svg>';
 }
 function signatureForecast(node){
  return !!node?.closest('#svWorkShell[data-signature-agenda="true"][data-agenda-scroll="true"]:not([data-personal-list="true"])');
 }
 function agendaGlyph(kind,code){
  const cloud=window.SEYVEO_NAV_GLYPHS?.spec.cloud?.d||'M6 17.8h12a4 4 0 1 0-.2-8A6 6 0 0 0 6.2 9a4.4 4.4 0 0 0-.2 8.8Z';
  const cloudPath='<path d="'+cloud+'"/>';
  const brief=window.SEYVEO_WEATHER_BRIEF?.weatherGlyph;
  const tag=svg=>svg.replace('<svg ','<svg data-sv-agenda-forecast-glyph="'+kind+'" ');
  if(kind==='moon')return tag(nightSVG());
  if(brief&&['sun','fog','rain','snow'].includes(kind))return tag(brief(code));
  // Cloud matches Home; distinct symbols keep partly cloudy and storms legible.
  const shapes={
   cloud:cloudPath,
   partly:'<path d="M3.3 13a3.1 3.1 0 1 1 5.8-2.2M6.2 3.3v1.5M2.1 6l1.2 1m7.5-1.6-1.1 1.2"/><g transform="translate(2 2) scale(.9)">'+cloudPath+'</g>',
   storm:'<g transform="translate(0 -2)">'+cloudPath+'</g><path d="m13.5 14.8-2.7 3.5h2.1l-1.5 3.5"/>',
   sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2.4v2.1M12 19.5v2.1M2.4 12h2.1M19.5 12h2.1M5.2 5.2l1.5 1.5M17.3 17.3l1.5 1.5M18.8 5.2l-1.5 1.5M6.7 17.3l-1.5 1.5"/>',
   fog:cloudPath+'<path d="M6 20.5h12"/>',
   rain:cloudPath+'<path d="m8 19.8-.8 1.8m4.8-1.8-.8 1.8m4.8-1.8-.8 1.8"/>',
   snow:cloudPath+'<path d="M8 19.8v1.9m4-1.9v1.9m4-1.9v1.9"/>'
  };
  return tag('<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+shapes[kind]+'</svg>');
 }
 function temperature(value){return Math.round(value)+'°';}
 /* Each calendar day has separate day and night readings. Prefer
    actual hourly Moscow-time temperatures: day 08:00–19:59 of its date,
    night 20:00–06:59 on the following date. When one half is not covered
    by the ten-day feed, fall back to validated daily high/low and expose
    that distinction to VoiceOver instead of inventing a nighttime value. */
 function dayNightTemperatures(date,day,station){
  const hourly=station?.hourly;
  if(!Array.isArray(hourly?.time)||!Array.isArray(hourly?.temperature_2m))
   return {high:day.max,low:day.min,precise:false};
  const timestamp=Date.parse(date+'T12:00:00Z');
  if(!Number.isFinite(timestamp))return {high:day.max,low:day.min,precise:false};
  const following=new Date(timestamp+86400000).toISOString().slice(0,10);
  const daytime=[],nighttime=[];
  for(let i=0;i<hourly.time.length;i++){
   const time=hourly.time[i],value=hourly.temperature_2m[i];
   if(typeof time!=='string'||!Number.isFinite(value))continue;
   const key=time.slice(0,10),hour=Number(time.slice(11,13));
   if(key===date&&hour>=8&&hour<20)daytime.push(value);
   if((key===date&&hour>=20)||(key===following&&hour<7))nighttime.push(value);
  }
  if(!daytime.length||!nighttime.length)
   return {high:day.max,low:day.min,precise:false};
  return {high:Math.max(...daytime),low:Math.min(...nighttime),precise:true};
 }
 function nightSVG(){
  return '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" '+
   'focusable="false" xmlns="http://www.w3.org/2000/svg" fill="none" '+
   'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" '+
   'stroke-linejoin="round"><path d="M20.3 15.8A8.5 8.5 0 0 1 8.2 3.7 '+
   '8.7 8.7 0 1 0 20.3 15.8Z"/></svg>';
 }
 /* Use the actual 105-day scroller, never clones or a second calendar rail.
    Forecast appears only with the shared 30-second preview, replacing marks. */
 function paintDayRail(){
  const rail=document.querySelector('#tasksPage #svTasksDateNav .sv-agenda-week');
  if(!rail)return;
  const station=getStationDataSafe();
  const now=new Date(),wanted=new Set();
  for(let i=0;i<10;i++){
   const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,12);
   wanted.add([date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),
    String(date.getDate()).padStart(2,'0')].join('-'));
  }
  const signature=signatureForecast(rail);
  rail.querySelectorAll('.sv-agenda-day[data-day]').forEach(button=>{
   const key=button.dataset.day;
   const day=wanted.has(key)?days.get(key):null;
   let badge=button.querySelector('.sv-agenda-day-weather');
   if(!day||!Number.isFinite(day.max)||!Number.isFinite(day.min)||!Number.isFinite(day.code)){
    badge?.remove();
    if(button.dataset.svWeatherBaseLabel!==undefined){
     button.setAttribute('aria-label',button.dataset.svWeatherBaseLabel);
     delete button.dataset.svWeatherBaseLabel;
    }
    return;
   }
   const [kind,label]=condition(day.code);
   const values=dayNightTemperatures(key,day,station);
   if(!badge){
    badge=document.createElement('span');
    badge.className='sv-agenda-day-weather';
    badge.setAttribute('aria-hidden','true');
    button.append(badge);
   }
   const row=(cls,svg,value)=>{
    const line=document.createElement('span');line.className='sv-agenda-weather-half '+cls;
    const pic=document.createElement('span');pic.className='sv-agenda-weather-half-icon';
    pic.innerHTML=svg;
    const number=document.createElement('small');number.className='sv-agenda-weather-half-value';
    number.textContent=temperature(value);
    line.append(pic,number);return line;
   };
   badge.replaceChildren(
    row('sv-agenda-weather-half-day',signature?agendaGlyph(kind,day.code):iconSVG(kind),values.high),
    row('sv-agenda-weather-half-night',signature?agendaGlyph('moon'):nightSVG(),values.low)
   );
   if(button.dataset.svWeatherBaseLabel===undefined)
    button.dataset.svWeatherBaseLabel=button.getAttribute('aria-label')||'';
   button.setAttribute('aria-label',button.dataset.svWeatherBaseLabel+
    (document.documentElement.dataset.svWeatherMode==='true'?
     '. '+label+', '+(values.precise?'днём ':'максимум ')+temperature(values.high)+
     ', '+(values.precise?'ночью ':'минимум ')+temperature(values.low):''));
  });
 }
 function getStationDataSafe(){
  return station&&updatedAt&&Date.now()-updatedAt<STALE_MS?station:null;
 }
 // The day's maximum precipitation probability is not the chance of
 // rain all day. Pair wind direction only with a real strongest forecast hour.
 function dailyDetails(date){
  const data=getStationDataSafe();
  const day=data?.daily,index=day?.time?.indexOf(date)??-1,hours=data?.hourly;
  const probability=value=>Number.isFinite(value)&&value>=0&&value<=100?value:null;
  const speed=(value,unit)=>Number.isFinite(value)&&value>=0?unit==='km/h'?value/3.6:unit==='m/s'?value:null:null;
  let rain=index>=0?probability(day.precipitation_probability_max?.[index]):null;
  const dailyWind=index>=0?speed(day.wind_speed_10m_max?.[index],data.daily_units?.wind_speed_10m_max||'km/h'):null;
  let hourlyRain=null,peak=null,direction=null;
  for(let n=0;n<(hours?.time?.length||0);n++){
   if(!hours.time[n]?.startsWith(date+'T'))continue;
   const chance=probability(hours.precipitation_probability?.[n]),rate=speed(hours.wind_speed_10m?.[n],data.hourly_units?.wind_speed_10m||'km/h');
   if(chance!==null&&(hourlyRain===null||chance>hourlyRain))hourlyRain=chance;
   if(rate!==null&&(peak===null||rate>peak)){
    peak=rate;const bearing=hours.wind_direction_10m?.[n];
    direction=Number.isFinite(bearing)&&bearing>=0&&bearing<=360?Math.round(bearing/45)%8:null;
   }
  }
  if(rain===null)rain=hourlyRain;
  const wind=dailyWind??peak;
  // Do not assign a direction to a calm wind or a daily maximum that
  // cannot be associated with the available hourly samples.
  if(wind===null||wind<.05||peak===null||Math.abs(wind-peak)>.2)direction=null;
  return {rain,wind,direction};
 }
 function paint(){
  const list=document.querySelector('#tasksPage #personalTaskList');
  if(!list)return;
  closeSourcePopover();
  const lastUpdate=updatedAt?new Date(updatedAt).toLocaleString('ru-RU',{
   day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'
  }):'';
  document.querySelectorAll('#tasksPage :is(#personalTaskList,#svAgendaPinnedDate) .sv-agenda-section-heading[data-weather-date]').forEach(heading=>{
   const badge=heading.querySelector('.sv-agenda-weather');
   if(!badge)return;
   const item=days.get(heading.dataset.weatherDate);
   if(!item){badge.hidden=true;badge.replaceChildren();return;}
   const [kind,description]=condition(item.code);
   const high=document.createElement('span');high.className='sv-agenda-weather-high';high.textContent=temperature(item.max);
   const low=document.createElement('span');low.className='sv-agenda-weather-low';low.textContent='/'+temperature(item.min);
   const icon=document.createElement('span');icon.className='sv-agenda-weather-icon';
   icon.innerHTML=signatureForecast(heading)?agendaGlyph(kind,item.code):iconSVG(kind);
   badge.replaceChildren(high,low,icon);
   badge.hidden=false;
   const tooltip='Прогноз для '+location.name+': '+description+', '+temperature(item.max)+' / '+temperature(item.min)+
    (lastUpdate?' · обновлено '+lastUpdate:'')+' · данные: Open-Meteo (CC BY 4.0)';
   if(heading.dataset.today==='true'){
    badge.removeAttribute('title');
    enableTodayPeek(badge,heading);
    badge.setAttribute('aria-label','Показать карточку погоды от Сэйви. '+tooltip);
   }else{
    badge.title=tooltip;
    badge.setAttribute('aria-label',tooltip);
    badge.removeAttribute('role');
    badge.removeAttribute('tabindex');
    badge.removeAttribute('aria-haspopup');
    badge.removeAttribute('aria-expanded');
   }
  });
  list.querySelectorAll('.sv-agenda-weather-source').forEach(credit=>credit.remove());
  paintDayRail();
 }
 function parseForecast(json){
  const data=json?.daily;
  if(!Array.isArray(data?.time)||!Array.isArray(data?.temperature_2m_max)||
     !Array.isArray(data?.temperature_2m_min)||!Array.isArray(data?.weather_code))throw Error('Missing daily forecast');
  const next=new Map();
  for(let i=0;i<data.time.length;i++){
   const date=data.time[i],max=data.temperature_2m_max[i],min=data.temperature_2m_min[i],code=data.weather_code[i];
   if(/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(max)&&Number.isFinite(min)&&Number.isFinite(code))
    next.set(date,{max,min,code});
  }
  if(!next.size)throw Error('Empty daily forecast');
  const details={current:json?.current||null,hourly:json?.hourly||null,daily:json?.daily||null,current_units:json?.current_units||null,hourly_units:json?.hourly_units||null,daily_units:json?.daily_units||null};
  return {days:next,station:validStation(details)?details:null,
   geomagnetic:validGeomagnetic(json?.geomagnetic)?json.geomagnetic:null};
 }
 async function refresh(force=false){
  if(inFlight)return inFlight;
  if(!force&&updatedAt&&Date.now()-updatedAt<REFRESH_MS){
   paint();
   // A cached forecast is still a fresh update for late-mounted Home widgets.
   window.dispatchEvent(new Event('seyveo:weather-updated'));
   return;
  }
  if(!force&&Date.now()-lastAttemptAt<60*1000){paint();return;}
  lastAttemptAt=Date.now();
  const activeLocation=location;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),9000);
  /* All browser requests remain on our origin. GitHub Actions refreshes the feed.
     A location-aware backend can replace this path once profiles are connected. */
  const configured=window.SEYVEO_WEATHER_FEED_URL;
  const feedPath=typeof configured==='string'&&configured.trim()?configured:FEED_URL;
  const url=new URL(feedPath,document.baseURI);
  inFlight=(async()=>{
   try{
    if(url.origin!==window.location.origin)throw Error('Weather feed must be same-origin');
    if(locationId(activeLocation)!==locationId(DEFAULT_LOCATION)&&!configured)
     throw Error('Weather feed is not yet configured for this city');
    const response=await fetch(url.toString(),{signal:controller.signal,credentials:'same-origin',cache:'no-store'});
    if(!response.ok)throw Error('Weather HTTP '+response.status);
    const payload=await response.json();
    const fetchedAt=Date.parse(payload.fetched_at);
    if(!Number.isFinite(fetchedAt)||Date.now()-fetchedAt>STALE_MS)
     throw Error('Weather feed is out of date');
    const fresh=parseForecast(payload);
    if(locationId(activeLocation)!==locationId(location))return;
    days=fresh.days;station=fresh.station;geomagnetic=fresh.geomagnetic;
    updatedAt=fetchedAt;saveCache();paint();
    window.dispatchEvent(new Event('seyveo:weather-updated'));
   }catch(error){
    if(!updatedAt||Date.now()-updatedAt>STALE_MS){days.clear();station=null;geomagnetic=null;updatedAt=0;}
    paint();
    window.dispatchEvent(new Event('seyveo:weather-updated'));
    console.debug('SEYVEO weather refresh pending:',error?.message||String(error));
   }finally{clearTimeout(timer);inFlight=null;}
  })();
  return inFlight;
 }
 function setLocation(input){
  const next=validLocation(input);
  if(!next)return Promise.reject(new TypeError('Use a city name, latitude and longitude'));
  location=next;days.clear();station=null;geomagnetic=null;updatedAt=0;lastAttemptAt=0;
  try{localStorage.setItem(LOCATION_KEY,JSON.stringify(next));}catch(_){}
  paint();
  return inFlight?inFlight.then(()=>refresh(true)):refresh(true);
 }
 function init(){
  readCache();paint();
  // Home's weather row subscribes before DOMContentLoaded, while the feed
  // cache is hydrated here. Notify it even when refresh() can return early
  // because the cached forecast is still fresh.
  window.dispatchEvent(new Event('seyveo:weather-updated'));
  refresh();
  document.addEventListener('seyveo:agenda-rendered',()=>{paint();refresh();});
  document.addEventListener('seyveo:agenda-pinned-date-changed',paint);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  document.addEventListener('pointerdown',event=>{
   if(sourcePopover&&!sourcePopover.node.contains(event.target)&&
      !sourcePopover.badge.contains(event.target))closeSourcePopover();
  },true);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeSourcePopover();});
  window.addEventListener('scroll',closeSourcePopover,{capture:true,passive:true});
  window.addEventListener('resize',closeSourcePopover,{passive:true});
 }
 window.SAYVI_WEATHER=Object.freeze({
  refresh:()=>refresh(true),setLocation,
  getLocation:()=>({...location}),
  getUpdatedAt:()=>updatedAt,
  getForecast:date=>days.has(date)?{...days.get(date)}:null,
  getDailyDetails:dailyDetails,
  syncRail:paintDayRail,
  getStationData:()=>station&&updatedAt&&Date.now()-updatedAt<STALE_MS?JSON.parse(JSON.stringify(station)):null,
  getGeomagnetic:date=>geomagnetic?.days.find(item=>item.date===date)?{...geomagnetic.days.find(item=>item.date===date)}:null,
  getGeomagneticDays:()=>geomagnetic?geomagnetic.days.map(item=>({...item})):[]
 });
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
 else init();
})();
