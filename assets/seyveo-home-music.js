/* Shared Now Playing surface. The audio session stays in the music engine. */
(()=>{
'use strict';
function init(){
 const $=id=>document.getElementById(id);
 const root=document.documentElement,home=$('homePage'),stage=home?.querySelector('#stage'),audio=$('sayviMusicAudio');
 if(!home||!stage||!audio||$('svHomeInlineMusic'))return;
 const note='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l11-2v13"/><ellipse cx="6" cy="18" rx="3" ry="2.2"/><ellipse cx="17" cy="16" rx="3" ry="2.2"/></svg>';
 const prev='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5v14M19 5 8 12l11 7z"/></svg>';
 const next='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 5v14M5 5l11 7-11 7z"/></svg>';
 const play='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5 18 12 8 18.5z"/></svg>';
 const pause='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14"/></svg>';
 const shuffleIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h2.5c5.5 0 7.5 12 13 12H21m-4-4 4 4-4 4M3 18h2.5c5.5 0 7.5-12 13-12H21m-4-4 4 4-4 4"/></svg>';
 const repeatIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10V8a3 3 0 0 1 3-3h13m-4-4 4 4-4 4M20 14v2a3 3 0 0 1-3 3H4m4-4-4 4 4 4"/><path class="sv-repeat-one" d="m10.5 10 1.5-1.5v7"/></svg>';
 const panel=document.createElement('section');panel.id='svHomeInlineMusic';panel.hidden=true;panel.setAttribute('aria-label','Музыка на главной');
 panel.innerHTML='<div class="sv-home-music-heading"><button type="button" class="sv-home-music-meta" aria-label="Открыть музыкальный плеер"><strong></strong><small></small></button></div><div class="sv-home-music-timeline"><input type="range" min="0" max="1000" step="1" value="0" aria-label="Положение воспроизведения"><div class="sv-home-music-times"><span>0:00</span><span>0:00</span></div></div><div class="sv-home-music-controls" role="group" aria-label="Воспроизведение"><button type="button" class="sv-home-music-mode" data-home-music="shuffle" aria-label="Включить перемешивание" aria-pressed="false" disabled>'+shuffleIcon+'</button><button type="button" data-home-music="previous" aria-label="Предыдущий трек">'+prev+'</button><button type="button" data-home-music="play" aria-label="Пауза">'+pause+'</button><button type="button" data-home-music="next" aria-label="Следующий трек">'+next+'</button><button type="button" class="sv-home-music-mode" data-home-music="repeat" data-repeat="off" aria-label="Повтор выключен. Изменить режим" aria-pressed="false" disabled>'+repeatIcon+'</button></div>';
 const back=document.createElement('button');back.type='button';back.id='svHomeMusicReturn';back.hidden=true;back.setAttribute('aria-label','Открыть музыкальный плеер');back.innerHTML=note;
 stage.append(panel,back);
 const title=panel.querySelector('strong'),artist=panel.querySelector('small'),seek=panel.querySelector('input'),times=panel.querySelector('.sv-home-music-times');
 let frame=0,weather=null,observer=null;

 // Signature radial music: never set Care mode or change the shared 3D pose.
 const cluster=$('orbCluster'),orbNode=$('orb');
 let radial=null,radialTimer=0,radialOpening=0,radialClosing=false,radialDismissed=false,radialRequested=false;
 let centerHit=null;
 const radialCSS=document.createElement('style');
 radialCSS.textContent=
 'html.sv-home-music-wheel body #homePage :is(.message,#svHomeLivingLine,#svHomeInlineMusic,#svHomeMusicReturn){opacity:0!important;visibility:hidden!important;pointer-events:none!important}'+
 '#orbCluster[data-home-music-wheel]{overflow:visible!important}#orbCluster[data-home-music-wheel] #orb{z-index:2!important}'+
 '#svHomeMusicWheel{position:absolute;z-index:0;pointer-events:none;color:#216d68}#svHomeMusicWheel .sv-mw-art{position:absolute;inset:0;width:100%;height:100%;overflow:visible}'+
 '#svHomeMusicWheel .sv-mw-sector{transform-origin:160px 160px;transform:rotate(var(--fan)) scale(.25);opacity:0;transition:transform .65s cubic-bezier(.2,.8,.2,1),opacity .4s;transition-delay:var(--delay)}#svHomeMusicWheel.is-open .sv-mw-sector{transform:rotate(0) scale(1);opacity:1}#svHomeMusicWheel.is-folding .sv-mw-sector{transition-delay:var(--reverse)}'+
 '#svHomeMusicWheel button{pointer-events:none;opacity:0;transition:opacity .25s ease;background:none!important;border:0!important;box-shadow:none!important;padding:0!important;color:#216d68;cursor:pointer}#svHomeMusicWheel.is-open button{opacity:1;pointer-events:auto}#svHomeMusicWheel button:disabled{opacity:.28;pointer-events:none}'+
 '#svHomeMusicWheel .sv-mw-control{position:absolute;display:grid;place-items:center;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;z-index:3}#svHomeMusicWheel .sv-mw-control svg{width:26px;height:26px;stroke:currentColor;fill:none;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round}#svHomeMusicWheel .sv-mw-control[aria-pressed=true] svg{fill:#216d68}'+
 '#svHomeMusicWheel .sv-mw-meta{position:absolute;bottom:calc(100% + 6px);left:0;right:0;display:grid;gap:3px;text-align:center;min-height:44px;align-content:center}#svHomeMusicWheel .sv-mw-meta strong,#svHomeMusicWheel .sv-mw-meta small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#svHomeMusicWheel .sv-mw-meta strong{font-size:clamp(14px,3.8vw,19px);font-weight:500;color:#30363a}html[data-theme=dark] #svHomeMusicWheel .sv-mw-meta strong{color:#e5e7eb}#svHomeMusicWheel .sv-mw-meta small{font-size:12px;color:#59716b}'+
 '#svHomeMusicWheel .sv-mw-bottom{position:absolute;top:calc(100% + 4px);left:12%;right:12%;display:grid;gap:4px;opacity:0;transition:opacity .25s;pointer-events:none}#svHomeMusicWheel.is-open .sv-mw-bottom{opacity:1;pointer-events:auto}#svHomeMusicWheel .sv-mw-bottom input{width:100%;height:20px;accent-color:#216d68;margin:0;touch-action:pan-x}#svHomeMusicWheel .sv-mw-row{display:flex;align-items:center;gap:6px;font-size:10px;font-variant-numeric:tabular-nums}#svHomeMusicWheel .sv-mw-row input{min-width:0;flex:1}#svHomeMusicWheel .sv-mw-row svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.4}'+
 '@media(prefers-reduced-motion:reduce){#svHomeMusicWheel *{transition:none!important}}';
 radialCSS.textContent+="\nhtml:root[data-theme][data-theme].sv-home-music-wheel body #homePage #stage > .message,\nhtml:root[data-theme][data-theme].sv-home-music-wheel body #homePage #stage > #svHomeLivingLine,\nhtml:root[data-theme][data-theme].sv-home-music-wheel body #homePage #stage > .message :is(#headline,#subline){opacity:0!important;visibility:hidden!important;pointer-events:none!important;animation:none!important;transition:none!important}\n#svHomeMusicWheel .sv-mw-bottom{top:calc(100% + 5px);gap:2px;left:15%;right:15%}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]{appearance:none;-webkit-appearance:none;background:transparent!important;box-shadow:none!important;border:0!important;border-radius:0!important;padding:0!important;height:24px;touch-action:pan-x;cursor:pointer}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]::-webkit-slider-runnable-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(231,239,237,.32) 0%,rgba(137,174,169,.18) 16%,transparent 40%,transparent 66%,rgba(8,28,26,.24) 100%),linear-gradient(90deg,#103a37 0%,#195a56 20%,#216d68 52%,#387e77 77%,#195a56 100%),linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;background-size:var(--sv-mw-progress,0%) 100%,var(--sv-mw-progress,0%) 100%,100% 100%!important;background-position:left center!important;background-repeat:no-repeat!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]::-webkit-slider-thumb{-webkit-appearance:none!important;appearance:none!important;width:18px!important;height:18px!important;margin-top:-6px!important;border:1px solid #969da5!important;border-radius:50%!important;background:url('assets/seyveo-chrome-slider-thumb.webp') center/100% 100% no-repeat!important;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 2px 3px rgba(20,37,49,.46),0 3px 5px rgba(32,43,53,.20)!important;box-sizing:border-box!important}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]::-moz-range-track{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,#979ca3 0%,#aeb4bb 20%,#c0c5cc 50%,#d2d7dd 78%,#f1f3f5 100%)!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.29),inset 0 -1px 1px rgba(255,255,255,.76),0 0 1px rgba(25,90,86,.42),0 2px 4px rgba(40,52,62,.10)!important}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]::-moz-range-progress{height:6px!important;box-sizing:border-box!important;border:0!important;border-radius:999px!important;background:linear-gradient(180deg,rgba(231,239,237,.32) 0%,rgba(137,174,169,.18) 16%,transparent 40%,transparent 66%,rgba(8,28,26,.24) 100%),linear-gradient(90deg,#103a37 0%,#195a56 20%,#216d68 52%,#387e77 77%,#195a56 100%)!important;box-shadow:inset 0 1px 2px rgba(19,71,67,.35),0 1px 2px rgba(40,52,62,.12)!important}\n#svHomeMusicWheel .sv-mw-bottom input[type=range]::-moz-range-thumb{width:18px!important;height:18px!important;border:1px solid #969da5!important;border-radius:50%!important;background:url('assets/seyveo-chrome-slider-thumb.webp') center/100% 100% no-repeat!important;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 2px 3px rgba(20,37,49,.46),0 3px 5px rgba(32,43,53,.20)!important;box-sizing:border-box!important}\n#svHomeMusicWheel .sv-mw-bottom input:disabled{opacity:.4;cursor:default}\n#svHomeMusicWheel .sv-mw-row{gap:9px;color:#59716b}\n#svHomeMusicWheel .sv-mw-control svg{width:25px;height:25px}\n";
 radialCSS.textContent+="\n/* Paint the fan behind the live orb, but keep the actual controls above\n   its larger transparent canvas hit box. The center remains conversational. */\nhtml:root body #homePage #orbCluster #svHomeMusicWheel{z-index:auto!important;pointer-events:none!important;isolation:auto!important}\nhtml:root body #homePage #orbCluster #svHomeMusicWheel .sv-mw-art{position:absolute;z-index:0!important;pointer-events:none!important}\nhtml:root body #homePage #orbCluster #svHomeMusicWheel :is(.sv-mw-control,.sv-mw-meta,.sv-mw-bottom){z-index:5!important}\nhtml:root body #homePage #orbCluster #svHomeMusicWheel.is-open button:not(:disabled),html:root body #homePage #orbCluster #svHomeMusicWheel.is-open .sv-mw-bottom,html:root body #homePage #orbCluster #svHomeMusicWheel.is-open input:not(:disabled){pointer-events:auto!important;touch-action:manipulation}\nhtml:root body #homePage #orbCluster #svHomeMusicWheel.is-open input:not(:disabled){touch-action:pan-x}\n";
 radialCSS.textContent+="\n#svHomeMusicWheel .sv-mw-control svg{width:29px;height:29px}\n#svHomeMusicWheel .sv-mw-control:is([data-mw=previous],[data-mw=next],[data-mw=play]) svg{width:31px;height:31px;fill:currentColor!important;stroke:none!important}\n#svHomeMusicWheel .sv-mw-control:is([data-mw=previous],[data-mw=next],[data-mw=play]) svg path{fill:currentColor!important;stroke:none!important}\n#svHomeMusicWheel .sv-mw-control[data-mw=favorite][aria-pressed=true] svg{fill:currentColor!important}\n";
 radialCSS.textContent+="\n#svHomeMusicWheel .sv-mw-meta strong{font-weight:620;letter-spacing:-.02em}\n#svHomeMusicWheel .sv-mw-meta small{color:#747b81;font-weight:400}\nhtml[data-theme=dark] #svHomeMusicWheel .sv-mw-meta small{color:#adb4ba}\n#svHomeMusicWheel .sv-mw-row{display:grid;grid-template-columns:clamp(28px,8vw,38px) minmax(0,1fr) clamp(28px,8vw,38px);gap:6px;align-items:center;color:#687178}\n#svHomeMusicWheel .sv-mw-row>*{min-width:0}\n#svHomeMusicWheel .sv-mw-row>span:first-child{text-align:right}\n#svHomeMusicWheel .sv-mw-row>span:last-child{text-align:left}\n#svHomeMusicWheel .sv-mw-row>svg:first-child{justify-self:end}\n#svHomeMusicWheel .sv-mw-row>svg:last-child{justify-self:start}\n#svHomeMusicWheel .sv-mw-row>input{width:100%;margin:0!important;box-sizing:border-box!important}\n#svHomeMusicWheel .sv-mw-control:is([data-mw=shuffle],[data-mw=repeat]) svg{width:27px;height:27px;fill:none!important;stroke:currentColor!important}\n#svHomeMusicWheel .sv-mw-control:is([data-mw=shuffle],[data-mw=repeat])[aria-pressed=false]{color:#778984}\n#svHomeMusicWheel .sv-mw-control:is([data-mw=shuffle],[data-mw=repeat])[aria-pressed=true]::after{content:'';position:absolute;bottom:1px;left:calc(50% - 2px);width:4px;height:4px;border-radius:50%;background:#216d68;pointer-events:none}\n#svHomeMusicWheel [data-mw=repeat] .sv-repeat-one{display:none}\n#svHomeMusicWheel [data-mw=repeat][data-repeat=one] .sv-repeat-one{display:inline}\n";
 radialCSS.textContent+="\n/* Keep the sphere artwork intact; only its central disc accepts touches while music petals are open. */\nhtml:root body #homePage #orbCluster[data-home-music-wheel] #orb#orb,html:root body #homePage #orbCluster[data-home-music-wheel] #orb#orb *{pointer-events:none!important}\nhtml:root body #homePage #orbCluster[data-home-music-wheel] #orb#orb > .sv-mw-center-hit{position:absolute!important;left:50%!important;top:50%!important;transform:translate(-50%,-50%)!important;display:block!important;box-sizing:border-box!important;width:var(--sv-mw-hit,64px)!important;height:var(--sv-mw-hit,64px)!important;border-radius:50%!important;background:transparent!important;pointer-events:auto!important;touch-action:manipulation;z-index:10!important}\n";
 radialCSS.textContent+="\n#svHomeMusicWheel .sv-mw-control[data-mw=output] svg{width:29px;height:29px;fill:none!important;stroke:currentColor!important}\n#svHomeMusicWheel .sv-mw-control[data-mw=output][data-connected=true]::after{content:'';position:absolute;bottom:1px;left:calc(50% - 2px);width:4px;height:4px;border-radius:50%;background:#216d68;pointer-events:none}\n";
 radialCSS.textContent+="\n#svHomeMusicWheel .sv-mw-control[data-mw=radio] svg{width:29px;height:29px;fill:none!important;stroke:currentColor!important}\n#svHomeMusicWheel .sv-mw-control[data-mw=radio][data-connected=true]::after{content:'';position:absolute;bottom:1px;left:calc(50% - 2px);width:4px;height:4px;border-radius:50%;background:#216d68;pointer-events:none}\n";
 radialCSS.textContent+="\n#svHomeMusicWheel[data-radio=true] :is([data-mw=shuffle],[data-mw=repeat],[data-mw=queue],.sv-mw-seek-row,.sv-mw-seam){display:none!important}\n#svHomeMusicWheel[data-radio=true] .sv-mw-control[data-mw=radio]{color:#216d68}\n#svHomeMusicWheel:not([data-radio=true]) .sv-mw-control[data-mw=music]{display:none!important}\n#svHomeMusicWheel .sv-mw-control[data-mw=music] svg{width:29px;height:29px;fill:none!important;stroke:currentColor!important;shape-rendering:geometricPrecision}\n";
 radialCSS.textContent+=`
/* Signature jade: the slider's lacquered gradient, applied to the glyph only. */
html:root body #homePage #svHomeMusicWheel .sv-mw-control > svg{
 filter:drop-shadow(0 -.45px .25px rgba(255,255,255,.72)) drop-shadow(0 .8px .5px rgba(19,71,67,.29));
 transition:filter .15s ease;
}
html:root body #homePage #svHomeMusicWheel .sv-mw-control:is([data-mw=previous],[data-mw=next],[data-mw=play]) > svg,
html:root body #homePage #svHomeMusicWheel .sv-mw-control:is([data-mw=previous],[data-mw=next],[data-mw=play]) > svg path{
 fill:var(--sv-mw-ink,currentColor)!important;stroke:none!important;
}
html:root body #homePage #svHomeMusicWheel .sv-mw-control:not(:is([data-mw=previous],[data-mw=next],[data-mw=play])) > svg,
html:root body #homePage #svHomeMusicWheel .sv-mw-control:not(:is([data-mw=previous],[data-mw=next],[data-mw=play])) > svg :is(path,circle,line,polyline,polygon,rect,ellipse){
 fill:none!important;stroke:var(--sv-mw-ink,currentColor)!important;
}
html:root body #homePage #svHomeMusicWheel .sv-mw-control[data-mw=play] > svg{
 filter:drop-shadow(0 -.6px .28px rgba(255,255,255,.78)) drop-shadow(0 1.15px .65px rgba(19,71,67,.36));
}
html:root body #homePage #svHomeMusicWheel .sv-mw-control:is([data-mw=shuffle],[data-mw=repeat])[aria-pressed=false] > svg{--sv-mw-ink:currentColor!important;filter:none}
html:root body #homePage #svHomeMusicWheel .sv-mw-control:not(:disabled):active > svg{filter:drop-shadow(0 .4px .3px rgba(255,255,255,.6)) brightness(.86)}
@media(prefers-reduced-motion:reduce){#svHomeMusicWheel .sv-mw-control > svg{transition:none!important}}
`;
 radialCSS.textContent+=`
/* Music petals: move only the original contact shadow nearer the sphere.
   Keep the WebGL canvas, orb hit area, petal geometry and closed shadow intact. */
html:root[data-theme][data-theme].sv-r162-home-active.sv-home-music-wheel body #homePage #orbCluster[data-home-music-wheel] #orb#orb::after{
 top:84%!important;width:44%!important;height:6%!important;
 background:radial-gradient(ellipse at center,rgba(42,46,49,.13) 0%,rgba(42,46,49,.055) 30%,rgba(42,46,49,.018) 52%,transparent 75%)!important;
}
html:root[data-theme="dark"][data-theme].sv-r162-home-active.sv-home-music-wheel body #homePage #orbCluster[data-home-music-wheel] #orb#orb::after{
 background:radial-gradient(ellipse at center,rgba(0,0,0,.25) 0%,rgba(0,0,0,.10) 30%,rgba(0,0,0,.025) 52%,transparent 75%)!important;
}
`;
 document.head.append(radialCSS);
 // Reuse the full player's actual SVG artwork, not independent approximations.
 function playerGlyph(id,pathSelector){
  const source=$(id)?.querySelector('svg');if(!source)return '';
  const svg=source.cloneNode(true);
  if(pathSelector){const path=svg.querySelector(pathSelector);if(!path)return '';svg.replaceChildren(path);path.removeAttribute('style');path.removeAttribute('class');}
  svg.removeAttribute('class');svg.removeAttribute('id');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  for(const node of svg.querySelectorAll('[id]'))node.removeAttribute('id');
  return svg.outerHTML;
 }
 const radialIcons={
  previous:playerGlyph('sayviMusicPrevious','.sv-queue-filled-skip')||prev,
  next:playerGlyph('sayviMusicNext','.sv-queue-filled-skip')||next,
  play:playerGlyph('sayviMusicPlay','.sv-queue-rounded-play')||play,
  pause:playerGlyph('sayviMusicPlay','.sv-music-rounded-pause')||pause,
  queue:playerGlyph('svNowQueue'),
  music:note,
  radio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/></svg>',
  output:playerGlyph('svNowOutput')||'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-3M7 17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1"/><path d="m12 13-7 8h14Z"/></svg>',
  shuffle:playerGlyph('sayviMusicShuffle')||shuffleIcon,
  repeat:playerGlyph('sayviMusicRepeat')||repeatIcon
 };
 const ns='http://www.w3.org/2000/svg';
 function jadeGlyph(button){
  const svg=button.querySelector('svg');if(!svg)return;
  const id='svMwJade-'+button.dataset.mw,defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient');
  gradient.setAttribute('id',id);gradient.setAttribute('gradientUnits','userSpaceOnUse');
  const box=svg.viewBox?.baseVal;
  const top=box?.height?box.y:0,height=box?.height||24;
  gradient.setAttribute('x1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y1',String(top+height*.12));gradient.setAttribute('y2',String(top+height*.88));
  for(const [offset,color] of [['0%','#78aaa3'],['18%','#387e77'],['49%','#216d68'],['78%','#195a56'],['100%','#103a37']]){
   const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);gradient.append(stop);
  }
  defs.append(gradient);svg.prepend(defs);svg.style.setProperty('--sv-mw-ink','url(#'+id+')');
 }
 function radialPlace(){
  if(!radial||!onHome()||document.querySelector('dialog[open]:not(#svSharedAudioOutput,#svSmartMusicSheet[data-home-adaptive],#svSmartMusicSheet[data-music-sheet=sleep],#svSoundLabDialog[data-home-studio])'))return false;
  // In the City scene the same live controls are laid out by the stage grid.
  if(root.classList.contains('s30-home'))return true;
  const r=orbNode.getBoundingClientRect(),c=cluster.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const rail=$('svHomeFavorites'),railTop=rail&&!rail.hidden?rail.getBoundingClientRect().top:innerHeight-65;
  // The orb hit box is larger than its visible signature canvas. Do not reject
  // the wheel solely because its diameter is smaller than the transparent hit box.
  const canvas=orbNode.querySelector('canvas[data-seyveo-signature]'),cr=canvas?.getBoundingClientRect();
  const visualWidth=cr?.width>0?Math.min(r.width,cr.width):r.width*.75;
  const size=Math.min(520,innerWidth-16,visualWidth*1.95,2*Math.min(y-50,railTop-y-48));
  if(!r.width||!r.height||size<Math.max(170,visualWidth+18))return false;
  Object.assign(radial.style,{width:size+'px',height:size+'px',left:(x-c.left-size/2)+'px',top:(y-c.top-size/2)+'px'});
  if(!centerHit||centerHit.parentNode!==orbNode){centerHit=document.createElement('span');centerHit.className='sv-mw-center-hit';centerHit.setAttribute('aria-hidden','true');orbNode.append(centerHit)}
  centerHit.style.setProperty('--sv-mw-hit',Math.min(size*.32,visualWidth*.70,r.width*.70,r.height*.70)+'px');
  return true;
 }
 function radialFinish(){window.SEYVEO_QUEUE_EMBED?.close();clearTimeout(radialTimer);clearTimeout(radialOpening);radial?.remove();radial=null;centerHit?.remove();centerHit=null;radialClosing=false;cluster?.removeAttribute('data-home-music-wheel');root.classList.remove('sv-home-music-wheel');schedule();}
 function radialClose(instant=false){if(!radial)return;window.SEYVEO_QUEUE_EMBED?.close();if(instant){radialFinish();return;}if(radialClosing)return;radialClosing=true;cluster?.setAttribute('data-home-music-wheel','folding');clearTimeout(radialOpening);radial.classList.remove('is-open');radial.classList.add('is-folding');radialTimer=setTimeout(radialFinish,matchMedia('(prefers-reduced-motion: reduce)').matches?0:900);}
 // Decode the local file on demand, without touching the live audio graph.
 // Cache only the two small SVG paths, not the decoded PCM.
 const waveCache=new WeakMap();
 let waveJob=null;
 function wavePath(buffer,mini=false){
  const count=mini?48:80,envelope=[];
  const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,i)=>buffer.getChannelData(i));
  for(let bin=0;bin<count;bin++){
   const start=Math.floor(bin*buffer.length/count),end=Math.floor((bin+1)*buffer.length/count);
   const stride=Math.max(1,Math.floor((end-start)/128));
   let squares=0,samples=0;
   for(const channel of channels)for(let p=start;p<end;p+=stride){squares+=channel[p]*channel[p];samples++}
   envelope.push(samples?Math.sqrt(squares/samples):0);
  }
  const sorted=[...envelope].sort((a,b)=>a-b);
  const ceiling=Math.max(.001,sorted[Math.floor(count*.95)]);
  // Give quieter passages more room, without inventing motion on a constant signal.
  const floor=Math.min(ceiling*.72,sorted[Math.floor(count*.15)]*.85);
  return envelope.map((value,i)=>{
   const strength=Math.max(0,Math.min(1,(value-floor)/(ceiling-floor)));
   const x=((i+.5)*240/count).toFixed(1);
   let height=.65 + 6.85*Math.pow(strength,1.3);
   if(mini){
    // Break up plateaus in the compact pill without adding peaks to silence.
    const phase=(i+.5)/count;
    const arc=Math.pow(Math.sin(Math.PI*phase),.58);
    const crest=.43+.57*(.68*Math.abs(Math.sin(i*.48))+.32*Math.abs(Math.sin(i*.91+.5)));
    const taper=Math.min(1,phase*9,(1-phase)*9);
    const shaped=12.4*Math.pow(strength,.83)*(.52+.48*arc)*crest*taper;
    height=.66+Math.min(10.65,shaped);
   }
   return 'M'+x+' '+(12-height).toFixed(2)+'V'+(12+height).toFixed(2);
  }).join(' ');
 }
 function syncWave(control,file,duration,variant){
  if(!control)return;
  const Decoder=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const allowed=file instanceof Blob&&file.size>0&&file.size<=30*1024*1024&&duration>0&&duration<=420&&!!Decoder;
  const paths=allowed?waveCache.get(file):null;
  const path=variant==='mini'?paths?.mini:paths?.regular;
  if(path){
   if(control.dataset.waveReady!=='true'||control.querySelector('path').getAttribute('d')!==path){
    control.querySelectorAll('path:not([data-placeholder])').forEach(line=>line.setAttribute('d',path));
    control.dataset.waveReady='true';
   }
  }else if(control.dataset.waveReady)delete control.dataset.waveReady;
  if(!allowed||waveCache.has(file)||waveJob||document.hidden)return;
  waveJob=file;
  const compute=async()=>{
   try{
    if(!control.isConnected||document.hidden||window.SEYVEO_MUSIC?.rhythmFile?.()!==file)return;
    const context=new Decoder(1,1,16000);
    const bytes=typeof file.arrayBuffer==='function'?await file.arrayBuffer():await new Promise((resolve,reject)=>{
     const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsArrayBuffer(file);
    });
    const decoded=await new Promise((resolve,reject)=>context.decodeAudioData(bytes,resolve,reject));
    waveCache.set(file,{regular:wavePath(decoded),mini:wavePath(decoded,true)});
   }catch{waveCache.set(file,null)}
   finally{waveJob=null;if(!document.hidden){radialSync();document.dispatchEvent(new Event('seyveo:wave-ready'))}}
  };
  if(window.requestIdleCallback)window.requestIdleCallback(compute,{timeout:1000});else setTimeout(compute,150);
 }
 // The same playback clock drives both indicators, including Connect
 // and scrubbing. No synthetic elapsed time or second audio analyser.
 function syncOceanDial(host,now,total,dragging){
  if(!host)return;
  const timed=Number.isFinite(total)&&total>0;
  host.toggleAttribute('data-ocean-timed',timed);
  if(dragging)host.removeAttribute('data-ocean-advancing');
  if(!timed){
   host.removeAttribute('data-ocean-advancing');
   host.style.removeProperty('--ocean-angle');
   return;
  }
  const fraction=Math.max(0,Math.min(1,(Number(now)||0)/total));
  const angle=(-131.4+262.8*fraction).toFixed(3)+'deg';
  const previous=host.style.getPropertyValue('--ocean-angle');
  if(angle===previous)return;
  const delta=parseFloat(angle)-parseFloat(previous);
  host.toggleAttribute('data-ocean-advancing',!dragging&&delta>0&&delta<3);
  host.style.setProperty('--ocean-angle',angle);
 }
 function syncTimeline(layer,seek,now,total){
  if(!Number.isFinite(total)||total<=0)total=0;
  if(!Number.isFinite(now)||now<0)now=0;
  if(total)now=Math.min(now,total);
  const ocean=layer.parentElement?.querySelector('.s30-ocean');
  syncOceanDial(ocean,now,total,seek.dataset.dragging==='true');
  if(ocean?.querySelector){
   const handle=ocean.querySelector('.s30-ocean-seek-handle'),enabled=total>0&&!seek.disabled;
   ocean.toggleAttribute('data-ocean-seekable',enabled);
   if(handle){
    handle.tabIndex=enabled?0:-1;handle.setAttribute('aria-disabled',String(!enabled));
    handle.setAttribute('aria-valuenow',String(total?Math.round(now/total*1000):0));
    handle.setAttribute('aria-valuetext',enabled?fmt(now)+' из '+fmt(total):'Перемотка недоступна');
   }
  }
  const control=layer.querySelector('.sv-mw-scrub');
  const progress=(Number(seek.value)/10)+'%';
  seek.style.setProperty('--sv-mw-progress',progress);
  if(control){
   control.style.setProperty('--sv-mw-progress',progress);
   seek.setAttribute('aria-valuetext',total?fmt(now)+' из '+fmt(total):'Перемотка недоступна');
  }
  const times=[['[data-mw-now]',fmt(now)],['[data-mw-end]',total?'−'+fmt(total-now):'—']];
  for(const [selector,label] of times){const item=layer.querySelector(selector);if(item.textContent!==label)item.textContent=label}
 }
 function syncMixingStatus(layer,state){
  const mixing=layer.querySelector('[data-mw-mixing]'),nativeMix=$('svNowMixing');
  if(mixing)mixing.hidden=!(state.trackIndex>=0&&state.source!=='radio'&&state.source!=='remote-pc'&&nativeMix&&!nativeMix.hidden);
 }
 function radialSync(){
  if(!radial||radialClosing||root.classList.contains('sv-listening-ambient'))return;
  if(!radialPlace()){radialClose(true);return;}
  const st=window.SEYVEO_MUSIC?.state?.()||{},playing=!!st.playing,has=st.trackIndex>=0;
  const radioMode=has&&st.source==='radio',station=radioMode&&!window.SEYVEO_MUSIC_CONNECT?.targetState?.()?window.SEYVEO_RADIO?.currentStation?.():null;
  radial.dataset.radio=String(radioMode);if(radioMode)window.SEYVEO_QUEUE_EMBED?.close();
  const karaoke=radial.querySelector('[data-mw=karaoke]');if(karaoke)karaoke.disabled=!has||radioMode;
  const favorite=radial.querySelector('.sv-mw-favorite'), sourceFavorite=$('sayviMusicFavorite');
  if(favorite){
   favorite.hidden=!has||radioMode||!sourceFavorite||sourceFavorite.disabled;
   const liked=sourceFavorite?.getAttribute('aria-pressed')==='true';
   favorite.setAttribute('aria-pressed',String(liked));
   favorite.setAttribute('aria-label',liked?'Убрать из избранного':'Добавить в избранное');
  }
  radial.querySelector('.sv-mw-meta strong').textContent=radioMode?(station?.name||$('svRadioPlayerName')?.textContent||'Радио'):has?($('sayviMusicTrack')?.textContent||'Музыка'):'Моя музыка';
  radial.querySelector('.sv-mw-meta small').textContent=radioMode?(['Радио',station?.quality].filter(Boolean).join(' · ')):has?($('sayviMusicArtist')?.textContent||''):'Выберите композицию';
  const p=radial.querySelector('[data-mw="play"]');if(p.dataset.playing!==String(playing)){p.dataset.playing=String(playing);p.innerHTML=playing?radialIcons.pause:radialIcons.play;jadeGlyph(p);p.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');}
  for(const [key,id] of [['previous','sayviMusicPrevious'],['next','sayviMusicNext']]){const b=radial.querySelector('[data-mw="'+key+'"]'),source=$(id);b.disabled=!has||!source||source.disabled;const label=radioMode?(key==='previous'?'Предыдущая станция':'Следующая станция'):(key==='previous'?'Предыдущий трек':'Следующий трек');b.setAttribute('aria-label',label);b.title=label;}
  const radioButton=radial.querySelector('[data-mw="radio"]');if(radioButton){radioButton.dataset.connected=String(st.source==='radio'&&has);radioButton.setAttribute('aria-label',radioMode?'Радио — текущая станция':'Включить последнюю радиостанцию');radioButton.title=radioButton.getAttribute('aria-label');}
  for(const [key,id] of [['shuffle','sayviMusicShuffle'],['repeat','sayviMusicRepeat']]){
  const b=radial.querySelector('[data-mw="'+key+'"]'),source=$(id);if(!b)continue;
  b.disabled=!has||!source||source.disabled||st.source==='radio';
  const pressed=source?.getAttribute('aria-pressed')==='true';b.setAttribute('aria-pressed',String(pressed));
  for(const attr of ['aria-label','title']){const value=source?.getAttribute(attr);if(value&&b.getAttribute(attr)!==value)b.setAttribute(attr,value);}
  if(key==='repeat')b.dataset.repeat=source?.dataset.repeat||'off';
 }
 const outputButton=radial.querySelector('[data-mw="output"]');
  if(outputButton){const external=window.SEYVEO_MUSIC_CONNECT?.selectedDevice?.()==='pc'||audio.remote?.state==='connected'||audio.webkitCurrentPlaybackTargetIsWireless===true||(!window.SEYVEO_MOBILE_AUDIO?.active?.()&&!!audio.sinkId&&audio.sinkId!=='default');outputButton.dataset.connected=String(external);outputButton.disabled=typeof window.SEYVEO_AUDIO_OUTPUT?.open!=='function';outputButton.setAttribute('aria-label',external?'Sound Connect — внешний аудиовыход выбран':'Sound Connect — выбрать выход звука');}
  const playback=window.SEYVEO_MUSIC?.playbackPosition?.()||{duration:audio.duration,position:audio.currentTime},total=!radioMode&&Number.isFinite(playback.duration)&&playback.duration>0?playback.duration:0,now=radioMode?0:Math.max(0,playback.position||0);
  const seek=radial.querySelector('[data-mw-seek]');seek.disabled=radioMode||!total||(st.source==='remote-pc'&&!st.connectedServices);if(seek.disabled||seek.dataset.dragging!=='true')seek.value=String(total?Math.round(Math.min(1,now/total)*1000):0);
  const shown=total&&seek.dataset.dragging==='true'?total*Number(seek.value)/1000:Math.min(total||now,now);
  syncTimeline(radial,seek,shown,total);
  syncMixingStatus(radial,st);
  syncWave(radial.querySelector('.sv-mw-scrub'),radioMode?null:window.SEYVEO_MUSIC?.rhythmFile?.(),total);
  const air=radial.querySelector('.sv-mw-air');
  if(air){const label=playing?'В эфире':'Радио';if(air.textContent!==label)air.textContent=label}
  const gain=window.SEYVEO_MUSIC?.playbackVolume?.(),volume=radial.querySelector('[data-mw-volume]');volume.disabled=!(gain?.available??true);if(document.activeElement!==volume)volume.value=String(Math.round((gain?.value??audio.volume)*100));volume.style.setProperty('--sv-mw-progress',volume.value+'%');
 }
 // The gold path is a narrow independent seek target. Drag previews the
 // same live range and commits only once on release; the image stays inert.
 function oceanFraction(rect,x,y,last=null){
  if(!(rect.width>0&&rect.height>0))return null;
  const dx=(x-rect.left)/rect.width*1122-550;
  const dy=(y-rect.top)/rect.height*1402-714;
  if(Math.hypot(dx,dy)<80)return null;
  const angle=Math.atan2(dx,-dy)*180/Math.PI;
  // Do not jump from the end back to the beginning in the open lower gap.
  if(Math.abs(angle)>131.4)return last===null?(angle>0?1:0):(last>=.5?1:0);
  return Math.max(0,Math.min(1,(angle+131.4)/262.8));
 }
 const boundOcean=new WeakSet();
 function bindOceanSeek(host){
  if(!host||boundOcean.has(host))return;
  const face=host.querySelector(':scope>svg'),arc=host.querySelector('.s30-ocean-seek-arc'),handle=host.querySelector('.s30-ocean-seek-handle');
  if(!face||!arc||!handle)return;boundOcean.add(host);
  let drag=null;
  const context=()=>{
   if(!radial||radialClosing||!root.matches('.s30-home[data-s30-scene=song][data-s30-ocean]'))return null;
   const player=window.SEYVEO_MUSIC,st=player?.state?.(),position=player?.playbackPosition?.();
   const seek=radial.querySelector('[data-mw-seek]'),total=position?.duration;
   if(!seek||seek.disabled||st?.source==='radio'||!Number.isFinite(total)||total<=0)return null;
   return {player,seek,total,position:position.position||0,identity:(st?.source||'')+':'+(st?.trackId||'')};
  };
  function preview(event){
   const next=context();
   if(!drag||!next||next.seek!==drag.seek||next.identity!==drag.identity)return false;
   const ratio=oceanFraction(face.getBoundingClientRect(),event.clientX,event.clientY,drag.ratio);
   if(ratio===null)return false;
   drag.ratio=ratio;next.seek.value=String(Math.round(ratio*1000));
   syncTimeline(radial,next.seek,ratio*next.total,next.total);return true;
  }
  function finish(event,commit){
   if(!drag||event.pointerId!==drag.id)return;
   event.preventDefault();event.stopPropagation();
   if(commit)preview(event);
   const state=drag;drag=null;delete state.seek.dataset.dragging;
   host.removeAttribute('data-ocean-dragging');
   const next=context();
   if(commit&&next&&next.seek===state.seek&&next.identity===state.identity&&state.ratio!==null)next.player.studioSeek?.(state.ratio);
   radialSync();
  }
  for(const target of [arc,handle]){
   target.addEventListener('pointerdown',event=>{
    const next=context();
    if(!next||drag||!event.isPrimary||event.button!==0)return;
    const ratio=oceanFraction(face.getBoundingClientRect(),event.clientX,event.clientY);
    if(ratio===null)return;
    event.preventDefault();event.stopPropagation();
    drag={id:event.pointerId,seek:next.seek,identity:next.identity,ratio};
    next.seek.dataset.dragging='true';host.setAttribute('data-ocean-dragging','');
    try{target.setPointerCapture(event.pointerId)}catch{}
    preview(event);
   });
   target.addEventListener('pointermove',event=>{if(drag?.id===event.pointerId){event.preventDefault();event.stopPropagation();preview(event)}});
   target.addEventListener('pointerup',event=>finish(event,true));
   target.addEventListener('pointercancel',event=>finish(event,false));
   target.addEventListener('lostpointercapture',event=>finish(event,false));
   target.addEventListener('click',event=>{event.preventDefault();event.stopPropagation()});
  }
  handle.addEventListener('keydown',event=>{
   const next=context();if(!next)return;
   const targets={ArrowRight:next.position+5,ArrowUp:next.position+5,ArrowLeft:next.position-5,ArrowDown:next.position-5,PageUp:next.position+15,PageDown:next.position-15,Home:0,End:next.total};
   if(!Object.hasOwn(targets,event.key))return;
   event.preventDefault();event.stopPropagation();
   next.player.studioSeek?.(Math.max(0,Math.min(1,targets[event.key]/next.total)));radialSync();
  });
 }
 function bindSeekDrag(control){
  const release=()=>{delete control.dataset.dragging};
  control.addEventListener('pointerdown',()=>{if(!control.disabled)control.dataset.dragging='true'});
  for(const event of ['pointerup','pointercancel','lostpointercapture','change','blur'])control.addEventListener(event,release);
 }
 function radialOpen(){
  if(radial||!onHome()||!cluster||!orbNode||document.querySelector('dialog[open]:not(#svSharedAudioOutput,#svSmartMusicSheet[data-home-adaptive],#svSmartMusicSheet[data-music-sheet=sleep],#svSoundLabDialog[data-home-studio])')||cluster.hasAttribute('data-home-care'))return false;
  const layer=document.createElement('section');layer.id='svHomeMusicWheel';layer.setAttribute('aria-label','Музыка на главной');
  layer.innerHTML='<svg class="sv-mw-art" viewBox="0 0 320 320" aria-hidden="true"><defs><linearGradient id="svMwPearl" x2="95%" y2="100%"><stop stop-color="#fff"/><stop offset="1" stop-color="#dce5e3"/></linearGradient></defs></svg><button type="button" class="sv-mw-meta" aria-label="Открыть музыку"><strong></strong><small></small></button><div class="sv-mw-bottom"><div class="sv-mw-row sv-mw-seek-row"><span data-mw-now>0:00</span><input data-mw-seek type="range" min="0" max="1000" value="0" aria-label="Положение воспроизведения"><span data-mw-end>—</span></div><div class="sv-mw-row sv-mw-volume-row"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Z"/></svg><input data-mw-volume type="range" min="0" max="100" value="100" aria-label="Громкость"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3Zm12-1q6 4 0 8m3-11q9 7 0 14"/></svg></div></div>';
  if(root.classList.contains('s30-home')){
   const row=layer.querySelector('.sv-mw-seek-row'),seek=row.querySelector('[data-mw-seek]');
   const scrub=document.createElement('div'),times=document.createElement('div'),air=document.createElement('span');
   scrub.className='sv-mw-scrub';times.className='sv-mw-times';air.className='sv-mw-air';
   const svg='<svg aria-hidden="true" focusable="false" viewBox="0 0 240 24" preserveAspectRatio="none"><path vector-effect="non-scaling-stroke"/></svg>';
   scrub.innerHTML=svg+svg;
   const mixing=document.createElement('span');mixing.dataset.mwMixing='';mixing.hidden=true;mixing.textContent='Mixing';mixing.setAttribute('role','status');
   scrub.append(seek);times.append(row.querySelector('[data-mw-now]'),mixing,row.querySelector('[data-mw-end]'));
   row.append(scrub,times);row.after(air);
  }
  const favorite=document.createElement('button');favorite.type='button';favorite.className='sv-mw-favorite';favorite.hidden=true;
  favorite.innerHTML='<svg fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0.4 24 24" focusable="false" aria-hidden="true"><path d="M11.78 3.08 Q12 2.56 12.22 3.08 L14.57 9.02 Q14.65 9.24 14.94 9.24 H21.58 Q22.08 9.24 21.7 9.56 L16.55 14.11 Q16.31 14.34 16.4 14.67 L18.03 20.86 Q18.16 21.36 17.76 21.04 L12.34 16.91 Q12 16.64 11.66 16.91 L6.24 21.04 Q5.84 21.36 5.97 20.86 L7.6 14.67 Q7.69 14.34 7.45 14.11 L2.3 9.56 Q1.92 9.24 2.42 9.24 H9.06 Q9.35 9.24 9.43 9.02 Z" stroke-linejoin="round"/></svg>';
  favorite.onclick=()=>{window.SEYVEO_MUSIC?.toggleCurrentFavorite?.();radialSync()};
  layer.append(favorite);
  // A native track-row action, mounted with the favorite button in the live wheel.
  const options=document.createElement('button');options.type='button';options.className='sv-mw-song-options';
  options.setAttribute('aria-label','Действия песни и плеера');options.setAttribute('aria-expanded','false');options.setAttribute('aria-haspopup','true');
  options.innerHTML='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18.5" cy="12" r="1.7"/></svg>';
  options.onclick=()=>{
   const handled=!window.dispatchEvent(new CustomEvent('seyveo:home-player-options',{cancelable:true,detail:{anchor:options}}));
   if(!handled)document.querySelector('#stage>.s30-player-more')?.click();
  };
  layer.append(options);
  const karaoke=document.createElement('button');karaoke.type='button';karaoke.className='sv-mw-control';
  karaoke.dataset.mw='karaoke';karaoke.setAttribute('aria-label','Караоке и текст песни');karaoke.title='Караоке';
  karaoke.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><rect x="3.3" y="4.3" width="17.4" height="15.4" rx="3"/><path d="M7.5 9.4h9m-9 5h6"/></svg>';
  karaoke.onclick=()=>window.dispatchEvent(new Event('seyveo:home-player-lyrics'));
  layer.append(karaoke);
  const svg=layer.querySelector('.sv-mw-art'),items=[['output','Sound Connect — выход звука',-90],['radio','Радио',-45],['next','Следующий трек',0],['repeat','Повтор',45],['play','Воспроизвести',90],['shuffle','Перемешивание',135],['previous','Предыдущий трек',180],['queue','Очередь',225]];
  const pt=(r,a)=>[160+r*Math.cos(a*Math.PI/180),160+r*Math.sin(a*Math.PI/180)].map(v=>v.toFixed(3)).join(' ');
  for(const [i,[key,label,angle]] of items.entries()){
   const start=(angle+(i===0?items[items.length-1][2]-360:items[i-1][2]))/2,end=(angle+(i===items.length-1?items[0][2]+360:items[i+1][2]))/2;
   const g=document.createElementNS(ns,'g');g.setAttribute('class','sv-mw-sector');g.style.setProperty('--fan',(-i*30)+'deg');g.style.setProperty('--delay',(i*35)+'ms');g.style.setProperty('--reverse',((items.length-i-1)*35)+'ms');
   const path=document.createElementNS(ns,'path');path.setAttribute('d','M'+pt(145.5,start)+' A145.5 145.5 0 0 1 '+pt(145.5,end)+' L'+pt(48,end)+' A48 48 0 0 0 '+pt(48,start)+' Z');path.setAttribute('fill','url(#svMwPearl)');path.setAttribute('fill-opacity','.70');g.append(path);
   const seam=document.createElementNS(ns,'path');seam.setAttribute('class','sv-mw-seam');seam.setAttribute('d','M'+pt(48,end)+' L'+pt(145.5,end));seam.setAttribute('stroke','#a2b8b2');seam.setAttribute('stroke-width','1.35');seam.setAttribute('stroke-opacity','.8');seam.setAttribute('vector-effect','non-scaling-stroke');g.append(seam);svg.append(g);
   const b=document.createElement('button');b.type='button';b.className='sv-mw-control';b.dataset.mw=key;b.setAttribute('aria-label',label);b.title=label;b.innerHTML=radialIcons[key];jadeGlyph(b);b.style.left=(50+38*Math.cos(angle*Math.PI/180))+'%';b.style.top=(50+38*Math.sin(angle*Math.PI/180))+'%';layer.append(b);
  }
  if(root.classList.contains('s30-home')){
   const transport=['shuffle','previous','play','next','repeat'].map(key=>layer.querySelector('[data-mw="'+key+'"]'));
   layer.querySelector('[data-mw=output]').before(...transport);
  }
  const musicButton=document.createElement('button');musicButton.type='button';musicButton.className='sv-mw-control';musicButton.dataset.mw='music';musicButton.setAttribute('aria-label','Вернуться к музыке');musicButton.title='Вернуться к музыке';musicButton.innerHTML=radialIcons.music;jadeGlyph(musicButton);musicButton.style.left=(50+38*Math.cos(225*Math.PI/180))+'%';musicButton.style.top=(50+38*Math.sin(225*Math.PI/180))+'%';layer.append(musicButton);
  cluster.prepend(layer);radial=layer;radialClosing=false;
  if(!radialPlace()){layer.remove();radial=null;centerHit?.remove();centerHit=null;return false;}
  const full=()=>{radialClose(true);window.SEYVEO_MUSIC_DOCK?.openLibrary?.()||window.SEYVEO_MUSIC?.open?.()};
  layer.querySelector('.sv-mw-meta').onclick=full;
  layer.querySelector('[data-mw="play"]').onclick=()=>{const music=window.SEYVEO_MUSIC;if((music?.state?.().trackIndex??-1)<0){full();return;}music.studioToggle();radialSync()};
  for(const [key,direction] of [['previous',-1],['next',1]])layer.querySelector('[data-mw="'+key+'"]').onclick=()=>{window.SEYVEO_MUSIC?.studioNavigate?.(direction);radialSync()};
  layer.querySelector('[data-mw="radio"]').onclick=()=>{window.SEYVEO_RADIO?.playLast?.();radialSync()};
  musicButton.onclick=()=>{radialClose(true);window.SEYVEO_MUSIC_DOCK?.openLibrary?.()||window.SEYVEO_MUSIC?.open?.()};
  layer.querySelector('[data-mw="queue"]').onclick=()=>{window.SEYVEO_QUEUE_EMBED?.toggle(cluster);};
  layer.querySelector('[data-mw="output"]').onclick=e=>{window.SEYVEO_AUDIO_OUTPUT?.open?.({opener:e.currentTarget,title:'Sound Connect'});};
  for(const [key,id] of [['shuffle','sayviMusicShuffle'],['repeat','sayviMusicRepeat']])layer.querySelector('[data-mw="'+key+'"]').onclick=()=>{const source=$(id);if(source&&!source.disabled){source.click();radialSync()}};
  bindSeekDrag(layer.querySelector('[data-mw-seek]'));
  bindOceanSeek(cluster.querySelector('.s30-ocean'));
  layer.querySelector('[data-mw-seek]').oninput=e=>{
   if(e.target.disabled)return;
   const music=window.SEYVEO_MUSIC,ratio=Number(e.target.value)/1000,total=music?.playbackPosition?.().duration||0;
   syncTimeline(layer,e.target,ratio*total,total);
   music?.studioSeek?.(ratio);
  };
  layer.querySelector('[data-mw-volume]').oninput=e=>{e.target.style.setProperty('--sv-mw-progress',e.target.value+'%');const value=Number(e.target.value)/100;if(window.SEYVEO_MUSIC_CONNECT?.targetState?.()){window.SEYVEO_MUSIC?.setPlaybackVolume?.(value);return}if(value>0&&audio.muted)audio.muted=false;if(!window.SEYVEO_ADAPTIVE_SOUND?.setBaseVolume?.(value))try{audio.volume=value}catch{}};
  cluster.setAttribute('data-home-music-wheel','');root.classList.add('sv-home-music-wheel');if(!panel.hidden)panel.hidden=true;if(!back.hidden)back.hidden=true;replaceWeather(true);radialSync();
  if(root.classList.contains('s30-home')||root.hasAttribute('data-sv-shared-player-handoff'))layer.classList.add('is-open');
  else radialOpening=setTimeout(()=>{if(radial===layer&&!radialClosing)layer.classList.add('is-open')},40);
  return true;
 }
 // Visibility is an independent user choice, not a side effect of audio readiness.
 function toggleHomeMusic(){
  if(!onHome())return false;
  if((radial&&!radialClosing)||radialRequested){
   radialRequested=false;radialDismissed=true;radialClose(root.classList.contains('s30-home'));schedule();return true;
  }
  radialRequested=true;radialDismissed=false;
  if(radialClosing)radialFinish();
  // Opening the music petals is a UI action, never a playback command.
  // Playback starts only from the explicit Play control or a voice request.
  radialOpen();schedule();return true;
 }
 // The Home stage is the single real player. A Play action from another
 // page must enter that stage directly, never run the ordinary Sayvi arrival.
 let playerOrigin=null,awaitingHome=false,handoffTimer=0;
 const handoffPending=()=>root.dataset.svSharedPlayerHandoff==='opening';
 function clearHandoff(){
  clearTimeout(handoffTimer);handoffTimer=0;delete root.dataset.svSharedPlayerHandoff;
 }
 function navigatePlayerRoute(route){
  location.hash=route;
  window.SEYVEO_COMMIT_SHARED_PLAYER_ROUTE?.();
 }
 function finishHandoff(){
  if(!handoffPending()||!radial||radialClosing||!radial.classList.contains('is-open')||!onHome())return false;
  // The actual interface updates its scene and native dock in this event.
  document.dispatchEvent(new Event('seyveo:shared-player-ready'));
  if(root.classList.contains('s30')&&(!root.classList.contains('s30-home')||root.dataset.s30Scene!=='song'))return false;
  radial.getBoundingClientRect(); // finalize geometry before lifting the paint gate
  clearHandoff();return true;
 }
 function returnToOrigin(target){
  if(target?.route==='#sayvi-music')window.SEYVEO_MUSIC_DOCK?.prepareSharedReturn?.(target.music);
  navigatePlayerRoute(target?.route||'#home');
 }
 function abortHandoff(){
  const target=playerOrigin;playerOrigin=null;awaitingHome=false;
  radialRequested=false;radialDismissed=true;radialClose(true);
  if(location.hash==='#home'&&target?.route&&target.route!=='#home'){
   root.dataset.svSharedPlayerHandoff='returning';try{returnToOrigin(target)}finally{clearHandoff()}
  }else clearHandoff();
 }
 function openSharedPlayer({fromDetails=false}={}){
  const route=location.hash||'#home';
  if(route!=='#home'){
   if(!fromDetails||!playerOrigin)playerOrigin={route,music:route==='#sayvi-music'?window.SEYVEO_MUSIC_DOCK?.captureSharedReturn?.():null};
   awaitingHome=true;root.dataset.svSharedPlayerHandoff='opening';
   clearTimeout(handoffTimer);
   // A blocked modal or genuinely unavailable stage returns to the actual
   // source route, rather than leaving a blank or exposing Home.
   handoffTimer=setTimeout(()=>{if(handoffPending())abortHandoff()},1200);
   navigatePlayerRoute('#home');schedule();return true;
  }
  if(handoffPending())return true;
  if(!fromDetails&&!radial&&!awaitingHome)playerOrigin=null;
  if(radial&&!radialClosing)return true;
  if(onHome())return toggleHomeMusic();
  awaitingHome=true;schedule();return true;
 }
 function backFromSharedPlayer(){
  const target=playerOrigin;playerOrigin=null;awaitingHome=false;
  if(!target||target.route==='#home'){
   clearHandoff();const result=toggleHomeMusic();
   window.dispatchEvent(new Event('seyveo:shared-player-return'));return result;
  }
  root.dataset.svSharedPlayerHandoff='returning';
  radialRequested=false;radialDismissed=true;radialClose(true);
  try{returnToOrigin(target)}finally{clearHandoff();window.dispatchEvent(new Event('seyveo:shared-player-return'))}return true;
 }
 function cancelStaleHandoff(){
  if(location.hash&&location.hash!=='#home'&&handoffPending()){
   awaitingHome=false;playerOrigin=null;clearHandoff();
  }
 }
 // Browser Back reuses the saved browse context. Explicit library/radio
 // buttons continue owning their own pending destination.
 window.addEventListener('popstate',()=>{
  if(playerOrigin?.route==='#sayvi-music'&&location.hash==='#sayvi-music'&&(radial||handoffPending())){
   window.SEYVEO_MUSIC_DOCK?.prepareSharedReturn?.(playerOrigin.music);
   playerOrigin=null;awaitingHome=false;radialRequested=false;radialDismissed=true;radialClose(true);clearHandoff();
  }
 },true);
 window.addEventListener('hashchange',cancelStaleHandoff,true);
 window.addEventListener('seyveo:route-changed',cancelStaleHandoff);
 window.addEventListener('pagehide',()=>{awaitingHome=false;clearHandoff()});
 window.SEYVEO_HOME_MUSIC_WHEEL=Object.freeze({open:openSharedPlayer,back:backFromSharedPlayer,close:()=>{awaitingHome=false;clearHandoff();radialRequested=false;radialClose(true);},active:()=>!!radial&&!radialClosing,quickPlay:toggleHomeMusic,syncWave});
 for(const name of ['playing','play','pause','ended','timeupdate','seeked','durationchange','loadedmetadata','volumechange'])audio.addEventListener(name,radialSync);
 for(const name of ['seyveo:music-state','seyveo:volume-state','seyveo:adaptive-sound','seyveo:audio-route','seyveo:mix-state'])document.addEventListener(name,radialSync);
 audio.addEventListener('webkitcurrentplaybacktargetiswirelesschanged',radialSync);
 for(const name of ['connect','disconnect','connecting'])audio.remote?.addEventListener?.(name,radialSync);
 document.addEventListener('close',e=>{if(e.target?.id==='svSharedAudioOutput')schedule()},true);
 for(const name of ['hashchange','seyveo:route-changed','resize','seyveo:home-shortcuts-layout'])window.addEventListener(name,radialSync);
 document.addEventListener('keydown',e=>{if(radial&&e.key==='Escape'&&!$('svSharedAudioOutput')?.open){e.preventDefault();if(!window.SEYVEO_QUEUE_EMBED?.close())backFromSharedPlayer();}});

 const onHome=()=>!home.hidden&&(!location.hash||location.hash==='#home')&&!root.classList.contains('seyveo-conversation');
 const fmt=n=>{n=Math.max(0,Math.floor(Number.isFinite(n)?n:0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')};
 // Keep the weather's measured footprint, but suppress its paint and hit target.
 // The existing arrival/reveal rules use !important and can otherwise win.
 const weatherPaint=new WeakMap();
 function replaceWeather(on){
  if(!weather)return;
  if(on){
   if(!weatherPaint.has(weather)){
    weatherPaint.set(weather,{styles:['opacity','visibility','pointer-events','animation'].map(name=>[name,weather.style.getPropertyValue(name),weather.style.getPropertyPriority(name)]),aria:weather.getAttribute('aria-hidden'),tab:weather.getAttribute('tabindex')});
   }
   weather.classList.add('sv-home-music-weather-replaced');
   for(const [name,value] of [['opacity','0'],['visibility','hidden'],['pointer-events','none'],['animation','none']])if(weather.style.getPropertyValue(name)!==value||weather.style.getPropertyPriority(name)!=='important')weather.style.setProperty(name,value,'important');
   if(weather.getAttribute('aria-hidden')!=='true')weather.setAttribute('aria-hidden','true');
   if(weather.getAttribute('tabindex')!=='-1')weather.tabIndex=-1;
  }else{
   const saved=weatherPaint.get(weather);
   weather.classList.remove('sv-home-music-weather-replaced');
   if(!saved)return;
   for(const [name,value,priority] of saved.styles){if(value)weather.style.setProperty(name,value,priority);else weather.style.removeProperty(name)}
   for(const [name,value] of [['aria-hidden',saved.aria],['tabindex',saved.tab]]){if(value===null)weather.removeAttribute(name);else weather.setAttribute(name,value)}
   weatherPaint.delete(weather);
  }
 }
 function hide(){if(!panel.hidden)panel.hidden=true;if(!back.hidden)back.hidden=true;replaceWeather(false)}
 function updateTime(){
  if(panel.hidden||document.hidden||root.classList.contains('sv-listening-ambient'))return;
  const radioMode=window.SEYVEO_MUSIC?.state?.().source==='radio';
  const playback=window.SEYVEO_MUSIC?.playbackPosition?.()||{duration:audio.duration,position:audio.currentTime},total=!radioMode&&Number.isFinite(playback.duration)&&playback.duration>0?playback.duration:0,now=radioMode?0:Math.max(0,playback.position||0),ratio=total?Math.min(1,now/total):0;
  const value=String(Math.round(ratio*1000)),progress=(ratio*100).toFixed(2)+'%',left=radioMode?'LIVE':fmt(now),right=radioMode?'Эфир':total?'−'+fmt(total-now):'—';
  if(seek.disabled!==!total)seek.disabled=!total;if((seek.disabled||seek.dataset.dragging!=='true')&&seek.value!==value)seek.value=value;
  if(seek.style.getPropertyValue('--sv-home-music-progress')!==progress)seek.style.setProperty('--sv-home-music-progress',progress);
  if(times.firstElementChild.textContent!==left)times.firstElementChild.textContent=left;if(times.lastElementChild.textContent!==right)times.lastElementChild.textContent=right;
 }
 const modes=[['shuffle','sayviMusicShuffle'],['repeat','sayviMusicRepeat']];
 function syncModes(){
  for(const [name,id] of modes){
   const source=$(id),button=panel.querySelector('[data-home-music="'+name+'"]');
   if(!source||!button)continue;
   if(button.disabled!==source.disabled)button.disabled=source.disabled;if(button.hidden!==source.hidden)button.hidden=source.hidden;
   for(const attr of ['aria-pressed','aria-label','title']){const value=source.getAttribute(attr);if(value!==null&&button.getAttribute(attr)!==value)button.setAttribute(attr,value)}
   if(name==='repeat'&&button.dataset.repeat!==(source.dataset.repeat||'off'))button.dataset.repeat=source.dataset.repeat||'off';
  }
 }
 function layout(){
  frame=0;if(root.classList.contains('sv-listening-ambient'))return;const route=onHome(),handoff=handoffPending();root.classList.toggle('sv-home-inline-music-route',route);
  if(awaitingHome&&route){awaitingHome=false;radialRequested=true;radialDismissed=false;}
  const target=$('svSayviHomeWeather');
  if(weather!==target){replaceWeather(false);if(weather&&observer)observer.unobserve(weather);weather=target;if(weather&&observer)observer.observe(weather)}
  const musicState=window.SEYVEO_MUSIC?.state?.();
  const live=!!musicState?.playing||(!audio.paused&&!audio.ended&&!audio.error&&!!audio.currentSrc);
  const session=!!musicState?.homeSession||live;
  const playing=session&&live;
  // Ambient music deliberately hides the weather and replaces the empty-sphere
  // state. The embedded player must work in either sphere state, independently
  // of whether the forecast is loaded or painted.
  const sphereMode=root.classList.contains('sv-home-empty-sphere')||root.classList.contains('sv-music-ambient');
  if(!route){if(handoff&&(!location.hash||location.hash==='#home')){schedule();return;}radialRequested=false;radialDismissed=false;if(radial)radialClose(true);hide();return;}
  // Wait for the real City interface, not the legacy radial geometry.
  if(handoff&&root.classList.contains('s30')&&!root.classList.contains('s30-home')){schedule();return;}
  if(!radialRequested&&!radialClosing&&(!session||(!window.SEYVEO_MUSIC_CONNECT?.targetState?.()&&audio.ended))){if(radial)radialClose(true);hide();return;}
  if(cluster?.hasAttribute('data-home-care')||document.querySelector('dialog[open]:not(#svSharedAudioOutput,#svSmartMusicSheet[data-home-adaptive],#svSmartMusicSheet[data-music-sheet=sleep],#svSoundLabDialog[data-home-studio])')){if(radial)radialClose(true);hide();return;}
  if((!sphereMode&&!radialRequested&&!radialClosing)||(!handoff&&!radial&&root.classList.contains('sv-home-empty-arriving'))||root.classList.contains('sv-home-empty-route-exit')||root.classList.contains('sv-home-weather-preview')){if(radial)radialClose(true);hide();return;}
  // In the city layout the note in the dock restores the player on demand.
  // Never cover the user's weather or shortcuts when a background track changes.
  if(root.classList.contains('s30-home')&&!radialRequested&&!radial){hide();return;}
  if(!radial&&!radialDismissed&&(radialRequested||((musicState?.trackIndex??-1)>=0&&(!root.classList.contains('s30-home')||live))))radialOpen();
  if(handoff){if(!finishHandoff())schedule();if(!radial){hide();return;}}
  // An explicit shortcut dismissal hides all Home player controls, not playback.
  if(!radial&&radialDismissed){hide();return;}
  if(radial){if(!panel.hidden)panel.hidden=true;if(!back.hidden)back.hidden=true;replaceWeather(true);return;}
  const stageRect=stage.getBoundingClientRect(),orb=$('orb')?.getBoundingClientRect(),rail=$('svHomeFavorites'),railRect=rail&&!rail.hidden?rail.getBoundingClientRect():null,dock=document.querySelector('body > footer.dock.sv-shared-dock')?.getBoundingClientRect();
  if(!stageRect.height||!orb?.height){hide();return}
  const topLimit=orb.bottom-Math.min(45,orb.height*.135)+5;
  const sharedAxis=window.matchMedia('(max-width:649px) and (orientation:portrait)').matches;
  // Match the favorites rail's existing two-row reservation (66 + 10 + 66)
  // even when only one row is currently populated.
  const navTop=$('navHome')?.getBoundingClientRect().top||dock?.top||innerHeight;
  const reservedTop=sharedAxis&&railRect?.height?navTop-32-142:Infinity;
  const bottomLimit=Math.min(dock?.top||innerHeight,railRect?.height?railRect.top:Infinity,reservedTop)-8;
  const room=bottomLimit-topLimit;
  const measured=weather?.getBoundingClientRect();
  const row=measured?.height&&measured?.width?measured:{top:topLimit+Math.max(0,(room-52)/2),height:52,right:stageRect.left+stageRect.width/2};
  panel.classList.toggle('sv-home-music-compact',room<130);
  panel.classList.toggle('sv-home-music-tight',room<105);
  if(room>=85){
   const titleText=$('sayviMusicTrack')?.textContent||'Моя музыка',artistText=$('sayviMusicArtist')?.textContent||'';
   if(title.textContent!==titleText)title.textContent=titleText;if(artist.textContent!==artistText)artist.textContent=artistText;
   for(const [name,id] of [['previous','sayviMusicPrevious'],['next','sayviMusicNext']]){const button=panel.querySelector('[data-home-music="'+name+'"]'),disabled=!!$(id)?.disabled;if(button.disabled!==disabled)button.disabled=disabled;}
   syncModes();
   const toggle=panel.querySelector('[data-home-music="play"]');
   if(toggle.dataset.playing!==String(playing)){toggle.dataset.playing=String(playing);toggle.innerHTML=playing?pause:play;toggle.setAttribute('aria-label',playing?'Пауза':'Воспроизвести');toggle.setAttribute('aria-pressed',String(playing))}
   if(panel.hidden)panel.hidden=false;if(!back.hidden)back.hidden=true;
   const height=panel.offsetHeight;
   if(height<=room+1){
    // Prioritize breathing room under the sphere, without hiding controls
    // or overlapping the shortcut rail on short mobile viewports.
    const free=Math.max(0,room-height);
    // Increase the common optical gap beneath the glass; never overlap shortcuts.
    const sphereAir=Math.min(sharedAxis?30:18,free);
    const extraAir=Math.min(10,Math.max(0,free-sphereAir));
    const y=sharedAxis?topLimit+sphereAir:Math.min(bottomLimit-height-extraAir,Math.max(topLimit+sphereAir,row.top+row.height/2-height/2));
    const parent=panel.offsetParent?.getBoundingClientRect()||stageRect;
    panel.style.top=Math.round(y-parent.top)+'px';
    panel.style.left=Math.round(stageRect.left+stageRect.width/2-parent.left)+'px';
    replaceWeather(true);updateTime();return;
   }
  }
  panel.hidden=true;replaceWeather(false);
  back.hidden=false;
  const parent=back.offsetParent?.getBoundingClientRect()||stageRect;
  back.style.top=Math.round(row.top+row.height/2-parent.top-22)+'px';
  back.style.left=Math.round(Math.min(stageRect.right-44,Math.max(stageRect.left,row.right+2))-parent.left)+'px';
 }
 function schedule(){if(!document.hidden&&!frame)frame=requestAnimationFrame(layout)}
 panel.querySelector('.sv-home-music-meta').addEventListener('click',()=>{if(window.SEYVEO_MUSIC_DOCK?.openPlayer)window.SEYVEO_MUSIC_DOCK.openPlayer();else window.SEYVEO_MUSIC?.open?.()});
 back.addEventListener('click',()=>{if(window.SEYVEO_MUSIC_DOCK?.openPlayer)window.SEYVEO_MUSIC_DOCK.openPlayer();else window.SEYVEO_MUSIC?.open?.()});
 panel.querySelector('[data-home-music="previous"]').addEventListener('click',()=>$('sayviMusicPrevious')?.click());
 panel.querySelector('[data-home-music="play"]').addEventListener('click',()=>$('sayviMusicPlay')?.click());
 panel.querySelector('[data-home-music="next"]').addEventListener('click',()=>$('sayviMusicNext')?.click());
 for(const [name,id] of modes){
  const button=panel.querySelector('[data-home-music="'+name+'"]'),source=$(id);
  button.addEventListener('click',()=>{if(source&&!source.disabled){source.click();syncModes()}});
  if(source)new MutationObserver(syncModes).observe(source,{attributes:true,attributeFilter:['disabled','hidden','aria-pressed','aria-label','title','data-repeat']});
 }
 bindSeekDrag(seek);
 seek.addEventListener('input',()=>{if(!seek.disabled){window.SEYVEO_MUSIC?.studioSeek?.(Number(seek.value)/1000);updateTime()}});
 for(const name of ['playing','play','pause','ended','emptied','error'])audio.addEventListener(name,schedule);
 for(const name of ['timeupdate','durationchange','loadedmetadata'])audio.addEventListener(name,()=>{updateTime();if(!radial&&!radialDismissed&&onHome()&&(!audio.paused||window.SEYVEO_MUSIC?.state?.().homeSession))schedule()});
 document.addEventListener('seyveo:music-state',schedule);document.addEventListener('seyveo:connect-state',()=>{radialSync();updateTime();schedule()});
 document.addEventListener('seyveo:ambient-state',()=>{if(!root.classList.contains('sv-listening-ambient')){radialSync();schedule()}});
 for(const name of ['hashchange','seyveo:route-changed','seyveo:home-weather-position','seyveo:home-shortcuts-layout','seyveo:home-sayvi-arrived','resize'])window.addEventListener(name,schedule,{passive:true});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 const careObserver=new MutationObserver(schedule);if(cluster)careObserver.observe(cluster,{attributes:true,attributeFilter:['data-home-care']});
 const routeClasses=['sv-home-empty-sphere','sv-music-ambient','sv-home-empty-arriving','sv-home-empty-route-exit','sv-home-weather-preview','sv-home-empty-arrived','sv-r162-home-active','seyveo-conversation'];
 const routeState=()=>routeClasses.map(name=>root.classList.contains(name)?'1':'0').join('');let routeClassState=routeState();
 new MutationObserver(()=>{const state=routeState();if(state!==routeClassState){routeClassState=state;schedule()}}).observe(root,{attributes:true,attributeFilter:['class']});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0}else schedule()});
 new MutationObserver(schedule).observe(home,{attributes:true,attributeFilter:['hidden']});
 if(typeof ResizeObserver==='function'){observer=new ResizeObserver(schedule);for(const node of [stage,$('orb'),$('svHomeFavorites')])if(node)observer.observe(node)}
 schedule();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
