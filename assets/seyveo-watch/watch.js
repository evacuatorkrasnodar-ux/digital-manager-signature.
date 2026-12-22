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
 if(group.getAttribute('data-layout')!==key||group.children.length!==n){
  const fragment=document.createDocumentFragment();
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
   el.setAttribute('class',cls);el.setAttribute('fill','none');return el;
  };
  const pitch=Math.min(19,96/Math.max(1,n)),width=Math.min(7.2,pitch*.49);
  readings.forEach((reading,i)=>{
   const ring=document.createElementNS(SVG,'g');ring.setAttribute('data-face-ring',String(i));ring.style.setProperty('--pw-face-i',String(i));
   const radius=(square?132:136)-i*pitch,edge=contour(radius,'pw-face-edge'),track=contour(radius,'pw-face-track'),progress=contour(radius,'pw-face-progress');
   edge.setAttribute('stroke-width',String(width+.85));track.setAttribute('stroke-width',String(width));progress.setAttribute('stroke-width',String(width));
   progress.style.strokeDasharray='0 100';progress.style.opacity='0';ring.append(edge,track,progress);fragment.append(ring);
  });
  group.replaceChildren(fragment);group.setAttribute('data-layout',key);
 }
 readings.forEach((r,i)=>{
  const progress=group.querySelector('[data-face-ring="'+i+'"] .pw-face-progress');if(!progress)return;
  const ratio=Math.max(0,Math.min(1,Number(r.ratio)||0));
  const radius=(square?132:136)-i*Math.min(19,96/Math.max(1,n)),corner=radius*.36;
  // Analytic perimeter is reliable even for detached SVG previews on Safari.
  const length=square?4*(radius+radius*1.2)-8*corner+2*Math.PI*corner:2*Math.PI*radius;
  progress.style.strokeDasharray=(ratio*length).toFixed(3)+' '+length.toFixed(3);
  progress.style.opacity=ratio>0?'1':'0';
 });
}

function paintAnalog(root,t,liveFace){
 const h=t.getHours()%12+t.getMinutes()/60,m=t.getMinutes()+t.getSeconds()/60;
 for(const [id,angle,y1,y2] of [['pwClockHour',h*30,liveFace?42:112,liveFace?24:77],['pwClockMinute',m*6,liveFace?34:112,liveFace?13:34]]){
  const el=part(root,id);for(const line of el.children){line.setAttribute('y1',String(y1));line.setAttribute('y2',String(y2));}el.setAttribute('transform','rotate('+angle+' 160 160)');
 }
 part(root,'pwClockSecond').setAttribute('transform','rotate('+(t.getSeconds()*6)+' 160 160)');
}

const FACES=Object.freeze([{id:'harmony',name:'Harmony',label:'Кольца заботы'},{id:'live',name:'Live',label:'Живая Сэйви'},{id:'hifi',name:'Digital Hi-Fi',label:'Электронные часы'},{id:'pixel',name:'Pixel Sound',label:'Пиксельные часы'},{id:'classic',name:'Classic',label:'Классические стрелочные часы'}]);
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
// iOS WebKit can paint a transformed SVG foreignObject at its unscaled origin.
const nativeWatchCore=/iPhone|iPad|iPod/i.test(navigator.userAgent||'')||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function gallerySvg(){
 const round='<g class="sw-round-surface"><g fill="none"><circle cx="160" cy="160" r="150" stroke="url(#pwhRimMetal)" stroke-width="8.4"/><circle cx="160" cy="160" r="154" stroke="#fdfefe" stroke-width=".8"/><circle cx="160" cy="160" r="146" stroke="url(#pwhRimInset)" stroke-width="1.2"/></g><circle cx="160" cy="160" r="145.5" fill="url(#pwhPearl)"/><g class="pw-harmony-final-field"><circle cx="160" cy="160" r="145.5" fill="url(#pwhFinalAura)"/></g></g>';
 const square='<g class="sw-square-surface"><rect x="7" y="-25" width="306" height="370" rx="51" fill="url(#pwhPearl)" stroke="url(#pwhRimMetal)" stroke-width="8"/><rect x="11" y="-21" width="298" height="362" rx="47" fill="none" stroke="#fff" stroke-width=".9"/><rect x="15" y="-17" width="290" height="354" rx="43" fill="none" stroke="url(#pwhRimInset)" stroke-width="1.15"/><g class="pw-harmony-final-field"><rect x="16" y="-16" width="288" height="352" rx="42" fill="url(#pwhFinalAura)"/></g><g class="sw-square-live-depth" style="display:none"><rect x="17" y="-15" width="286" height="350" rx="41" fill="url(#sw-square-live-aura)"/><ellipse cx="160" cy="233" rx="93" ry="31" fill="url(#sw-square-live-shadow)"/></g><g class="sw-square-ticks">'+squareTicks()+'</g></g>';
 const classic='<g class="sw-classic"><g class="sw-classic-round">'+classicNumbers(true)+'</g><g class="sw-classic-square">'+classicNumbers()+'</g><text x="160" y="72" class="sw-brand" text-anchor="middle">SEYVEO</text><text x="160" y="241" class="sw-date" id="sw-classic-date" text-anchor="middle"></text><circle cx="160" cy="160" r="5.8" fill="#dce8e4" stroke="#216d68" stroke-width="1.3"/><circle cx="160" cy="160" r="2.8" fill="#216d68"/></g>';
 return '<svg viewBox="0 -35 320 390" aria-hidden="true">'+prefixed('<defs>'+sharedDefs+analogDefs+'<radialGradient id="sw-square-live-aura" gradientUnits="userSpaceOnUse" cx="148" cy="137" r="205"><stop offset="0" stop-color="#365752"/><stop offset=".38" stop-color="#29423a"/><stop offset=".72" stop-color="#172b27"/><stop offset="1" stop-color="#0b1413"/></radialGradient><radialGradient id="sw-square-live-shadow"><stop offset="0" stop-color="#02090b" stop-opacity=".5"/><stop offset=".5" stop-color="#02090b" stop-opacity=".22"/><stop offset="1" stop-color="#02090b" stop-opacity="0"/></radialGradient><radialGradient id="sw-chameleon-gradient" cx="45%" cy="30%" r="78%"><stop class="sw-chameleon-top" stop-color="#315759"/><stop offset="1" class="sw-chameleon-bottom" stop-color="#101c21"/></radialGradient></defs>'+round+square+analogMarkup())+digitalMarkup()+'<g class="sw-chameleon-hub"><circle cx="160" cy="160" r="5" fill="#dce8e4"/><circle cx="160" cy="160" r="2.7"/></g>'+(nativeWatchCore?'':'<g class="pw-harmony-core"><foreignObject x="130" y="130" width="60" height="60"><div xmlns="http://www.w3.org/1999/xhtml" class="pw-harmony-live-surface"><canvas data-seyveo-signature="care" width="64" height="64" aria-hidden="true"></canvas></div></foreignObject></g>')+classic+'</svg>';
}

