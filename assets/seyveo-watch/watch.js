/* SEYVEO Watch Collection: shared clock renderer and music remote for every spectrum face. */
(()=>{
'use strict';
const SVG='http://www.w3.org/2000/svg',pad=n=>String(n).padStart(2,'0');
const part=(root,id)=>root.querySelector('[id="'+id+'"],[id="swg-'+id+'"],[id="swa-'+id+'"]');
const analogDefs=`      <linearGradient id="pwhClockPlatinum" gradientUnits="userSpaceOnUse" x1="30" y1="8" x2="275" y2="310"><stop stop-color="#fff"/><stop offset=".23" stop-color="#9eb3ad"/><stop offset=".43" stop-color="#f8fcfa"/><stop offset=".71" stop-color="#78948d"/><stop offset=".88" stop-color="#dce8e4"/><stop offset="1" stop-color="#fff"/></linearGradient>
      <linearGradient id="pwhClockJade" gradientUnits="userSpaceOnUse" x1="157" y1="0" x2="163" y2="0"><stop stop-color="#154c48"/><stop offset=".25" stop-color="#72ae9e"/><stop offset=".37" stop-color="#9cc8ba"/><stop offset=".55" stop-color="#216d68"/><stop offset="1" stop-color="#164e49"/></linearGradient>
      <linearGradient id="pwhClockHandPlatinum" gradientUnits="userSpaceOnUse" x1="157" y1="0" x2="163" y2="0"><stop stop-color="#7e8489"/><stop offset=".25" stop-color="#e6e9eb"/><stop offset=".37" stop-color="#fafbfc"/><stop offset=".55" stop-color="#c4c9ce"/><stop offset="1" stop-color="#8b9299"/></linearGradient>
      <linearGradient id="pwhClockTickMetal" gradientUnits="userSpaceOnUse" x1="159" y1="0" x2="161" y2="0"><stop stop-color="#9eb7b0"/><stop offset=".5" stop-color="#f9fcfb"/><stop offset="1" stop-color="#78958e"/></linearGradient>
      <radialGradient id="pwhClockSecondJade" cx="30%" cy="25%" r="80%"><stop stop-color="#b5ded0"/><stop offset=".4" stop-color="#428b7f"/><stop offset="1" stop-color="#164e49"/></radialGradient>
      <linearGradient id="pwhFacePearl" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#f8fcfa"/><stop offset=".28" stop-color="#e4ede9"/><stop offset=".62" stop-color="#d7e3de"/><stop offset="1" stop-color="#c5d5cf"/></linearGradient>
      <linearGradient id="pwhFaceEdge" x1="0%" y1="0%" x2="100%" y2="100%"><stop stop-color="#c2d2cc"/><stop offset=".48" stop-color="#f9fcfb"/><stop offset="1" stop-color="#b2c7bf"/></linearGradient>
      <linearGradient id="pwhFaceJade" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#72aa9d"/><stop offset=".36" stop-color="#408a7c"/><stop offset=".66" stop-color="#216d68"/><stop offset="1" stop-color="#174d48"/></linearGradient>
`;
const sharedDefs=`<linearGradient id="pwhPearl" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset=".46" stop-color="#f4f6f6"/><stop offset="1" stop-color="#dce5e3"/></linearGradient>
<linearGradient id="pwhRimMetal" x1="0%" y1="0%" x2="95%" y2="100%"><stop stop-color="#fefefe"/><stop offset=".34" stop-color="#e3eae8"/><stop offset=".57" stop-color="#f8faf9"/><stop offset=".83" stop-color="#d5e0dc"/><stop offset="1" stop-color="#ffffff"/></linearGradient>
<linearGradient id="pwhRimInset" x1="0%" y1="0%" x2="40%" y2="100%"><stop stop-color="#d4dfdc"/><stop offset=".46" stop-color="#e4ebe9"/><stop offset="1" stop-color="#fdfefe"/></linearGradient>
<radialGradient id="pwhFinalAura" cx="47%" cy="42%" r="67%"><stop stop-color="#f8fcfa"/><stop offset=".36" stop-color="#e0efea"/><stop offset=".7" stop-color="#c5dfd6"/><stop offset="1" stop-color="#f1f5f2"/></radialGradient>`;
const analogMarkup=()=>`     <g id="pwHarmonyFace" aria-hidden="true"></g>
      <g id="pwLiveDial" aria-hidden="true">
       <circle cx="160" cy="160" r="151.8" class="pw-clock-bezel-outer"/>
       ${Array.from({length:60},(_,i)=>{const major=i%5===0,quarter=i%15===0,y=quarter?20:major?18:15.8;return '<g transform="rotate('+(i*6)+' 160 160)">'+(major?'<line class="pw-clock-tick-rim'+(quarter?' is-quarter':'')+'" x1="160" y1="'+y+'" x2="160" y2="10.8"/>':'')+'<line class="pw-clock-tick'+(major?' is-major':'')+(quarter?' is-quarter':'')+'" x1="160" y1="'+y+'" x2="160" y2="10.8"/></g>'}).join('')}
       <g id="pwClockHour"><line class="pw-clock-hour-rim" x1="160" y1="117" x2="160" y2="76"/><line class="pw-clock-hour" x1="160" y1="117" x2="160" y2="76"/></g>
       <g id="pwClockMinute"><line class="pw-clock-minute-rim" x1="160" y1="117" x2="160" y2="34"/><line class="pw-clock-minute" x1="160" y1="117" x2="160" y2="34"/></g>
       <circle id="pwClockSecond" class="pw-clock-second" cx="160" cy="12" r="1.85"/>
      </g>`;
function paintRings(root,readings){
 const group=part(root,'pwHarmonyFace'),n=readings.length,square=root.dataset.shape==='square',key=(square?'square:':'round:')+readings.map(x=>x.key).join('|');
 if(group.dataset.layout!==key){
  group.dataset.layout=key;group.replaceChildren();
  // Native concentric contours: a square-watch progress path starts at twelve
  // and follows the rounded case clockwise. Circular faces keep their old geometry.
  const contour=(r,cls)=>{
   const el=document.createElementNS(SVG,square?'path':'circle');
   if(square){
    const hx=r,hy=r*1.20,corner=r*.36,left=160-hx,right=160+hx,top=160-hy,bottom=160+hy;
    el.setAttribute('d',[
     'M',160,top,'H',right-corner,'A',corner,corner,0,0,1,right,top+corner,
     'V',bottom-corner,'A',corner,corner,0,0,1,right-corner,bottom,
     'H',left+corner,'A',corner,corner,0,0,1,left,bottom-corner,
     'V',top+corner,'A',corner,corner,0,0,1,left+corner,top,'H',160,'Z'
    ].join(' '));
   }else{
    el.setAttribute('cx','160');el.setAttribute('cy','160');el.setAttribute('r',String(r));
    el.setAttribute('transform','rotate(-90 160 160)');
   }
   el.setAttribute('class',cls);el.setAttribute('pathLength','100');return el;
  };
  const pitch=Math.min(19,96/Math.max(1,n)),width=Math.min(7.2,pitch*.49);
  readings.forEach((reading,i)=>{
   const ring=document.createElementNS(SVG,'g');ring.dataset.faceRing=String(i);ring.style.setProperty('--pw-face-i',String(i));
   const radius=(square?132:136)-i*pitch,edge=contour(radius,'pw-face-edge'),track=contour(radius,'pw-face-track'),progress=contour(radius,'pw-face-progress');
   edge.setAttribute('stroke-width',String(width+.85));track.setAttribute('stroke-width',String(width));progress.setAttribute('stroke-width',String(width));
   progress.style.strokeDasharray='0 100';progress.style.opacity='0';ring.append(edge,track,progress);group.append(ring);
  });
 }
 readings.forEach((r,i)=>{
  const progress=group.querySelector('[data-face-ring="'+i+'"] .pw-face-progress');if(!progress)return;
  progress.style.strokeDasharray=(r.ratio*100).toFixed(3)+' 100';
  progress.style.opacity=r.ratio>0?'1':'0';
 });
}

function paintAnalog(root,t,liveFace){
 const h=t.getHours()%12+t.getMinutes()/60,m=t.getMinutes()+t.getSeconds()/60;
 for(const [id,angle,y1,y2] of [['pwClockHour',h*30,liveFace?42:112,liveFace?24:77],['pwClockMinute',m*6,liveFace?34:112,liveFace?13:34]]){
  const el=part(root,id);for(const line of el.children){line.setAttribute('y1',String(y1));line.setAttribute('y2',String(y2));}el.setAttribute('transform','rotate('+angle+' 160 160)');
 }
 part(root,'pwClockSecond').setAttribute('transform','rotate('+(t.getSeconds()*6)+' 160 160)');
}

const FACES=Object.freeze([{id:'harmony',name:'Harmony',label:'Кольца заботы'},{id:'live',name:'Live',label:'Живая Сэйви'},{id:'hifi',name:'Digital Hi-Fi',label:'Электронные часы'},{id:'pixel',name:'Pixel Sound',label:'Пиксельные часы'},{id:'classic',name:'Classic',label:'Классические стрелочные часы'},{id:'remote',name:'Music Remote',label:'Часы и пульт музыки'},{id:'chameleon-analog',name:'Chameleon Analog',label:'Стрелочные часы с цветом музыки'},{id:'chameleon-digital',name:'Chameleon Digital',label:'Электронные часы с цветом музыки'}]);
const PIXELS=Object.freeze({
 '0':['01110','11011','11011','11011','11011','11011','01110'],
 '1':['00100','01100','00100','00100','00100','00100','01110'],
 '2':['01110','11011','00011','00110','01100','11000','11111'],
 '3':['11110','00011','00011','01110','00011','00011','11110'],
 '4':['11011','11011','11011','11111','00011','00011','00011'],
 '5':['11111','11000','11000','11110','00011','11011','01110'],
 '6':['01110','11000','11000','11110','11011','11011','01110'],
 '7':['11111','00011','00011','00110','01100','01100','01100'],
 '8':['01110','11011','11011','01110','11011','11011','01110'],
 '9':['01110','11011','11011','01111','00011','00011','01110'],
 ':':['0','1','1','0','1','1','0']
});
function pixelMarkup(){
 return [0,1,2,3,4].map(i=>'<g data-sw-digit="'+i+'">'+Array.from({length:7},(_,y)=>Array.from({length:i===2?1:5},(_,x)=>'<rect x="'+([42,99,157,176,233][i]+x*8.15)+'" y="'+(112+y*9)+'" width="6.8" height="7.5" rx=".8" data-cell="'+y+','+x+'"/>').join('')).join('')+'</g>').join('');
}
function spectrumMarkup(pixel){
 return Array.from({length:31},(_,i)=>pixel?'<g data-band="'+i+'">'+Array.from({length:8},(_,j)=>'<rect x="'+(59+i*6.6)+'" y="'+(253-j*5.7)+'" width="4.3" height="3.9" rx=".55" opacity=".07"/>').join('')+'</g>':'<rect data-band="'+i+'" x="'+(59+i*6.6)+'" y="252" width="3.8" height="2" rx="1.8" opacity=".18"/>').join('');
}
function digitalMarkup(){
 return '<g class="sw-digital"><text class="sw-brand" x="160" y="82" text-anchor="middle">SEYVEO</text><text class="sw-time" id="sw-time" x="160" y="179" text-anchor="middle"><tspan id="sw-hours">00</tspan><tspan class="sw-time-colon">:</tspan><tspan id="sw-minutes">00</tspan></text><g class="sw-pixel" id="sw-pixel">'+pixelMarkup()+'</g><text class="sw-date" id="sw-date" x="160" y="201" text-anchor="middle"></text><g class="sw-spectrum" id="sw-bars">'+spectrumMarkup(false)+'</g><g class="sw-spectrum" id="sw-segments">'+spectrumMarkup(true)+'</g><text class="sw-motto" x="160" y="276" text-anchor="middle">THE INTELLIGENCE OF SOUND</text></g>';
}
function prefixed(s){return s.replace(/id="(pwh[^"]+|pw(?:HarmonyFace|LiveDial|ClockHour|ClockMinute|ClockSecond))"/g,'id="swg-$1"').replace(/url\(#(pwh[^)]+)\)/g,'url(#swg-$1)');}
/* Rounded rectangular screen. Ray intersections preserve the actual clock angles. */
function squarePoint(angle,inset=0){
 return roundedDialPoint(angle,153,188,49,inset);
}
/* Inner scale is measured from the actual inner bezel rect:
   x=15, y=-17, width=290, height=354, rx=43. All marks and the
   second lamp use this same contour, never the outer metal. */
const SQUARE_SCALE=Object.freeze({outer:6,minor:10,major:15,quarter:17,lamp:16,hand:25});
// Round lamp follows the inner tips of the minute scale, not the metal bezel.
const ROUND_LAMP_Y=21;
function squareScalePoint(angle,inset){
 return roundedDialPoint(angle,145,177,43,inset);
}
function roundedDialPoint(angle,halfWidth,halfHeight,corner,inset){
 const a=angle*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a);
 const hx=halfWidth-inset,hy=halfHeight-inset,r=Math.max(0,corner-inset);
 let lo=0,hi=260;
 for(let i=0;i<24;i++){
  const t=(lo+hi)/2,x=Math.abs(dx*t)-(hx-r),y=Math.abs(dy*t)-(hy-r);
  const sd=Math.hypot(Math.max(0,x),Math.max(0,y))+Math.min(Math.max(x,y),0)-r;
  if(sd<=0)lo=t;else hi=t;
 }
 return [160+dx*lo,160+dy*lo];
}
const xy=(p)=>p.map(v=>v.toFixed(3));
function squareTicks(){
 return Array.from({length:60},(_,i)=>{
  const major=i%5===0,quarter=i%15===0;
  const [x1,y1]=xy(squareScalePoint(i*6,quarter?SQUARE_SCALE.quarter:major?SQUARE_SCALE.major:SQUARE_SCALE.minor)),[x2,y2]=xy(squareScalePoint(i*6,SQUARE_SCALE.outer));
  return '<line class="sw-square-tick'+(major?' is-major':'')+(quarter?' is-quarter':'')+'" x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>';
 }).join('');
}
function classicNumbers(round=false){
 return Array.from({length:12},(_,i)=>{
  const a=i*Math.PI/6;
  const [x,y]=xy(round?[160+118*Math.sin(a),160-118*Math.cos(a)]:squarePoint(i*30,34));
  return '<text x="'+x+'" y="'+y+'" class="sw-classic-number" text-anchor="middle" dominant-baseline="central">'+(i||12)+'</text>';
 }).join('');
}
// Start at twelve o'clock rather than the upper-left corner.
function gallerySvg(){
 const round='<g class="sw-round-surface"><g fill="none"><circle cx="160" cy="160" r="150" stroke="url(#pwhRimMetal)" stroke-width="8.4"/><circle cx="160" cy="160" r="154" stroke="#fdfefe" stroke-width=".8"/><circle cx="160" cy="160" r="146" stroke="url(#pwhRimInset)" stroke-width="1.2"/></g><circle cx="160" cy="160" r="145.5" fill="url(#pwhPearl)"/><g class="pw-harmony-final-field"><circle cx="160" cy="160" r="145.5" fill="url(#pwhFinalAura)"/></g></g>';
 const square='<g class="sw-square-surface"><rect x="7" y="-25" width="306" height="370" rx="51" fill="url(#pwhPearl)" stroke="url(#pwhRimMetal)" stroke-width="8"/><rect x="11" y="-21" width="298" height="362" rx="47" fill="none" stroke="#fff" stroke-width=".9"/><rect x="15" y="-17" width="290" height="354" rx="43" fill="none" stroke="url(#pwhRimInset)" stroke-width="1.15"/><g class="pw-harmony-final-field"><rect x="16" y="-16" width="288" height="352" rx="42" fill="url(#pwhFinalAura)"/></g><g class="sw-square-live-depth" style="display:none"><rect x="17" y="-15" width="286" height="350" rx="41" fill="url(#sw-square-live-aura)"/><ellipse cx="160" cy="233" rx="93" ry="31" fill="url(#sw-square-live-shadow)"/></g><g class="sw-square-ticks">'+squareTicks()+'</g></g>';
 const classic='<g class="sw-classic"><g class="sw-classic-round">'+classicNumbers(true)+'</g><g class="sw-classic-square">'+classicNumbers()+'</g><text x="160" y="72" class="sw-brand" text-anchor="middle">SEYVEO</text><text x="160" y="241" class="sw-date" id="sw-classic-date" text-anchor="middle"></text><circle cx="160" cy="160" r="5.8" fill="#dce8e4" stroke="#216d68" stroke-width="1.3"/><circle cx="160" cy="160" r="2.8" fill="#216d68"/></g>';
 return '<svg viewBox="0 -35 320 390" aria-hidden="true">'+prefixed('<defs>'+sharedDefs+analogDefs+'<radialGradient id="sw-square-live-aura" gradientUnits="userSpaceOnUse" cx="148" cy="137" r="205"><stop offset="0" stop-color="#365752"/><stop offset=".38" stop-color="#29423a"/><stop offset=".72" stop-color="#172b27"/><stop offset="1" stop-color="#0b1413"/></radialGradient><radialGradient id="sw-square-live-shadow"><stop offset="0" stop-color="#02090b" stop-opacity=".5"/><stop offset=".5" stop-color="#02090b" stop-opacity=".22"/><stop offset="1" stop-color="#02090b" stop-opacity="0"/></radialGradient><radialGradient id="sw-chameleon-gradient" cx="45%" cy="30%" r="78%"><stop class="sw-chameleon-top" stop-color="#315759"/><stop offset="1" class="sw-chameleon-bottom" stop-color="#101c21"/></radialGradient></defs>'+round+square+analogMarkup())+digitalMarkup()+'<g class="sw-chameleon-hub"><circle cx="160" cy="160" r="5" fill="#dce8e4"/><circle cx="160" cy="160" r="2.7"/></g>'+'<g class="pw-harmony-core"><foreignObject x="130" y="130" width="60" height="60"><div xmlns="http://www.w3.org/1999/xhtml" class="pw-harmony-live-surface"><canvas data-seyveo-signature="care" width="64" height="64" aria-hidden="true"></canvas></div></foreignObject></g>'+classic+'</svg>';
}

let dialog=null,stage=null,face='harmony',shape='round',timer=0,lastSecond=-1,lastMinute='',lastData=-1,previousFocus=null,spoke=false;
const bands=new Float32Array(31),smooth=new Float32Array(31);
const prefKey='seyveo-watch-face-v1',shapeKey='seyveo-watch-shape-v1';
function defaultShape(){const ua=navigator.userAgent||'';return /iPhone|iPod/i.test(ua)?'square':'round'}
function getShape(){try{const saved=localStorage.getItem(shapeKey);if(saved==='square'||saved==='round')return saved}catch{}return defaultShape()}
function setShape(value){
 shape=value==='square'?'square':'round';stage.dataset.shape=shape;
 try{localStorage.setItem(shapeKey,shape)}catch{}
 dialog.querySelectorAll('[data-sw-shape]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swShape===shape)));
 selectFace(face);
}
function getChoice(){try{const v=localStorage.getItem(prefKey);return FACES.some(f=>f.id===v)?v:'harmony'}catch{return 'harmony'}}
function storeChoice(v){try{localStorage.setItem(prefKey,v)}catch{}}
function isChameleon(){return face==='chameleon-analog'||face==='chameleon-digital'}
function isDigital(){return face==='hifi'||face==='pixel'||face==='remote'||face==='chameleon-digital'}
function hasSpectrum(){return isDigital()||face==='chameleon-analog'}
const chameleonFallback=[['#77969B','#315759'],['#8299B8','#354D73'],['#A091B3','#55446F'],['#BA9A81','#74513D'],['#819D8E','#3C6555'],['#B18F9E','#754C61'],['#8D9FAE','#465A71'],['#A9A17D','#6D633F']];
const CHAMELEON_IDLE_MS=60000;
const chameleonIdleOrder=[4,1,2,3,6,7,0];
let lastChameleon='',chameleonIdleSince=null,chameleonTrack='',chameleonCheckAt=-1,chameleonPlayedTrack='';
function paintChameleon(){
 if(!isChameleon())return;
 const now=performance.now();if(chameleonCheckAt>=0&&now-chameleonCheckAt<500)return;chameleonCheckAt=now;
 const page=document.getElementById('sayviMusicPage'),state=window.SEYVEO_MUSIC?.state?.();
 const loaded=!!state&&state.loaded>0&&state.trackIndex>=0;
 const trackKey=loaded?String(state.trackId||state.stationId||state.source+':'+state.trackIndex):'';
 if(loaded&&state.playing)chameleonPlayedTrack=trackKey;
 if(!loaded||chameleonPlayedTrack!==trackKey)chameleonPlayedTrack=state?.playing?trackKey:'';
 const followsMusic=loaded&&(state.playing||chameleonPlayedTrack===trackKey);
 const mode=followsMusic?(state.playing?'music':'paused'):'ambient';
 if(stage.dataset.chameleonMode!==mode)stage.dataset.chameleonMode=mode;
 if(followsMusic){chameleonIdleSince=null;if(!state.playing&&chameleonTrack===trackKey&&lastChameleon)return;chameleonTrack=trackKey;}
 else{chameleonTrack='';if(chameleonIdleSince===null)chameleonIdleSince=now;}
 const rgb=s=>{const a=String(s||'').match(/\d+(?:\.\d+)?/g)?.map(Number);return a?.length===3&&a.every(v=>v>=0&&v<=255)?a:null;};
 const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 let top=rgb(page?.style.getPropertyValue('--sv-cover-tint-top')),bottom=rgb(page?.style.getPropertyValue('--sv-cover-tint-bottom')),accent;
 if(followsMusic&&top&&bottom&&page.classList.contains('sv-music-cover-palette')){
  accent=top.map(v=>Math.round(115+v*.85));
 }else{
  let hash=2166136261;for(const char of trackKey)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  const elapsed=now-(chameleonIdleSince??now);
  const idleStep=elapsed<8000?0:1+Math.floor((elapsed-8000)/CHAMELEON_IDLE_MS);
  const pair=followsMusic?chameleonFallback[(hash>>>0)%chameleonFallback.length]:chameleonFallback[chameleonIdleOrder[idleStep%chameleonIdleOrder.length]];
  top=hex(pair[1]);bottom=top.map(v=>Math.round(8+v*.27));accent=hex(pair[0]).map(v=>Math.round(42+v*.79));
 }
 const ink=accent.map(v=>Math.round(210+v*.16)),muted=accent.map(v=>Math.round(105+v*.46));
 const values=[top,bottom,accent,ink,muted].map(v=>'rgb('+v.join(',')+')'),key=values.join('|');
 if(key===lastChameleon)return;lastChameleon=key;
 ['top','bottom','accent','ink','muted'].forEach((name,i)=>stage.style.setProperty('--sw-chameleon-'+name,values[i]));
}
function paintDigital(now){
 const time=pad(now.getHours())+':'+pad(now.getMinutes());
 if(lastMinute!==time){
  lastMinute=time;dialog.querySelector('#sw-hours').textContent=time.slice(0,2);dialog.querySelector('#sw-minutes').textContent=time.slice(3,5);
  dialog.querySelectorAll('[data-sw-digit]').forEach((g,i)=>g.querySelectorAll('[data-cell]').forEach(r=>{const [y,x]=r.dataset.cell.split(',').map(Number);r.classList.toggle('on',PIXELS[time[i]][y][x]==='1')}));
  dialog.querySelector('#sw-date').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(now).toUpperCase();
  stage.setAttribute('aria-label','Время '+time);
 }
}
function pixelMatrixLevels(audioActive,now){
 const phase=now/1000,reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 return Array.from({length:31},(_,i)=>{
  const wave=reduce ? .5 : .5+.5*Math.sin(phase*.82-i*.37);
  const slow=reduce ? .5 : .5+.5*Math.sin(phase*.29+i*.19);
  const count=audioActive?Math.min(8,Math.max(1,Math.round(smooth[i]*8))):reduce?1:1+Math.round(wave*1.25+slow*.65);
  return Array.from({length:8},(_,j)=>{
   if(audioActive)return j<count?Math.max(.5,.97-j*.055):.055;
   const breath=reduce ? .5 : .5+.5*Math.sin(phase*.74-i*.16-j*.11);
   return j<count ? .105+breath*.075-j*.009 : .028+breath*.018;
  });
 });
}
function paintSpectrum(){
 let valid=false;try{valid=window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(bands)===true}catch{}
 if(!valid)bands.fill(0);
 for(let i=0;i<31;i++)smooth[i]=valid?Math.max(bands[i],smooth[i]*.78):0;
 const audioActive=valid&&bands.some(value=>value>.024);
 if(face!=='pixel')dialog.querySelectorAll('#sw-bars [data-band]').forEach((r,i)=>{const h=2+smooth[i]*44;r.setAttribute('height',h.toFixed(2));r.setAttribute('y',(254-h).toFixed(2));r.setAttribute('opacity',valid?'.9':'.18')});
 else{
  const matrix=dialog.querySelector('#sw-segments'),mode=audioActive?'music':'idle';
  if(matrix.dataset.mode!==mode)matrix.dataset.mode=mode;
  const frame=pixelMatrixLevels(audioActive,performance.now());
  dialog.querySelectorAll('#sw-segments [data-band]').forEach((g,i)=>Array.from(g.children).forEach((r,j)=>{
   const opacity=frame[i][j],previous=Number(r.getAttribute('opacity'));
   if(!Number.isFinite(previous)||Math.abs(previous-opacity)>.012)r.setAttribute('opacity',opacity.toFixed(3));
  }));
 }
 const status=dialog.querySelector('.sw-status'),value=audioActive?'Спектр музыкального выхода · 31 полоса':'Эквалайзер мягко дышит в ожидании музыки';
 const ambient=isChameleon()&&stage.dataset.chameleonMode==='ambient';
 const hint=queueOpen()?'Листай треки и коснись нужного для воспроизведения':stage.classList.contains('is-remote-open')?'Управление текущим плеером SEYVEO':(ambient?'Chameleon · живые оттенки без музыки':value)+' · коснись пульта, чтобы управлять музыкой';
 if(status.textContent!==hint)status.textContent=hint;
 if(stage.classList.contains('is-remote-open'))stage.querySelectorAll('.sw-remote-spectrum i').forEach((el,i)=>el.style.setProperty('--sw-level',String(.12+smooth[i]*.88)));
}
// Live presence mirrors the Home caption, using the existing clock tick.
let liveStatusState='',liveStatusPass=0,liveStatusVoice='';
function paintLiveStatus(now=Date.now()){
 const line=stage?.querySelector('.sw-live-presence');if(!line)return;
 const visible=!!dialog?.open&&face==='live'&&!document.hidden;
 if(!visible){line.hidden=true;line.classList.remove('is-light-pass');liveStatusState='';liveStatusPass=0;return;}
 line.hidden=false;
 const state=navigator.onLine===false?'offline':stage.classList.contains('is-watch-listening')?'listening':liveStatusVoice==='playing'?'speaking':liveStatusVoice==='preparing'?'thinking':'online';
 const words={online:'Сэйви · на связи',offline:'Сэйви · нет связи',listening:'Сэйви · слушает',thinking:'Сэйви · думает',speaking:'Сэйви · говорит'};
 const changed=state!==liveStatusState;liveStatusState=state;
 if(changed){line.dataset.state=state;line.querySelector('.sw-live-presence-letters').textContent=words[state];line.querySelector('.sw-live-presence-light').textContent=words[state];line.classList.remove('is-light-pass');}
 if(state==='online'&&(changed||now-liveStatusPass>=60000)){
  liveStatusPass=now;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   line.classList.remove('is-light-pass');void line.offsetWidth;line.classList.add('is-light-pass');
  }
 }
}
function tick(){
 if(!dialog?.open||document.hidden)return;
 const now=new Date(),second=Math.floor(now.getTime()/1000);
 if(second!==lastSecond){
  const previousSecond=lastSecond;lastSecond=second;paintLiveStatus(now.getTime());paintAnalog(stage,now,face==='live');
  if((face==='harmony'||face==='hifi')&&previousSecond===second-1&&now.getSeconds()===0)stage.dataset.minuteSweep='true';
  else if(now.getSeconds()>=3||previousSecond!==second-1)stage.dataset.minuteSweep='false';
  // Hybrid Digital Hi-Fi: mechanical hands stay out of the numerals and spectrum.
  if(face==='hifi')for(const [id,y1,y2] of [['pwClockHour',47,27],['pwClockMinute',57,18]])for(const line of part(stage,id).children){line.setAttribute('y1',String(y1));line.setAttribute('y2',String(y2));}
  const dot=part(stage,'pwClockSecond');
  if(shape==='square'){
   const [x,y]=squareScalePoint(now.getSeconds()*6,SQUARE_SCALE.lamp);dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(y));dot.removeAttribute('transform');
   if(face==='live'||face==='hifi')for(const [id,a,len] of [['pwClockHour',(now.getHours()%12+now.getMinutes()/60)*30,18],['pwClockMinute',(now.getMinutes()+now.getSeconds()/60)*6,24]]){
    const [x,y]=squareScalePoint(a,SQUARE_SCALE.hand),r=Math.hypot(x-160,y-160);for(const l of part(stage,id).children){l.setAttribute('y1',String(160-r+len));l.setAttribute('y2',String(160-r));}
   }
  }else{dot.setAttribute('cx','160');dot.setAttribute('cy',String(ROUND_LAMP_Y));}
  if(face==='classic'||face==='chameleon-analog'){
   for(const [id,y2] of (shape==='round'?[['pwClockHour',88],['pwClockMinute',57]]:[['pwClockHour',78],['pwClockMinute',35]]))for(const l of part(stage,id).children){l.setAttribute('y1','172');l.setAttribute('y2',String(y2));}
   dialog.querySelector('#sw-classic-date').textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(now).toUpperCase();
  }
  if(isDigital())paintDigital(now);
  else stage.setAttribute('aria-label','Время '+pad(now.getHours())+':'+pad(now.getMinutes()));
 }
 if(now.getTime()-lastData>=1000||lastData<0){
  lastData=now.getTime();
  if(face==='harmony'){
   let data=null;try{data=window.SEYVEO_CARE_WATCH?.snapshot(now)}catch{}
   paintRings(stage,data?.readings||[]);
   const status=dialog.querySelector('.sw-status'),value=data?.readings?.length?'Кольца отражают твои цели из «Заботы»':'Выбери цели в разделе «Забота», чтобы появились кольца';
   if(!careMode&&status.textContent!==value)status.textContent=value;
  }
 }
 if(isChameleon())paintChameleon();
 if(hasSpectrum())paintSpectrum();
 if(hasSpectrum()&&stage.classList.contains('is-remote-open')){paintRemote();if(queueOpen())paintQueue();}
}
function selectFace(id){
 if(!FACES.some(f=>f.id===id))return;
 cancelLiveVoice();liveStatusVoice='';liveStatusState='';liveStatusPass=0;
 if(spoke){window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false}
 setRemote(false,false);closeCareWatch();
 face=id;stage.dataset.minuteSweep='false';paintLiveStatus();stage.querySelector('.sw-care-trigger').hidden=id!=='harmony';storeChoice(id);stage.dataset.face=id;stage.querySelector('.sw-remote-open').hidden=!hasSpectrum();stage.classList.toggle('is-live-face',id==='live');stage.classList.toggle('is-digital',isDigital());stage.classList.toggle('is-classic',id==='classic');stage.classList.toggle('is-music-face',hasSpectrum());stage.classList.toggle('is-chameleon',isChameleon());lastChameleon='';chameleonCheckAt=-1;if(!isChameleon()){chameleonIdleSince=null;chameleonTrack='';chameleonPlayedTrack='';delete stage.dataset.chameleonMode;}
 dialog.querySelector('#sw-time').style.display=isDigital()&&id!=='pixel'?'':'none';
 dialog.querySelector('#sw-pixel').style.display=id==='pixel'?'':'none';
 dialog.querySelector('#sw-bars').style.display=hasSpectrum()&&id!=='pixel'?'':'none';
 dialog.querySelector('#sw-segments').style.display=id==='pixel'?'':'none';
 dialog.querySelectorAll('[data-sw-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swChoice===id)));
 dialog.querySelector('.sw-name').textContent=FACES.find(f=>f.id===id).name;
 dialog.querySelector('.sw-status').textContent=id==='live'?'Коснись Сэйви — время. Удерживай — разговор.':id==='classic'?'Классический стрелочный циферблат.':hasSpectrum()?'Коснись спектра, чтобы открыть пульт музыки.':'';
 lastSecond=-1;lastMinute='';lastData=-1;smooth.fill(0);tick();window.SEYVEO_SIGNATURE?.wake?.();
}
const PALETTES=Object.freeze([{"id":"auto","label":"Авто","color":"linear-gradient(135deg,#f5faf7 50%,#263b34 50%)"},{"id":"white","label":"White Velvet","color":"linear-gradient(145deg,#fff,#d7e8e1)"},{"id":"graphite","label":"Classic Graphite","color":"linear-gradient(145deg,#65727b,#191e24)"},{"id":"emerald","label":"Emerald Royale","color":"linear-gradient(145deg,#48766a,#101c1b)"},{"id":"sapphire","label":"Midnight Sapphire","color":"linear-gradient(145deg,#536c96,#121b2d)"},{"id":"plum","label":"Copper Dune","color":"linear-gradient(145deg,#a0806d,#241c1c)"}]),paletteKey='seyveo-watch-palette-v1';
function getPalette(){try{const p=localStorage.getItem(paletteKey);return PALETTES.some(x=>x.id===p)?p:'auto'}catch{return 'auto'}}
function paletteMarkup(){return '<div class="sw-palette" role="group" aria-label="Цвет циферблата">'+PALETTES.map(p=>'<button type="button" class="sw-palette-option" data-sw-palette="'+p.id+'" title="'+p.label+'" aria-label="'+p.label+'" aria-pressed="false"><span class="sw-palette-swatch" style="--sw-swatch:'+p.color+'"></span><small>'+p.label+'</small></button>').join('')+'</div>'}
function setPalette(id){
 if(!PALETTES.some(p=>p.id===id))id='auto';
 dialog.dataset.watchPalette=id;
 const root=document.documentElement;
 const resolved=id==='auto'?(root.dataset.theme==='dark'?( ['graphite','sapphire','plum'].includes(root.dataset.palette)?root.dataset.palette:'emerald'):'white'):id;
 dialog.dataset.watchResolved=resolved;
 dialog.dataset.watchTheme=resolved==='white'?'light':'dark';
 dialog.querySelectorAll('[data-sw-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swPalette===id)));
 try{localStorage.setItem(paletteKey,id)}catch{}
}
/* Music Remote controls the existing transport. No independent Audio element or graph. */
const REMOTE_ICONS=Object.freeze({
 back:'<path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 previous:'<path d="M5 5h2v14H5zM19 5 8 12l11 7z" fill="currentColor"/>',
 next:'<path d="M17 5h2v14h-2zM5 5l11 7-11 7z" fill="currentColor"/>',
 play:'<path d="M8 4.5 20 12 8 19.5z" fill="currentColor"/>',
 pause:'<rect x="7" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
 music:'<path d="M9 17V6l11-2v11M9 17c0 3-6 4-6 1s6-4 6-1Zm11-2c0 3-6 4-6 1s6-4 6-1Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
 volume:'<path d="M4 10h4l5-4v12l-5-4H4zM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
});
const remoteIcon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+REMOTE_ICONS[id]+'</svg>';
function remoteMarkup(){
 return '<button type="button" class="sw-remote-open" aria-label="Открыть пульт музыки; удержание — очередь" aria-expanded="false">'+remoteIcon('music')+'</button><section class="sw-remote" aria-label="Пульт SEYVEO Music" hidden><div class="sw-remote-head"><button type="button" class="sw-remote-grabber" data-sw-action="back" aria-label="Вернуться к часам"><span aria-hidden="true"></span></button><strong>SEYVEO Music</strong></div><div class="sw-remote-track-row" role="button" tabindex="0" aria-label="Открыть очередь воспроизведения"><span class="sw-remote-art" aria-hidden="true">'+remoteIcon('music')+'</span><div class="sw-remote-track"><strong data-sw-track>Нет трека</strong><small data-sw-artist>Выбери музыку в плеере</small></div></div><div class="sw-remote-spectrum" aria-hidden="true">'+'<i></i>'.repeat(31)+'</div><div class="sw-remote-seek"><input type="range" min="0" max="1000" value="0" step="1" data-sw-range="seek" aria-label="Перемотка"><div><span data-sw-elapsed>0:00</span><span data-sw-duration>—</span></div></div><div class="sw-remote-controls"><button type="button" data-sw-action="previous" aria-label="Предыдущий трек">'+remoteIcon('previous')+'</button><button type="button" data-sw-action="play" aria-label="Воспроизвести">'+remoteIcon('play')+'</button><button type="button" data-sw-action="next" aria-label="Следующий трек">'+remoteIcon('next')+'</button></div><div class="sw-remote-volume">'+remoteIcon('volume')+'<input type="range" min="0" max="100" step="1" value="50" data-sw-range="volume" aria-label="Громкость музыки"></div><section class="sw-queue" aria-label="Очередь воспроизведения" hidden><div class="sw-queue-current"><small>Сейчас играет</small><strong data-sw-queue-title></strong><span data-sw-queue-artist></span></div><small class="sw-queue-label"></small><div class="sw-queue-list" tabindex="0" aria-label="Список треков"></div></section></section>';
}
const remoteTime=n=>Number.isFinite(n)&&n>=0?Math.floor(n/60)+':'+pad(Math.floor(n%60)):'—';
const REMOTE_IDLE_MS=7000;
let remoteIdle=0,remoteExit=0,remotePointer=null,queueFiles=[],queueCurrent=null,queueSource="",queueCount=60,queueRefreshAt=0;
const queueOpen=()=>!!stage?.classList.contains("is-queue-open");
function setQueue(open,focus=true){
 if(!stage)return;
 const active=!!open&&stage.classList.contains("is-remote-open"),panel=stage.querySelector(".sw-queue"),back=stage.querySelector(".sw-remote-grabber");
 stage.classList.toggle("is-queue-open",active);panel.hidden=!active;back.setAttribute("aria-label",active?"Вернуться к пульту":"Вернуться к часам");
 if(active){clearRemoteIdle();queueFiles=[];queueCurrent=null;queueSource="";queueCount=60;queueRefreshAt=0;panel.querySelector(".sw-queue-list").scrollTop=0;paintQueue(true);resetQueueListPresentation();if(focus)back.focus({preventScroll:true});}
 else{queueFiles=[];queueCurrent=null;queueSource="";if(focus)back.focus({preventScroll:true});armRemoteIdle();}
}
function paintQueue(force=false){
 if(!queueOpen())return;
 const now=Date.now();if(!force&&now-queueRefreshAt<1000)return;queueRefreshAt=now;
 const music=window.SEYVEO_MUSIC,panel=stage.querySelector(".sw-queue"),list=panel.querySelector(".sw-queue-list");
 const state=music?.state?.(),info=music?.diagnostics?.(),current=music?.rhythmFile?.()||null;
 const order=music?.studioQueue?.()||[],at=order.indexOf(current),source=state?.source||"none";
 const files=at>=0?order.slice(at+1):order;
 const set=(sel,value)=>{const el=panel.querySelector(sel);if(el.textContent!==value)el.textContent=value;};
 set("[data-sw-queue-title]",state?.loaded>0?(info?.title||"Без названия"):"Нет трека");set("[data-sw-queue-artist]",state?.loaded>0?(info?.artist||"SEYVEO Music"):"Выбери музыку");
 if(!force&&source===queueSource&&current===queueCurrent&&files.length===queueFiles.length&&files.every((f,i)=>f===queueFiles[i]))return;
 const scroll=list.scrollTop;queueFiles=files;queueCurrent=current;queueSource=source;
 const metadata=new Map((music?.recognitionLibrary?.()||[]).map(row=>[row.file,row]));
 panel.querySelector(".sw-queue-label").textContent=at>=0?"Далее":"Моя музыка";list.replaceChildren();list.classList.toggle("is-empty",!files.length);
 if(!files.length){const empty=document.createElement("p");empty.className="sw-queue-empty";empty.textContent=at>=0?"Очередь закончилась":"Нет доступных треков";list.append(empty);return;}
 const fragment=document.createDocumentFragment();
 files.slice(0,queueCount).forEach(file=>{const row=metadata.get(file),button=document.createElement("button"),copy=document.createElement("span"),title=document.createElement("strong"),artist=document.createElement("small");button.type="button";button.className="sw-queue-row";title.textContent=row?.title||file.name||"Без названия";artist.textContent=row?.artist||"Моя музыка";copy.append(title,artist);button.append(copy);const icon=document.createElement("span");icon.className="sw-queue-icon";icon.innerHTML=remoteIcon("play");button.append(icon);button.addEventListener("click",()=>{const ok=at>=0?music.queueSelect?.(file,true):music.studioSelect?.(file,true);if(ok!==false){setQueue(false);paintRemote();}});fragment.append(button);});
 if(files.length>queueCount){const more=document.createElement("button");more.type="button";more.className="sw-queue-more";more.textContent="Ещё треки";more.addEventListener("click",()=>{queueCount+=60;paintQueue(true);});fragment.append(more);}
 list.append(fragment);list.scrollTop=scroll;resetQueueListPresentation();
}
function resetQueueListPresentation(){
 if(!queueOpen())return;
 const list=stage.querySelector(".sw-queue-list");if(!list)return;
 list.style.removeProperty("--sw-wheel-pad");
 for(const row of list.querySelectorAll(".sw-queue-row,.sw-queue-more")){
  row.style.removeProperty("--sw-wheel-scale");row.style.removeProperty("--sw-wheel-opacity");
  row.classList.remove("is-wheel-center");
 }
}
function clearRemoteIdle(){clearTimeout(remoteIdle);remoteIdle=0;}
function armRemoteIdle(){
 clearRemoteIdle();
 if(!dialog?.open||!stage?.classList.contains('is-remote-open')||queueOpen()||remotePointer!==null||document.hidden)return;
 remoteIdle=setTimeout(()=>{if(remotePointer===null&&stage.classList.contains('is-remote-open'))setRemote(false);},REMOTE_IDLE_MS);
}
function setRemote(open,focus=true){
 if(!stage)return;
 const active=!!open&&hasSpectrum(),panel=stage.querySelector('.sw-remote'),button=stage.querySelector('.sw-remote-open');
 const wasOpen=stage.classList.contains('is-remote-open');
 clearRemoteIdle();clearTimeout(remoteExit);remoteExit=0;remotePointer=null;
 panel.classList.remove('is-leaving');
 if(queueOpen())setQueue(false,false);
 clearRemoteIdle();
 stage.classList.toggle('is-remote-open',active);button.setAttribute('aria-expanded',String(active));button.hidden=active||!hasSpectrum();
 if(active){panel.hidden=false;paintRemote();if(focus)panel.querySelector('[data-sw-action="back"]').focus({preventScroll:true});armRemoteIdle();}
 else if(wasOpen&&focus&&dialog.open&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  panel.classList.add('is-leaving');remoteExit=setTimeout(()=>{panel.hidden=true;panel.classList.remove('is-leaving');remoteExit=0;},220);
 }else panel.hidden=true;
 if(!active&&focus&&hasSpectrum())button.focus({preventScroll:true});
 if(hasSpectrum())dialog.querySelector('.sw-status').textContent=active?'Управление текущим плеером SEYVEO':'Коснись спектра, чтобы открыть пульт музыки.';
}
function paintRemoteRange(range){
 const min=Number(range.min)||0,max=Number(range.max)||100;
 const progress=Math.max(0,Math.min(100,(Number(range.value)-min)/Math.max(1,max-min)*100));
 range.style.setProperty('--sw-range-progress',progress+'%');
}
function paintRemote(targetStage=stage){
 const music=window.SEYVEO_MUSIC,audio=document.getElementById('sayviMusicAudio'),panel=targetStage.querySelector('.sw-remote');
 if(!music||!audio)return;
 const state=music.state(),info=music.diagnostics(),loaded=state.loaded>0&&state.trackIndex>=0;
 const set=(sel,value)=>{const el=panel.querySelector(sel);if(el.textContent!==value)el.textContent=value};
 set('[data-sw-track]',loaded?(info.title||'Без названия'):'Нет трека');
 set('[data-sw-artist]',loaded?(info.artist||'SEYVEO Music'):'Выбери музыку в плеере');
 const art=panel.querySelector('.sw-remote-art');
 const player=document.getElementById('sayviMusicPage');
 const cover=loaded&&player?.classList.contains('sv-music-player-has-art')?player.style.getPropertyValue('--sv-music-player-art'):'';
 if(art.style.backgroundImage!==cover)art.style.backgroundImage=cover;
 art.classList.toggle('has-cover',!!cover);
 const play=panel.querySelector('[data-sw-action="play"]'),playing=!!state.playing;
 if(play.dataset.playing!==String(playing)){play.dataset.playing=String(playing);play.innerHTML=remoteIcon(playing?'pause':'play');play.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');}
 play.disabled=!loaded;
 for(const [action,id] of [['previous','sayviMusicPrevious'],['next','sayviMusicNext']])panel.querySelector('[data-sw-action="'+action+'"]').disabled=!loaded||!!document.getElementById(id)?.disabled;
 const seek=panel.querySelector('[data-sw-range="seek"]'),duration=audio.duration,current=audio.currentTime,seekable=loaded&&state.source!=='radio'&&Number.isFinite(duration)&&duration>0;
 seek.disabled=!seekable;
 if(document.activeElement!==seek&&!seek.dataset.dragging)seek.value=seekable?String(Math.round(Math.min(1,Math.max(0,current/duration))*1000)):'0';
 set('[data-sw-elapsed]',seekable?remoteTime(current):state.source==='radio'&&loaded?'Эфир':'0:00');
 set('[data-sw-duration]',seekable?remoteTime(duration):'—');
 const volume=panel.querySelector('[data-sw-range="volume"]'),engine=window.SEYVEO_ADAPTIVE_SOUND;
 volume.disabled=typeof engine?.setBaseVolume!=='function';
 const base=engine?.baseVolume?.();if(document.activeElement!==volume&&!volume.dataset.dragging&&Number.isFinite(base))volume.value=String(Math.round(base*100));
 paintRemoteRange(seek);paintRemoteRange(volume);
}
function bindRemote(){
 const panel=stage.querySelector('.sw-remote');
 const wheel=stage.querySelector('.sw-queue-list');
 wheel.addEventListener('scroll',resetQueueListPresentation,{passive:true});
 window.addEventListener('resize',resetQueueListPresentation);
 let gesture=null;
 panel.addEventListener('pointerdown',e=>{
  if(!stage.classList.contains('is-remote-open')||remotePointer!==null)return;
  remotePointer=e.pointerId;clearRemoteIdle();
  gesture=e.target.closest('input,.sw-queue-list,button:not(.sw-remote-grabber)')?null:{id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 function endPointer(e){
  if(remotePointer!==e.pointerId)return;
  remotePointer=null;
  const swipe=e.type==='pointerup'&&gesture?.id===e.pointerId&&e.clientY-gesture.y>36&&Math.abs(e.clientX-gesture.x)<Math.max(28,(e.clientY-gesture.y)*.65);
  gesture=null;
  if(swipe){if(queueOpen())setQueue(false);else setRemote(false);return;}
  armRemoteIdle();
 }
 window.addEventListener('pointerup',endPointer);window.addEventListener('pointercancel',endPointer);
 window.addEventListener('blur',()=>{remotePointer=null;gesture=null;armRemoteIdle();});
 for(const event of ['click','input','change','keydown'])panel.addEventListener(event,armRemoteIdle);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearRemoteIdle();remotePointer=null;gesture=null;}else armRemoteIdle();});
 stage.querySelectorAll('[data-sw-range]').forEach(range=>{paintRemoteRange(range);range.addEventListener('input',()=>paintRemoteRange(range));range.addEventListener('change',()=>paintRemoteRange(range));});
 const trigger=stage.querySelector('.sw-remote-open'),track=stage.querySelector('.sw-remote-track-row');
 let hold=0,press=null,suppressUntil=0;
 const cancelHold=()=>{clearTimeout(hold);hold=0;press=null;};
 const openQueue=()=>{if(!hasSpectrum()||!dialog.open)return;if(!stage.classList.contains('is-remote-open'))setRemote(true,false);setQueue(true);};
 for(const target of [trigger,track]){
  target.addEventListener('pointerdown',e=>{if(e.button!==0||queueOpen())return;cancelHold();press={id:e.pointerId,x:e.clientX,y:e.clientY};hold=setTimeout(()=>{if(!press)return;suppressUntil=Infinity;openQueue();},550);});
  target.addEventListener('contextmenu',e=>{e.preventDefault();cancelHold();suppressUntil=Date.now()+400;openQueue();});
 }
 window.addEventListener('pointermove',e=>{if(press?.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)cancelHold();});
 const endHold=e=>{if(press?.id===e.pointerId)cancelHold();if(suppressUntil===Infinity)suppressUntil=Date.now()+450;};
 window.addEventListener('pointerup',endHold);window.addEventListener('pointercancel',endHold);window.addEventListener('blur',()=>{cancelHold();suppressUntil=0;});
 stage.addEventListener('click',e=>{if(Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation();}},true);
 trigger.addEventListener('click',()=>setRemote(true));
 track.addEventListener('click',openQueue);
 track.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openQueue();}});
 trigger.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openQueue();}});
 stage.querySelectorAll('[data-sw-action]').forEach(b=>b.addEventListener('click',()=>{
  const action=b.dataset.swAction,music=window.SEYVEO_MUSIC;
  if(action==='back'){if(queueOpen())setQueue(false);else setRemote(false);return}
  if(!music||!(music.state().loaded>0))return;
  if(action==='play')music.studioToggle();else if(action==='previous'||action==='next')music.studioNavigate(action==='previous'?-1:1);
  paintRemote();
 }));
 const seek=stage.querySelector('[data-sw-range="seek"]');
 seek.addEventListener('input',()=>{const audio=document.getElementById('sayviMusicAudio');if(Number.isFinite(audio?.duration))stage.querySelector('[data-sw-elapsed]').textContent=remoteTime(audio.duration*Number(seek.value)/1000)});
 seek.addEventListener('change',()=>{if(!seek.disabled)window.SEYVEO_MUSIC?.studioSeek?.(Number(seek.value)/1000);seek.blur();paintRemote()});
 const volume=stage.querySelector('[data-sw-range="volume"]');
 volume.addEventListener('input',()=>{
  if(window.SEYVEO_ADAPTIVE_SOUND?.setBaseVolume?.(Number(volume.value)/100)===false){
   dialog.querySelector('.sw-status').textContent='Громкость регулируется на устройстве.';
   const base=window.SEYVEO_ADAPTIVE_SOUND?.baseVolume?.();if(Number.isFinite(base))volume.value=String(Math.round(base*100));
  }else dialog.querySelector('.sw-status').textContent='Управление текущим плеером SEYVEO';
  paintRemoteRange(volume);
 });
 volume.addEventListener('change',()=>{volume.blur();paintRemote()});
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('is-remote-open')){e.preventDefault();e.stopPropagation();if(queueOpen())setQueue(false);else setRemote(false)}});
}
/* Harmony watch: one care circle and one action wheel, backed by the existing journal. */
let careMode='',careKey='',careOrigin='',careFrame=0,careHold=0,carePress=null,careSuppress=0;
function careMarkup(){return '<button type="button" class="sw-care-trigger" aria-label="Открыть круг Заботы. Удержание — быстрые действия" hidden></button><section class="sw-care-overlay" aria-label="Забота" hidden><div class="sw-care-circle" hidden></div><div class="sw-care-wheel-panel" hidden><button type="button" class="sw-care-back" aria-label="Назад"><span></span></button><strong class="sw-care-title"></strong><div class="sw-care-wheel" tabindex="0" aria-label="Быстрые действия"></div><small class="sw-care-message" role="status"></small></div></section>';}
function careApi(){return window.SEYVEO_CARE_WATCH;}
function careCancelHold(){clearTimeout(careHold);careHold=0;carePress=null;}
function closeCareWatch(focus=false){
 if(!stage)return;
 careCancelHold();careMode='';careKey='';careOrigin='';careSuppress=0;
 stage.classList.remove('is-care-open','is-care-circle');stage.querySelector('.sw-care-overlay').hidden=true;
 const trigger=stage.querySelector('.sw-care-trigger');trigger.hidden=face!=='harmony';
 if(focus&&face==='harmony')trigger.focus({preventScroll:true});
 window.SEYVEO_SIGNATURE?.wake?.();
}
function careText(tag,value,cls){const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;}
function openCareWatch(mode,key='',origin=''){
 if(face!=='harmony'||!dialog?.open)return;
 careMode=mode;careKey=key;careOrigin=origin;
 stage.classList.add('is-care-open');stage.classList.toggle('is-care-circle',mode==='circle');stage.querySelector('.sw-care-trigger').hidden=true;
 const overlay=stage.querySelector('.sw-care-overlay'),circle=overlay.querySelector('.sw-care-circle'),wheel=overlay.querySelector('.sw-care-wheel-panel');
 overlay.hidden=false;circle.hidden=mode!=='circle';wheel.hidden=mode==='circle';
 if(mode==='circle')renderCareCircle();else renderCareWheel();
 window.SEYVEO_SIGNATURE?.wake?.();
}
/* Square Harmony: exact rounded-rectangle clipping, with the live Signature visible
   through the central opening. Same habit ordering and angular progress as round. */
