/* SEYVEO / Sayvi weather peek · 21 Nov 2026.
   One temporary, in-page forecast card, shared by Today's agenda weather
   and the EXISTING Home weather row. No new task, Home card, or chat turn.
   All temperatures come from the current validated SAYVI_WEATHER feed. */
(()=>{
 'use strict';
 const MAX_AGE=36*60*60*1000;
 const HIDE_AFTER=30000;
 const getSource=()=>window.SAYVI_WEATHER;
 let panel=null,activeAnchor=null,activeDate='',timer=0,requestedRefresh=false,agendaMode=false,homeMode=false;
 let homeLayoutObserver=null,homeLayoutFrame=0,backdrop=null;
 function scheduleHomePosition(){
  if(!panel||!homeMode||homeLayoutFrame)return;
  homeLayoutFrame=requestAnimationFrame(()=>{homeLayoutFrame=0;if(panel&&homeMode)position();});
 }
 function resetTimer(){clearTimeout(timer);if(panel&&!homeMode)timer=setTimeout(()=>close(),HIDE_AFTER);}
 function setCalendarWeatherMode(on){
  agendaMode=!!on;
  if(agendaMode)document.documentElement.dataset.svWeatherMode='true';
  else delete document.documentElement.dataset.svWeatherMode;
  window.SAYVI_WEATHER?.syncRail?.();
 }
 const condition=code=>{
  if(code===0)return 'Ясно';
  if(code===1||code===2)return 'Переменная облачность';
  if(code===3)return 'Облачно';
  if(code===45||code===48)return 'Туман';
  if(code>=51&&code<=57)return 'Морось';
  if(code>=61&&code<=67||code>=80&&code<=82)return 'Дождь';
  if(code>=71&&code<=77||code>=85&&code<=86)return 'Снег';
  if(code>=95)return 'Гроза';
  return 'Переменная облачность';
 };
 const icon=code=>{
  const sun='<circle cx="12" cy="12" r="3.7"/><path d="M12 2.5v2.1M12 19.4v2.1M2.5 12h2.1M19.4 12h2.1M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5"/>';
  const cloud='<path d="M5.4 17.1h12.1a3.6 3.6 0 0 0 .2-7.2 5.8 5.8 0 0 0-11.1-.5 4 4 0 0 0-1.2 7.7Z"/>';
  const rain='<path d="m8 19.5-.8 1.5m4.8-1.5-.8 1.5m4.8-1.5-.8 1.5"/>';
  const snow='<path d="M8 19v2m4-2v2m4-2v2"/>';
  const wet=(code>=51&&code<=67)||(code>=80&&code<=82);
  const snowy=(code>=71&&code<=77)||(code>=85&&code<=86);
  const body=code===0?sun:cloud+(wet?rain:snowy?snow:'');
  return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
 };
 const temp=n=>Math.round(n)+'°';
 const validate=day=>day&&Number.isFinite(day.max)&&Number.isFinite(day.min)&&
  Number.isFinite(day.code)&&day.max>=day.min&&day.max<70&&day.min>-90;
 const getDay=date=>{
  const src=getSource();
  const updated=Number(src?.getUpdatedAt?.())||0;
  if(!updated||Date.now()-updated>MAX_AGE||updated>Date.now()+300000)return null;
  const day=src?.getForecast?.(date);
  return validate(day)?day:null;
 };
 const nextDate=(date,offset)=>{
  const epoch=Date.parse(date+'T12:00:00Z');
  return Number.isFinite(epoch)?new Date(epoch+offset*86400000).toISOString().slice(0,10):'';
 };
 const weekday=date=>new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'Europe/Moscow'})
  .format(new Date(date+'T12:00:00Z')).replace('.','');
 const stamp=ms=>new Intl.DateTimeFormat('ru-RU',{
  day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Moscow'
 }).format(new Date(ms));
 function close(immediate=false){
  clearTimeout(timer);timer=0;
  homeLayoutObserver?.disconnect();homeLayoutObserver=null;
  if(homeLayoutFrame){cancelAnimationFrame(homeLayoutFrame);homeLayoutFrame=0;}
  const focused=panel?.contains(document.activeElement);
  const oldAnchor=activeAnchor;
  if(activeAnchor)activeAnchor.setAttribute('aria-expanded','false');
  activeAnchor=null;activeDate='';requestedRefresh=false;
  setCalendarWeatherMode(false);
  if(homeMode){
   homeMode=false;
   window.SEYVEO_WEATHER_BRIEF?.stopHomeWeek?.();
   document.documentElement.classList.remove('sv-home-weather-preview','sv-home-weather-sheet-open');
  }
  if(!panel)return;
  const old=panel,shade=backdrop;panel=null;backdrop=null;
  if(focused&&!immediate&&oldAnchor?.isConnected)oldAnchor.focus({preventScroll:true});
  if(immediate){old.remove();shade?.remove();return;}
  old.classList.add('sv-weather-peek-leaving');shade?.classList.add('sv-weather-sheet-fading');
  setTimeout(()=>{old.remove();shade?.remove();},old.classList.contains('sv-weather-sheet')?350:210);
 }
 function position(){
  if(!panel||!activeAnchor||!activeAnchor.isConnected){close(true);return;}
  // The Home replacement sits at the visual viewport bottom and sizes
  // itself to content; never put the sheet over the centre as a circle.
  if(homeMode&&panel.classList.contains('sv-weather-sheet')){
   const viewport=window.visualViewport;
   const height=viewport?.height||window.innerHeight,offset=viewport?.offsetTop||0;
   panel.style.setProperty('--sv-weather-sheet-room',Math.max(120,Math.floor(height-12))+'px');
   panel.style.bottom=Math.max(0,window.innerHeight-height-offset)+'px';
   return;
  }
  const align=activeAnchor.closest('.s30-outlook')?document.querySelector('#stage .s30-top'):null;
  const rect=(align||activeAnchor).getBoundingClientRect();
  const bounds=panel.getBoundingClientRect();
  const viewport=window.visualViewport;
  const viewTop=viewport?.offsetTop||0;
  const viewHeight=viewport?.height||window.innerHeight;
  const viewWidth=viewport?.width||window.innerWidth;
  const viewLeft=viewport?.offsetLeft||0;
  const dock=document.querySelector('body > footer.dock.sv-shared-dock');
  const dockBox=dock&&!dock.hidden?dock.getBoundingClientRect():null;
  const dockTop=dockBox?.height?dockBox.top:viewTop+viewHeight-72;
  const maxBottom=Math.min(viewTop+viewHeight-12,dockTop-12);
  /* Home: anchor the full card directly above the weekly weather row.
     Do not move the sphere, shortcuts or dock. */
  let y;
  if(homeMode&&(align||activeAnchor.classList.contains('s30-weather'))){
   // The compact city layout puts weather at the top. Keep the forecast
   // below its trigger and above the bottom controls, including safe insets.
   const nav=document.querySelector('.s30-nav')?.getBoundingClientRect();
   const bottom=nav?.height?Math.min(viewTop+viewHeight-8,nav.top-8):viewTop+viewHeight-12;
   y=Math.max(viewTop+8,rect.bottom+10);
   const room=Math.floor(bottom-y);
   if(room<120){close(true);return;}
   panel.style.setProperty('--sv-home-peek-room',room+'px');
  }else if(homeMode){
   const favorites=document.querySelector('#svHomeFavorites');
   const favoritesRect=favorites&&!favorites.hidden?favorites.getBoundingClientRect():null;
   // The week row is the hard lower boundary. Text never dictates the
   // card's height: hidden/expired greetings can still have large boxes.
   const face=activeAnchor.querySelector('.sv-home-weather-week-face');
   const faceRect=face?.getBoundingClientRect();
   const rowTop=faceRect?.height>0?faceRect.top:rect.top;
   const weekTop=rect.height>0&&rowTop>viewTop?rowTop-12:maxBottom;
   const bottomLimit=Math.min(maxBottom,weekTop,
    favoritesRect?.top?favoritesRect.top-14:maxBottom);
   const safeTop=viewTop+12;
   const physicalRoom=Math.floor(bottomLimit-safeTop);
   // If the viewport has genuinely become unusable (keyboard/rotation),
   // restore the normal Home rather than drawing a clipped empty pill.
   if(physicalRoom<180){close(true);return;}
   panel.style.setProperty('--sv-home-peek-room',physicalRoom+'px');
   const height=panel.offsetHeight;
   // Anchor directly above the week. Prefer 40px clearance, retaining
   // at least the existing 12px safety gap when the viewport is short.
   y=Math.max(safeTop,bottomLimit-height-28);

  }else{
   /* Agenda: anchor to the tapped weather badge. Prefer below, flip
      above if needed, and constrain the card to the visible viewport. */
   const safeTop=viewTop+12;
   const below=Math.max(0,maxBottom-Math.max(safeTop,rect.bottom+8));
   const above=Math.max(0,Math.min(maxBottom,rect.top-8)-safeTop);
   panel.style.removeProperty('--sv-agenda-peek-room');
   const naturalHeight=panel.offsetHeight;
   const useBelow=below>=naturalHeight||below>=above;
   const room=Math.floor(useBelow?below:above);
   if(room<120){close(true);return;}
   panel.style.setProperty('--sv-agenda-peek-room',room+'px');
   y=useBelow?Math.max(safeTop,rect.bottom+8):Math.max(safeTop,Math.min(maxBottom,rect.top-8)-panel.offsetHeight);
  }
  const width=panel.offsetWidth;
  const x=homeMode?viewLeft+Math.max(12,(viewWidth-bounds.width)/2):
   Math.max(viewLeft+12,Math.min(rect.right-width,viewLeft+viewWidth-width-12));
  const top=Math.round(y)+'px',left=Math.round(x)+'px';
  if(panel.style.top!==top)panel.style.top=top;
  if(panel.style.left!==left)panel.style.left=left;
 }
 function add(className,textValue,parent,tag='span'){
  const el=document.createElement(tag);
  el.className=className;el.textContent=textValue;
  parent.append(el);
  return el;
 }

 // Use only validated Open-Meteo hourly precipitation probabilities.
 // The strip shows forecast chances, not observed rain or a guarantee.
 function moscowDate(){
  const parts=new Intl.DateTimeFormat('en-GB',{
   timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'
  }).formatToParts(new Date());
  const part=type=>parts.find(x=>x.type===type)?.value||'';
  return part('year')+'-'+part('month')+'-'+part('day');
 }
 // The existing station feed requests wind in km/h. Display m/s, and
 // use the meteorological direction the wind comes FROM, never a guessed value.
 function addWind(parent,date,source,dailyView=false){
  const station=source?.getStationData?.();
  const current=station?.current;
  const daily=dailyView?source?.getDailyDetails?.(date):null;
  if(!dailyView&&(date!==moscowDate()||typeof current?.time!=='string'||!current.time.startsWith(date+'T')))return;
  const speed=dailyView?daily?.wind:current?.wind_speed_10m;
  const unit=dailyView?'m/s':station?.current_units?.wind_speed_10m||'km/h';
  if(!Number.isFinite(speed)||speed<0||!['km/h','m/s'].includes(unit))return;
  const ms=unit==='km/h'?speed/3.6:speed;
  const value=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(ms);
  const direction=current?.wind_direction_10m;
  const index=dailyView?(Number.isInteger(daily?.direction)?daily.direction:-1):Number.isFinite(direction)&&direction>=0&&direction<=360?Math.round(direction/45)%8:-1;
  const full=['северный','северо-восточный','восточный','юго-восточный','южный','юго-западный','западный','северо-западный'];
  const row=document.createElement('span');row.className='sv-weather-peek-wind';
  const glyph=document.createElement('span');glyph.className='sv-weather-peek-wind-icon';
  glyph.setAttribute('aria-hidden','true');
  glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h12a2.5 2.5 0 1 0-2.5-2.5M3 12h16a2 2 0 1 1-2 2M3 16h9a2.5 2.5 0 1 1-2.5 2.5"/></svg>';
  row.append(glyph);
  const label=(dailyView?'до ':'')+value+' м/с'+(index>=0&&ms>=.05?' · '+full[index]:'');
  add('sv-weather-peek-wind-value',label,row);
  row.title='Ветер: '+(dailyView?'до ':'')+value+' м/с'+(index>=0&&ms>=.05?', '+full[index]:'');
  row.setAttribute('aria-label',row.title);
  parent.append(row);
 }
 function addRainTimeline(parent,date,source){
  // Compact, human-readable rain forecast. Only real hourly probabilities
  // from our existing verified feed; never infer observed rain or exact onset.
  const section=document.createElement('section');
  section.className='sv-weather-peek-rain';
  const header=document.createElement('div');
  header.className='sv-weather-peek-rain-heading';
  add('sv-weather-peek-rain-title',date===moscowDate()?'Осадки до конца дня':homeMode?'Осадки по часам':'Осадки · '+weekday(date),header,'h3');
  const state=add('sv-weather-peek-rain-state','',header,'strong');
  section.append(header);
  const hourly=source?.getStationData?.()?.hourly;
  const chances=Array(24).fill(null);
  if(Array.isArray(hourly?.time)&&Array.isArray(hourly?.precipitation_probability)){
   for(let i=0;i<hourly.time.length;i++){
    const time=hourly.time[i],chance=hourly.precipitation_probability[i];
    if(typeof time!=='string'||!time.startsWith(date+'T')||
     !Number.isFinite(chance)||chance<0||chance>100)continue;
    const hour=Number(time.slice(11,13));
    if(Number.isInteger(hour)&&hour>=0&&hour<24)chances[hour]=Math.round(chance);
   }
  }
  const now=new Intl.DateTimeFormat('en-GB',{
   timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',
   hour:'2-digit',hourCycle:'h23'
  }).formatToParts(new Date());
  const piece=type=>now.find(part=>part.type===type)?.value||'';
  const today=piece('year')+'-'+piece('month')+'-'+piece('day');
  const currentHour=date===today?Math.min(23,Math.max(0,Number(piece('hour'))||0)):0;
  const future=chances.map((chance,hour)=>({chance,hour}))
   .filter(point=>point.hour>=currentHour&&point.chance!==null);
  if(!future.length){
   state.textContent='Нет данных';
   state.dataset.level='unknown';
   section.setAttribute('aria-label','Нет доступного почасового прогноза осадков');
   parent.append(section);return;
  }
  const maximum=Math.max(...future.map(point=>point.chance));
  const isPossible=maximum>=30;
  state.textContent=maximum>=50?'Вероятны':isPossible?'Возможны':'Маловероятны';
  state.dataset.level=maximum>=50?'likely':isPossible?'possible':'quiet';
  const detail=document.createElement('div');
  detail.className='sv-weather-peek-rain-detail';
  const text=document.createElement('span');
  text.className='sv-weather-peek-rain-detail-label';
  const glyph=document.createElement('span');
  glyph.className='sv-weather-peek-rain-detail-icon';
  glyph.setAttribute('aria-hidden','true');
  glyph.innerHTML=icon(isPossible?61:2);
  text.append(glyph);
  const detailLabel=document.createElement('span');
  detailLabel.textContent=isPossible?(homeMode?'Первое возможное окно':'Возможное время'):'Вероятность осадков';
  text.append(detailLabel);
  detail.append(text);
  const detailValue=add('sv-weather-peek-rain-detail-value','',detail,'strong');
  let timeWindow='';
  if(isPossible){
   const onset=future.find(point=>point.chance>=30);
   if(onset){
    let end=onset.hour+1;
    while(end<24&&chances[end]!==null&&chances[end]>=30)end++;
    const startLabel=String(onset.hour).padStart(2,'0')+':00';
    const endLabel=String(end).padStart(2,'0')+':00';
    timeWindow=startLabel+'–'+endLabel;
   }
   detailValue.textContent=timeWindow;
   // Percentage only when actual rain is forecast, on the same title row.
   state.textContent+=' · до '+maximum+'%';
  }else detailValue.textContent='до '+maximum+'%';
  section.append(detail);
  if(homeMode)addHourlyRain(section,chances,currentHour);
  section.setAttribute('aria-label','Осадки: '+state.textContent+
   (timeWindow?', возможное время '+timeWindow:'')+'.');
  parent.append(section);
 }
 function addHourlyRain(parent,chances,start){
  const graph=document.createElement('div');graph.className='sv-weather-sheet-hourly';
  graph.setAttribute('role','group');graph.setAttribute('aria-label','Почасовая вероятность осадков');
  graph.style.setProperty('--sv-weather-hour-count',String(24-start));
  for(let hour=start;hour<24;hour++){
   const probability=chances[hour],label=String(hour).padStart(2,'0')+':00';
   const cell=document.createElement('div');cell.className='sv-weather-sheet-hour';
   cell.setAttribute('role','img');cell.setAttribute('aria-label',label+': '+(probability===null?'нет данных':probability+'%'));cell.title=cell.getAttribute('aria-label');
   if(probability===null)cell.dataset.missing='true';
   const column=add('sv-weather-sheet-hour-track','',cell);
   const bar=add('sv-weather-sheet-hour-bar','',column);
   if(probability!==null)bar.style.setProperty('--sv-hour-rain',probability+'%');
   add('sv-weather-sheet-hour-label',(hour===start||hour%4===0||hour===23)?String(hour).padStart(2,'0'):'',cell);
   graph.append(cell);
  }
  parent.append(graph);
 }
 // NOAA SWPC planetary Kp: G1 starts at 5, G2 at 6, G3 at 7,
 // G4 at 8 and G5 at 9. These are geophysical levels, not health risks.
 function magneticLevel(kp){
  if(!Number.isFinite(kp)||kp<0||kp>9)return {level:'unknown',label:'Нет данных',description:'нет прогноза Kp'};
  if(kp<4)return {level:'quiet',label:'Спокойно',description:'спокойная активность'};
  if(kp<5)return {level:'active',label:'Повышена',description:'повышенная активность, без бури'};
  const g=Math.min(5,Math.floor(kp)-4);
  const names=['','Слабая','Умеренная','Сильная','Очень сильная','Экстремальная'];
  return {level:'storm',label:'G'+g+' · '+names[g],description:'геомагнитная буря G'+g+', '+names[g].toLowerCase()};
 }

 const weatherMetricNumber=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:0});
 function extraWeatherReadings(station,date,preferCurrent){
  const current=station?.current,daily=station?.daily,hourly=station?.hourly;
  const valid=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
  const fmt=n=>weatherMetricNumber.format(Math.round(n)).replace('-','−');
  const range=(values,min,max,convert=x=>x)=>{
   const usable=values.filter(n=>valid(n,min,max)).map(convert);
   if(!usable.length)return '—';
   const low=fmt(Math.min(...usable)),high=fmt(Math.max(...usable));
   return low===high?low:low+'–'+high;
  };
  const index=daily?.time?.indexOf(date)??-1;
  const live=!!preferCurrent&&typeof current?.time==='string'&&current.time.startsWith(date+'T');
  const indices=(hourly?.time||[]).flatMap((key,i)=>typeof key==='string'&&key.startsWith(date+'T')?[i]:[]);
  const at=key=>indices.map(i=>hourly?.[key]?.[i]);
  const apparent=live?[current.apparent_temperature]:index<0?[]:[daily.apparent_temperature_min?.[index],daily.apparent_temperature_max?.[index]];
  const humidity=live?[current.relative_humidity_2m]:at('relative_humidity_2m');
  // Same reference level for current and daily forecast. Convert hPa to
  // conventional mmHg; never mix ground and mean-sea-level pressure.
  const pressure=live?[current.pressure_msl]:at('pressure_msl');
  const unit=(live?station?.current_units:station?.hourly_units)?.pressure_msl||'hPa';
  return {mode:live?'На '+current.time.slice(11,16):'За день',
   feels:range(apparent,-100,80),humidity:range(humidity,0,100),
   pressure:unit==='hPa'?range(pressure,800,1150,value=>value*.75006156):unit==='mmHg'?range(pressure,600,863):'—',
   rise:index>=0?daily.sunrise?.[index]:null,set:index>=0?daily.sunset?.[index]:null};
 }
 let solarSerial=0;
 function addWeatherExtras(parent,date,source,preferCurrent){
  const station=source?.getStationData?.(),data=extraWeatherReadings(station,date,preferCurrent);
  const section=add('sv-weather-sheet-extras','',parent,'section');section.setAttribute('aria-label','Дополнительные показатели погоды');
  const heading=add('sv-weather-sheet-extra-heading','',section,'div');
  add('sv-weather-sheet-extra-title','Условия',heading,'h3');add('sv-weather-sheet-reading-kind',data.mode,heading);
  const tray=add('sv-weather-sheet-metrics','',section,'div');
  const glyphs={
   feels:'<path d="M10 14.8V5a2 2 0 0 1 4 0v9.8a4.5 4.5 0 1 1-4 0Z"/><path d="M12 9v8"/><circle cx="12" cy="18.5" r="1.25" fill="currentColor" stroke="none"/><path d="M16.5 6H19m-2.5 4H19"/>',
   humidity:'<path d="M12 2.8C9.2 6.6 5.3 10.1 5.3 14.2a6.7 6.7 0 1 0 13.4 0C18.7 10.1 14.8 6.6 12 2.8Z"/><path d="M8.2 14.6a3.7 3.7 0 0 0 3.8 3.7"/>',
   pressure:'<path d="M5 19.3a9 9 0 1 1 14 0"/><path d="M5.5 12h1.8m4.7-6.1v1.8m6.5 4.3h-1.8M12 14l4.3-4.1"/><circle cx="12" cy="14" r="1.2"/><path d="M8 20h8"/>'
  };
  for(const [key,label,unit,title] of [['feels','Ощущается','°','Ощущаемая температура'],['humidity','Влажность','%','Относительная влажность воздуха'],['pressure','Давление','мм рт. ст.','Атмосферное давление, приведённое к уровню моря']]){
   const value=add('sv-weather-sheet-metric','',tray,'div');value.title=title;value.setAttribute('aria-label',title+': '+(data[key]==='—'?'нет данных':data[key]+' '+unit));
   const mark=add('sv-weather-sheet-metric-icon','',value);mark.setAttribute('aria-hidden','true');
   mark.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round">'+glyphs[key]+'</svg>';
   add('sv-weather-sheet-metric-value',data[key]+(key!=='pressure'&&data[key]!=='—'?unit:''),value,'strong');
   add('sv-weather-sheet-metric-label',label,value);
   if(key==='pressure')add('sv-weather-sheet-metric-unit','мм рт. ст. · ур. моря',value);
  }
  const timeValue=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)&&value.startsWith(date+'T')?Date.parse(value+'Z'):NaN;
  const rise=timeValue(data.rise),set=timeValue(data.set);
  if(!Number.isFinite(rise)||!Number.isFinite(set)||set<=rise||set-rise>86400000)return;
  const minutes=Math.round((set-rise)/60000),solar=add('sv-weather-sheet-solar','',section,'div');
  const left=add('sv-weather-sheet-solar-edge','',solar),center=add('sv-weather-sheet-solar-center','',solar),right=add('sv-weather-sheet-solar-edge','',solar);
  add('sv-weather-sheet-solar-time',data.rise.slice(11,16),left,'strong');add('sv-weather-sheet-solar-label','Восход',left);
  const id='sv-weather-solar-gold-'+(++solarSerial),now=new Date();
  const wall=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now).replace(' ','T');
  const epoch=Date.parse(wall+'Z'),fraction=(epoch-rise)/(set-rise);
  // A travelling sun is shown only during the actual current daylight.
  const sun=date===moscowDate()&&fraction>=0&&fraction<=1
    ?'<circle cx="'+(6+148*fraction).toFixed(2)+'" cy="'+(29-82*fraction*(1-fraction)).toFixed(2)+'" r="4.3" fill="url(#'+id+'-sun)" stroke="#ae7732" stroke-width=".5"/>':'';
  center.innerHTML='<svg viewBox="0 0 160 34" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#aa763c"/><stop offset=".46" stop-color="#f7d999"/><stop offset="1" stop-color="#b07c3f"/></linearGradient><radialGradient id="'+id+'-sun" cx="30%" cy="28%"><stop stop-color="#fff5c8"/><stop offset=".65" stop-color="#e6b964"/><stop offset="1" stop-color="#b27c31"/></radialGradient></defs><path d="M6 29H154" stroke="currentColor" opacity=".18" stroke-width=".7"/><path d="M6 29Q80 -12 154 29" fill="none" stroke="url(#'+id+')" stroke-width="1.55" stroke-linecap="round"/><circle cx="6" cy="29" r="2" fill="#c59a53"/><circle cx="154" cy="29" r="2" fill="#c59a53"/>'+sun+'</svg>';
  add('sv-weather-sheet-solar-label','Световой день · '+Math.floor(minutes/60)+' ч'+(minutes%60?' '+minutes%60+' мин':''),center);
  add('sv-weather-sheet-solar-time',data.set.slice(11,16),right,'strong');add('sv-weather-sheet-solar-label','Закат',right);
  solar.setAttribute('aria-label','Восход '+data.rise.slice(11,16)+', закат '+data.set.slice(11,16)+', световой день '+Math.floor(minutes/60)+' часов '+minutes%60+' минут');
 }
 function open({anchor,date,origin,rebuild=false}={}){
  if(!(anchor instanceof Element)||!anchor.isConnected||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date||''))return;
  if(origin==='agenda'&&!anchor.closest('.sv-agenda-section-heading[data-today="true"]'))return;
  if(!rebuild&&panel&&activeAnchor===anchor&&activeDate===date){close();return;}
  close(true);
  activeAnchor=anchor;activeDate=date;
  homeMode=origin==='home'&&!!anchor.closest('#homePage');
  setCalendarWeatherMode(origin==='agenda');
  if(homeMode){
   document.documentElement.classList.add('sv-home-weather-preview','sv-home-weather-sheet-open');
   window.dispatchEvent(new Event('seyveo:home-weather-opened'));
   window.SEYVEO_WEATHER_BRIEF?.startHomeWeek?.();
  }
  anchor.setAttribute('aria-expanded','true');
  const src=getSource(),day=getDay(date),city=src?.getLocation?.()?.name||'Ваш город';
  panel=document.createElement('aside');
  panel.className=homeMode?'sv-weather-sheet':'sv-weather-peek';
  panel.dataset.origin=homeMode?'home':'agenda';
  // No nested action buttons: the whole minimal forecast card is a
  // single accessible entry point to Sayvi's detailed meteo station.
  panel.setAttribute('role',homeMode?'dialog':'button');
  panel.setAttribute('tabindex',homeMode?'-1':'0');
  panel.setAttribute('aria-label',homeMode?'Подробный прогноз погоды':'Открыть подробный прогноз погоды от Сэйви');
  if(homeMode)panel.setAttribute('aria-modal','true');
  panel.dataset.updatedAt=String(src?.getUpdatedAt?.()||0);
  if(rebuild)panel.dataset.rebuild='true';
  panel.dataset.weatherReady=day?'true':'false';
  if(homeMode){
   const head=add('sv-weather-sheet-header','',panel,'header');
   // One visible dismissal control. Swiping the header still closes
   // the sheet, but there is no duplicate decorative drag handle.
   let start=null;
   head.addEventListener('pointerdown',event=>{if(event.isPrimary&&event.button===0&&!event.target.closest('button')){start=event.clientY;head.setPointerCapture?.(event.pointerId)}});
   head.addEventListener('pointerup',event=>{if(start!==null&&event.clientY-start>55)close();start=null});
   head.addEventListener('pointercancel',()=>start=null);
   const today=moscowDate(),tomorrow=nextDate(today,1);
   const monthDate=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
   const dayName=date===today?'Сегодня':date===tomorrow?'Завтра':weekday(date);
   add('sv-weather-sheet-title',dayName+', '+monthDate,head,'h2');
   const closeButton=add('sv-weather-sheet-close','',head,'button');closeButton.type='button';
   closeButton.setAttribute('aria-label','Закрыть прогноз');
   closeButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
   closeButton.addEventListener('click',()=>close());
  }else{
   const eyebrow=add('sv-weather-peek-eyebrow','',panel);
   const brand=document.createElement('span');brand.className='sv-weather-peek-brand';
   const mark=document.createElement('img');mark.className='sv-weather-peek-brand-mark';
   mark.src='assets/seyveo-sayvi-user-upload.svg?v=3';mark.alt='';mark.decoding='async';
   brand.append(mark);add('sv-weather-peek-brand-title','Погода',brand);
   const disclosure=document.createElement('span');disclosure.className='sv-weather-peek-disclosure';
   disclosure.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';
   eyebrow.append(brand,disclosure);eyebrow.setAttribute('aria-hidden','true');
  }
  const main=document.createElement('div');main.className='sv-weather-peek-main';
  if(homeMode&&day){
   const preferCurrent=anchor.classList.contains('s30-weather')&&date===moscowDate()&&!document.getElementById('s30-clock')?.dataset.timePreview;
   addWeatherExtras(panel,date,src,preferCurrent);
   addRainTimeline(panel,date,src);
  }else if(day){
   const hour=null;
   const current=Number.isFinite(parseFloat(hour?.hourTemp));
   const code=current&&Number.isFinite(parseFloat(hour.hourCode))?Number(hour.hourCode):day.code;
   const glyph=add('sv-weather-peek-glyph','',main);glyph.innerHTML=icon(code);
   const tempLine=add('sv-weather-peek-high',temp(current?Number(hour.hourTemp):day.max),main,'strong');
   tempLine.title=current?'Прогноз на текущий час':'Максимальная температура за день';
   const info=document.createElement('div');info.className='sv-weather-peek-info';
   const dayLabel=anchor.closest('.s30-outlook')?anchor.dataset.dayLabel:'';
   add('sv-weather-peek-city',dayLabel||city,info,'strong');
   add('sv-weather-peek-condition',current?condition(code):'За день: '+condition(day.code).toLocaleLowerCase('ru-RU'),info);
   add('sv-weather-peek-low',hour?'Макс. '+temp(day.max)+'   Мин. '+temp(day.min):'↑ '+temp(day.max)+'   ↓ '+temp(day.min),info);
   addWind(info,date,src,!!anchor.closest('.s30-outlook'));
   main.append(info);
   panel.append(main);
   addRainTimeline(panel,date,src);
  }else{
   add('sv-weather-peek-city',city,main,'strong');
   add('sv-weather-peek-condition','Прогноз обновляется',main);
   panel.append(main);
   add('sv-weather-peek-empty-copy','Сэйви покажет данные после обновления прогноза.',panel,'p');
  }
  // Space weather has an independent feed: available Kp must not vanish
  // if the selected local weather day is temporarily unavailable.
  if(day||homeMode){
   // The Kp rings are readings, NOT controls and NOT a health-risk percentage.
   const geo=document.createElement('section');
   geo.className='sv-weather-peek-geo';
   geo.setAttribute('aria-label','Геомагнитная активность по дням');
   const heading=document.createElement('div');
   heading.className='sv-weather-peek-geo-heading';
   add('sv-weather-peek-geo-title',homeMode?'Магнитные бури':'Магнитная активность',heading,'h3');
   if(homeMode){
    const sourceLink=add('sv-weather-peek-geo-scale','NOAA · Kp 0–9',heading,'a');sourceLink.href='https://www.swpc.noaa.gov/noaa-scales-explanation';sourceLink.target='_blank';sourceLink.rel='noopener noreferrer';sourceLink.title='Максимум из доступных трёхчасовых значений Kp по шкале 0–9 (NOAA)';
   }else add('sv-weather-peek-geo-scale','Kp · 0–9',heading);
   geo.append(heading);
   const meters=document.createElement('div');meters.className='sv-weather-peek-geo-grid';
   const today=moscowDate(),tomorrow=nextDate(today,1);
   const from=homeMode?today:date;
   for(let index=0;index<3;index++){
    const key=nextDate(from,index),reading=src?.getGeomagnetic?.(key);
    const kp=Number.isFinite(reading?.kp)&&reading.kp>=0&&reading.kp<=9?reading.kp:null;
    const {level,label,description}=magneticLevel(kp);
    const kind=kp===null?'':reading.status==='predicted'?'Прогноз':reading.status==='estimated'?'Оценка':reading.status==='observed'?'Набл.':'';
    const name=key===today?'Сегодня':key===tomorrow?'Завтра':weekday(key);

    const item=document.createElement('div');
    item.className='sv-weather-peek-geo-figure';
    item.setAttribute('role','img');
    item.setAttribute('aria-label',name+': '+(kp===null?'нет прогноза Kp':
     'Kp '+kp.toFixed(1)+' из 9, '+description+(kind?', '+kind:'')));
    const ring=document.createElement('span');
    ring.className='sv-weather-peek-geo-meter';
    ring.dataset.level=level;
    ring.style.setProperty('--sv-geo-fill',
     (kp===null?0:Math.max(0,Math.min(100,kp/9*100))).toFixed(1)+'%');
    const core=document.createElement('span');core.className='sv-weather-peek-geo-core';
    add('sv-weather-peek-geo-number',kp===null?'—':kp.toFixed(1),core,'strong');
    ring.append(core);
    item.append(ring);
    add('sv-weather-peek-geo-day',name,item);
    // Discreet daily status describes GEOMAGNETIC ACTIVITY, never wellbeing.
    const state=document.createElement('span');
    state.className='sv-weather-peek-geo-status';
    state.dataset.level=level;
    const dot=document.createElement('span');
    dot.className='sv-weather-peek-geo-status-dot';
    dot.setAttribute('aria-hidden','true');
    state.append(dot);
    add('sv-weather-peek-geo-status-label',
     homeMode?label:level==='quiet'?'Спокойно':level==='active'?'Повышена':
     level==='storm'?'Буря':'Нет данных',state);
    item.append(state);
    if(homeMode&&kind)add('sv-weather-sheet-geo-kind',kind,item);
    meters.append(item);
   }
   geo.append(meters);
   if(homeMode){
    add('sv-weather-sheet-geo-note','Макс. Kp — не показатель здоровья.',geo,'p');
   }
   panel.append(geo);
  }
  const openDetails=()=>{
   if(!panel)return;
   // Route to the already implemented full station in Sayvi chat. An
   // unavailable feed opens the chat rather than inventing forecast data.
   const opened=window.SEYVEO_WEATHER_BRIEF?.openStation?.();
   if(!opened){
    if(window.SEYVEO_CONVERSATION?.open)window.SEYVEO_CONVERSATION.open();
    else window.location.assign('sayvi-chat-new.html');
   }
   close(true);
  };
  if(homeMode){
   panel.addEventListener('keydown',event=>{
    if(event.key!=='Tab')return;
    const items=[...panel.querySelectorAll('button:not([disabled]),a[href]')];
    const first=items[0],last=items.at(-1),current=document.activeElement;
    if(!first)return;
    if(event.shiftKey&&(current===first||current===panel)){event.preventDefault();last.focus();}
    else if(!event.shiftKey&&current===last){event.preventDefault();first.focus();}
   });
  }else{
   panel.addEventListener('click',openDetails);
   panel.addEventListener('keydown',event=>{
    if(event.key!=='Enter'&&event.key!==' ')return;
    event.preventDefault();event.stopPropagation();openDetails();
   });
  }
  // Keep source credits inside the detailed Sayvi station, not on
  // this small glanceable weather preview.
  if(homeMode){
   // Wait for the weekly row to settle before painting the card. Do not
   // render first at a stale coordinate and then visibly jump.
   backdrop=document.createElement('div');backdrop.className='sv-weather-sheet-backdrop';backdrop.setAttribute('aria-hidden','true');
   if(rebuild)backdrop.dataset.rebuild='true';
   document.body.append(backdrop,panel);position();panel.focus({preventScroll:true});
  }else{
   document.body.append(panel);
   position();
  }
  if(!panel)return;
  resetTimer();
  panel.addEventListener('pointerdown',resetTimer,{passive:true});
  if(!day&&!requestedRefresh&&!rebuild){requestedRefresh=true;src?.refresh?.();}
 }
 window.SEYVEO_WEATHER_PEEK=Object.freeze({open,close:()=>close()});
 document.addEventListener('pointerdown',event=>{
  if(!panel||panel.contains(event.target)||activeAnchor?.contains(event.target))return;
  if(agendaMode&&event.target?.closest?.('#svTasksDateNav')){resetTimer();return;}
  close();
 },true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape')close();});
 document.addEventListener('scroll',event=>{
  if(!panel)return;
  if(panel.contains(event.target)){resetTimer();return;}
  if(agendaMode&&event.target?.closest?.('#svTasksDateNav')){resetTimer();return;}
  close();
 },{capture:true,passive:true});
 document.addEventListener('pointerdown',event=>{
  if(agendaMode&&event.target?.closest?.('#svTasksDateNav'))resetTimer();
 },{capture:true,passive:true});
 window.addEventListener('resize',()=>{if(panel)position();},{passive:true});
 window.visualViewport?.addEventListener('resize',()=>{if(panel)requestAnimationFrame(()=>{if(panel)position();});},{passive:true});
 window.addEventListener('seyveo:home-shortcuts-layout',scheduleHomePosition);
 window.addEventListener('seyveo:home-weather-position',scheduleHomePosition);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close(true);});
 window.addEventListener('seyveo:route-changed',()=>close(true));
 window.addEventListener('seyveo:weather-updated',()=>{
  if(panel&&activeAnchor&&activeDate){
   const anchor=activeAnchor,date=activeDate,changed=String(getSource()?.getUpdatedAt?.()||0)!==panel.dataset.updatedAt;
   if((homeMode&&changed)||(panel.dataset.weatherReady!=='true'&&getDay(date))){
    const oldScroll=panel.scrollTop;
    open({anchor,date,origin:agendaMode?'agenda':homeMode?'home':'agenda',rebuild:true});
    if(panel)panel.scrollTop=oldScroll;
   }
  }
  if(panel&&homeMode)requestAnimationFrame(()=>{if(panel&&homeMode)position();});
 });
})();