let dialog=null,stage=null,face='classic',shape='round',timer=0,lastSecond=-1,lastMinute='',lastData=-1,previousFocus=null,spoke=false,powerSaver=false,saverEditing=false,saverHold=0,saverIdle=0,saverGesture=null,saverSuppress=0,lastSaverSpectrum=0,lastSaverTrack='',lastSaverPlaying=null;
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
/* The selected dial belongs to the user, never to Care or the saver lifecycle. */
let sessionFace=null;
const validFace=id=>FACES.some(f=>f.id===id);
function getChoice(){
 try{const v=localStorage.getItem(prefKey);if(v==='remote')return 'hifi';if(validFace(v))return v;}catch{}
 return validFace(sessionFace)?sessionFace:'classic';
}
function storeChoice(v){if(!validFace(v))return;sessionFace=v;try{localStorage.setItem(prefKey,v)}catch{}}
function isChameleon(){return dialog?.dataset.watchPalette==='gradient'}
function isDigital(){return face==='hifi'||face==='pixel'}
function hasSpectrum(){return isDigital()}
const chameleonFallback=[['#77969B','#315759'],['#8299B8','#354D73'],['#A091B3','#55446F'],['#BA9A81','#74513D'],['#819D8E','#3C6555'],['#B18F9E','#754C61'],['#8D9FAE','#465A71'],['#A9A17D','#6D633F'],['#B18B89','#4D0000']];
const CHAMELEON_IDLE_MS=60000;
const chameleonIdleOrder=[4,1,2,8,3,6,7,0];
let lastChameleon='',chameleonIdleSince=null,chameleonTrack='',chameleonCheckAt=-1,chameleonPlayedTrack='';
function chameleonColors(pair){
 const hex=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const top=hex(pair[1]);
 return [top,top.map(v=>Math.round(8+v*.27)),hex(pair[0]).map(v=>Math.round(42+v*.79))];
}
function chameleonValues(top,bottom,accent){
 const ink=accent.map(v=>Math.min(255,Math.round(210+v*.16))),muted=accent.map(v=>Math.min(255,Math.round(105+v*.46)));
 return [top,bottom,accent,ink,muted].map(v=>'rgb('+v.join(',')+')');
}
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
 if(stage.dataset.chameleonMode!==mode)stage.dataset.chameleonMode=mode;dialog.dataset.chameleonMode=mode;
 if(followsMusic){chameleonIdleSince=null;if(!state.playing&&chameleonTrack===trackKey&&lastChameleon)return;chameleonTrack=trackKey;}
 else{chameleonTrack='';if(chameleonIdleSince===null)chameleonIdleSince=now;}
 const rgb=s=>{const a=String(s||'').match(/\d+(?:\.\d+)?/g)?.map(Number);return a?.length===3&&a.every(v=>v>=0&&v<=255)?a:null;};
 let top=rgb(page?.style.getPropertyValue('--sv-cover-tint-top')),bottom=rgb(page?.style.getPropertyValue('--sv-cover-tint-bottom')),accent;
 if(followsMusic&&top&&bottom&&page.classList.contains('sv-music-cover-palette')){
  accent=top.map(v=>Math.round(115+v*.85));
 }else{
  let hash=2166136261;for(const char of trackKey)hash=Math.imul(hash^char.charCodeAt(0),16777619);
  const elapsed=now-(chameleonIdleSince??now);
  const idleStep=elapsed<8000?0:1+Math.floor((elapsed-8000)/CHAMELEON_IDLE_MS);
  const pair=followsMusic?chameleonFallback[(hash>>>0)%chameleonFallback.length]:chameleonFallback[chameleonIdleOrder[idleStep%chameleonIdleOrder.length]];
  [top,bottom,accent]=chameleonColors(pair);
 }
 const values=chameleonValues(top,bottom,accent),key=values.join('|');
 if(key===lastChameleon)return;lastChameleon=key;
 ['top','bottom','accent','ink','muted'].forEach((name,i)=>stage.style.setProperty('--sw-chameleon-'+name,values[i]));dialog.style.setProperty('--sw-saver-chameleon',values[1]);
 if(powerSaver)window.syncSeyveoSystemBars?.();
}
function paintDigital(now){
 const time=pad(now.getHours())+':'+pad(now.getMinutes());
 if(lastMinute!==time){
  lastMinute=time;dialog.querySelector('#sw-hours').textContent=time.slice(0,2);dialog.querySelector('#sw-minutes').textContent=time.slice(3,5);
  stage.querySelectorAll('[data-sw-digit]').forEach((g,i)=>g.querySelectorAll('[data-cell]').forEach(r=>{const [y,x]=r.dataset.cell.split(',').map(Number);r.classList.toggle('on',PIXELS[time[i]][y][x]==='1')}));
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
 const audioActive=valid&&bands.some(value=>value>.024),remoteOpen=stage.classList.contains('is-remote-open');
 if(!remoteOpen&&face!=='pixel')dialog.querySelectorAll('#sw-bars [data-band]').forEach((r,i)=>{const h=2+Math.round(smooth[i]*44*2)/2;const height=String(h),y=String(254-h),opacity=valid?'.9':'.18';if(r.getAttribute('height')!==height)r.setAttribute('height',height);if(r.getAttribute('y')!==y)r.setAttribute('y',y);if(r.getAttribute('opacity')!==opacity)r.setAttribute('opacity',opacity)});
 else if(!remoteOpen){
  const matrix=dialog.querySelector('#sw-segments'),mode=audioActive?'music':'idle';
  if(matrix.dataset.mode!==mode)matrix.dataset.mode=mode;
  const frame=pixelMatrixLevels(audioActive,performance.now());
  dialog.querySelectorAll('#sw-segments [data-band]').forEach((g,i)=>Array.from(g.children).forEach((r,j)=>{
   const opacity=frame[i][j],previous=Number(r.getAttribute('opacity'));
   if(!Number.isFinite(previous)||Math.abs(previous-opacity)>(powerSaver ? .035 : .012))r.setAttribute('opacity',opacity.toFixed(3));
  }));
 }
 const status=dialog.querySelector('.sw-status'),value=audioActive?'Спектр музыкального выхода · 31 полоса':'Эквалайзер мягко дышит в ожидании музыки';
 const ambient=isChameleon()&&stage.dataset.chameleonMode==='ambient';
 const hint=queueOpen()?'Листай треки и коснись нужного для воспроизведения':stage.classList.contains('is-remote-open')?'Управление текущим плеером SEYVEO':(ambient?'Gradient · живые оттенки без музыки':value)+' · коснись пульта, чтобы управлять музыкой';
 if(status.textContent!==hint)status.textContent=hint;
 if(remoteOpen&&!queueOpen())stage.querySelectorAll('.sw-remote-spectrum i').forEach((el,i)=>{const level=(.12+smooth[i]*.88).toFixed(3);if(el.style.getPropertyValue('--sw-level')!==level)el.style.setProperty('--sw-level',level)});
}
// Live presence mirrors the Home caption, using the existing clock tick.
let liveStatusState='',liveStatusPass=0,liveStatusVoice='';
let lastRemotePaintSecond=-1,saverMetaAt=0,saverReviewTotal=null,saverReviewUntil=0,saverReviewMessage='',saverRecommendation=null;
const saverAudioPlaying=()=>{const a=document.getElementById('sayviMusicAudio');return !!a&&!a.paused&&!a.ended&&!a.error;};
const setSaverText=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
function paintLiveStatus(now=Date.now()){
 const line=stage?.querySelector('.sw-live-presence');if(!line)return;
 const visible=!!dialog?.open&&face==='live'&&!document.hidden;
 if(!visible){line.hidden=true;line.classList.remove('is-light-pass');liveStatusState='';liveStatusPass=0;return;}
 line.hidden=false;
 const state=liveTimeError?'voice-error':navigator.onLine===false?'offline':stage.classList.contains('is-watch-listening')?'listening':liveStatusVoice==='playing'?'speaking':liveStatusVoice==='preparing'?'thinking':'online';
 const words={online:'Сэйви на связи',offline:'Сэйви · нет связи',listening:'Сэйви · слушает',thinking:'Сэйви · думает',speaking:'Сэйви · говорит','voice-error':'Сэйви · голос недоступен'};
 const changed=state!==liveStatusState;liveStatusState=state;
 if(changed){line.dataset.state=state;line.querySelector('.sw-live-presence-letters').textContent=words[state];line.querySelector('.sw-live-presence-light').textContent=words[state];line.classList.remove('is-light-pass');}
 if(state==='online'&&(changed||now-liveStatusPass>=60000)){
  liveStatusPass=now;
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   line.classList.remove('is-light-pass');void line.offsetWidth;line.classList.add('is-light-pass');
  }
 }
}
function paintWatchHands(root,now,id,shape){
 paintAnalog(root,now,id==='live');
  // Hybrid Digital Hi-Fi: mechanical hands stay out of the numerals and spectrum.
  if(['hifi','pixel'].includes(id))for(const [id,y1,y2] of [['pwClockHour',47,27],['pwClockMinute',57,18]])for(const line of part(root,id).children){line.setAttribute('y1',String(y1));line.setAttribute('y2',String(y2));}
  const dot=part(root,'pwClockSecond');
  if(shape==='square'){
   const [x,y]=squareScalePoint(now.getSeconds()*6,SQUARE_SCALE.lamp);dot.setAttribute('cx',String(x));dot.setAttribute('cy',String(y));dot.removeAttribute('transform');
   if(id==='live'||['hifi','pixel'].includes(id))for(const [id,a,len] of [['pwClockHour',(now.getHours()%12+now.getMinutes()/60)*30,18],['pwClockMinute',(now.getMinutes()+now.getSeconds()/60)*6,24]]){
    const [x,y]=squareScalePoint(a,SQUARE_SCALE.hand),r=Math.hypot(x-160,y-160);for(const l of part(root,id).children){l.setAttribute('y1',String(160-r+len));l.setAttribute('y2',String(160-r));}
   }
  }else{dot.setAttribute('cx','160');dot.setAttribute('cy',String(ROUND_LAMP_Y));}
  if(id==='classic'){
   for(const [id,y2] of (shape==='round'?[['pwClockHour',88],['pwClockMinute',57]]:[['pwClockHour',78],['pwClockMinute',35]]))for(const l of part(root,id).children){l.setAttribute('y1','172');l.setAttribute('y2',String(y2));}
   root.querySelector('#sw-classic-date').textContent=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long'}).format(now).toUpperCase();
  }
}
function tick(){
 if(!dialog?.open||document.hidden)return;
 const now=new Date(),second=Math.floor(now.getTime()/1000);
 if(second!==lastSecond){
  const previousSecond=lastSecond;lastSecond=second;paintLiveStatus(now.getTime());
  // One clockwise pearl pass on every face at the minute boundary.
  const minuteChanged=previousSecond>=0&&Math.floor(previousSecond/60)!==Math.floor(second/60);
  if(minuteChanged&&second>previousSecond&&now.getSeconds()<3)stage.dataset.minuteSweep='true';
  else if(now.getSeconds()>=3||previousSecond<0||second<previousSecond)stage.dataset.minuteSweep='false';
  paintWatchHands(stage,now,face,shape);
  if(isDigital())paintDigital(now);
  else stage.setAttribute('aria-label','Время '+pad(now.getHours())+':'+pad(now.getMinutes()));
 }
 if(face==='harmony'&&(now.getTime()-lastData>=1000||lastData<0))refreshHarmonyData(now);
 if(isChameleon())paintChameleon();
 if(hasSpectrum()){
  const active=saverAudioPlaying(),remote=stage.classList.contains('is-remote-open');
  if(!queueOpen()&&(!powerSaver||(active||remote)&&now.getTime()-lastSaverSpectrum>=67||lastSaverPlaying!==active)){paintSpectrum();lastSaverSpectrum=now.getTime();lastSaverPlaying=active;}
 }
 if(powerSaver&&now.getTime()-saverMetaAt>=1000){saverMetaAt=now.getTime();paintSaverCaption();}
 if(hasSpectrum()&&stage.classList.contains('is-remote-open')&&(!powerSaver||second!==lastRemotePaintSecond)){lastRemotePaintSecond=second;paintRemote();if(queueOpen())paintQueue();}
}
/* Read-only Care bridge: refresh Harmony alone, never selection, clock, music or voice. */
// Empty tracks are not recorded goals or invented progress.
const emptyHarmonyRings=()=>Array.from({length:4},(_,i)=>({key:'empty-track-'+i,ratio:0}));
function refreshHarmonyData(now=new Date()){
 if(!dialog?.open||face!=='harmony'||document.hidden)return;
 lastData=now.getTime();careLastError='';careReadingCount=0;let data=null;
 try{
  data=careApi()?.snapshot(now);
  if(!Array.isArray(data?.readings))throw new Error('Care API');
  careReadingCount=data.readings.length;
 }catch(error){careLastError='Данные: '+String(error?.message||error);}
 if(data&&Array.isArray(data.readings)){
  try{paintRings(stage,data.readings.length?data.readings:emptyHarmonyRings());}catch(error){careLastError='Кольца: '+String(error?.message||error);}
  if(powerSaver&&careMode==='circle'){
   try{const sig=JSON.stringify(data.readings.map(r=>[r.key,r.ratio,r.goal,r.value]));if(sig!==saverCareSignature)renderCareCircle();}
   catch(error){careLastError='Лепестки: '+String(error?.message||error);}
  }
 }
 if(!data){try{paintRings(stage,emptyHarmonyRings());}catch{}}
 const count=careReadingCount?part(stage,'pwHarmonyFace')?.children.length||0:0;
 dialog.dataset.careState=careLastError?'unavailable':careReadingCount?'ready':'empty';
 const status=dialog.querySelector('.sw-status'),value=careLastError?'Гармония · '+careLastError.slice(0,85):careReadingCount?'Гармония · целей '+careReadingCount+' · колец '+count:'Гармония · на этом устройстве нет сохранённых целей';
 if(status.textContent!==value)status.textContent=value;
}
function selectFace(id,remember=false){
 if(!validFace(id))return;
 if(remember)storeChoice(id);
 cancelLiveVoice();liveStatusVoice='';liveStatusState='';liveStatusPass=0;
 if(spoke){window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false}
 setRemote(false,false);closeCareWatch();
 face=id;delete dialog.dataset.careState;stage.dataset.minuteSweep='false';paintLiveStatus();stage.dataset.face=id;syncCareTrigger();stage.querySelector('.sw-remote-open').hidden=!hasSpectrum();stage.classList.toggle('is-live-face',id==='live');stage.classList.toggle('is-digital',isDigital());stage.classList.toggle('is-classic',id==='classic');stage.classList.toggle('is-music-face',hasSpectrum());syncGradientMode();
 dialog.querySelector('#sw-time').style.display=isDigital()&&id!=='pixel'?'':'none';
 dialog.querySelector('#sw-pixel').style.display=id==='pixel'?'':'none';
 dialog.querySelector('#sw-bars').style.display=hasSpectrum()&&id!=='pixel'?'':'none';
 dialog.querySelector('#sw-segments').style.display=id==='pixel'?'':'none';
 dialog.querySelectorAll('[data-sw-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swChoice===id)));
 dialog.querySelector('.sw-name').textContent=FACES.find(f=>f.id===id).name;
 dialog.querySelector('.sw-status').textContent=id==='live'?'Коснись Сэйви — время. Удерживай — разговор.':id==='classic'?'Классический стрелочный циферблат.':hasSpectrum()?'Коснись спектра, чтобы открыть пульт музыки.':'';
 lastSecond=-1;lastMinute='';lastData=-1;smooth.fill(0);layoutNativeWatchCore();tick();syncSaverCarousel();window.SEYVEO_SIGNATURE?.wake?.();
}
const PALETTES=Object.freeze([{"id":"auto","label":"Авто","color":"linear-gradient(135deg,#f3f5f5 0%,#dce2e3 49.8%,#343e43 50.2%,#20282c 100%)"},{"id":"white","label":"White Velvet","color":"linear-gradient(145deg,#fff,#d7e8e1)"},{"id":"graphite","label":"Classic Graphite","color":"linear-gradient(145deg,#65727b,#191e24)"},{"id":"emerald","label":"Emerald Royale","color":"linear-gradient(145deg,#48766a,#101c1b)"},{"id":"sapphire","label":"Midnight Sapphire","color":"linear-gradient(145deg,#536c96,#121b2d)"},{"id":"plum","label":"Copper Dune","color":"linear-gradient(145deg,#a0806d,#241c1c)"},{"id":"red","label":"Signature Red","color":"radial-gradient(ellipse at 30% 20%,#c7b9b30d 0%,transparent 55%),linear-gradient(145deg,#490002 0%,#430103 33%,#3D0202 49%,#2E0505 63%,#1C0806 100%)"},{"id":"gradient","label":"Gradient","color":"conic-gradient(from 25deg,#587da0,#8978a4,#4D0000,#b48e86,#b5a477,#6a9c8b,#507e88,#587da0)"}]),paletteKey='seyveo-watch-palette-v2';
function getPalette(){try{if(powerSaver){const p=localStorage.getItem('seyveo-saver-palette-v2');return PALETTES.some(x=>x.id===p)?p:'graphite';}const p=localStorage.getItem(paletteKey);if(PALETTES.some(x=>x.id===p))return p;const legacy=localStorage.getItem('seyveo-watch-palette-v1');return legacy!=='auto'&&PALETTES.some(x=>x.id===legacy)?legacy:'graphite'}catch{return 'graphite'}}
function paletteMarkup(){return '<div class="sw-palette" role="group" aria-label="Цвет циферблата">'+PALETTES.map(p=>'<button type="button" class="sw-palette-option" data-sw-palette="'+p.id+'" title="'+p.label+'" aria-label="'+p.label+'" aria-pressed="false"><span class="sw-palette-swatch" style="--sw-swatch:'+p.color+'"></span><small>'+p.label+'</small></button>').join('')+'</div>'}
function migrateLegacyFace(){
 try{const old=localStorage.getItem(prefKey);if(old!=='chameleon-analog'&&old!=='chameleon-digital')return;localStorage.setItem(paletteKey,'gradient');localStorage.setItem('seyveo-saver-palette-v2','gradient');localStorage.setItem(prefKey,old==='chameleon-analog'?'classic':'hifi');}catch{}
}
function syncGradientMode(){
 const enabled=isChameleon();stage.classList.toggle('is-chameleon',enabled);dialog.classList.toggle('is-saver-chameleon',enabled);lastChameleon='';chameleonCheckAt=-1;
 if(enabled){paintChameleon();return;}
 chameleonIdleSince=null;chameleonTrack='';chameleonPlayedTrack='';delete stage.dataset.chameleonMode;delete dialog.dataset.chameleonMode;dialog.style.removeProperty('--sw-saver-chameleon');
 for(const name of ['top','bottom','accent','ink','muted'])stage.style.removeProperty('--sw-chameleon-'+name);
}
function setPalette(id){
 if(!PALETTES.some(p=>p.id===id))id='graphite';
 dialog.dataset.watchPalette=id;
 const root=document.documentElement;
 const resolved=id==='gradient'?'graphite':id==='auto'?(root.dataset.theme==='dark'?( ['graphite','sapphire','plum'].includes(root.dataset.palette)?root.dataset.palette:'emerald'):'white'):id;
 dialog.dataset.watchResolved=resolved;
 dialog.dataset.watchTheme=resolved==='white'?'light':'dark';
 dialog.querySelectorAll('[data-sw-palette]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.swPalette===id)));
 try{localStorage.setItem(powerSaver?'seyveo-saver-palette-v2':paletteKey,id)}catch{}
 syncGradientMode();if(saverEditing)syncSaverCarousel();
 document.dispatchEvent(new CustomEvent('seyveo:watch-palette',{detail:{palette:resolved}}));
}
/* Music Remote controls the existing transport. No independent Audio element or graph. */
const REMOTE_ICONS=Object.freeze({
 back:'<path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
 previous:'<rect x="4.5" y="5" width="2.5" height="14" rx="1" fill="currentColor"/><path d="M18.5 5.7Q19.5 5.1 19.5 6.3V17.7Q19.5 18.9 18.5 18.3L9 12.8Q7.8 12 9 11.2Z" fill="currentColor"/>',
 next:'<rect x="17" y="5" width="2.5" height="14" rx="1" fill="currentColor"/><path d="M5.5 5.7Q4.5 5.1 4.5 6.3V17.7Q4.5 18.9 5.5 18.3L15 12.8Q16.2 12 15 11.2Z" fill="currentColor"/>',
 play:'<path d="M8 5.4Q7 4.8 7 6.1V17.9Q7 19.2 8 18.6L18.6 12.9Q20.1 12 18.6 11.1Z" fill="currentColor"/>',
 pause:'<rect x="7" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>',
 music:'<path d="M9 17V6l11-2v11M9 17c0 3-6 4-6 1s6-4 6-1Zm11-2c0 3-6 4-6 1s6-4 6-1Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
 volume:'<path d="M4 10h4l5-4v12l-5-4H4zM16 9c2 2 2 4 0 6M19 6c4 4 4 8 0 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>'
});
const remoteIcon=id=>'<svg viewBox="0 0 24 24" shape-rendering="geometricPrecision" focusable="false" aria-hidden="true">'+REMOTE_ICONS[id]+'</svg>';
function remoteMarkup(){
 return '<button type="button" class="sw-remote-open" aria-label="Открыть пульт музыки; удержание — очередь" aria-expanded="false">'+remoteIcon('music')+'</button><section class="sw-remote" aria-label="Пульт SEYVEO Music" hidden><div class="sw-remote-head"><button type="button" class="sw-remote-grabber" data-sw-action="back" aria-label="Открыть очередь воспроизведения"><strong>SEYVEO Music</strong></button></div><div class="sw-remote-track-row" role="button" tabindex="0" aria-label="Открыть очередь воспроизведения"><span class="sw-remote-art" aria-hidden="true">'+remoteIcon('music')+'</span><div class="sw-remote-track"><strong data-sw-track>Нет трека</strong><small data-sw-artist>Выбери музыку в плеере</small></div></div><div class="sw-remote-spectrum" aria-hidden="true">'+'<i></i>'.repeat(31)+'</div><div class="sw-remote-seek"><input type="range" min="0" max="1000" value="0" step="1" data-sw-range="seek" aria-label="Перемотка"><div><span data-sw-elapsed>0:00</span><span data-sw-duration>—</span></div></div><div class="sw-remote-controls"><button type="button" data-sw-action="previous" aria-label="Предыдущий трек">'+remoteIcon('previous')+'</button><button type="button" data-sw-action="play" aria-label="Воспроизвести">'+remoteIcon('play')+'</button><button type="button" data-sw-action="next" aria-label="Следующий трек">'+remoteIcon('next')+'</button></div><div class="sw-remote-volume">'+remoteIcon('volume')+'<input type="range" min="0" max="100" step="1" value="50" data-sw-range="volume" aria-label="Громкость музыки"></div><section class="sw-queue" aria-label="Очередь воспроизведения" hidden><div class="sw-queue-current"><small>Сейчас играет</small><strong data-sw-queue-title></strong><span data-sw-queue-artist></span></div><small class="sw-queue-label"></small><div class="sw-queue-list" tabindex="0" aria-label="Список треков"></div></section></section>';
}
const remoteTime=n=>Number.isFinite(n)&&n>=0?Math.floor(n/60)+':'+pad(Math.floor(n%60)):'—';
const REMOTE_IDLE_MS=7000;
let remoteIdle=0,remoteExit=0,remotePointer=null,queueFiles=[],queueCurrent=null,queueSource="",queueCount=60,queueRefreshAt=0;
const queueOpen=()=>!!stage?.classList.contains("is-queue-open");
function setQueue(open,focus=true){
 if(!stage)return;
 const active=!!open&&stage.classList.contains("is-remote-open"),panel=stage.querySelector(".sw-queue"),back=stage.querySelector(".sw-remote-grabber");
 stage.classList.toggle("is-queue-open",active);panel.hidden=!active;back.setAttribute("aria-label",active?"Вернуться к циферблату":"Открыть очередь воспроизведения");back.querySelector("strong").textContent=active?"Очередь воспроизведения":"SEYVEO Music";
 if(active){clearRemoteIdle();queueFiles=[];queueCurrent=null;queueSource="";queueCount=60;queueRefreshAt=0;panel.querySelector(".sw-queue-list").scrollTop=0;paintQueue(true);resetQueueListPresentation();if(focus)back.focus({preventScroll:true});armRemoteIdle();}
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
 files.slice(0,queueCount).forEach(file=>{const row=metadata.get(file),button=document.createElement("button"),copy=document.createElement("span"),title=document.createElement("strong"),artist=document.createElement("small");button.type="button";button.className="sw-queue-row";title.textContent=row?.title||file.name||"Без названия";artist.textContent=row?.artist||"Моя музыка";copy.append(title,artist);button.append(copy);const icon=document.createElement("span");icon.className="sw-queue-icon";icon.innerHTML=remoteIcon("play");button.append(icon);bindWatchTouchTap(button,()=>dialog.open&&queueOpen());button.addEventListener("click",()=>{const ok=at>=0?music.queueSelect?.(file,true):music.studioSelect?.(file,true);if(ok===true){setRemote(false);paintRemote();}});fragment.append(button);});
 if(files.length>queueCount){const more=document.createElement("button");more.type="button";more.className="sw-queue-more";more.textContent="Ещё треки";bindWatchTouchTap(more,()=>dialog.open&&queueOpen());more.addEventListener("click",()=>{queueCount+=60;paintQueue(true);});fragment.append(more);}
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
 if(!dialog?.open||!stage?.classList.contains('is-remote-open')||remotePointer!==null||document.hidden)return;
 remoteIdle=setTimeout(()=>{if(remotePointer===null&&stage.classList.contains('is-remote-open'))setRemote(false);},queueOpen()?15000:REMOTE_IDLE_MS);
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
 const value=progress.toFixed(2)+'%';if(range.style.getPropertyValue('--sw-range-progress')!==value)range.style.setProperty('--sw-range-progress',value);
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
 for(const [action,id] of [['previous','sayviMusicPrevious'],['next','sayviMusicNext']]){
  const button=panel.querySelector('[data-sw-action="'+action+'"]'),source=document.getElementById(id);
  button.disabled=!loaded||!source||source.disabled;
  const label=state.source==='radio'?(action==='previous'?'Предыдущая станция':'Следующая станция'):(action==='previous'?'Предыдущий трек':'Следующий трек');
  button.setAttribute('aria-label',label);button.title=label;
 }
 const playback=music.playbackPosition?.()||{duration:audio.duration,position:audio.currentTime};const seek=panel.querySelector('[data-sw-range="seek"]'),duration=playback.duration,current=playback.position,seekable=loaded&&state.source!=='radio'&&Number.isFinite(duration)&&duration>0;
 seek.disabled=!seekable;
 if(!seekable){delete seek.dataset.dragging;seek.value='0';}else if(!seek.dataset.dragging)seek.value=String(Math.round(Math.min(1,Math.max(0,(Number.isFinite(current)?current:0)/duration))*1000));
 const displayedTime=seek.dataset.dragging&&seekable?duration*Number(seek.value)/1000:current;
 set('[data-sw-elapsed]',seekable?remoteTime(displayedTime):state.source==='radio'&&loaded?'Эфир':'0:00');
 set('[data-sw-duration]',seekable?remoteTime(duration):'—');
 const volume=panel.querySelector('[data-sw-range="volume"]'),engine=window.SEYVEO_ADAPTIVE_SOUND,gain=music.playbackVolume?.();
 volume.disabled=gain?!gain.available:typeof engine?.setBaseVolume!=='function'||engine?.state?.().gainAvailable===false;
 const base=gain?.value??engine?.baseVolume?.();if(!volume.dataset.dragging&&Number.isFinite(base))volume.value=String(Math.round(base*100));
 paintRemoteRange(seek);paintRemoteRange(volume);
}
function bindRemote(){
 const panel=stage.querySelector('.sw-remote');
 const wheel=stage.querySelector('.sw-queue-list');
 wheel.addEventListener('scroll',()=>{resetQueueListPresentation();armRemoteIdle();},{passive:true});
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
  if(swipe){setRemote(false);return;}
  armRemoteIdle();
 }
 window.addEventListener('pointerup',endPointer);window.addEventListener('pointercancel',endPointer);
 window.addEventListener('blur',()=>{remotePointer=null;gesture=null;armRemoteIdle();});
 for(const event of ['click','input','change','keydown'])panel.addEventListener(event,armRemoteIdle);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){clearRemoteIdle();remotePointer=null;gesture=null;}else armRemoteIdle();});
 const ranges=Array.from(stage.querySelectorAll('[data-sw-range]'));
 const endRanges=()=>{ranges.forEach(range=>delete range.dataset.dragging)};
 for(const event of ['pointerup','pointercancel','touchend','touchcancel','blur'])window.addEventListener(event,endRanges,{passive:true});
 ranges.forEach(range=>{paintRemoteRange(range);for(const event of ['pointerdown','touchstart'])range.addEventListener(event,()=>{if(!range.disabled)range.dataset.dragging='true'},{passive:true});range.addEventListener('input',()=>paintRemoteRange(range));range.addEventListener('change',()=>{delete range.dataset.dragging;paintRemoteRange(range)});});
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
 bindWatchTouchTap(trigger,()=>dialog.open&&hasSpectrum()&&Date.now()>=suppressUntil);
 bindWatchTouchTap(track,()=>dialog.open&&stage.classList.contains('is-remote-open')&&!queueOpen()&&Date.now()>=suppressUntil);
 stage.querySelectorAll('[data-sw-action]').forEach(button=>bindWatchTouchTap(button,()=>dialog.open&&stage.classList.contains('is-remote-open')&&!button.disabled));
 trigger.addEventListener('click',()=>setRemote(true));
 track.addEventListener('click',openQueue);
 const advance=()=>{if(queueOpen())setRemote(false);else setQueue(true);};
 panel.addEventListener('click',e=>{if(e.target.closest('button,input,.sw-remote-track-row,.sw-queue-list'))return;advance();});
 let blankTouch=null;
 panel.addEventListener('touchstart',e=>{blankTouch=null;if(e.touches.length!==1||e.target.closest('button,input,.sw-remote-track-row,.sw-queue-list'))return;const t=e.changedTouches[0];blankTouch={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now()};},{passive:true});
 panel.addEventListener('touchend',e=>{const g=blankTouch;blankTouch=null;if(!g)return;const t=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(t&&Math.hypot(t.clientX-g.x,t.clientY-g.y)<12&&performance.now()-g.at<450){if(e.cancelable)e.preventDefault();advance();}},{passive:false});
 track.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openQueue();}});
 trigger.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openQueue();}});
 stage.querySelectorAll('[data-sw-action]').forEach(b=>b.addEventListener('click',()=>{
  const action=b.dataset.swAction,music=window.SEYVEO_MUSIC;
  if(action==='back'){if(queueOpen())setRemote(false);else setQueue(true);return}
  if(b.disabled||!music||!(music.state().loaded>0))return;
  if(action==='play')music.studioToggle();else if(action==='previous'||action==='next')music.studioNavigate(action==='previous'?-1:1);
  paintRemote();
 }));
 const seek=stage.querySelector('[data-sw-range="seek"]');
 seek.addEventListener('input',()=>{const duration=window.SEYVEO_MUSIC?.playbackPosition?.().duration??document.getElementById('sayviMusicAudio')?.duration;if(Number.isFinite(duration))stage.querySelector('[data-sw-elapsed]').textContent=remoteTime(duration*Number(seek.value)/1000)});
 seek.addEventListener('change',()=>{if(!seek.disabled)window.SEYVEO_MUSIC?.studioSeek?.(Number(seek.value)/1000);seek.blur();paintRemote()});
 const volume=stage.querySelector('[data-sw-range="volume"]');
 volume.addEventListener('input',()=>{
  if((window.SEYVEO_MUSIC?.setPlaybackVolume?.(Number(volume.value)/100)??false)===false){
   dialog.querySelector('.sw-status').textContent='Громкость регулируется на устройстве.';
   const base=window.SEYVEO_MUSIC?.playbackVolume?.().value??window.SEYVEO_ADAPTIVE_SOUND?.baseVolume?.();if(Number.isFinite(base))volume.value=String(Math.round(base*100));
  }else dialog.querySelector('.sw-status').textContent='Управление текущим плеером SEYVEO';
  paintRemoteRange(volume);
 });
 volume.addEventListener('change',()=>{volume.blur();paintRemote()});
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage.classList.contains('is-remote-open')){e.preventDefault();e.stopPropagation();setRemote(false)}});
}
/* Harmony watch: one care circle and one action wheel, backed by the existing journal. */
let careMode='',careKey='',careOrigin='',careFrame=0,careHold=0,carePress=null,careSuppress=0,saverCareSignature='',careLastError='',careReadingCount=0;
function careMarkup(){return '<button type="button" class="sw-care-trigger" aria-label="Открыть круг Заботы. Удержание — быстрые действия" hidden></button><section class="sw-care-overlay" aria-label="Забота" hidden><div class="sw-care-circle" hidden></div><div class="sw-care-wheel-panel" hidden><button type="button" class="sw-care-back" aria-label="Назад"><span></span></button><strong class="sw-care-title"></strong><div class="sw-care-wheel" tabindex="0" aria-label="Быстрые действия"></div><small class="sw-care-message" role="status"></small></div></section>';}
function careApi(){return window.SEYVEO_CARE_WATCH;}
function careCancelHold(){clearTimeout(careHold);careHold=0;carePress=null;}
function closeCareWatch(focus=false){
 if(!stage)return;
 careCancelHold();careMode='';careKey='';careOrigin='';careSuppress=0;saverCareSignature='';
 stage.classList.remove('is-care-open','is-care-circle');stage.querySelector('.sw-care-overlay').hidden=true;
 const trigger=stage.querySelector('.sw-care-trigger');syncCareTrigger();
 if(focus&&face==='harmony')trigger.focus({preventScroll:true});
 window.SEYVEO_SIGNATURE?.wake?.();
}
function careText(tag,value,cls){const node=document.createElement(tag);node.textContent=value;if(cls)node.className=cls;return node;}
function openCareWatch(mode,key='',origin=''){
 if(face!=='harmony'||!dialog?.open)return;
 if(powerSaver){mode='circle';key='';origin='';}
 careMode=mode;careKey=key;careOrigin=origin;
 stage.classList.add('is-care-open');stage.classList.toggle('is-care-circle',mode==='circle');stage.querySelector('.sw-care-trigger').hidden=true;
 const overlay=stage.querySelector('.sw-care-overlay'),circle=overlay.querySelector('.sw-care-circle'),wheel=overlay.querySelector('.sw-care-wheel-panel');
 overlay.hidden=false;circle.hidden=mode!=='circle';wheel.hidden=mode==='circle';syncCareTrigger();
 if(mode==='circle'){
  try{renderCareCircle();}catch(error){careLastError=String(error?.message||error);circle.replaceChildren(careText('p','Не удалось загрузить показатели «Заботы».','sw-care-empty-circle'));}
 }else renderCareWheel();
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
 const circle=stage.querySelector('.sw-care-circle'),api=careApi(),rows=api?.circle?.()||[];careReadingCount=rows.length;
 saverCareSignature=JSON.stringify(rows.map(r=>[r.key,r.ratio,r.goal,r.value]));
 drawCareCircle(circle,rows,stage.dataset.shape==='square',powerSaver);
}
function drawCareCircle(circle,rows,square,passive){
 circle.replaceChildren();circle.classList.toggle('is-dense',rows.length>6);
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
  const b=document.createElement(passive?'div':'button');if(!passive)b.type='button';b.className='sw-care-leaf';const inset=rows.length>6?.84:.77;let x=160+(item.geometry.cx-160)*inset,y=160+(item.geometry.cy-160)*inset;
  if(square){const angle=Math.atan2(item.geometry.cx-160,160-item.geometry.cy)*180/Math.PI,[ox,oy]=squarePoint(angle,22),factor=rows.length>6?.76:.72;x=Math.max(49,Math.min(271,160+(ox-160)*factor));y=160+(oy-160)*factor;}
  b.style.left=(x/320*100)+'%';b.style.top=((y+35)/390*100)+'%';
  b.setAttribute('aria-label',item.label+(item.goal?' · '+Math.round(item.ratio*100)+'%':''));
  b.innerHTML=item.icon;b.append(careText('span',item.label),careText('small',item.goal?Math.round(item.ratio*100)+'%':'—'));
  if(!passive){bindWatchTouchTap(b,()=>dialog.open&&careMode==='circle');b.addEventListener('click',()=>openCareWatch('actions',item.key,'circle'));}circle.append(b);
 }
 const center=document.createElement(passive?'div':'button');if(!passive)center.type='button';center.className='sw-care-center';center.setAttribute('aria-label','Вернуться к часам');center.title='Вернуться к часам';if(!passive){bindWatchTouchTap(center,()=>dialog.open&&careMode==='circle'&&!saverEditing);center.addEventListener('click',()=>closeCareWatch(true));}circle.append(center);
 if(!rows.length){const empty=careText('p',careApi()?'Выбери направления в разделе «Забота»':'Показатели «Заботы» пока недоступны','sw-care-empty-circle');circle.append(empty);}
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
 const addRow=(label,sub,fn)=>{const b=document.createElement('button');b.type='button';b.className='sw-care-row';b.append(careText('strong',label));if(sub)b.append(careText('small',sub));bindWatchTouchTap(b,()=>dialog.open&&!!careMode&&careMode!=='circle');b.addEventListener('click',fn);wheel.append(b);};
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
/* Safari may miss a compatibility click over a transformed SVG foreignObject.
   Complete a genuine short touch on the original control, once only. */