function squareCareWedge(from,to){
 const count=Math.max(1,Math.ceil((to-from)/30)),points=[];
 for(let i=0;i<=count;i++){const a=(from+(to-from)*i/count)*Math.PI/180;points.push([160+360*Math.sin(a),160-360*Math.cos(a)].join(' '));}
 return 'M160 160 L'+points.join(' L')+' Z';
}
// Match the original Care sphere without the additional annular frame.
const CARE_WATCH_CORE_RADIUS=37;
function watchCareSector(count,index){
 const step=360/count,from=-90-step+index*step+(count===1?.01:0),to=-90+index*step-(count===1?.01:0),inner=CARE_WATCH_CORE_RADIUS,outer=145.5,large=to-from>180?1:0;
 const point=(r,a)=>[160+r*Math.cos(a*Math.PI/180),160+r*Math.sin(a*Math.PI/180)].map(v=>Math.round(v*1000)/1000).join(' ');
 const arc=(r)=>'M'+point(r,from)+' A'+r+' '+r+' 0 '+large+' 1 '+point(r,to);
 return {path:arc(outer)+' L'+point(inner,to)+' A'+inner+' '+inner+' 0 '+large+' 0 '+point(inner,from)+' Z',sweep:arc((inner+outer)/2),sweepWidth:outer-inner,seam:'M'+point(inner,to)+' L'+point(outer,to)};
}
function renderCareCircle(){
 const circle=stage.querySelector('.sw-care-circle'),rows=careApi()?.circle?.()||[];
 circle.replaceChildren();circle.classList.toggle('is-dense',rows.length>6);
 const square=stage.dataset.shape==='square';
 const svg=document.createElementNS(SVG,'svg');svg.setAttribute('viewBox','0 -35 320 390');svg.setAttribute('aria-hidden','true');
 svg.innerHTML='<defs><linearGradient id="swCarePearl" x1="10%" y1="0%" x2="95%" y2="100%"><stop class="sw-care-pearl-light" offset="0"/><stop class="sw-care-pearl-mid" offset=".48"/><stop class="sw-care-pearl-edge" offset="1"/></linearGradient><radialGradient id="swCareJade" cx="35%" cy="22%" r="95%"><stop class="sw-care-jade-light" offset="0"/><stop class="sw-care-jade-mid" offset=".55"/><stop class="sw-care-jade-edge" offset="1"/></radialGradient></defs>';
 if(square){
  // The inner screen starts just inside the original square clock tick marks.
  // The opening hugs the live Signature; no additional ring or rim.
  const clip=document.createElementNS(SVG,'clipPath');clip.id='swCareSquareClip';
  const aperture=document.createElementNS(SVG,'path');
  aperture.setAttribute('d','M58 -10 H262 A36 36 0 0 1 298 26 V294 A36 36 0 0 1 262 330 H58 A36 36 0 0 1 22 294 V26 A36 36 0 0 1 58 -10 Z M'+(160+CARE_WATCH_CORE_RADIUS)+' 160 A'+CARE_WATCH_CORE_RADIUS+' '+CARE_WATCH_CORE_RADIUS+' 0 1 0 '+(160-CARE_WATCH_CORE_RADIUS)+' 160 A'+CARE_WATCH_CORE_RADIUS+' '+CARE_WATCH_CORE_RADIUS+' 0 1 0 '+(160+CARE_WATCH_CORE_RADIUS)+' 160 Z');
  aperture.setAttribute('clip-rule','evenodd');clip.append(aperture);svg.querySelector('defs').append(clip);
  const group=document.createElementNS(SVG,'g');group.setAttribute('clip-path','url(#swCareSquareClip)');
  const add=(d,cls,attrs={})=>{const el=document.createElementNS(SVG,'path');el.setAttribute('d',d);el.setAttribute('class',cls);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);group.append(el);};
  rows.forEach((item,i)=>{
   const step=360/rows.length,from=(i-1)*step,to=i*step,ratio=Math.max(0,Math.min(1,Number(item.ratio)||0));
   const path=squareCareWedge(from,to);add(path,'sw-care-petal');
   if(ratio>0)add(squareCareWedge(from,from+step*ratio),'sw-care-square-progress',{fill:'url(#swCareJade)'});
  });
  // Paint all seams after all sectors so full neighboring progress cannot cover them.
  if(rows.length>1)rows.forEach((item,i)=>{
   const a=(i-1)*2*Math.PI/rows.length;
   add('M160 160 L'+(160+360*Math.sin(a))+' '+(160-360*Math.cos(a)),'sw-care-square-seam');
  });
  svg.append(group);
 }else for(const [index,item] of rows.entries()){
  const g=watchCareSector(rows.length,index);
  const petal=document.createElementNS(SVG,'path');petal.setAttribute('d',g.path);petal.setAttribute('class','sw-care-petal');svg.append(petal);
  const progress=document.createElementNS(SVG,'path');progress.setAttribute('d',g.sweep);progress.setAttribute('class','sw-care-petal-progress');progress.setAttribute('stroke-width',g.sweepWidth);progress.setAttribute('pathLength','100');progress.setAttribute('stroke-dasharray',(item.ratio*100)+' 100');progress.setAttribute('opacity',item.ratio>0?'1':'0');svg.append(progress);
 }
 // Draw radial seams only, after all progress fills, with no central outline.
 if(!square&&rows.length>1)for(let i=0;i<rows.length;i++){const edge=document.createElementNS(SVG,'path');edge.setAttribute('d',watchCareSector(rows.length,i).seam);edge.setAttribute('class','sw-care-petal-edge');svg.append(edge)}
 circle.append(svg);
 for(const item of rows){
  const b=document.createElement('button');b.type='button';b.className='sw-care-leaf';const inset=rows.length>6?.84:.77;let x=160+(item.geometry.cx-160)*inset,y=160+(item.geometry.cy-160)*inset;
  if(square){const angle=Math.atan2(item.geometry.cx-160,160-item.geometry.cy)*180/Math.PI,[ox,oy]=squarePoint(angle,22),factor=rows.length>6?.76:.72;x=Math.max(49,Math.min(271,160+(ox-160)*factor));y=160+(oy-160)*factor;}
  b.style.left=(x/320*100)+'%';b.style.top=((y+35)/390*100)+'%';
  b.setAttribute('aria-label',item.label+(item.goal?' · '+Math.round(item.ratio*100)+'%':''));
  b.innerHTML=item.icon;b.append(careText('span',item.label),careText('small',item.goal?Math.round(item.ratio*100)+'%':'—'));
  b.addEventListener('click',()=>openCareWatch('actions',item.key,'circle'));circle.append(b);
 }
 const center=document.createElement('button');center.type='button';center.className='sw-care-center';center.setAttribute('aria-label','Вернуться к часам');center.title='Вернуться к часам';center.addEventListener('click',()=>closeCareWatch(true));circle.append(center);
 if(!rows.length){const empty=careText('p','Выбери направления в разделе «Забота»','sw-care-empty-circle');circle.append(empty);}
}
function scheduleCareWheel(){
 if(careFrame||!careMode||careMode==='circle')return;
 careFrame=requestAnimationFrame(()=>{
  careFrame=0;if(!careMode||careMode==='circle')return;
  const wheel=stage.querySelector('.sw-care-wheel'),rows=[...wheel.querySelectorAll('.sw-care-row')],height=wheel.clientHeight;
  if(!height||!rows.length)return;
  wheel.style.setProperty('--sw-wheel-pad',Math.max(0,(height-rows[0].offsetHeight)/2)+'px');
  const mid=wheel.scrollTop+height/2;let nearest=null,distance=Infinity;
  for(const row of rows){const d=Math.abs(row.offsetTop+row.offsetHeight/2-mid),depth=Math.min(1,d/Math.max(1,height/2));if(d<distance){distance=d;nearest=row;}row.style.setProperty('--sw-wheel-scale',1-.17*depth);row.style.setProperty('--sw-wheel-opacity',1-.57*depth);}
  rows.forEach(row=>row.classList.toggle('is-wheel-center',row===nearest));
 });
}
function renderCareWheel(){
 const panel=stage.querySelector('.sw-care-wheel-panel'),wheel=panel.querySelector('.sw-care-wheel'),message=panel.querySelector('.sw-care-message'),api=careApi(),rows=api?.snapshot?.().readings||[];
 const item=rows.find(x=>x.key===careKey);panel.querySelector('.sw-care-title').textContent=careMode==='actions'?(item?.label||'Забота'):'Быстрые действия';
 message.textContent='';wheel.replaceChildren();wheel.classList.remove('is-form','is-empty');
 const addRow=(label,sub,fn)=>{const b=document.createElement('button');b.type='button';b.className='sw-care-row';b.append(careText('strong',label));if(sub)b.append(careText('small',sub));b.addEventListener('click',fn);wheel.append(b);};
 const saveAction=(action,value)=>{const result=api?.record?.(careKey,action.kind,value);if(!result?.ok){message.textContent=result?.message||'Не удалось сохранить.';return;}lastData=-1;tick();const label=action.kind==='add'&&careKey==='water'?'Вода записана · '+value+' мл':'Запись сохранена';if(careOrigin==='circle'){openCareWatch('circle');dialog.querySelector('.sw-status').textContent=label;}else{closeCareWatch(true);dialog.querySelector('.sw-status').textContent=label;} };
 if(careMode==='actions'){
  for(const action of api?.actions?.(careKey)||[]){
   if(action.kind==='number'){wheel.classList.add('is-form');const form=document.createElement('form'),input=document.createElement('input'),label=careText('label',action.label);input.type='number';input.inputMode=action.step===.5?'decimal':'numeric';input.min=action.min;input.max=action.max;input.step=action.step;input.required=true;input.value=action.value??'';label.append(input);const button=careText('button','Записать');button.type='submit';form.append(label,button);form.addEventListener('submit',e=>{e.preventDefault();if(input.reportValidity()&&input.value.trim())saveAction(action,Number(input.value));});wheel.append(form);}
   else addRow(action.label,'',()=>saveAction(action,action.value));
  }
 }else for(const row of rows)addRow(row.label,row.value==null?'Нет записи':String(row.value)+(row.unit?' '+row.unit:''),()=>openCareWatch('actions',row.key,'wheel'));
 if(!wheel.children.length){wheel.classList.add('is-empty');wheel.append(careText('p','Выбери направления в разделе «Забота».'));}
 wheel.scrollTop=0;scheduleCareWheel();
}
function careBack(){
 if(careMode==='actions'&&careOrigin==='circle')openCareWatch('circle');
 else if(careMode==='actions'&&careOrigin==='wheel')openCareWatch('wheel');
 else closeCareWatch(true);
}
function bindCareWatch(){
 const trigger=stage.querySelector('.sw-care-trigger'),wheel=stage.querySelector('.sw-care-wheel');
 trigger.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false)return;careCancelHold();carePress={id:e.pointerId,x:e.clientX,y:e.clientY};careHold=setTimeout(()=>{if(!carePress)return;careSuppress=Date.now()+900;openCareWatch('wheel');},550);});
 window.addEventListener('pointermove',e=>{if(carePress?.id===e.pointerId&&Math.hypot(e.clientX-carePress.x,e.clientY-carePress.y)>10)careCancelHold();},{passive:true});
 for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{if(carePress?.id===e.pointerId)careCancelHold();});
 window.addEventListener('blur',careCancelHold);
 trigger.addEventListener('click',()=>{if(Date.now()>=careSuppress)openCareWatch('circle');});
 trigger.addEventListener('contextmenu',e=>{e.preventDefault();careCancelHold();careSuppress=Date.now()+900;openCareWatch('wheel');});
 trigger.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openCareWatch('wheel');}});
 stage.querySelector('.sw-care-back').addEventListener('click',careBack);
 wheel.addEventListener('scroll',scheduleCareWheel,{passive:true});window.addEventListener('resize',scheduleCareWheel);
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&careMode){e.preventDefault();e.stopPropagation();careBack();}});
}
/* Live: short press announces time, a deliberate hold listens to one utterance.
   Use the shared assistant interpreter and approved voice, not another chatbot. */
