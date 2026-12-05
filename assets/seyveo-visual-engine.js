/* SEYVEO Visual Engine — presentation only. Reuses the existing passive output tap.
   No audio graph changes, no WebGL, no filters or particle simulation. */
(()=>{'use strict';
const names=['Жидкий изумруд','Голографическая волна','Кристаллический спектр'];
const palette=['#216d68','#2b8a7b','#4dbb9c','#d9a441','#d75b45'];
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
function crystals(g,bars,bottom,bw,height){
 if(!(height>0&&bw>0))return;
 const step=Math.max(4,Math.min(7,height/24)),gap=Math.min(1.5,step*.24),width=Math.max(1,bw-1.6);
 // Batch each color in a single path. Every segment is bounded by the measured height.
 g.save();
 // The segment color depends only on the height; visit each row once.
 let current=-1,hasPath=false;
 for(let p=0;p<height;p+=step){
  const maxH=Math.min(step-gap,height-p);if(maxH<.5)continue;
  const level=(p+maxH)/height,idx=level>.97?4:level>.88?3:level>.62?2:level>.3?1:0;
  if(idx!==current){if(hasPath){g.fillStyle=palette[current];g.fill()}g.beginPath();current=idx;hasPath=false}
  for(const [x,bh] of bars){
   const sh=Math.min(maxH,bh-p);if(sh<.5)continue;
   g.rect(x-width/2,bottom-p-sh,width,sh);hasPath=true;
  }
 }
 if(hasPath){g.fillStyle=palette[current];g.fill()}
 g.restore();
}
const bands=new Float32Array(8),smooth=new Float32Array(8);
const surfaces=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)');
let raf=0,lastPaint=0,lastSample=-Infinity,lastFrame=0,gap=16.7,active=false;
function playing(){try{return !!(window.SEYVEO_MUSIC?.state?.()?.playing||(()=>{const a=document.getElementById('sayviMusicAudio');return a&&!a.paused&&!a.ended&&!a.error})())}catch{return false}}
function stored(key,fallback){try{const v=localStorage.getItem('seyveo-visual-'+key);return v!==null&&/^[012]$/.test(v)?Number(v):fallback}catch{return fallback}}
function setMode(s,v){s.mode=v;s.node.setAttribute('aria-label',names[v]+'. Нажмите для смены визуализации');s.node.title=names[v]+' · сменить визуализацию';try{localStorage.setItem('seyveo-visual-'+s.key,String(v))}catch{};refresh()}
function mount(parent,key,mode){
 if(!parent||surfaces.has(parent))return;
 const c=document.createElement('canvas'),s={parent,key,mode:stored(key,mode),node:c,w:0,h:0};
 c.className='sv-visual-engine-wave';c.width=1;c.height=1;
 c.style.cssText=key==='lab'?'position:absolute;inset:0;width:100%;height:100%;z-index:0;cursor:pointer;pointer-events:auto;touch-action:manipulation;background:transparent;':'position:absolute;left:8%;bottom:3%;width:84%;height:16%;z-index:2;cursor:pointer;pointer-events:auto;touch-action:manipulation;background:transparent;';
 c.setAttribute('role','button');c.tabIndex=0;
 c.addEventListener('click',e=>{e.stopPropagation();setMode(s,(s.mode+1)%3)});
 c.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();setMode(s,(s.mode+1)%3)}});
 if(key==='lab'){
  // Replace only the old SVG background. Keep the caption and its line-height.
  parent.style.setProperty('background-image','none','important');
  if(getComputedStyle(parent).position==='static')parent.style.position='relative';
  const label=document.createElement('span');label.style.cssText='position:relative;z-index:1;pointer-events:none;';
  while(parent.firstChild)label.append(parent.firstChild);
  parent.append(label);
 }
 parent.append(c);surfaces.set(parent,s);
 c.setAttribute('aria-label',names[s.mode]+'. Нажмите для смены визуализации');c.title=names[s.mode]+' · сменить визуализацию';
}
function discover(){
 for(const [p,s] of surfaces)if(!p.isConnected){s.node.width=s.node.height=1;surfaces.delete(p)}
 const page=document.getElementById('sayviMusicPage');
 mount(page?.querySelector('#sayviMusicStage .sv-now-fallback'),'music',0);
 const lab=document.getElementById('svSoundLabFrame')?.shadowRoot;
 mount(lab?.querySelector('.sv-lab-matter-signature'),'lab',1);
}
function visible(s){
 if(document.hidden||!s.node.isConnected)return false;
 const page=document.getElementById('sayviMusicPage'),dialog=document.getElementById('svSoundLabDialog');
 if(s.key==='lab'&&!dialog?.open)return false;
 if(s.key==='music'&&(dialog?.open||page?.hidden||page?.dataset.musicView!=='player'||page?.classList.contains('sv-music-lyrics-mode')||page?.classList.contains('sv-karaoke-active')||page?.classList.contains('sv-music-radio-player')))return false;
 for(let n=s.node;n;){if(n.hidden)return false;const a=getComputedStyle(n);if(a.display==='none'||a.visibility==='hidden'||Number(a.opacity)===0)return false;const root=n.getRootNode();n=n.parentElement||root.host||null}
 const r=s.node.getBoundingClientRect();return r.width>4&&r.height>4&&r.bottom>0&&r.top<innerHeight;
}
function render(s,t){
 const c=s.node,r=c.getBoundingClientRect(),w=r.width,h=r.height;if(w<4||h<4)return;
 const d=Math.min(2,Math.max(1,devicePixelRatio||1)),pw=Math.round(w*d),ph=Math.round(h*d);
 if(c.width!==pw||c.height!==ph){c.width=pw;c.height=ph}
 const g=c.getContext('2d');if(!g)return;
 g.setTransform(pw/w,0,0,ph/h,0,0);g.clearRect(0,0,w,h);
 const strength=Math.sqrt(smooth.reduce((sum,v)=>sum+v*v,0)/8);
 if(strength<.005)return;
 const time=reduce.matches?0:t/1000;
 // The lab caption is centered; leave an open interval around the actual text.
 const label=s.key==='lab'?s.parent.querySelector('span'):null;
 const reserve=label?Math.min(w*.67,label.getBoundingClientRect().width+18):0;
 const ranges=reserve?[[2,(w-reserve)/2],[(w+reserve)/2,w-2]]:[[4,w-4]];
 for(const [left,right] of ranges){
  const span=right-left;if(span<10)continue;
  const mid=h*.5,amp=h*.41,base=h*.88,n=Math.max(16,Math.min(64,Math.floor(span/3)));
  function level(u){const p=u*7,i=Math.floor(p);return smooth[i]*(1-(p-i))+smooth[Math.min(7,i+1)]*(p-i)}
  function wave(u,j){const env=Math.sin(Math.PI*u);const a=level(u)*.72+strength*.28;return env*a*(.54*Math.sin(u*19-time*3+j*.38)+.31*Math.sin(u*10+time*2+j*.24)+.15*Math.sin(u*31-time*1.6+j*.52))}
  if(s.mode===0){
   const grad=g.createLinearGradient(0,h*.12,0,base);grad.addColorStop(0,'#4dbb9c');grad.addColorStop(.5,'#216d68b0');grad.addColorStop(1,'#216d6800');
   for(let j=2;j>=0;j--){
    g.beginPath();g.moveTo(left,base);
    for(let i=0;i<=n;i++){const u=i/n,y=base-Math.sin(Math.PI*u)*strength*h*.44-wave(u,j)*amp*.85;g.lineTo(left+u*span,y)}
    g.lineTo(right,base);g.closePath();g.globalAlpha=j===0?.95:.33;g.fillStyle=grad;g.fill();
   }
   g.globalAlpha=1;g.beginPath();for(let i=0;i<=n;i++){const u=i/n,y=base-Math.sin(Math.PI*u)*strength*h*.44-wave(u,0)*amp*.85;i?g.lineTo(left+u*span,y):g.moveTo(left,y)}g.strokeStyle='#4dbb9c';g.lineWidth=1;g.stroke();
  }else if(s.mode===1){
   for(let j=0;j<6;j++){
    g.beginPath();for(let i=0;i<=n;i++){const u=i/n,y=mid+wave(u,j)*amp*(.58+j*.15);i?g.lineTo(left+u*span,y):g.moveTo(left,y)}
    g.strokeStyle=j===5?'#4dbb9c':'#216d68';g.globalAlpha=.38+j*.115;g.lineWidth=j===5?1.2:.85;g.stroke();
   }g.globalAlpha=1;
  }else{
   const count=Math.max(8,Math.min(32,Math.floor(span/5))),bw=span/count,bars=[];
   for(let i=0;i<count;i++){const u=i/Math.max(1,count-1);bars.push([left+(i+.5)*bw,level(u)*h*.86])}
   crystals(g,bars,h*.94,bw,h*.86);
  }
 }
}
function stop(){if(raf)cancelAnimationFrame(raf);raf=0;lastFrame=0;lastSample=-Infinity;lastPaint=0;bands.fill(0);smooth.fill(0);for(const s of surfaces.values())s.node.getContext('2d')?.clearRect(0,0,s.node.width,s.node.height)}
let visibleSurfaces=[],lastVisibility=-Infinity;
function refresh(){
 discover();visibleSurfaces=[...surfaces.values()].filter(visible);active=playing()&&!document.hidden&&visibleSurfaces.length>0;
 lastVisibility=performance.now();if(active&&!raf)raf=requestAnimationFrame(tick);if(!active)stop();
}
function tick(t){
 raf=0;if(!active||document.hidden){stop();return}
 if(t-lastVisibility>250){discover();visibleSurfaces=[...surfaces.values()].filter(visible);lastVisibility=t;if(!playing()||!visibleSurfaces.length){active=false;stop();return}}
 if(lastFrame)gap=gap*.9+Math.min(100,t-lastFrame)*.1;lastFrame=t;
 const budget=Number(document.getElementById('svSoundLabFrame')?.dataset.svVisualBudget)||16.7;
 const interval=reduce.matches?100:Math.max(gap>25?33:16.7,budget>=66?66:budget>=33?33:16.7);
 if(t-lastSample>=50){lastSample=t;bands.fill(0);if(!window.SEYVEO_MOBILE_AUDIO?.readOutputSpectrum?.(bands))bands.fill(0)}
 if(t-lastPaint+.6>=interval){lastPaint=t;for(let i=0;i<8;i++){const v=Number.isFinite(bands[i])?clamp(bands[i]):0;smooth[i]+=(v-smooth[i])*(v>smooth[i] ? .5 : .22)}for(const s of visibleSurfaces)render(s,t)}
 raf=requestAnimationFrame(tick);
}
window.SEYVEO_VISUAL_ENGINE=Object.freeze({crystals,refresh});
function init(){
 const page=document.getElementById('sayviMusicPage'),stage=document.getElementById('sayviMusicStage'),dialog=document.getElementById('svSoundLabDialog');
 const ob=new MutationObserver(refresh);
 for(const n of [page,stage,dialog])if(n)ob.observe(n,{attributes:true,attributeFilter:['class','hidden','data-music-view','open'],childList:n===dialog});
 for(const e of ['seyveo:music-state','seyveo:music-view','seyveo:route-changed','visibilitychange'])document.addEventListener(e,refresh);
 for(const e of ['play','playing','pause','ended','emptied','error'])document.addEventListener(e,v=>{if(v.target?.id==='sayviMusicAudio')refresh()},true);
 window.addEventListener('resize',refresh,{passive:true});window.addEventListener('pagehide',stop);window.addEventListener('pageshow',refresh);
 refresh();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