function bindWatchTouchTap(button,canTap,onTap=()=>button.click()){
 let touch=null,suppressUntil=0;
 button.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){touch=null;return}
  const t=e.changedTouches[0];touch={id:t.identifier,x:t.clientX,y:t.clientY,at:performance.now()};
 },{passive:true});
 button.addEventListener('touchmove',e=>{if(!touch)return;const t=Array.from(e.changedTouches).find(x=>x.identifier===touch.id);if(t&&Math.hypot(t.clientX-touch.x,t.clientY-touch.y)>12)touch=null},{passive:true});
 button.addEventListener('touchcancel',()=>{touch=null},{passive:true});
 button.addEventListener('touchend',e=>{
  const g=touch;touch=null;if(!g||!e.isTrusted)return;
  const t=Array.from(e.changedTouches).find(x=>x.identifier===g.id);
  if(!t||performance.now()-g.at>=450||Math.hypot(t.clientX-g.x,t.clientY-g.y)>12||!canTap())return;
  if(e.cancelable)e.preventDefault();
  suppressUntil=performance.now()+700;onTap();
 },{passive:false});
 button.addEventListener('click',e=>{if(e.isTrusted&&e.detail!==0&&performance.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
}
function bindCareWatch(){
 const trigger=stage.querySelector('.sw-care-trigger'),wheel=stage.querySelector('.sw-care-wheel');
 bindWatchTouchTap(trigger,()=>dialog.open&&face==='harmony'&&!careMode&&!saverEditing&&Date.now()>=careSuppress);
 trigger.addEventListener('pointerdown',e=>{if(powerSaver||e.button!==0||e.isPrimary===false)return;careCancelHold();carePress={id:e.pointerId,x:e.clientX,y:e.clientY};careHold=setTimeout(()=>{if(!carePress)return;careSuppress=Date.now()+900;openCareWatch('wheel');},550);});
 window.addEventListener('pointermove',e=>{if(carePress?.id===e.pointerId&&Math.hypot(e.clientX-carePress.x,e.clientY-carePress.y)>10)careCancelHold();},{passive:true});
 for(const event of ['pointerup','pointercancel'])window.addEventListener(event,e=>{if(carePress?.id===e.pointerId)careCancelHold();});
 window.addEventListener('blur',careCancelHold);
 trigger.addEventListener('click',()=>{if(!saverEditing&&Date.now()>=careSuppress&&(!powerSaver||performance.now()>=saverSuppress))openCareWatch('circle');});
 trigger.addEventListener('contextmenu',e=>{e.preventDefault();if(powerSaver)return;careCancelHold();careSuppress=Date.now()+900;openCareWatch('wheel');});
 trigger.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();openCareWatch('wheel');}});
 const back=stage.querySelector('.sw-care-back');bindWatchTouchTap(back,()=>dialog.open&&!!careMode&&careMode!=='circle');back.addEventListener('click',careBack);
 wheel.addEventListener('scroll',scheduleCareWheel,{passive:true});window.addEventListener('resize',scheduleCareWheel);
 stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&careMode){e.preventDefault();e.stopPropagation();careBack();}});
}
/* Live: short press announces time, a deliberate hold listens to one utterance.
   Use the shared assistant interpreter and approved voice, not another chatbot. */