let liveVoice=null,livePress=null,liveHold=0,liveSuppress=0,liveReplyActive=false;
const liveHint=text=>{if(dialog?.open&&face==='live')dialog.querySelector('.sw-status').textContent=String(text||'')};
function cancelLiveVoice(){
 clearTimeout(liveHold);liveHold=0;livePress=null;liveSuppress=0;liveReplyActive=false;
 const sr=liveVoice;liveVoice=null;if(sr){try{sr.abort()}catch{}}
 stage?.classList.remove('is-watch-listening');
 document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'listening-end'}}));
}
function beginLiveVoice(press){
 if(livePress!==press||!dialog?.open||face!=='live'||document.hidden)return;
 press.started=true;liveSuppress=Infinity;
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech||typeof window.SEYVEO_WATCH_VOICE_EXECUTE!=='function'){liveHint('Голосовой ввод недоступен в этом браузере.');return;}
 const old=liveVoice;liveVoice=null;if(old){try{old.abort()}catch{}}
 liveReplyActive=false;
 window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false;
 window.SEYVEO_CONVERSATION_STOP_VOICE?.();
 window.dispatchEvent(new Event('seyveo:manual-voice'));
 const sr=new Speech();liveVoice=sr;sr.lang='ru-RU';sr.continuous=false;sr.interimResults=false;
 let delivered=false,failed=false;
 const active=()=>liveVoice===sr&&dialog?.open&&face==='live'&&!document.hidden;
 const clearListening=()=>{stage.classList.remove('is-watch-listening');document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'listening-end'}}));};
 sr.onstart=()=>{
  if(!active()||livePress!==press){try{sr.stop()}catch{}return;}
  stage.classList.add('is-watch-listening');liveHint('Сэйви слушает… отпусти, чтобы закончить');
  document.dispatchEvent(new CustomEvent('seyveo:assistant-presence',{detail:{phase:'listening'}}));
 };
 sr.onresult=e=>{
  if(!active()||delivered)return;
  const phrase=Array.from(e.results).filter(x=>x.isFinal!==false).map(x=>x[0]?.transcript||'').join(' ').trim();
  if(!phrase)return;delivered=true;clearListening();try{sr.stop()}catch{}
  const reply=message=>{
   if(!dialog?.open||face!=='live'||document.hidden)return;
   const value=String(message||'').trim();if(!value)return;liveHint(value);
   const voice=window.SEYVEO_PRIVATE_VOICE;
   if(voice?.read){voice.stop?.();liveReplyActive=true;spoke=true;void voice.read(value);}
  };
  try{window.SEYVEO_WATCH_VOICE_EXECUTE(phrase,{reply,hint:liveHint});}catch{liveHint('Не удалось обработать запрос. Попробуй ещё раз.');}
 };
 sr.onerror=e=>{if(!active()||delivered)return;failed=true;clearListening();liveHint(e.error==='not-allowed'||e.error==='service-not-allowed'?'Разреши доступ к микрофону.':e.error==='no-speech'?'Не расслышала. Попробуй ещё раз.':'Голосовой ввод недоступен.');};
 sr.onend=()=>{if(liveVoice!==sr)return;liveVoice=null;clearListening();if(!delivered&&!failed&&dialog?.open&&face==='live')liveHint('Не расслышала. Попробуй ещё раз.');};
 liveHint('Включаю микрофон…');
 try{sr.start()}catch{liveVoice=null;clearListening();liveHint('Микрофон недоступен.');}
}
function bindLiveWatchVoice(){
 const button=stage.querySelector('.sw-time-button');
 const down=e=>{
  if(face!=='live'||!dialog.open||livePress||e.button!==0||e.isPrimary===false)return;
  window.SEYVEO_PRIVATE_VOICE?.prepare?.();
  const press={id:e.pointerId,x:e.clientX,y:e.clientY,started:false};livePress=press;
  liveHold=setTimeout(()=>beginLiveVoice(press),500);
 };
 const finish=(e,abort=false)=>{
  if(!livePress||e.pointerId!==livePress.id)return;
  const press=livePress;clearTimeout(liveHold);liveHold=0;livePress=null;
  if(press.started){liveSuppress=Date.now()+650;window.SEYVEO_PRIVATE_VOICE?.prepare?.();if(liveVoice){try{abort?liveVoice.abort():liveVoice.stop()}catch{}}}
 };
 button.addEventListener('pointerdown',down);
 button.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('pointermove',e=>{if(livePress?.id===e.pointerId&&Math.hypot(e.clientX-livePress.x,e.clientY-livePress.y)>14)finish(e,true);},{passive:true});
 window.addEventListener('pointerup',e=>finish(e));
 window.addEventListener('pointercancel',e=>finish(e,true));
 window.addEventListener('blur',()=>{if(livePress||liveVoice)cancelLiveVoice()});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&(livePress||liveVoice||liveReplyActive)){cancelLiveVoice();if(spoke){window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false;}}});
 button.addEventListener('keydown',e=>{if(e.code!=='Space'||face!=='live')return;e.preventDefault();if(e.repeat)return;window.SEYVEO_PRIVATE_VOICE?.prepare?.();const press={id:'keyboard',started:false};livePress=press;liveHold=setTimeout(()=>beginLiveVoice(press),500);});
 button.addEventListener('keyup',e=>{if(e.code!=='Space'||livePress?.id!=='keyboard')return;e.preventDefault();const wasLong=livePress.started;finish({pointerId:'keyboard'});if(!wasLong)button.click();});
 document.addEventListener('seyveo:voice-status',e=>{if(!liveReplyActive||!dialog?.open||face!=='live')return;if(e.detail?.stage==='error'){liveReplyActive=false;liveHint(dialog.querySelector('.sw-status').textContent+' · Озвучивание недоступно.');}else if(e.detail?.stage==='idle')liveReplyActive=false;});
}
function createGallery(){
 dialog=document.createElement('dialog');dialog.id='svWatchGallery';dialog.setAttribute('aria-labelledby','sw-gallery-title');
 dialog.innerHTML='<header class="sw-header"><button type="button" class="sw-close" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg></button><strong id="sw-gallery-title">Циферблаты</strong><span></span></header><div class="sw-shapes" role="group" aria-label="Форма часов"><button type="button" data-sw-shape="round">Круглые</button><button type="button" data-sw-shape="square">Прямоугольные</button></div><div class="sw-stage pw-harmony-flower is-face" role="group">'+gallerySvg()+'<div class="sw-live-presence" role="status" aria-live="polite" hidden><span class="sw-live-presence-letters"></span><span class="sw-live-presence-light" aria-hidden="true"></span></div><button type="button" class="sw-time-button" aria-label="Сказать время. Удержание — разговор с Сэйви"></button>'+remoteMarkup()+careMarkup()+'</div><p class="sw-name"></p>'+paletteMarkup()+'<div class="sw-choices" role="group" aria-label="Выбор циферблата">'+FACES.map(f=>'<button type="button" data-sw-choice="'+f.id+'" aria-label="'+f.name+' — '+f.label+'">'+f.name+'</button>').join('')+'</div><p class="sw-status"></p><p class="sw-note">Выбор сохраняется на этом устройстве. Для установки на физические часы потребуется нативное приложение.</p>';
 document.body.append(dialog);stage=dialog.querySelector('.sw-stage');part(stage,'pwClockSecond').setAttribute('r','1.65');for(const selector of ['.pw-clock-tick','.sw-square-tick'])stage.querySelectorAll(selector).forEach((tick,i)=>tick.style.setProperty('--sw-tick-delay',String(i*32)+'ms'));bindRemote();bindCareWatch();bindLiveWatchVoice();
 document.addEventListener('seyveo:voice-status',e=>{if(!dialog.open||face!=='live'||!spoke)return;liveStatusVoice=e.detail?.stage||'';paintLiveStatus();});
 for(const event of ['online','offline'])window.addEventListener(event,()=>paintLiveStatus());
 document.addEventListener('visibilitychange',()=>paintLiveStatus());
 dialog.querySelector('.sw-close').addEventListener('click',()=>dialog.close());
 dialog.querySelectorAll('[data-sw-palette]').forEach(b=>b.addEventListener('click',()=>setPalette(b.dataset.swPalette)));
 dialog.querySelectorAll('[data-sw-shape]').forEach(b=>b.addEventListener('click',()=>setShape(b.dataset.swShape)));
 dialog.querySelectorAll('[data-sw-choice]').forEach(b=>b.addEventListener('click',()=>selectFace(b.dataset.swChoice)));
 dialog.querySelector('.sw-time-button').addEventListener('click',()=>{
  if(Date.now()<liveSuppress)return;
  const now=new Date(),h=now.getHours(),m=now.getMinutes(),unit=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
  const voice=window.SEYVEO_PRIVATE_VOICE;
  if(!voice?.read){dialog.querySelector('.sw-status').textContent='Голос Сэйви недоступен';return;}
  voice.stop?.();spoke=true;void voice.read('Сейчас '+h+' '+unit(h,['час','часа','часов'])+' '+m+' '+unit(m,['минута','минуты','минут'])+'.');
 });
 dialog.addEventListener('cancel',e=>{if(careMode){e.preventDefault();careBack();return;}if(stage.classList.contains('is-remote-open')){e.preventDefault();if(queueOpen())setQueue(false);else setRemote(false)}});
 dialog.addEventListener('close',()=>{liveStatusVoice='';paintLiveStatus();cancelLiveVoice();chameleonIdleSince=null;chameleonPlayedTrack='';chameleonTrack='';closeCareWatch();setRemote(false,false);clearInterval(timer);timer=0;if(spoke){window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false}window.SEYVEO_SIGNATURE?.wake?.();previousFocus?.focus?.({preventScroll:true})});
}
function open(){
 if(!dialog)createGallery();if(dialog.open)return;
 previousFocus=document.activeElement;dialog.showModal();setPalette(getPalette());face=getChoice();setShape(getShape());
 clearInterval(timer);timer=setInterval(tick,100);dialog.querySelector('.sw-close').focus({preventScroll:true});
}
document.addEventListener('click',e=>{if(e.target.closest('#svSmartWatchGallery'))open()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&dialog?.open){if(dialog.dataset.watchPalette==='auto')setPalette('auto');lastSecond=-1;lastData=-1;tick()}});
new MutationObserver(()=>{if(dialog?.open&&dialog.dataset.watchPalette==='auto')setPalette('auto')}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette']});

/* Reuse the original round gallery artwork in the dimmed dock screen.
   Separate IDs keep the gallery and Care dialog independent. No live spectrum,
   extra WebGL renderer, gallery state changes or interactive watch controls. */
function mountAmbientFace(host){
 if(!host)return null;
 host.dataset.shape=getShape();
 host.tabIndex=0;
 host.innerHTML=gallerySvg().replace(/id="(swg-|sw-)([^"]+)"/g,'id="swa-$2"').replace(/url\(#(?:swg-|sw-)([^)]+)\)/g,'url(#swa-$1)');
 const svg=host.querySelector('svg');
 svg.setAttribute('viewBox',host.dataset.shape==='square'?'0 -35 320 390':'0 0 320 320');
 svg.setAttribute('preserveAspectRatio','xMidYMid meet');
 const clip=document.createElementNS(SVG,'clipPath');clip.id='swa-interior';clip.setAttribute('clipPathUnits','userSpaceOnUse');
 const roundClip=document.createElementNS(SVG,'circle'),squareClip=document.createElementNS(SVG,'rect');
 for(const [k,v] of Object.entries({cx:160,cy:160,r:143}))roundClip.setAttribute(k,String(v));
 for(const [k,v] of Object.entries({x:17,y:-15,width:286,height:350,rx:41}))squareClip.setAttribute(k,String(v));
 clip.append(roundClip,squareClip);svg.querySelector('defs').append(clip);
 for(const el of svg.querySelectorAll('.sw-digital,.sw-classic,#swa-pwHarmonyFace,.pw-harmony-core'))el.setAttribute('clip-path','url(#swa-interior)');
 function syncCase(){
  const square=host.dataset.shape==='square';
  roundClip.style.display=square?'none':'inline';squareClip.style.display=square?'inline':'none';
  svg.querySelector('.sw-round-surface').style.display=square?'none':'inline';
  svg.querySelector('.sw-square-surface').style.display=square?'inline':'none';
 }
 syncCase();
 // Compact original 31-band spectrum, safely inside the circular as well as rectangular dial.
 const lineBars=Array.from(svg.querySelectorAll('#swa-bars [data-band]'));
 lineBars.forEach((r,i)=>{r.setAttribute('x',String(96+i*4.15));r.setAttribute('width','2.65');r.setAttribute('y','240');r.setAttribute('height','2')});
 const matrixBars=Array.from(svg.querySelectorAll('#swa-segments [data-band]'));
 matrixBars.forEach((g,i)=>Array.from(g.children).forEach((r,j)=>{r.setAttribute('x',String(96+i*4.15));r.setAttribute('y',String(240-j*3.6));r.setAttribute('width','2.65');r.setAttribute('height','2.65')}));
 // Reuse the original gallery artwork; keep the automatic Care/Hi-Fi default.
 const ambientFaceKey='seyveo-ambient-face-v1';
 const ambientFaces=[{id:'auto',name:'Автоматически'},...FACES.filter(f=>['harmony','hifi','classic','pixel','remote'].includes(f.id))];
 let selected='auto';try{const saved=localStorage.getItem(ambientFaceKey);if(ambientFaces.some(f=>f.id===saved))selected=saved}catch{}
 const picker=document.createElement('div');picker.className='sw-ambient-picker';picker.hidden=true;
 picker.innerHTML='<div class="sw-ambient-shapes" role="group" aria-label="Форма циферблата"><button type="button" data-ambient-shape="round">Круглые</button><button type="button" data-ambient-shape="square">Квадратные</button></div><div class="sw-ambient-picker-footer" aria-live="polite"><strong data-ambient-name></strong><span class="sw-ambient-face-dots" aria-hidden="true"></span></div>';
 host.after(picker);let editing=false,draft=selected,draftShape=getShape(),pickerIdle=0,pickerPointer=null;
 const dots=picker.querySelector('.sw-ambient-face-dots');
 ambientFaces.forEach(()=>dots.append(document.createElement('i')));
 function savePicker(){selected=draft;try{localStorage.setItem(ambientFaceKey,selected);localStorage.setItem(shapeKey,draftShape)}catch{}}
 function armPickerIdle(){clearTimeout(pickerIdle);if(editing&&pickerPointer===null)pickerIdle=setTimeout(()=>closePicker(true),4500)}
 function holdPicker(id){if(!editing)return;pickerPointer=id;clearTimeout(pickerIdle)}
 function releasePicker(id){if(pickerPointer!==id)return;pickerPointer=null;armPickerIdle()}

 function paintPicker(){
  picker.querySelectorAll('[data-ambient-shape]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ambientShape===draftShape)));
  const idx=ambientFaces.findIndex(f=>f.id===draft);picker.querySelector('[data-ambient-name]').textContent=ambientFaces[idx].name;Array.from(dots.children).forEach((el,i)=>el.classList.toggle('is-current',i===idx));
 }
 function stepPicker(delta){
  if(!editing)return;
  const i=ambientFaces.findIndex(f=>f.id===draft);
  draft=ambientFaces[(i+delta+ambientFaces.length)%ambientFaces.length].id;
  savePicker();paintPicker();paintHere(new Date(),true);armPickerIdle();
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&svg.animate)svg.animate([{opacity:.25,transform:'translateX('+(delta>0?10:-10)+'px)'},{opacity:1,transform:'translateX(0)'}],{duration:200,easing:'ease-out'});
 }
 function closePicker(save){
  if(!editing)return;
  if(save)savePicker();
  clearTimeout(pickerIdle);pickerPointer=null;editing=false;picker.hidden=true;host.closest('#svAmbientListening')?.removeAttribute('data-face-picker');
  paintHere(new Date(),true);
 }
 function openPicker(){
  setRemoteHere(false);editing=true;draft=selected;draftShape=getShape();picker.hidden=false;host.closest('#svAmbientListening')?.setAttribute('data-face-picker','true');paintPicker();paintHere(new Date(),true);armPickerIdle();
 }
 picker.addEventListener('click',e=>{const b=e.target.closest('button[data-ambient-shape]');if(!b)return;draftShape=b.dataset.ambientShape;savePicker();paintPicker();paintHere(new Date(),true);armPickerIdle()});

 host.classList.add('sw-ambient-stage');
 host.removeAttribute('role');host.setAttribute('role','group');
 const remoteContainer=document.createElement('div');remoteContainer.innerHTML=remoteMarkup();
 const panel=remoteContainer.querySelector('.sw-remote');host.append(panel);
 // The remote lives in the same case; measure the actual dial, not the viewport.
 function fitRemote(){const box=host.getBoundingClientRect();if(box.height>0&&box.width>0)host.style.setProperty('--swa-control-unit',Math.max(1,Math.min(box.width,box.height)/320)+'px')}
 if(typeof ResizeObserver==='function')new ResizeObserver(fitRemote).observe(host);
 panel.querySelector('.sw-remote-track-row').removeAttribute('role');panel.querySelector('.sw-remote-track-row').removeAttribute('tabindex');panel.querySelector('.sw-remote-track-row').removeAttribute('aria-label');
 let remoteOpen=false,remoteExit=0,ambientRemoteIdle=0,ambientRemotePointer=null;
 function armAmbientRemote(){clearTimeout(ambientRemoteIdle);if(remoteOpen&&ambientRemotePointer===null&&!document.hidden)ambientRemoteIdle=setTimeout(()=>setRemoteHere(false),REMOTE_IDLE_MS)}
 function setRemoteHere(open){
  clearTimeout(ambientRemoteIdle);ambientRemotePointer=null;clearTimeout(remoteExit);panel.classList.remove('is-leaving');remoteOpen=!!open;
  host.classList.toggle('is-remote-open',remoteOpen);
  if(remoteOpen){fitRemote();panel.hidden=false;paintRemote(host);armAmbientRemote()}
  else if(!panel.hidden&&!matchMedia('(prefers-reduced-motion: reduce)').matches){panel.classList.add('is-leaving');remoteExit=setTimeout(()=>{panel.hidden=true;panel.classList.remove('is-leaving')},220)}
  else panel.hidden=true;
  if(!remoteOpen&&panel.contains(document.activeElement))host.focus({preventScroll:true});
 }
 panel.addEventListener('pointerdown',e=>{if(remoteOpen){ambientRemotePointer=e.pointerId;clearTimeout(ambientRemoteIdle)}});
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{if(ambientRemotePointer===e.pointerId){ambientRemotePointer=null;armAmbientRemote()}});
 for(const type of ['click','input','change','keydown'])panel.addEventListener(type,armAmbientRemote);
 window.addEventListener('blur',()=>{ambientRemotePointer=null;armAmbientRemote()});
 panel.querySelectorAll('[data-sw-action]').forEach(b=>b.addEventListener('click',()=>{
  const action=b.dataset.swAction,music=window.SEYVEO_MUSIC;
  if(action==='back'){setRemoteHere(false);return}
  if(!music?.state?.()?.loaded)return;
  if(action==='play')music.studioToggle?.();else if(action==='previous'||action==='next')music.studioNavigate?.(action==='previous'?-1:1);
  paintRemote(host);
 }));
 const seek=panel.querySelector('[data-sw-range="seek"]'),volume=panel.querySelector('[data-sw-range="volume"]');
 for(const range of [seek,volume]){
  range.addEventListener('pointerdown',()=>{range.dataset.dragging='true'});
  range.addEventListener('pointercancel',()=>{delete range.dataset.dragging});
  range.addEventListener('change',()=>{delete range.dataset.dragging;range.blur()});
  range.addEventListener('input',()=>paintRemoteRange(range));
 }
 window.addEventListener('pointerup',()=>{delete seek.dataset.dragging;delete volume.dataset.dragging});
 seek.addEventListener('input',()=>{const audio=document.getElementById('sayviMusicAudio');if(Number.isFinite(audio?.duration))panel.querySelector('[data-sw-elapsed]').textContent=remoteTime(audio.duration*Number(seek.value)/1000)});
 seek.addEventListener('change',()=>{if(!seek.disabled)window.SEYVEO_MUSIC?.studioSeek?.(Number(seek.value)/1000);paintRemote(host)});
 volume.addEventListener('input',()=>{window.SEYVEO_ADAPTIVE_SOUND?.setBaseVolume?.(Number(volume.value)/100)});
 volume.addEventListener('change',()=>paintRemote(host));

 const core=svg.querySelector('.pw-harmony-core'),foreign=core.querySelector('foreignObject');
 // Harmony must always use the fully closed Care Signature, never the open Home orb.
 foreign.innerHTML='<div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:grid;place-items:center"><canvas width="192" height="192" style="width:100%;height:100%;object-fit:contain;display:block"></canvas></div>';
 const image=foreign.querySelector('canvas');
 const placeholder=document.createElementNS(SVG,'g');
 placeholder.innerHTML='<defs><radialGradient id="swa-care-platinum" cx="30%" cy="20%" r="90%"><stop stop-color="#f8fcfb"/><stop offset=".55" stop-color="#d8e2df"/><stop offset="1" stop-color="#91a5a2"/></radialGradient><radialGradient id="swa-care-jade" cx="30%" cy="18%" r="90%"><stop stop-color="#69a99b"/><stop offset=".52" stop-color="#216d68"/><stop offset="1" stop-color="#123e3c"/></radialGradient></defs><circle cx="160" cy="160" r="28" fill="url(#swa-care-platinum)"/><path d="M160 132 A28 28 0 0 1 160 188 A14 14 0 0 1 160 160 A14 14 0 0 0 160 132Z" fill="url(#swa-care-jade)"/><circle cx="160" cy="160" r="27.6" fill="none" stroke="#bccbc6" stroke-width=".7"/>';
 core.insertBefore(placeholder,foreign);foreign.style.display='none';
 const gradient=(id,colors)=>svg.querySelectorAll('#swa-'+id+' stop').forEach((stop,i)=>{if(colors[i])stop.setAttribute('stop-color',colors[i])});
 gradient('pwhPearl',['#19243a','#121b2d','#101724']);
 gradient('pwhRimMetal',['#aab7b6','#39434a','#8e9ba0','#353e43','#a5b2b1']);
 gradient('pwhRimInset',['#424d52','#718181','#394449']);
 gradient('pwhFinalAura',['#121b2d','#121b2d','#121b2d','#121b2d']);
 gradient('pwhFacePearl',['#282e33','#2b3237','#252b31','#22282d']);
 gradient('pwhFaceEdge',['#434c50','#525c60','#373f43']);
 // Neutral machined platinum, independent of the green Care progress rings.
 gradient('pwhClockJade',['#7e8489','#e6e9eb','#fafbfc','#c4c9ce','#8b9299']);
 gradient('pwhClockTickMetal',['#939da3','#f4f6f7','#808b92']);
 gradient('pwhClockPlatinum',['#eef0f1','#8a949a','#f7f8f9','#707b83','#cdd2d5','#f5f6f7']);
 const lamp=document.createElementNS(SVG,'filter');lamp.setAttribute('id','swa-second-lamp');lamp.setAttribute('x','-180%');lamp.setAttribute('y','-180%');lamp.setAttribute('width','460%');lamp.setAttribute('height','460%');lamp.innerHTML='<feGaussianBlur in="SourceGraphic" stdDeviation="1.25" result="halo"/><feMerge><feMergeNode in="halo"/><feMergeNode in="SourceGraphic"/></feMerge>';svg.querySelector('defs').append(lamp);
 const st=document.createElementNS(SVG,'style');
 st.textContent='#svAmbientWatch>svg{width:100%;height:100%;display:block;overflow:hidden}'+
 '#svAmbientWatch .pw-face-edge{fill:none;stroke:url(#swa-pwhFaceEdge);opacity:.85}#svAmbientWatch .pw-face-track{fill:none;stroke:url(#swa-pwhFacePearl)}#svAmbientWatch .pw-face-progress{fill:none;stroke:url(#swa-pwhFaceJade);stroke-linecap:round}'+
 '#svAmbientWatch .pw-clock-bezel-outer{fill:none;stroke:url(#swa-pwhClockPlatinum);stroke-width:1.55;opacity:.65}#svAmbientWatch .pw-clock-tick{stroke:#72817e;stroke-width:.78;stroke-linecap:round;opacity:.72}#svAmbientWatch .pw-clock-tick-rim{stroke:url(#swa-pwhClockTickMetal);stroke-width:2.55;stroke-linecap:round}#svAmbientWatch .pw-clock-tick-rim.is-quarter{stroke-width:3.1}#svAmbientWatch .pw-clock-tick.is-major{stroke:url(#swa-pwhClockJade);stroke-width:1.55;opacity:1}#svAmbientWatch .pw-clock-tick.is-quarter{stroke-width:2.1}'+
 '#svAmbientWatch .pw-clock-hour-rim,#svAmbientWatch .pw-clock-minute-rim{stroke:#626c74;stroke-linecap:round}#svAmbientWatch .pw-clock-hour-rim{stroke-width:5.2}#svAmbientWatch .pw-clock-minute-rim{stroke-width:3.7}#svAmbientWatch .pw-clock-hour{stroke:url(#swa-pwhClockJade);stroke-width:4.2;stroke-linecap:round}#svAmbientWatch .pw-clock-minute{stroke:url(#swa-pwhClockJade);stroke-width:2.8;stroke-linecap:round}'+
 '#svAmbientWatch .sw-digital{font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif}#svAmbientWatch .sw-time{fill:#b9c9c6;font-size:72px;font-weight:300;letter-spacing:-4px;font-variant-numeric:tabular-nums}#svAmbientWatch .sw-brand{fill:#8ac7b5;font-size:12px;letter-spacing:3px;font-weight:550}#svAmbientWatch .sw-date{fill:#9eb0ac;font-size:11.5px;font-weight:500;letter-spacing:.35px}#svAmbientWatch .sw-motto{fill:#8b9b99;font-size:8px;letter-spacing:.65px}#svAmbientWatch .sw-spectrum rect{fill:#87c5b0}'+
 '#svAmbientWatch[data-face="harmony"] .sw-digital,#svAmbientWatch[data-face="hifi"] :is(.pw-harmony-core,#swa-pwHarmonyFace){display:none}'+
 '#svAmbientWatch[data-face="hifi"] .pw-clock-hour-rim{stroke-width:4.8}#svAmbientWatch[data-face="hifi"] .pw-clock-hour{stroke-width:3.8}#svAmbientWatch[data-face="hifi"] .pw-clock-minute-rim{stroke-width:3.5}#svAmbientWatch[data-face="hifi"] .pw-clock-minute{stroke-width:2.6}'+
 '#svAmbientWatch .pw-clock-second{fill:#fff;stroke:none;filter:url(#swa-second-lamp)}'+
 '#svAmbientWatch[data-minute-sweep="true"] .pw-clock-tick{animation:swaMinutePearl .65s ease-in-out var(--swa-tick-delay,0ms) 1 both}'+
 '@keyframes swaMinutePearl{35%{stroke:#d8e6e2;opacity:1}65%{stroke:#c0c8ce;opacity:.95}}'+
 '#svAmbientWatch[data-face="hifi"] .sw-time-colon{animation:swaColonBreath 1s ease-in-out infinite}'+
 '@keyframes swaColonBreath{0%,100%{opacity:1}50%{opacity:.35}}'+
 '@media(prefers-reduced-motion:reduce){#svAmbientWatch[data-minute-sweep="true"] .pw-clock-tick,#svAmbientWatch[data-face="hifi"] .sw-time-colon{animation:none}}';
 svg.prepend(st);
 const ticks=Array.from(svg.querySelectorAll('.pw-clock-tick,.sw-square-tick'));ticks.forEach((tick,i)=>tick.style.setProperty('--swa-tick-delay',String(i*32)+'ms'));
 part(host,'pwClockSecond').setAttribute('r','1.65');
 let last='',lastRead=0,readings=[],lastMinute='',lastPaintedMinute=null,sweepUntil=0,closedFrame=null;
 function paintClosedCare(){try{const source=window.SEYVEO_SIGNATURE?.getClosedCareFrame?.();if(!source?.width||!source.height||source===closedFrame)return;const ctx=image.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,192,192);ctx.drawImage(source,0,0,192,192);if(!ctx.getImageData(0,0,192,192).data.some((v,i)=>i%4===3&&v>0))return;closedFrame=source;foreign.style.display='';placeholder.style.display='none'}catch{}}
 const fmt=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'});
 const api={
  reset(){closePicker(false);setRemoteHere(false);clearTimeout(remoteExit);panel.hidden=true;panel.classList.remove('is-leaving');lastPaintedMinute=null;sweepUntil=0;host.dataset.minuteSweep='false'},
  remoteOpen:()=>remoteOpen,
  editing:()=>editing,openPicker,closePicker,stepPicker,holdPicker,releasePicker,
  openRemote(){const state=window.SEYVEO_MUSIC?.state?.();if(!state?.playing||!state.loaded||state.trackIndex<0)return false;setRemoteHere(true);return true},
  closeRemote(){setRemoteHere(false)},
  capture(){paintClosedCare()},
  paint:paintHere
 };
 function paintHere(now=new Date(),force=false){
   const stamp=now.getTime();
   const nextShape=editing?draftShape:getShape();if(host.dataset.shape!==nextShape){host.dataset.shape=nextShape;svg.setAttribute('viewBox',nextShape==='square'?'0 -35 320 390':'0 0 320 320');syncCase();force=true}
   if(remoteOpen)paintRemote(host);
   if(force||!lastRead||stamp-lastRead>=60000||stamp<lastRead){lastRead=stamp;try{readings=window.SEYVEO_CARE_WATCH?.snapshot(now)?.readings||[]}catch{readings=[]}}
   const choice=editing?draft:selected;
   const face=choice==='auto'?(readings.length?'harmony':'hifi'):choice;
   if(face!==last){host.dataset.face=face;last=face;force=true}
   const digital=['hifi','pixel','remote'].includes(face);
   svg.querySelector('.sw-digital').style.display=digital?'inline':'none';
   svg.querySelector('.sw-classic').style.display=face==='classic'?'inline':'none';
   svg.querySelector('.pw-harmony-core').style.display=face==='harmony'?'inline':'none';
   part(host,'pwHarmonyFace').style.display=face==='harmony'?'inline':'none';
   svg.querySelector('#swa-time').style.display=digital&&face!=='pixel'?'inline':'none';
   svg.querySelector('#swa-pixel').style.display=face==='pixel'?'inline':'none';
   svg.querySelector('#swa-segments').style.display=face==='pixel'?'inline':'none';
   svg.querySelector('.sw-classic-round').style.display=host.dataset.shape==='round'?'inline':'none';
   svg.querySelector('.sw-classic-square').style.display=host.dataset.shape==='square'?'inline':'none';
   const minute=pad(now.getHours())+':'+pad(now.getMinutes());
   const minuteIndex=Math.floor(stamp/60000);
   // Only sweep on an observed minute transition, not when reopening after sleep.
   if(lastPaintedMinute!==null&&minuteIndex===lastPaintedMinute+1&&stamp%60000<2500&&!force)sweepUntil=stamp+2700;
   lastPaintedMinute=minuteIndex;
   const sweep=stamp<sweepUntil&&!remoteOpen&&!editing;if(host.dataset.minuteSweep!==String(sweep))host.dataset.minuteSweep=String(sweep);
   if(face==='harmony'){
    paintClosedCare();
    if(force||lastMinute!==minute)paintRings(host,readings);
    paintAnalog(host,now,false);
   }else if(force||minute!==lastMinute){
    svg.querySelectorAll('[data-sw-digit]').forEach((g,i)=>g.querySelectorAll('[data-cell]').forEach(r=>{const [y,x]=r.dataset.cell.split(',').map(Number);r.classList.toggle('on',PIXELS[minute[i]][y][x]==='1')}));
    svg.querySelector('#swa-classic-date').textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(now).toUpperCase();
    svg.querySelector('#swa-hours').textContent=minute.slice(0,2);
    svg.querySelector('#swa-minutes').textContent=minute.slice(3);
    svg.querySelector('#swa-date').textContent=fmt.format(now).toUpperCase();
   }
   if(face!=='harmony')paintAnalog(host,now,false);
   if(face==='classic')for(const [id,y2] of (host.dataset.shape==='round'?[['pwClockHour',88],['pwClockMinute',57]]:[['pwClockHour',78],['pwClockMinute',35]]))for(const l of part(host,id).children){l.setAttribute('y1','172');l.setAttribute('y2',String(y2))}
   if(face==='hifi'||face==='remote'||face==='pixel'){
    // Mechanical hands stay in the outer band so they never obscure digits.
    paintAnalog(host,now,false);
    for(const [id,y1,y2] of [['pwClockHour',32,19],['pwClockMinute',40,14]])for(const line of part(host,id).children){line.setAttribute('y1',String(y1));line.setAttribute('y2',String(y2));}
   }
   if(face==='pixel'){
    const levels=new Float32Array(31);let valid=false;try{valid=window.SEYVEO_MUSIC?.state?.()?.playing===true&&window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(levels)===true}catch{}
    svg.querySelectorAll('#swa-segments [data-band]').forEach((g,i)=>Array.from(g.children).forEach((r,j)=>r.setAttribute('opacity',j<(valid?Math.max(1,Math.min(8,Math.round(levels[i]*8))):1)?(valid?'.85':'.25'):'.07')));
   }
   if(remoteOpen){
    const levels=new Float32Array(31);try{window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(levels)}catch{}
    panel.querySelectorAll('.sw-remote-spectrum i').forEach((el,i)=>el.style.setProperty('--sw-level',String(.12+Math.max(0,Math.min(1,levels[i]))*.88)));
   }
   if(host.dataset.shape==='square'){
    if(['hifi','remote','pixel'].includes(face))for(const [id,angle,len] of [['pwClockHour',(now.getHours()%12+now.getMinutes()/60)*30,18],['pwClockMinute',(now.getMinutes()+now.getSeconds()/60)*6,24]]){const [x,y]=squareScalePoint(angle,SQUARE_SCALE.hand),r=Math.hypot(x-160,y-160);for(const l of part(host,id).children){l.setAttribute('y1',String(160-r+len));l.setAttribute('y2',String(160-r))}}
    const [x,y]=squareScalePoint(now.getSeconds()*6,SQUARE_SCALE.lamp);const second=part(host,'pwClockSecond');second.removeAttribute('transform');second.setAttribute('cx',String(x));second.setAttribute('cy',String(y));
   }else{const second=part(host,'pwClockSecond');second.setAttribute('cx','160');second.setAttribute('cy',String(ROUND_LAMP_Y))}
   lastMinute=minute;host.setAttribute('aria-label','Время '+minute);return face;
 }
 return Object.freeze(api);
}

window.SEYVEO_WATCH=Object.freeze({analogDefs,analogMarkup,paintRings,paintAnalog,mountAmbientFace,faces:FACES,open});
})();