let liveVoice=null,livePress=null,liveHold=0,liveSuppress=0,liveReplyActive=false,liveTimePending=false,liveTimeTimer=0,liveTimeError='';
const liveHint=text=>{if(dialog?.open&&face==='live')dialog.querySelector('.sw-status').textContent=String(text||'')};
function cancelLiveVoice(){
 clearTimeout(liveHold);liveHold=0;livePress=null;liveSuppress=0;liveReplyActive=false;clearTimeout(liveTimeTimer);liveTimePending=false;liveTimeError='';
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
 window.SEYVEO_VOICE_READY_TONE?.bind(sr,()=>active()&&livePress===press&&!delivered&&!failed);
 try{sr.start()}catch{liveVoice=null;clearListening();liveHint('Микрофон недоступен.');}
}
function announceLiveTime(){
 if(!dialog?.open||face!=='live'||saverEditing||Date.now()<liveSuppress)return;
 const now=new Date(),h=now.getHours(),m=now.getMinutes(),unit=(n,forms)=>forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2];
 const voice=window.SEYVEO_PRIVATE_VOICE;
 if(!voice?.read){liveTimeError='Голос Сэйви недоступен';liveHint(liveTimeError);paintLiveStatus();return;}
 // Called directly from the trusted touchend on iOS, not from a synthesized click.
 voice.stop?.();voice.prepare?.();spoke=true;liveTimeError='';liveTimePending=true;liveStatusVoice='preparing';paintLiveStatus();
 clearTimeout(liveTimeTimer);liveTimeTimer=setTimeout(()=>{if(!liveTimePending)return;liveTimePending=false;voice.stop?.();liveTimeError='Не удалось озвучить время';liveHint(liveTimeError);paintLiveStatus();},30000);
 const hour=h===1?'один час':h+' '+unit(h,['час','часа','часов']);
 const minute=m===0?'ровно':m===1?'одна минута':m===2?'две минуты':m+' '+unit(m,['минута','минуты','минут']);
 void voice.read('Сейчас '+hour+' '+minute+'.');
}
function bindLiveWatchVoice(){
 const button=stage.querySelector('.sw-time-button');
 bindWatchTouchTap(button,()=>dialog.open&&face==='live'&&!saverEditing&&Date.now()>=liveSuppress,announceLiveTime);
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
let mobileCoreResize=null;
function layoutNativeWatchCore(){
 if(!nativeWatchCore||!stage||!dialog?.open)return;
 const canvas=stage.querySelector('.sw-native-signature'),svg=stage.querySelector(':scope > svg');
 if(!canvas||!svg)return;
 const box=svg.getBoundingClientRect(),host=stage.getBoundingClientRect();
 const unit=Math.min(box.width/320,box.height/390);
 if(!Number.isFinite(unit)||unit<=0)return;
 // Same optical dimensions as the existing SVG transforms; viewBox center is (160,160).
 const side=60*(face==='live'?(shape==='square'?3.55:3.35):1.22)*unit;
 const values={width:side,height:side,left:box.left-host.left+(box.width-side)/2,top:box.top-host.top+(box.height-side)/2};
 let changed=false;
 for(const [name,n] of Object.entries(values)){const value=n.toFixed(3)+'px';if(canvas.style[name]!==value){canvas.style[name]=value;changed=true;}}
 if(changed)window.SEYVEO_SIGNATURE?.wake?.();
}
function createGallery(){
 dialog=document.createElement('dialog');dialog.id='svWatchGallery';dialog.setAttribute('aria-labelledby','sw-gallery-title');
 dialog.innerHTML='<header class="sw-header"><button type="button" class="sw-close" aria-label="Назад"><svg viewBox="0 0 24 24"><path d="m14 5-7 7 7 7"/></svg></button><strong id="sw-gallery-title">Циферблаты</strong><span></span></header><div class="sw-shapes" role="group" aria-label="Форма часов"><button type="button" data-sw-shape="round">Круглые</button><button type="button" data-sw-shape="square">Прямоугольные</button></div><div class="sw-stage pw-harmony-flower is-face" role="group">'+gallerySvg()+'<div class="sw-live-presence" role="status" aria-live="polite" hidden><span class="sw-live-presence-letters"></span><span class="sw-live-presence-light" aria-hidden="true"></span></div><button type="button" class="sw-time-button" aria-label="Сказать время. Удержание — разговор с Сэйви"></button>'+remoteMarkup()+careMarkup()+'</div><p class="sw-name"></p>'+paletteMarkup()+'<div class="sw-choices" role="group" aria-label="Выбор циферблата">'+FACES.map(f=>'<button type="button" data-sw-choice="'+f.id+'" aria-label="'+f.name+' — '+f.label+'">'+f.name+'</button>').join('')+'</div><p class="sw-status"></p><p class="sw-note">Выбор сохраняется на этом устройстве. Для установки на физические часы потребуется нативное приложение.</p>';
 dialog.insertAdjacentHTML('beforeend','<div class="sw-saver-carousel" role="group" aria-label="Листать циферблаты"><button type="button" data-sw-preview="prev" data-sw-choice="classic"></button><button type="button" data-sw-preview="next" data-sw-choice="live"></button></div><div class="sw-saver-picker-label"><strong class="sw-saver-picker-name" aria-live="polite"></strong><div class="sw-saver-picker-dots" aria-hidden="true"></div><small>Листай влево или вправо</small></div>');
 dialog.insertAdjacentHTML('beforeend','<div class="sw-saver-presence" hidden></div><button type="button" class="sw-saver-review" hidden><strong></strong><small hidden></small></button><div class="sw-saver-track" hidden><strong></strong><small></small><button type="button" class="sw-saver-restart" hidden>Включить ещё раз</button></div><button type="button" class="sw-saver-return" aria-label="Вернуться из заставки" hidden><span>Ambient · режим экономии</span></button>');
 dialog.querySelector('.sw-saver-return').addEventListener('click',()=>{if(performance.now()<saverSuppress)return;if(saverEditing)closeSaverPicker();else closePowerSaver();});
 dialog.querySelector('.sw-saver-restart').addEventListener('click',e=>{e.stopPropagation();window.SEYVEO_MUSIC?.restartCurrentQueue?.();paintSaverCaption();});
 dialog.querySelector('.sw-saver-review').addEventListener('click',e=>{e.stopPropagation();const reminder=document.querySelector('.seyveo-reminder');closePowerSaver();if(reminder)return;if(!location.hash||location.hash==='#home'){window.dispatchEvent(new Event('seyveo:open-card-review'));}else{location.hash='#home';let n=0;const reveal=()=>{const h=document.getElementById('homePage');if((!h||!h.hidden)&&location.hash==='#home')window.dispatchEvent(new Event('seyveo:open-card-review'));else if(++n<20)setTimeout(reveal,50)};setTimeout(reveal,100);}});
 document.addEventListener('seyveo:music-state',()=>{if(powerSaver&&dialog.open){const active=saverAudioPlaying();if(active!==lastSaverPlaying||Date.now()-saverMetaAt>=500){saverMetaAt=Date.now();paintSaverCaption();}if(active!==lastSaverPlaying&&hasSpectrum()){lastSaverPlaying=active;paintSpectrum();lastSaverSpectrum=Date.now();scheduleWatchTick();}}});
 window.addEventListener('seyveo:review-count',()=>{if(powerSaver&&dialog.open)paintSaverCaption();});
 window.addEventListener('seyveo:home-recommendation-changed',e=>{const d=e.detail;saverRecommendation=d&&typeof d.title==='string'?{title:d.title.trim().slice(0,100),isDemo:d.isDemo===true,at:Date.now()}:null;});
 bindSaverGestures();
 dialog.addEventListener('click',event=>{if(!powerSaver||saverEditing||performance.now()<saverSuppress||event.defaultPrevented)return;const target=event.target;if(face==='harmony'&&stage.contains(target)){if(careMode==='circle')closeCareWatch();else openCareWatch('circle');return;}if(careMode&&stage.contains(target))return;if(target===dialog||target===stage||target.closest('.sw-saver-presence,.sw-saver-track'))closePowerSaver();});
 document.body.append(dialog);stage=dialog.querySelector('.sw-stage');
 if(nativeWatchCore){
  const canvas=document.createElement('canvas');canvas.className='sw-native-signature';canvas.dataset.seyveoSignature='care';canvas.width=canvas.height=64;canvas.setAttribute('aria-hidden','true');
  stage.querySelector(':scope > svg').after(canvas);
  if(typeof ResizeObserver==='function'){mobileCoreResize=new ResizeObserver(layoutNativeWatchCore);mobileCoreResize.observe(stage);}
  window.addEventListener('resize',layoutNativeWatchCore,{passive:true});
 }
 part(stage,'pwClockSecond').setAttribute('r','1.65');for(const selector of ['.pw-clock-tick','.sw-square-tick'])stage.querySelectorAll(selector).forEach((tick,i)=>tick.style.setProperty('--sw-tick-delay',String(i*32)+'ms'));bindRemote();bindCareWatch();bindLiveWatchVoice();
 document.addEventListener('seyveo:voice-status',e=>{if(!dialog.open||face!=='live'||!spoke)return;liveStatusVoice=e.detail?.stage||'';if(liveTimePending&&['idle','error'].includes(liveStatusVoice)){liveTimePending=false;clearTimeout(liveTimeTimer);if(liveStatusVoice==='error'){liveTimeError='Не удалось озвучить время';liveHint(e.detail?.message||liveTimeError);}}paintLiveStatus();});
 for(const event of ['online','offline'])window.addEventListener(event,()=>paintLiveStatus());
 document.addEventListener('visibilitychange',()=>paintLiveStatus());
 dialog.querySelector('.sw-close').addEventListener('click',()=>dialog.close());
 dialog.querySelectorAll('[data-sw-palette]').forEach(b=>b.addEventListener('click',()=>{setPalette(b.dataset.swPalette);armSaverPicker();}));
 dialog.querySelectorAll('[data-sw-shape]').forEach(b=>b.addEventListener('click',()=>{setShape(b.dataset.swShape);armSaverPicker();}));
 dialog.querySelectorAll('[data-sw-choice]').forEach(b=>b.addEventListener('click',()=>{if(saverEditing&&b.dataset.swPreview)stepSaverFace(b.dataset.swPreview==='prev'?-1:1);else{selectFace(b.dataset.swChoice,true);armSaverPicker();}}));
 dialog.addEventListener('keydown',e=>{if(!saverEditing||!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();stepSaverFace(e.key==='ArrowLeft'?-1:1);});
 let wheelAt=0;dialog.addEventListener('wheel',e=>{if(!saverEditing||!e.target.closest('.sw-stage,.sw-saver-carousel,.sw-saver-picker-label'))return;if(Math.abs(e.deltaX)+Math.abs(e.deltaY)<8)return;e.preventDefault();const now=performance.now();if(now-wheelAt<300)return;wheelAt=now;stepSaverFace((Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY)>0?1:-1);},{passive:false});
 dialog.querySelector('.sw-time-button').addEventListener('click',announceLiveTime);
 dialog.addEventListener('cancel',e=>{if(powerSaver&&saverEditing){e.preventDefault();closeSaverPicker();return;}if(careMode){e.preventDefault();careBack();return;}if(stage.classList.contains('is-remote-open')){e.preventDefault();setRemote(false)}});
 dialog.addEventListener('close',()=>{if(dialog.open)return;finishPowerSaver();liveStatusVoice='';paintLiveStatus();cancelLiveVoice();chameleonIdleSince=null;chameleonPlayedTrack='';chameleonTrack='';closeCareWatch();setRemote(false,false);clearTimeout(timer);timer=0;if(spoke){window.SEYVEO_PRIVATE_VOICE?.stop?.();spoke=false}window.SEYVEO_SIGNATURE?.wake?.();previousFocus?.focus?.({preventScroll:true})});
}
/* Ambient carousel: actual shared dial SVGs, one live Signature renderer. */
let carouselTimer=0,carouselPosition=0,carouselSettling=false,previewSerial=0;
const signaturePreviewFrames={};
function rememberSignaturePreview(){
 if(!stage||!['live','harmony'].includes(face))return;
 const canvas=stage.querySelector('canvas[data-signature-painted]');
 if(canvas){try{signaturePreviewFrames[face]=canvas.toDataURL('image/png');}catch{}}
}
function signaturePreview(id){
 if(signaturePreviewFrames[id])return signaturePreviewFrames[id];
 const canvas=(id==='harmony'?window.SEYVEO_SIGNATURE?.getClosedCareFrame?.():null)||document.querySelector('#orb canvas[data-signature-painted]');
 if(canvas){try{return canvas.toDataURL('image/png');}catch{}}
 return '';
}
function previewTime(root,now,id,previewShape){
 paintWatchHands(root,now,id,previewShape);
 if(id==='hifi'||id==='pixel'){
  const time=pad(now.getHours())+':'+pad(now.getMinutes());
  root.querySelector('#sw-hours').textContent=time.slice(0,2);root.querySelector('#sw-minutes').textContent=time.slice(3,5);
  root.querySelectorAll('[data-sw-digit]').forEach((g,i)=>g.querySelectorAll('[data-cell]').forEach(cell=>{const [y,x]=cell.dataset.cell.split(',').map(Number);cell.classList.toggle('on',PIXELS[time[i]][y][x]==='1');}));
  root.querySelector('#sw-date').textContent=new Intl.DateTimeFormat('ru-RU',{weekday:'long',day:'numeric',month:'long'}).format(now).toUpperCase();
 }
}
function saverPreview(id,previewShape=shape,showcase=false){
 const root=document.createElement('span'),now=new Date(),digital=['hifi','pixel'].includes(id);
 root.className='sw-stage pw-harmony-flower is-face sw-preview-stage';root.dataset.face=id;root.dataset.shape=previewShape;
 root.classList.toggle('is-live-face',id==='live');root.classList.toggle('is-classic',id==='classic');root.classList.toggle('is-digital',digital);root.classList.toggle('is-music-face',digital);root.classList.toggle('is-chameleon',!showcase&&isChameleon());
 for(const name of ['top','bottom','accent','ink','muted']){const v=stage?.style.getPropertyValue('--sw-chameleon-'+name);if(v)root.style.setProperty('--sw-chameleon-'+name,v);}
 root.innerHTML=gallerySvg();
 const svg=root.querySelector('svg');
 previewTime(root,now,id,previewShape);
 if(id==='harmony'&&showcase){
  // Illustrative progress only. Never display or change personal records.
  paintRings(root,careApi()?.previewCircle?.()||emptyHarmonyRings());
 }else if(id==='harmony'){let readings=[];try{readings=careApi()?.snapshot(now)?.readings||[];}catch{}paintRings(root,readings.length?readings:emptyHarmonyRings());}
 root.querySelector('#sw-time').style.display=digital&&id!=='pixel'?'':'none';
 root.querySelector('#sw-pixel').style.display=id==='pixel'?'':'none';
 root.querySelector('#sw-bars').style.display=id==='hifi'?'':'none';
 root.querySelector('#sw-segments').style.display=id==='pixel'?'':'none';
 if(digital){
  if(id==='hifi')root.querySelectorAll('#sw-bars [data-band]').forEach((r,i)=>{const h=2+Math.round(smooth[i]*44*2)/2;r.setAttribute('height',h);r.setAttribute('y',254-h);});
  if(id==='pixel'){const levels=pixelMatrixLevels(false,performance.now());root.querySelectorAll('#sw-segments [data-band]').forEach((g,i)=>Array.from(g.children).forEach((r,j)=>r.setAttribute('opacity',levels[i][j].toFixed(3))));}
 }
 // Freeze a genuine Signature frame; never mount another canvas/3D scene.
 root.querySelector('.pw-harmony-core')?.remove();
 if(id==='live'||id==='harmony'){
  const href=showcase?'assets/seyveo-watch/signature.webp':signaturePreview(id);
  if(href){const group=document.createElementNS(SVG,'g');group.setAttribute('class','pw-harmony-core');const img=document.createElementNS(SVG,'image');img.setAttribute('x','130');img.setAttribute('y','130');img.setAttribute('width','60');img.setAttribute('height','60');img.setAttribute('href',href);img.setAttributeNS('http://www.w3.org/1999/xlink','xlink:href',href);group.append(img);svg.querySelector('.sw-classic').before(group);}
 }
 if(showcase)return root; // Separate shadow trees already isolate SVG IDs.
 const prefix='swpreview-'+(++previewSerial)+'-',ids=new Map();
 root.querySelectorAll('[id]').forEach(el=>{const id=el.id;ids.set(id,prefix+id);el.dataset.swPart=id;el.id=prefix+id;});
 root.querySelectorAll('*').forEach(el=>{for(const attr of Array.from(el.attributes)){if(!attr.value.includes('url(#'))continue;const value=attr.value.replace(/url\(#([^)]+)\)/g,(m,id)=>ids.has(id)?'url(#'+ids.get(id)+')':m);if(value!==attr.value)el.setAttribute(attr.name,value);}});
 for(const name of ['FaceEdge','FacePearl','FaceJade','ClockPlatinum','ClockTickMetal','ClockJade','ClockSecondJade'])root.style.setProperty('--sw-pwh'+name,'url(#'+prefix+'swg-pwh'+name+')');
 return root;
}
// Timeline in milliseconds. Each two-second sweep has 121 pre-eased 3D poses.
// Both sizes sample the same decoded image and never mount a second 3D scene.
const signatureMotion={columns:11,frames:121,closeAt:1200,sweep:2000,openAt:7100,
 petalsAt:3200,foldAt:6050,stagger:95,bloom:610};
function previewOrb(face,atlasReady){
 const {columns,frames,closeAt,sweep,openAt}=signatureMotion;
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)return ()=>{};
 canvas.className='sw-sample-orb';
 let image,size,frame=0;
 function draw(){
  ctx.clearRect(0,0,size,size);
  ctx.drawImage(image,frame%columns*size,Math.floor(frame/columns)*size,size,size,0,0,size,size);
 }
 atlasReady.then(atlas=>{
  if(!atlas||!face.isConnected)return;
  image=atlas;size=atlas.naturalWidth/columns;
  canvas.width=canvas.height=size;
  draw();
  face.querySelector('.pw-harmony-core')?.remove();face.append(canvas);
 });
 return ms=>{
  const u=Math.max(0,Math.min(1,(ms-closeAt)/sweep,1-(ms-openAt)/sweep));
  const next=Math.round((frames-1)*u);
  if(next===frame)return;
  frame=next;
  if(image)draw();
 };
}
function previewPetals(face,rows){
 const {petalsAt,foldAt,stagger,bloom}=signatureMotion;
 const flower=careText('div','','sw-care-circle');
 drawCareCircle(flower,rows,false,true);
 const petals=flower.querySelectorAll('.sw-care-petal');
 const seams=flower.querySelectorAll('.sw-care-petal-edge');
 const leaves=flower.querySelectorAll('.sw-care-leaf');
 const hands=face.querySelectorAll('#swg-pwHarmonyFace,#swg-pwClockHour,#swg-pwClockMinute');
 // The wedge, progress fill and edge scale together from the actual dial center.
 const parts=Array.from(petals,(petal,i)=>{
  const group=document.createElementNS(SVG,'g');
  const fill=petal.nextElementSibling;
  petal.before(group);
  group.append(petal,fill,seams[i]);
  return {group,leaf:leaves[i],last:-1};
 });
 face.append(flower);
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
 let lastDial=-1;
 return ms=>{
  const dial=1-ease(Math.min((ms-petalsAt+300)/420,(foldAt+bloom+stagger*(parts.length-1)+240-ms)/420));
  if(dial!==lastDial){
   lastDial=dial;
   for(const el of hands)el.style.opacity=dial;
  }
  parts.forEach((part,i)=>{
   const t=Math.min(ms-petalsAt-i*stagger,foldAt+(parts.length-1-i)*stagger+bloom-ms);
   const v=ease(t/bloom);
   if(v===part.last)return;
   part.last=v;
   const scale=.23+.77*v;
   part.group.setAttribute('transform','translate(160 160) scale('+scale+') translate(-160 -160)');
   part.group.style.opacity=Math.min(1,v*2);
   part.leaf.style.opacity=ease((v-.36)/.64);
   part.leaf.style.transform='translate(-50%,-50%) scale('+(.68+.32*v)+')';
  });
 };
}
// Each miniature has its own gallery scope so gradient IDs, palette and
// selectors stay local. No gallery dialog, audio session or WebGL instance.
function showcaseScreen(host,id,shape,palette,atlasReady){
 const square=shape==='square',remote=id==='remote';
 const sheet=document.querySelector('link[rel="stylesheet"][href*="seyveo-watch/watch.css"]');
 const shadow=host.attachShadow({mode:'open'});
 const gallery=document.createElement('div');
 gallery.id='svWatchGallery';
 gallery.dataset.watchTheme=palette==='white'?'light':'dark';
 gallery.dataset.watchResolved=palette;
 gallery.dataset.watchPalette=palette;
 const face=saverPreview(remote?'hifi':id,shape,true);
 const svg=face.querySelector('svg');
 svg.setAttribute('viewBox',square?'12 -17 296 354':'9 9 302 302');
 svg.setAttribute('preserveAspectRatio','none');
 let animate;
 if((id==='hifi'||id==='classic')&&palette!=='gradient'){
  const colors=square?['emerald','sapphire','red']:['white','plum','graphite'];
  animate=ms=>{
   const next=colors[Math.min(2,Math.floor(ms/2600))];
   if(gallery.dataset.watchPalette===next)return;
   gallery.dataset.watchTheme=next==='white'?'light':'dark';
   gallery.dataset.watchResolved=next;
   gallery.dataset.watchPalette=next;
  };
 }
 if(palette==='gradient'){
  face.classList.add('is-chameleon');
  let previous=-1;
  animate=ms=>{
   const index=Math.min(3,Math.floor(ms/1950));
   if(index===previous)return;
   previous=index;
   const values=chameleonValues(...chameleonColors(chameleonFallback[chameleonIdleOrder[index]]));
   ['top','bottom','accent','ink','muted'].forEach((name,i)=>face.style.setProperty('--sw-chameleon-'+name,values[i]));
  };
  animate(0);
 }
 if(id==='live'||id==='harmony'){
  const paintOrb=previewOrb(face,atlasReady);
  const rows=id==='harmony'&&careApi()?.previewCircle?.();
  const paintPetals=rows?.length?previewPetals(face,rows):null;
  animate=ms=>{paintOrb(ms);paintPetals?.(ms)};
  animate(0);
 }
 // The music remote uses its native layout at dial size, scaled as a unit.
 if(remote){
  face.classList.add('is-remote-open');
  face.insertAdjacentHTML('beforeend',remoteMarkup());
  const panel=face.querySelector('.sw-remote');
  panel.hidden=false;
  panel.querySelector('[data-sw-track]').textContent='Signature';
  panel.querySelector('[data-sw-artist]').textContent='SEYVEO';
  panel.querySelector('[data-sw-elapsed]').textContent='1:08';
  panel.querySelector('[data-sw-duration]').textContent='3:24';
  panel.querySelector('[data-sw-action="play"]').innerHTML=remoteIcon('pause');
  const seek=panel.querySelector('[data-sw-range="seek"]');
  seek.value=333;paintRemoteRange(seek);
  paintRemoteRange(panel.querySelector('[data-sw-range="volume"]'));
  panel.querySelectorAll('.sw-remote-spectrum i').forEach((bar,i)=>{
   bar.style.setProperty('--sw-level',String(.25+.75*Math.abs(Math.sin(i*1.72))));
   bar.style.animationDelay=(-i*.13)+'s';
  });
 }
 // Keep only the groups used in this scene.
 face.querySelector(square?'.sw-round-surface':'.sw-square-surface').remove();
 if(id!=='classic')face.querySelector('.sw-classic').remove();
 if(id==='pixel'){
  face.querySelectorAll('#sw-segments [data-band]').forEach((band,i)=>{
   const count=3+Math.round(4*Math.abs(Math.sin(i*.72)*Math.cos(i*.28)));
   Array.from(band.children).forEach((cell,j)=>{
    cell.setAttribute('opacity',j<count?'.88':'.055');
    if(j<count&&j>0)cell.style.animationDelay=(-i*.11-j*.05)+'s';
   });
  });
 }
 if(id!=='pixel'&&id!=='hifi')face.querySelector('.sw-digital').remove();
 else if(id==='hifi')face.querySelectorAll('#sw-pixel,#sw-segments').forEach(el=>el.remove());
 const style=document.createElement('style');
 style.textContent=`
  #svWatchGallery{position:absolute;inset:0;display:block;width:100%;height:100%;max-width:none;max-height:none;padding:0;margin:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:hidden}
  #svWatchGallery .sw-stage{display:block;width:100%;height:100%;margin:0;aspect-ratio:auto}
  #svWatchGallery .sw-stage[data-shape="square"] .sw-remote{inset:0;width:296px;height:354px;transform:scale(var(--pw-scale));transform-origin:top left;box-sizing:border-box;padding:12px 20px;gap:7px;animation:none}
  #svWatchGallery .sw-remote-spectrum{height:20px}
  #svWatchGallery canvas.sw-sample-orb{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:24.24%;height:auto;opacity:1;pointer-events:none}
  #svWatchGallery .is-live-face canvas.sw-sample-orb{width:71.96%}
  #svWatchGallery .sw-care-circle{inset:-14.57% -2.98%;animation:none}
  #svWatchGallery .sw-stage[data-face="harmony"] #swg-pwHarmonyFace{transition:none}
  #svWatchGallery .sw-care-leaf{font-size:calc(14px * var(--pw-scale));gap:0;pointer-events:none}
  #svWatchGallery .sw-care-leaf svg{width:53%;height:auto}
  #svWatchGallery .sw-care-leaf span,#svWatchGallery .sw-care-center{display:none}
  #svWatchGallery .sw-care-leaf small{font-size:1.15em}
  @media(prefers-reduced-motion:reduce){#svWatchGallery .sw-care-circle{transition:none}}
  @media(prefers-reduced-motion:no-preference){
   #svWatchGallery .sw-stage:not(.is-chameleon) stop{transition:stop-color .6s ease}
   :host([data-active]) .sw-remote-spectrum i{animation:swSample .65s ease-in-out infinite alternate}
   :host([data-active]) .pw-face-progress{animation:swFill 1.65s ease-out both}
   :host([data-active]) #sw-segments rect[opacity=".88"]:not(:first-child){animation:swBeat .56s ease-in-out infinite alternate}
   :host(:not([data-running])) :is(.sw-remote-spectrum i,.pw-face-progress,#sw-segments rect){animation-play-state:paused!important}
   #svWatchGallery .sw-stage.is-chameleon :is(.sw-chameleon-top,.sw-chameleon-bottom){transition:stop-color 1.95s cubic-bezier(.36,0,.64,1)}
   #svWatchGallery .sw-stage:not(.is-chameleon) :is(.sw-time,.sw-date,.sw-brand,.sw-classic-number,.sw-motto){transition:fill .6s ease}
   @keyframes swFill{from{stroke-dasharray:0 1100}}
   @keyframes swBeat{to{opacity:.08}}
   @keyframes swSample{to{transform:scaleY(.18)}}
  }`;
 gallery.append(face);
 const link=sheet.cloneNode(false);
 const ready=new Promise((resolve,reject)=>{
  link.onload=()=>resolve({animate,refresh(){if(!remote)previewTime(face,new Date(),id,shape)}});
  link.onerror=reject;
 });
 shadow.append(link,style,gallery);
 return ready;
}
// My World owns this preview. The gallery and Settings share a single selection.
function watchShow(container){
 const text=(tag,value,cls)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  el.textContent=value;
  return el;
 };
 const scenes=[
  ['hifi','classic','Фирменные циферблаты','Digital Hi-Fi и Classic. Цифровое время или привычные стрелки.',7800],
  ['live','harmony','Живая Сэйви и Забота','Спросите время у Сэйви. Кольца покажут ваш прогресс за день.',9800],
  ['remote','pixel','Музыка на запястье','Меняйте треки и громкость. Эквалайзер движется в ритме музыки.',5400],
  ['hifi','classic','Хамелеон','Режим Gradient плавно меняет оттенки и подбирает цвета под обложку трека.',8000]
 ];
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const stage=text('div','','pw-watch-stage'),cases=new Image(1536,1024);
 cases.alt='Прямоугольные и круглые часы SEYVEO';
 cases.src='assets/seyveo-watch/cases.webp';
 stage.append(cases);
 const caption=text('div','','pw-watch-caption'),title=text('h3',''),description=text('p','');
 caption.append(title,description);
 const nav=text('div','','pw-watch-nav'),toggle=text('button','','pw-watch-toggle');
 nav.setAttribute('role','group');nav.setAttribute('aria-label','Показ возможностей часов');
 toggle.type='button';
 let current=0,paused=motion.matches,timer,raf,closed=false,covered=false;
 let elapsed=0,started=null;
 const choose=i=>{current=i;elapsed=0;started=null;update()};
 const atlas=new Image();
 atlas.src='assets/seyveo-watch/signature-poses.webp?v=121';
 // Retain the single Signature image as a fallback on decode failure.
 const atlasReady=atlas.decode().then(()=>atlas,()=>null);
 const loading=[cases.decode()];
 const slides=scenes.map(([left,right,label],i)=>{
  const slide=text('div','','pw-watch-slide');
  slide.setAttribute('aria-hidden','true');slide.setAttribute('inert','');
  stage.append(slide);
  const clocks=[];
  for(const [id,shape,palette] of [[left,'square','emerald'],[right,'round',i===2?'graphite':'white']]){
   const screen=text('div','','pw-watch-'+shape);
   slide.append(screen);
   loading.push(showcaseScreen(screen,id,shape,i===3?'gradient':palette,atlasReady).then(clock=>clocks.push(clock)));
  }
  const dot=text('button','','pw-watch-dot');
  dot.type='button';dot.setAttribute('aria-label',label);
  dot.onclick=()=>choose(i);
  nav.append(dot);
  return {slide,dot,clocks};
 });
 function play(){
  const ms=elapsed+(started===null?0:performance.now()-started);
  const remaining=scenes[current][4]-ms;
  if(remaining<=0){choose((current+1)%scenes.length);return}
  const petals=current===1&&ms>=signatureMotion.petalsAt&&ms<signatureMotion.foldAt+700;
  const colors=current===0&&ms>=2600;
  const label=petals?'Инь-ян и лепестки':colors?'Цвет циферблата':scenes[current][2];
  if(title.textContent!==label){
   title.textContent=label;
   description.textContent=petals?'Сэйви принимает форму инь-ян. Каждый лепесток показывает одну цель.':
    colors?'В галерее можно выбрать свой оттенок для каждого образа.':scenes[current][3];
  }
  for(const clock of slides[current].clocks)clock.animate?.(ms);
  if(started!==null){
   // Sleep through still holds. Synchronize actual motion to the display.
   let delay=current===0?2600-ms%2600:current===3?1950-ms%1950:remaining;
   if(current===1){
    const {closeAt,petalsAt,foldAt,bloom,stagger,openAt,sweep}=signatureMotion;
    if(ms<closeAt)delay=closeAt-ms;
    else if(ms>=petalsAt+bloom+5*stagger&&ms<foldAt)delay=foldAt-ms;
    else if(ms<openAt+sweep){raf=requestAnimationFrame(play);return}
   }
   timer=setTimeout(play,Math.max(1,Math.min(remaining,delay)));
  }
 }
 function update(){
  clearTimeout(timer);cancelAnimationFrame(raf);
  if(closed)return;
  if(started!==null)elapsed+=performance.now()-started;
  const running=!paused&&!covered&&!document.hidden;
  slides.forEach(({slide,dot},i)=>{
   slide.classList.toggle('is-current',i===current);
   dot.setAttribute('aria-current',String(i===current));
   for(const screen of slide.children){
    screen.toggleAttribute('data-active',i===current);
    screen.toggleAttribute('data-running',running&&i===current);
   }
  });
  for(const clock of slides[current].clocks)clock.refresh();
  started=running?performance.now():null;
  toggle.setAttribute('aria-label',paused?'Продолжить показ':'Приостановить показ');
  toggle.innerHTML='<svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(paused?'M5 3 17 10 5 17Z':'M5 4H8V16H5ZM12 4H15V16H12Z')+'"/></svg>';
  play();
 }
 function reduce(){paused=motion.matches;update()}
 toggle.onclick=()=>{paused=!paused;update()};
 nav.append(toggle);
 const observer=new ResizeObserver(([entry])=>{
  stage.style.setProperty('--pw-scale',String(entry.contentRect.width*414/1536/296));
 });
 title.textContent=scenes[0][2];description.textContent=scenes[0][3];
 container.hidden=false;
 container.style.visibility="hidden";
 container.replaceChildren(stage,caption,nav);
 Promise.all(loading).then(()=>{
  if(closed)return;
  container.style.visibility="";
  observer.observe(stage);
  document.addEventListener('visibilitychange',update);
  motion.addEventListener('change',reduce);
  update();
 }).catch(()=>{if(!closed)container.hidden=true});
 return {
  cover(value){covered=value;update()},
  destroy(){
   closed=true;clearTimeout(timer);cancelAnimationFrame(raf);observer.disconnect();
   document.removeEventListener('visibilitychange',update);
   motion.removeEventListener('change',reduce);
   container.replaceChildren();
  }
 };
}

const watchHub=document.getElementById('svWatchHub');
const watchEntry=document.getElementById('svLifeWatch');
if(watchHub&&watchEntry){
 const show=watchHub.querySelector('.pw-watch-show');
 const details=watchHub.querySelector('details');
 details.addEventListener('toggle',()=>{
  if(details.open&&watchHub.open)details.scrollIntoView({block:'nearest'});
 });
 let presentation;
 watchEntry.addEventListener('click',()=>{
  if(watchHub.open)return;
  presentation?.destroy();
  watchHub.showModal();
  watchHub.querySelector('.sw-hub-body').scrollTop=0;
  presentation=watchShow(show);
 });
 watchHub.querySelector('.sw-hub-back').addEventListener('click',()=>watchHub.close());
 watchHub.querySelector('.sw-hub-gallery').addEventListener('click',()=>{
  if(!open())return;
  presentation?.cover(true);
  dialog.addEventListener('close',()=>presentation?.cover(false),{once:true});
 });
 watchHub.addEventListener('close',()=>{
  if(watchHub.open)return;
  presentation?.destroy();presentation=null;
  details.open=false;
  if(!watchEntry.closest('[hidden]'))watchEntry.focus({preventScroll:true});
 });
 window.addEventListener('hashchange',()=>{
  if(!watchHub.open)return;
  if(dialog?.open&&!powerSaver)dialog.close();
  watchHub.close();
 });
}
function syncSaverCarousel(){
 if(!dialog||!saverEditing)return;
 const i=FACES.findIndex(f=>f.id===face),n=FACES.length;
 for(const [side,offset] of [['prev',-1],['next',1]]){
  const item=FACES[(i+offset+n)%n],b=dialog.querySelector('[data-sw-preview="'+side+'"]');
  if(!b)continue;b.dataset.swChoice=item.id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',(offset<0?'Предыдущий: ':'Следующий: ')+item.name);b.replaceChildren(saverPreview(item.id));
 }
 const title=dialog.querySelector('.sw-saver-picker-name'),dots=dialog.querySelector('.sw-saver-picker-dots');
 const hint=dialog.querySelector('.sw-saver-picker-label small');if(hint)hint.textContent=face==='harmony'&&dialog.dataset.careState==='empty'?'Настрой цели в «Заботе» · листай часы':face==='harmony'&&dialog.dataset.careState==='unavailable'?'Данные «Заботы» недоступны · листай часы':'Листай влево или вправо';
 if(title)title.textContent=FACES[i].name;
 if(dots)dots.innerHTML=FACES.map((f,j)=>'<i'+(i===j?' class="is-current"':'')+'></i>').join('');
}
function carouselDistance(){return Math.max(70,stage.offsetWidth*.88);}
function positionSaverCarousel(position,animate=false){
 if(!saverEditing||!stage)return;
 carouselPosition=position;
 dialog.classList.toggle('is-carousel-settling',animate);
 const d=carouselDistance();
 for(const [node,base] of [[stage,0],[dialog.querySelector('[data-sw-preview="prev"]'),-1],[dialog.querySelector('[data-sw-preview="next"]'),1]]){
  const x=base+position,closeness=1-Math.min(1,Math.abs(x)),scale=.72+.28*closeness;
  node.style.setProperty('--sw-carousel-x',(x*d)+'px');node.style.setProperty('--sw-carousel-scale',String(scale));node.style.setProperty('--sw-carousel-opacity',String(.48+.52*closeness));
 }
}
function resetSaverCarousel(){
 clearTimeout(carouselTimer);carouselTimer=0;carouselSettling=false;carouselPosition=0;dialog?.classList.remove('is-carousel-settling');
 for(const node of [stage,...(dialog?.querySelectorAll('[data-sw-preview]')||[])])if(node)for(const prop of ['--sw-carousel-x','--sw-carousel-scale','--sw-carousel-opacity'])node.style.removeProperty(prop);
}
function settleSaverCarousel(direction=0){
 if(!saverEditing||carouselSettling)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 carouselSettling=true;clearTimeout(saverIdle);
 const done=()=>{if(!saverEditing)return;rememberSignaturePreview();resetSaverCarousel();if(direction){const i=FACES.findIndex(f=>f.id===face);selectFace(FACES[(i+direction+FACES.length)%FACES.length].id,true);}positionSaverCarousel(0);armSaverPicker();};
 if(reduced){done();return;}
 // Commit the starting frame before snapping. Incoming preview grows into center.
 stage.getBoundingClientRect();positionSaverCarousel(-direction,true);
 carouselTimer=setTimeout(done,360);
}
function stepSaverFace(direction){
 if(saverEditing){settleSaverCarousel(direction);return;}
 const i=FACES.findIndex(f=>f.id===face);selectFace(FACES[(i+direction+FACES.length)%FACES.length].id,true);
}
function armSaverPicker(){clearTimeout(saverIdle);if(powerSaver&&saverEditing&&!saverGesture&&!carouselSettling)saverIdle=setTimeout(closeSaverPicker,15000);}
function closeSaverPicker(){clearTimeout(saverIdle);resetSaverCarousel();saverEditing=false;dialog?.classList.remove('is-saver-editing');syncCareTrigger();if(powerSaver){layoutNativeWatchCore();window.SEYVEO_SIGNATURE?.wake?.();}}
function openSaverPicker(){
 if(!powerSaver||!dialog?.open)return;
 setRemote(false,false);closeCareWatch();saverEditing=true;dialog.classList.add('is-saver-editing');syncCareTrigger();rememberSignaturePreview();syncSaverCarousel();positionSaverCarousel(0);layoutNativeWatchCore();window.SEYVEO_SIGNATURE?.wake?.();armSaverPicker();
}
/* One native Harmony control in both gallery and saver. Saver only changes action permissions. */
function syncCareTrigger(){
 const trigger=stage?.querySelector('.sw-care-trigger');if(!trigger)return;
 trigger.hidden=face!=='harmony'||!!careMode||powerSaver;
 trigger.setAttribute('aria-label',powerSaver?'Показать показатели Заботы':'Открыть круг Заботы. Удержание — быстрые действия');
}
function bindSaverGestures(){
 // iOS uses native TouchEvents here. Mouse/pen use PointerEvents; never process both.
 const interactive=t=>t?.closest?.('.sw-time-button,.sw-care-trigger,.sw-remote-open,.sw-remote,.sw-care-overlay,.sw-saver-review,.sw-saver-restart');
 const controls=t=>t?.closest?.('[data-sw-palette],[data-sw-shape],[data-sw-choice]');
 const inside=t=>!!t?.closest?.('#svWatchGallery');
 // In Ambient Safari can hit the transformed stage instead of its transparent
 // time button. Resolve the visible Live sphere geometrically for genuine taps.
 function liveHit(x,y,target){
  if(saverEditing||face!=='live'||!stage?.contains(target)||target.closest?.('.sw-remote,.sw-care-overlay'))return false;
  if(target.closest?.('.sw-time-button'))return true;
  for(const node of [stage.querySelector('.sw-time-button'),stage.querySelector('.sw-native-signature')]){
   if(!node)continue;const r=node.getBoundingClientRect();if(!r.width||!r.height)continue;
   if(Math.hypot((x-r.left-r.width/2)/(r.width/2),(y-r.top-r.height/2)/(r.height/2))<=1)return true;
  }return false;
 }
 function begin(id,x,y,target){
  if(!powerSaver||!dialog.open||!inside(target)||carouselSettling)return;
  const control=controls(target);
  const harmonyDial=!saverEditing&&face==='harmony'&&stage?.contains(target);
  const liveDial=liveHit(x,y,target)&&(id.startsWith('t')||!target.closest?.('.sw-time-button'));
  if(!saverEditing&&!control&&!harmonyDial&&!liveDial&&(interactive(target)||stage?.classList.contains('is-remote-open')||careMode))return;
  clearTimeout(saverIdle);clearTimeout(saverHold);
  saverGesture={id,x,y,target,control,harmonyDial,liveDial,carousel:saverEditing&&(!control||!!control.dataset.swPreview)&&!!target.closest('.sw-stage,.sw-saver-carousel'),at:performance.now(),held:false};
  if(!saverEditing&&!control&&!liveDial)saverHold=setTimeout(()=>{if(saverGesture?.id===id){saverGesture.held=true;openSaverPicker();}},550);
 }
 function move(id,x,y){const g=saverGesture;if(g?.id!==id)return;const dx=x-g.x,dy=y-g.y;if(Math.hypot(dx,dy)>12)clearTimeout(saverHold);if(g.carousel&&Math.abs(dx)>Math.abs(dy)*1.1){positionSaverCarousel(Math.max(-1,Math.min(1,dx/carouselDistance())));}}
 function finish(id,x,y,cancel=false){
  if(saverGesture?.id!==id)return false;
  const g=saverGesture;saverGesture=null;clearTimeout(saverHold);
  const dx=x-g.x,dy=y-g.y,distance=Math.hypot(dx,dy);
  if(cancel){if(g.carousel)settleSaverCarousel();else armSaverPicker();return false;}
  if(g.liveDial){
   // Run in the original trusted touchend, before generic wake and synthesized click.
   if(distance<=14&&performance.now()-g.at<500&&!livePress?.started&&Date.now()>=liveSuppress){
    clearTimeout(liveHold);liveHold=0;livePress=null;
    announceLiveTime();saverSuppress=performance.now()+700;return true;
   }
   // Long press belongs to Live voice, not the saver picker or wake handler.
   return false;
  }
  if(g.held){saverSuppress=performance.now()+450;armSaverPicker();return true;}
  if(g.carousel&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.1){const commit=Math.abs(dx)>carouselDistance()*.23||(Math.abs(dx)>24&&performance.now()-g.at<260);settleSaverCarousel(commit?(dx<0?1:-1):0);saverSuppress=performance.now()+500;return true;}
  if(g.carousel&&Math.abs(carouselPosition)>.01){settleSaverCarousel();saverSuppress=performance.now()+500;return true;}
  if((!g.control||g.control.dataset.swPreview)&&Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.3){
   stepSaverFace(dx<0?1:-1);saverSuppress=performance.now()+450;return true;
  }
  if(distance<=14){
   if(g.control&&saverEditing){
    if(g.control.dataset.swPreview)stepSaverFace(g.control.dataset.swPreview==='prev'?-1:1);
    else if(g.control.dataset.swPalette)setPalette(g.control.dataset.swPalette);
    else if(g.control.dataset.swShape)setShape(g.control.dataset.swShape);
    else if(g.control.dataset.swChoice)selectFace(g.control.dataset.swChoice,true);
    saverSuppress=performance.now()+450;armSaverPicker();return true;
   }
   if(saverEditing){if(g.target.closest('.sw-saver-return,.sw-stage'))closeSaverPicker();else armSaverPicker();saverSuppress=performance.now()+450;return true;}
   if(g.harmonyDial){if(careMode==='circle')closeCareWatch();else openCareWatch('circle');saverSuppress=performance.now()+700;return true;}
   closePowerSaver();return true;
  }
  armSaverPicker();return false;
 }
 // Capture on window so the old gesture handlers and Safari's click synthesis
 // cannot swallow the saver wake/picker gesture. Interactive watch controls
 // are deliberately left to their original touch/voice/Care handlers.
 window.addEventListener('touchstart',e=>{
  if(!powerSaver||e.touches.length!==1)return;
  const t=e.changedTouches?.[0];if(!t)return;begin('t'+t.identifier,t.clientX,t.clientY,e.target);
 },{capture:true,passive:true});
 window.addEventListener('touchmove',e=>{if(!powerSaver)return;for(const t of Array.from(e.changedTouches||[])){move('t'+t.identifier,t.clientX,t.clientY);}},{capture:true,passive:true});
 for(const type of ['touchend','touchcancel'])window.addEventListener(type,e=>{
  if(!powerSaver)return;for(const t of Array.from(e.changedTouches||[])){if(finish('t'+t.identifier,t.clientX,t.clientY,type==='touchcancel')){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();break;}}
 },{capture:true,passive:false});
 window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.button!==0||e.isPrimary===false)return;begin('p'+e.pointerId,e.clientX,e.clientY,e.target);},{capture:true,passive:true});
 window.addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){move('p'+e.pointerId,e.clientX,e.clientY);}},{capture:true,passive:true});
 for(const type of ['pointerup','pointercancel'])window.addEventListener(type,e=>{
  if(e.pointerType==='touch'||!powerSaver)return;if(finish('p'+e.pointerId,e.clientX,e.clientY,type==='pointercancel')){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}
 },{capture:true,passive:false});
 dialog.addEventListener('click',e=>{
  if(!powerSaver)return;
  if(carouselSettling||performance.now()<saverSuppress||saverEditing&&e.target.closest('.sw-stage')&&!e.target.closest('[data-sw-preview]')){e.preventDefault();e.stopImmediatePropagation();return;}

 },true);
 dialog.addEventListener('contextmenu',e=>{if(powerSaver)e.preventDefault();});
}
function paintSaverCaption(){
 if(!powerSaver||!dialog?.open)return;
 const caption=dialog.querySelector('.sw-saver-track'),line=dialog.querySelector('.sw-saver-presence'),restart=caption.querySelector('.sw-saver-restart'),review=dialog.querySelector('.sw-saver-review');
 const state=window.SEYVEO_MUSIC?.state?.(),playing=saverAudioPlaying()||!!state?.playing,finished=!playing&&state?.queueFinished===true;
 const spectrumState=playing?'true':'false';if(dialog.dataset.saverMusicPlaying!==spectrumState)dialog.dataset.saverMusicPlaying=spectrumState;
 const title=finished?'Музыка закончилась':playing?document.getElementById('sayviMusicTrack')?.textContent?.trim()||'Музыка':'';
 const artist=finished?'Сэйви · включить музыку снова?':title?document.getElementById('sayviMusicArtist')?.textContent?.trim()||'':'';
 const key=title+'|'+artist;
 if(key!==lastSaverTrack){lastSaverTrack=key;setSaverText(caption.querySelector('strong'),title);setSaverText(caption.querySelector('small'),artist);}
 caption.hidden=!title;restart.hidden=!finished;
 line.hidden=false;setSaverText(line,face==='live'?(stage.querySelector('.sw-live-presence-letters')?.textContent?.trim()||(navigator.onLine===false?'Сэйви · нет связи':'Сэйви на связи')):(navigator.onLine===false?'Сэйви · нет связи':'Сэйви на связи'));
 let total=0,demo=0;try{total=Math.max(0,Math.floor(Number(window.SEYVEO_REVIEW_CARDS?.count?.())||0));demo=Math.min(total,Math.max(0,Math.floor(Number(window.SEYVEO_LIVING_MOMENT?.reviewCount?.())||0)))}catch{}
 const now=Date.now(),reminder=document.querySelector('.seyveo-reminder');
 let discreet=window.SEYVEO_DISCREET_MODE===true;try{discreet=discreet||localStorage.getItem('seyveo-discreet-mode-v1')==='on'}catch{}
 if(total&&saverReviewTotal!==null&&total>saverReviewTotal){const item=saverRecommendation;saverReviewMessage=demo===total?'Новое учебное уведомление':'Новое уведомление Сэйви';if(item&&now-item.at<15000&&!discreet&&item.isDemo===(demo===total))saverReviewMessage=(item.isDemo?'Учебное · ':'')+item.title;saverReviewUntil=now+8000;}
 if(!total||total<(saverReviewTotal??0))saverReviewUntil=0;saverReviewTotal=total;
 const k=total%10,h=total%100,noun=h>=11&&h<=14?'уведомлений':k===1?'уведомление':k>=2&&k<=4?'уведомления':'уведомлений';
 const label=reminder?'Напоминание Сэйви':total?total+' '+noun+(demo===total?' · учебные':demo?' · '+demo+' учебн.':''):'';
 const detail=reminder&&!discreet?reminder.querySelector('.seyveo-reminder-title')?.textContent?.trim()||'':!discreet&&now<saverReviewUntil?saverReviewMessage:'';
 review.hidden=!label;setSaverText(review.querySelector('strong'),label);setSaverText(review.querySelector('small'),detail);review.querySelector('small').hidden=!detail;
}
function scheduleWatchTick(){
 clearTimeout(timer);
 if(!dialog?.open||document.hidden){timer=0;return;}
 const playing=saverAudioPlaying();
 const interactive=stage.classList.contains('is-remote-open')||!!careMode;
 const delay=!powerSaver?100:playing&&hasSpectrum()&&!queueOpen()?67:interactive?250:Math.max(40,1000-Date.now()%1000+12);
 timer=setTimeout(()=>{timer=0;try{tick();}finally{scheduleWatchTick();}},delay);
}
function open(){
 if(!dialog)createGallery();if(dialog.open)return false;
 previousFocus=document.activeElement;dialog.showModal();migrateLegacyFace();setPalette(getPalette());face=getChoice();setShape(getShape());
 scheduleWatchTick();dialog.querySelector(powerSaver?'.sw-saver-return':'.sw-close').focus({preventScroll:true});return true;
}
function openPowerSaver(){
 if(!dialog)createGallery();if(dialog.open||document.hidden)return false;
 powerSaver=true;lastSaverPlaying=null;lastSaverSpectrum=0;lastSaverTrack='';saverMetaAt=0;saverReviewTotal=null;saverReviewUntil=0;lastRemotePaintSecond=-1;
 dialog.classList.add('is-power-saver','is-saver-opening');dialog.style.removeProperty('--sw-saver-chameleon');dialog.querySelector('.sw-saver-return').hidden=false;
 document.documentElement.classList.add('sv-listening-ambient');
 try{if(!open())throw Error('Watch already open');}
 catch(error){powerSaver=false;dialog.classList.remove('is-power-saver','is-saver-opening');document.documentElement.classList.remove('sv-listening-ambient');return false;}
 // Paint once with transitions disabled; normal gradient changes can then
 // follow music and ambient time with their original durations.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(powerSaver&&dialog?.open)dialog.classList.remove('is-saver-opening');}));
 dialog.querySelector('.sw-saver-return').focus({preventScroll:true});
 document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active:true}}));
 return true;
}
function closePowerSaver(){if(powerSaver&&dialog?.open){dialog.close();finishPowerSaver();}}
function finishPowerSaver(){
 if(!powerSaver)return;
 clearTimeout(saverHold);clearTimeout(saverIdle);saverGesture=null;closeSaverPicker();saverSuppress=0;
 powerSaver=false;syncCareTrigger();dialog.classList.remove('is-power-saver','is-saver-opening');dialog.querySelector('.sw-saver-return').hidden=true;dialog.querySelector('.sw-saver-track').hidden=true;dialog.querySelector('.sw-saver-presence').hidden=true;dialog.querySelector('.sw-saver-review').hidden=true;document.documentElement.classList.remove('sv-listening-ambient');
 document.dispatchEvent(new CustomEvent('seyveo:ambient-state',{detail:{active:false}}));
}
document.addEventListener('click',e=>{if(e.target.closest('#svSmartWatchGallery'))open()});
for(const event of ['seyveo:care-watch-ready','seyveo:wellness-changed'])window.addEventListener(event,()=>refreshHarmonyData());
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(timer);timer=0;return;}if(dialog?.open){if(dialog.dataset.watchPalette==='auto')setPalette('auto');lastSecond=-1;lastData=-1;tick();scheduleWatchTick();}});
new MutationObserver(()=>{if(dialog?.open&&dialog.dataset.watchPalette==='auto')setPalette('auto')}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-palette']});

window.SEYVEO_WATCH=Object.freeze({analogDefs,analogMarkup,paintRings,paintAnalog,faces:FACES,preview:(id,form)=>saverPreview(id,form),open,openPowerSaver,closePowerSaver,powerSaverActive:()=>powerSaver&&!!dialog?.open,powerSaverEditing:()=>saverEditing,diagnostics:()=>({face,shape,powerSaver,saverEditing,careMode,careApi:!!careApi(),careReadingCount,careLastError,watchVersion:'63',renderedRings:stage?part(stage,'pwHarmonyFace')?.children.length||0:0,selectedFace:getChoice(),careState:dialog?.dataset.careState||null,stageRect:stage?{x:stage.getBoundingClientRect().x,y:stage.getBoundingClientRect().y,width:stage.getBoundingClientRect().width,height:stage.getBoundingClientRect().height}:null}),powerSaverInteractive:()=>saverEditing||!!careMode||!!stage?.classList.contains('is-remote-open')||!!livePress||!!liveVoice||liveTimePending||liveReplyActive||liveStatusVoice==='playing'});
})();
