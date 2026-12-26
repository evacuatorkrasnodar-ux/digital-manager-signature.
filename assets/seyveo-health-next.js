/* SEYVEO Health · isolated UI; existing local journals. */
(function(){
'use strict';
if(window.SEYVEO_HEALTH)return;
// The native modal must live in the document, not inside the isolated tree.
const dialog=document.createElement('dialog');dialog.id='svHealthNewDialog';dialog.setAttribute('aria-label','Здоровье SEYVEO');dialog.hidden=true;
const host=document.createElement('div');host.id='svHealthNewHost';
for(const [k,v] of Object.entries({'position':'fixed','inset':'0','width':'100%','height':'100%','max-width':'none','max-height':'none','margin':'0','padding':'0','border':'0','border-radius':'0','outline':'none','clip-path':'none','mask':'none','-webkit-mask':'none','filter':'none','backdrop-filter':'none','-webkit-backdrop-filter':'none','animation':'none','transition':'none','overflow':'hidden','background':'#f3f5f2','box-shadow':'none','box-sizing':'border-box','min-width':'0','min-height':'0','transform':'none','translate':'none','scale':'1','opacity':'1','visibility':'visible','pointer-events':'auto','display':'none'}))dialog.style.setProperty(k,v,'important');
host.style.cssText='display:block!important;position:relative!important;width:100%!important;height:100%!important;box-sizing:border-box!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:none!important;box-shadow:none!important;pointer-events:auto!important;visibility:visible!important;';
const modalSkin=document.createElement('style');modalSkin.id='svHealthEdgeToEdge';modalSkin.textContent=`
html.sv-health-fullscreen,html.sv-health-fullscreen body{background:var(--sv-porcelain-page,#fbf6f4)!important;background-image:none!important;border:0!important;outline:0!important;box-shadow:none!important;border-radius:0!important}
html.sv-health-fullscreen[data-theme="dark"],html.sv-health-fullscreen[data-theme="dark"] body{background:#102b2c!important}
html.sv-health-fullscreen.sv-health-night,html.sv-health-fullscreen.sv-health-night body{background:#04203a!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog[open]{position:fixed!important;inset:0!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;border:0!important;border-radius:0!important;outline:0!important;box-shadow:none!important;filter:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;clip-path:none!important;mask:none!important;-webkit-mask:none!important;animation:none!important;transition:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog::before,html:root body > dialog#svHealthNewDialog#svHealthNewDialog::after{content:none!important;display:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog::backdrop{background:var(--sv-porcelain-page,#fbf6f4)!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog[data-health-dark]::backdrop{background:#102b2c!important}
html:root body > dialog#svHealthNewDialog#svHealthNewDialog[data-health-night]::backdrop{background:#04203a!important}
`;document.head.append(modalSkin);
let priorThemeColor=null;
function paintHealthViewport(on){
 const html=document.documentElement,meta=document.querySelector('meta[name="theme-color"]');
 if(on){const night=view==='sleep-summary';html.classList.add('sv-health-fullscreen');html.classList.toggle('sv-health-night',night);dialog.toggleAttribute('data-health-night',night);const nextMaterial=night||host.hasAttribute('dark')?'dark':'matte';if(host.dataset.svDockMaterial!==nextMaterial){host.dataset.svDockMaterial=nextMaterial;host.shadowRoot?.querySelector('.pearl-assistant')?.removeAttribute('data-sv-live-dock-ready');}window.SEYVEO_SIGNATURE?.wake?.();const color=night?'#04203a':host.hasAttribute('dark')?'#102b2c':(getComputedStyle(document.documentElement).getPropertyValue('--sv-porcelain-page').trim()||'#fbf6f4');dialog.style.setProperty('background',color,'important');if(meta){if(priorThemeColor===null)priorThemeColor=meta.getAttribute('content')||'';meta.setAttribute('content',color);}}
 else{html.classList.remove('sv-health-fullscreen','sv-health-night');dialog.removeAttribute('data-health-night');if(meta&&priorThemeColor!==null)meta.setAttribute('content',priorThemeColor);priorThemeColor=null;window.SEYVEO_SIGNATURE?.wake?.();}
}
dialog.append(host);document.body.append(dialog);
const root=host.attachShadow({mode:'open'});
const BP='seyveo-life-spaces-v1',WELL='seyveo-private-health-care-v1';
const pad=n=>String(n).padStart(2,'0'),day=(d=new Date())=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-');
const dateText=v=>v&&/^\d{4}-\d{2}-\d{2}$/.test(v)?new Date(v+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'Дата не указана';
const uid=prefix=>prefix+'-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
const read=(key,fallback)=>{const raw=localStorage.getItem(key);return raw===null?fallback:JSON.parse(raw)};
function bpRows(){const all=read(BP,[]);if(!Array.isArray(all))throw Error('journal');return all.filter(x=>x?.space==='health'&&x.kind==='Давление').map(x=>{const m=/^(\d{2,3})\s*\/\s*(\d{2,3})\b/.exec(x.title||'');return m?{...x,s:+m[1],d:+m[2],p:Number.isInteger(x.bpPulse)?x.bpPulse:null}:null}).filter(x=>x&&x.s>x.d&&x.s>=50&&x.s<=300&&x.d>=30&&x.d<=200).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(b.recordedAt||0)-(a.recordedAt||0))}
function wellness(){const w=read(WELL,{});if(!w||typeof w!=='object'||Array.isArray(w))throw Error('journal');return {...w,medications:Array.isArray(w.medications)?w.medications:[],sleep:Array.isArray(w.sleep)?w.sleep:[],pulse:Array.isArray(w.pulse)?w.pulse:[],mood:Array.isArray(w.mood)?w.mood:[],medLogs:w.medLogs&&typeof w.medLogs==='object'?w.medLogs:{},medTakenAt:w.medTakenAt&&typeof w.medTakenAt==='object'?w.medTakenAt:{}}}
function writeWell(change){const w=wellness();change(w);localStorage.setItem(WELL,JSON.stringify(w));window.dispatchEvent(new Event('seyveo:wellness-changed'))}
function pulseRows(){const manual=wellness().pulse.filter(x=>x?.date&&Number.isInteger(x.p)&&x.p>=30&&x.p<=240).map(x=>({...x,source:'Ручной ввод'}));const linked=bpRows().filter(x=>Number.isInteger(x.p)&&x.p>=30&&x.p<=240).map(x=>({...x,source:'Измерение давления'}));return [...manual,...linked].sort((a,b)=>String(b.date).localeCompare(String(a.date))||(b.recordedAt||0)-(a.recordedAt||0))}
function writeBP(s,d,p){const rows=read(BP,[]);if(!Array.isArray(rows)||rows.length>=240)throw Error('limit');rows.push({id:uid('space'),space:'health',kind:'Давление',title:s+'/'+d,date:day(),detail:'',bpPulse:p,recordedAt:Date.now(),repeatOf:'',yearless:false});localStorage.setItem(BP,JSON.stringify(rows));window.dispatchEvent(new Event('seyveo:spaces-changed'))}
const paths={mic:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6',send:'M12 19V5m-6 6 6-6 6 6',search:'M20 20l-4.5-4.5M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',back:'m14.5 5-7 7 7 7',plus:'M12 5v14M5 12h14',heart:'M20 8c0 4-8 10-8 10S4 12 4 8a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 8Z',pressure:'M3 12h4l3-6 4 12 3-6h4',moon:'M20 15a8.5 8.5 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z',pill:'M5 12l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7Zm4-4 7 7',file:'M7 3h7l4 4v14H7zM14 3v5h4M10 12h5m-5 4h5',chevron:'m9 6 6 6-6 6',chart:'M4 19V5m0 14h16M8 15l4-5 4 3 4-6',share:'M12 15V3m-4 4 4-4 4 4M5 13v7h14v-7',lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5z'};
paths.pulseHeart=paths.heart+' M6.8 11.6h2.4l1.5-3.1 2.2 6 1.4-2.9h2.8';
paths.cycle='M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2ZM3 10h18M8 3v4m8-4v4M12 17s-3-2-3-4a1.7 1.7 0 0 1 3-.8 1.7 1.7 0 0 1 3 .8c0 2-3 4-3 4Z';
// The five approved summary icons use the same thin green outline as the
// reference. Keep the existing gradients/icons on all other health views.
const summaryReferencePaths={
 'summary-pressure':'M12 21.3C9.4 19 2 13.5 2 8.3 2 3.8 7.3 1.7 10.6 5L12 6.5 13.4 5C16.7 1.7 22 3.8 22 8.3c0 5.2-7.4 10.7-10 13ZM5.2 11.6h4l2-4.1 2.8 7.8 1.8-3.7h3',
 'summary-sleep':'M12.1 2.2a9.9 9.9 0 1 0 9.7 13.5A8.1 8.1 0 0 1 12.1 2.2Z',
 'summary-meds':'M5.05 13.15a4.5 4.5 0 0 0 6.36 6.36l8.1-8.1a4.5 4.5 0 0 0-6.36-6.36ZM9.1 9.1l6.36 6.36',
 'summary-mood':'M12 2a10 10 0 1 1 0 20 10 10 0 1 1 0-20ZM8.3 9.2h.1m7.2 0h.1M7.6 13.6c1 2 2.6 3.1 4.4 3.1s3.4-1.1 4.4-3.1',
 'summary-passport':'M8 5.9V3.8c0-.7.6-1.3 1.3-1.3h5.4c.7 0 1.3.6 1.3 1.3v2.1M3.3 5.9h17.4c.9 0 1.6.7 1.6 1.6v12.4c0 .9-.7 1.6-1.6 1.6H3.3c-.9 0-1.6-.7-1.6-1.6V7.5c0-.9.7-1.6 1.6-1.6ZM12 10v7.4M8.3 13.7h7.4'
};
let glyphId=0;
const ico=n=>{if(typeof summaryReferencePaths!=='undefined'&&summaryReferencePaths[n])return '<svg class="health-glyph health-reference-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-summary-icon="'+n+'"><path d="'+summaryReferencePaths[n]+'"/></svg>';const id='sv-health-jade-'+(++glyphId);return '<svg class="health-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop class="glyph-lit" offset="0"/><stop class="glyph-mid" offset=".46"/><stop class="glyph-deep" offset="1"/></linearGradient></defs><path stroke="url(#'+id+')" d="'+paths[n]+'"/></svg>'};
root.innerHTML=`<style>
:host{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
*,*::before,*::after{box-sizing:border-box}
#healthScreen{--ink:#172522;--muted:#53655e;--green:#145b4c;--paper:#f3f5f2;--soft:#e9efea;--line:#d3dcd6;--face:var(--sv-volume-card-face,#f7f8fa);--edge:var(--sv-volume-card-edge,1px solid #d5d9de);--shadow:var(--sv-volume-card-shadow,0 8px 24px #17252212);position:relative;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:var(--paper);color:var(--ink);font:inherit;overflow:hidden;pointer-events:auto;border-radius:0;outline:0;box-shadow:none}
:host([dark]) #healthScreen{--paper:#102b2c;--soft:#183736;--line:#34514d;--ink:#f3f8f5;--muted:#b5cbc3;--green:#a4e5d0;--face:#203c3a;--edge:1px solid #3c5752;--shadow:0 6px 20px #0002}
/* Full-bleed page, with the original content inset and a single fixed matte header. */
.shell{--gutter:clamp(16px,4vw,36px);--health-nav-top:calc(6px + env(safe-area-inset-top,0px));--head-height:calc(var(--health-nav-top) + var(--sv-header-slot,44px) + 6px);height:100%;display:flex;flex-direction:column;max-width:920px;margin:auto;padding:0 var(--gutter);border:0;border-radius:0;box-shadow:none}
header{position:relative;z-index:3;display:grid;grid-template-columns:var(--sv-header-symmetric-grid,44px minmax(0,1fr) 44px);align-items:center;gap:var(--sv-header-gap,8px);height:var(--head-height);padding:var(--health-nav-top) 0 6px;margin-left:var(--health-nav-left,0px);margin-right:var(--health-nav-right,0px);flex:0 0 var(--head-height);border:0;box-shadow:none;background:transparent}
.health-header-glass{position:absolute;inset:0 calc(-1 * var(--gutter)) -6px;z-index:0;pointer-events:none;background:rgba(248,250,249,.32);-webkit-backdrop-filter:blur(16px) saturate(135%);backdrop-filter:blur(16px) saturate(135%);border:0;border-radius:0;outline:0;box-shadow:none;-webkit-mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 18px),transparent 100%);mask-image:linear-gradient(to bottom,#000 0,#000 calc(100% - 18px),transparent 100%)}
header>.circle,header>h1{position:relative;z-index:1}
/* The scroll surface must paint below the actual blur layer, not behind an opaque dock token. */
main{position:relative;z-index:0;background:transparent}
:host([dark]) .health-header-glass{background:rgba(24,27,28,.78)}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.health-header-glass{background:rgba(248,250,249,.84)}:host([dark]) .health-header-glass{background:rgba(24,27,28,.88)}}
@media(prefers-reduced-transparency:reduce){.health-header-glass{background:var(--paper);-webkit-backdrop-filter:none;backdrop-filter:none;-webkit-mask-image:none;mask-image:none;inset-block-end:0}}
header h1{font-size:var(--sv-header-title-size,20px);text-align:center;margin:0;letter-spacing:var(--sv-header-title-tracking,-.02em);font-weight:var(--sv-header-title-weight,590);line-height:var(--sv-header-title-leading,1.2)}
button,input,select{font:inherit;color:inherit}button{cursor:pointer;appearance:none;border:0;background:none;-webkit-tap-highlight-color:transparent}
button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--green);outline-offset:3px}
svg{width:22px;height:22px;display:block;flex:none}
.circle,.action,.health-tabs{background:var(--face);border:var(--edge);box-shadow:var(--shadow)}
.circle{width:44px;height:44px;display:grid;place-items:center;border-radius:50%;padding:0}
/* Only the dock has a recessed interaction. Other buttons keep their idle material. */
.circle:active,.action:active{box-shadow:var(--shadow)}
 .health-tabs .tab[aria-pressed=true]{box-shadow:inset 0 2px 5px #17252224,inset 0 -1px 2px #ffffff90}
main{flex:1;min-height:0;overflow:auto;scrollbar-width:none;margin-top:calc(-1 * var(--head-height));padding:calc(var(--head-height) + 10px) 0 calc(var(--dock-size) + var(--dock-bottom) + 24px);scroll-padding-top:calc(var(--head-height) + 10px);scroll-padding-bottom:calc(var(--dock-size) + var(--dock-bottom) + 24px);overscroll-behavior:contain;border:0;outline:0;box-shadow:none}
main::-webkit-scrollbar{display:none}
h2,h3,p{margin:0}h2{font-size:27px;font-weight:650;letter-spacing:-.85px}h3{font-size:17px;font-weight:650;letter-spacing:-.3px}
.muted{color:var(--muted);font-size:13px;font-weight:400;line-height:1.5}.intro{margin:4px 0 20px}.summary-date{margin:4px 0 16px}.intro p{margin-top:5px}
.hero{background:transparent;border-radius:0;padding:4px 0 8px;margin:0 0 12px;display:flex;gap:11px;align-items:center}
.orb{width:42px;height:42px;flex:none;border-radius:50%;background:radial-gradient(circle at 30% 20%,#f3ffff 0,#c6e4da 27%,#216d68 65%,#0f4640 90%);overflow:hidden}
.hero .orb{width:35px;height:35px}.hero>div:nth-child(2){min-width:0;flex:1}.hero h3{font-size:15px;line-height:1.3;margin-bottom:3px}.hero p{font-size:13px;color:var(--ink);font-weight:400;line-height:1.48}.hero[data-level=urgent]{display:grid;grid-template-columns:32px minmax(0,1fr);column-gap:9px;row-gap:5px;align-items:center;background:transparent;padding:2px 0 0;margin-bottom:8px;border-radius:0}.hero[data-level=urgent] .orb{width:32px;height:32px;margin:0}.hero[data-level=urgent] .hero-guidance{grid-column:1/-1}.hero[data-level=urgent] .health-details{grid-column:1/-1;margin:0}.hero[data-level=urgent] .hero-guidance{font-size:12px;line-height:1.42}.hero .urgent-heading{font-size:13px;font-weight:650;color:var(--ink);margin:2px 0}.hero .health-details{margin-top:4px;font-size:11px;color:var(--muted)}.hero .health-details summary{cursor:pointer;color:var(--green);min-height:28px;display:flex;align-items:center;width:max-content;max-width:100%;text-decoration:none}.hero .health-details summary::after{content:' ›';margin-left:4px}.hero .health-details[open] summary::after{transform:rotate(90deg)}.hero .health-details p{margin:3px 0}.hero h3{color:var(--green)}.hero[data-level=urgent] .urgent-heading{color:#a63b30}:host([dark]) .hero[data-level=urgent] .urgent-heading{color:#ffac98}.hero .health-source{display:inline-block;margin-top:5px;font-size:11px;color:var(--green);text-decoration:underline}.summary-date{margin-bottom:6px}.summary-grid{margin-bottom:7px;gap:7px}.summary-surface{padding:0;border-radius:0;background:transparent}.summary-surface .summary-grid{margin:0}.summary-surface .mood-shortcut{margin-top:7px;background:var(--paper);padding:9px 11px;border:0;border-radius:17px;min-height:53px}.summary-surface .mood-shortcut .symbol{width:32px;height:32px;color:#7463a5}.summary-surface .mood-shortcut .symbol svg{width:18px;height:18px}.summary-surface .mood-shortcut small{margin-top:1px}:host([dark]) .summary-surface{background:transparent}
.sectionHead{display:flex;justify-content:space-between;align-items:center;margin:17px 0 8px}
.grid{display:grid;grid-template-columns:minmax(0,1fr);gap:10px}
.metric{--metric-accent:var(--green);min-width:0;text-align:left;background:var(--paper);border:0;border-radius:17px;padding:9px 12px;min-height:68px;display:grid;grid-template-columns:minmax(0,1fr) minmax(60px,28%);grid-template-rows:auto 1fr;column-gap:6px;row-gap:3px;position:relative;box-shadow:0 1px 5px #17252206}.metric[data-go=pulse]{--metric-accent:#93485e}.metric:is([data-go=sleep],[data-go=sleep-history]){--metric-accent:#665395}.metric[data-go=meds]{--metric-accent:#276c80}.metric[data-level=attention]{--metric-accent:#865317}.metric[data-level=urgent]{--metric-accent:#a43b30}:host([dark]) .metric[data-go=pulse]{--metric-accent:#e0a1b4}:host([dark]) .metric:is([data-go=sleep],[data-go=sleep-history]){--metric-accent:#bca9ed}:host([dark]) .metric[data-go=meds]{--metric-accent:#84cbdf}:host([dark]) .metric[data-level=attention]{--metric-accent:#edbb76}:host([dark]) .metric[data-level=urgent]{--metric-accent:#ffac98}
.metric .top{grid-column:1;grid-row:1;display:flex;align-items:center;gap:6px;color:var(--metric-accent);font-weight:600;font-size:13px}.metric .top svg{width:16px;height:16px;color:inherit}
.metric-reading{grid-column:1;grid-row:2;align-self:center;display:flex;align-items:baseline;gap:6px;flex-wrap:wrap;min-width:0}.metric .value{font-size:clamp(21px,5.3vw,26px);font-weight:650;letter-spacing:-.65px;font-variant-numeric:tabular-nums;white-space:nowrap;line-height:1.13}.metric[data-empty] .value{font-size:14px;font-weight:550;letter-spacing:0;color:var(--muted);white-space:normal}
.metric .unit{font-size:11px;color:var(--muted);line-height:1.25}.metric[data-empty] .unit{display:none}.metric .arrow{grid-column:2;grid-row:1;justify-self:end;color:var(--muted)}.arrow svg{width:14px;height:14px}
.row{display:flex;align-items:center;gap:12px;width:100%;text-align:left;padding:13px 0;border-bottom:1px solid var(--line)}
.row:last-child{border-bottom:0}.row .symbol{width:40px;height:40px;display:grid;place-items:center;border-radius:50%;background:var(--soft);color:var(--green);flex:none}
.row .info{flex:1;min-width:0;overflow-wrap:anywhere}.row strong{display:block;font-size:15px;font-weight:600}.row small{display:block;font-size:12px;color:var(--muted);margin-top:3px;line-height:1.4}.row>svg{width:16px;color:var(--muted)}
.action{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:44px;border-radius:999px;color:var(--green);font-weight:600;padding:10px 15px;margin-top:12px}
.action svg{width:18px;height:18px}
/* No footer or backing plate: the two floating controls are independent siblings of the scroll surface. */
.shell{--dock-size:58px;--dock-gap:12px;--dock-bottom:max(10px,env(safe-area-inset-bottom,0px));--dock-total:min(224px,calc(100% - 2 * var(--gutter)));--health-dock-right:max(var(--sv-feng-side,clamp(14px,5vw,22px)),env(safe-area-inset-right,0px))}
.health-tabs,.health-search-native{position:absolute;bottom:var(--dock-bottom);z-index:4}
.health-tabs{left:max(var(--sv-feng-side,clamp(14px,5vw,22px)),env(safe-area-inset-left,0px));right:auto}
.health-search-native{right:var(--health-dock-right)}
.health-search-native::before,.health-search-native::after,.health-tabs::before,.health-tabs::after{content:none;display:none}
.health-tabs{height:var(--dock-size);display:flex;align-items:stretch;border-radius:999px;padding:3px 6px;gap:4px;width:calc(var(--dock-total) - var(--dock-size) - var(--dock-gap));min-width:0}.dock-search{flex:0 0 var(--dock-size);width:var(--dock-size);height:var(--dock-size);color:var(--green)}.dock-search svg{width:24px;height:24px;pointer-events:none}.dock-search{touch-action:manipulation;pointer-events:auto!important}.health-search-native{width:var(--dock-size);height:var(--dock-size);margin:0;padding:0;border:0;outline:0;border-radius:0;background:none;box-shadow:none;pointer-events:auto!important}.health-search-native>summary{list-style:none;cursor:pointer;position:relative;z-index:5;pointer-events:auto!important;touch-action:manipulation}.health-search-native>summary::-webkit-details-marker{display:none}.health-search-native>summary::marker{content:""}.health-search-native[open]>summary{box-shadow:inset 0 2px 5px #17252224,inset 0 -1px 2px #ffffff90}.health-search-native:not([open])>.health-search-sheet{display:none!important}.health-search-sheet{position:absolute;z-index:4;bottom:calc(var(--dock-size) + 12px);right:0;left:auto;transform:none;width:min(440px,calc(100vw - 2 * var(--gutter)));max-height:calc(100dvh - 120px);overflow:auto;overscroll-behavior:contain;background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:24px;padding:18px;box-shadow:0 8px 40px #17252226;pointer-events:auto!important}.health-search-sheet .intro{margin:0 0 10px}.health-search-sheet h2{font-size:20px}.tab{min-width:0}
.tab{flex:1;display:grid;justify-items:center;align-content:center;gap:2px;border-radius:999px;padding:6px;font-size:11px;color:var(--muted);min-height:0;line-height:1.15;transition:box-shadow .16s ease,color .16s ease}.tab svg{width:21px;height:21px}.tab[aria-pressed=true]{color:var(--green);font-weight:650}
.panel{padding:18px;background:var(--soft);border-radius:20px;margin-top:14px}.panel h3{margin-bottom:10px}
.fields{display:grid;gap:13px;margin:15px 0}.fields.three{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
label{display:grid;gap:6px;font-size:12px;color:var(--muted);min-width:0}
input,select{width:100%;min-width:0;background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:12px 10px;min-height:44px;font-size:16px}
.fields.three input{text-align:center;font-size:23px;padding:9px 3px;font-variant-numeric:tabular-nums}
/* Health measurement picker: three independent native scroll surfaces. */
.bp-instructions{margin:4px 0 16px}
.bp-picker-panel{padding:16px 0 4px;background:transparent;margin-top:0;max-width:560px;margin-inline:auto}
.bp-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;position:relative;margin:0 0 12px}
.bp-column{min-width:0;text-align:center}
.bp-column-title{display:block;color:var(--ink);font-weight:600;font-size:13px;margin:0 0 10px}
.bp-column-unit{display:block;color:var(--muted);font-size:11px;margin:9px 0 0}
/* Shared SEYVEO_WHEEL lives inside a shadow root: mirror its V70 visual rules here. */
.bp-wheel-frame{position:relative;min-width:0;height:200px}
.bp-wheel.sv-unified-wheel{box-sizing:border-box;display:block;position:relative;min-width:0;width:100%;height:200px;min-height:200px;max-height:200px;overflow-x:hidden;overflow-y:auto;overscroll-behavior:contain;scroll-snap-type:y mandatory;scroll-padding:80px 0;padding:80px 0;margin:0;border:0;border-radius:14px;background:transparent;box-shadow:none;scrollbar-width:none;-webkit-overflow-scrolling:touch;touch-action:pan-y}
.bp-wheel::-webkit-scrollbar{display:none}
.bp-wheel:focus-visible{outline:2px solid var(--green);outline-offset:2px}
.bp-wheel>.sv-unified-wheel-option{box-sizing:border-box;display:flex;align-items:center;justify-content:center;width:100%;height:40px;min-height:40px;max-height:40px;padding:0 4px;margin:0;border:0;border-radius:12px;background:transparent;box-shadow:none;scroll-snap-align:center;flex:none;font:500 26px/1.15 system-ui,-apple-system,sans-serif;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap;transition:opacity .1s,transform .1s;transform-origin:center}
.bp-wheel>.sv-unified-wheel-option[data-distance="1"]{opacity:.55;transform:scale(.9)}
.bp-wheel>.sv-unified-wheel-option[data-distance="2"]{opacity:.28;transform:scale(.8)}
.bp-wheel>.sv-unified-wheel-option[data-distance="3"]{opacity:.12;transform:scale(.75)}
.bp-wheel>.sv-unified-wheel-option.is-selected{opacity:1;transform:scale(1);background:var(--sv-wheel-selection-fill,rgba(115,127,145,.15));font-weight:600;color:var(--green)}
@media(prefers-reduced-motion:reduce){.bp-wheel>.sv-unified-wheel-option{transition:none}}
.med-time-trigger{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-height:44px;padding:10px 14px;border:var(--edge);border-radius:999px;background:var(--face);box-shadow:var(--shadow);color:var(--green);font:inherit;font-weight:500;font-size:16px;font-variant-numeric:tabular-nums}
.med-time-trigger svg{width:18px;height:18px}
.med-time-picker{padding:10px 12px 12px;background:var(--paper);border:1px solid var(--line);border-radius:24px;margin-top:8px;box-shadow:0 6px 20px #17252212}
.med-time-picker[hidden]{display:none}
.med-time-picker .bp-picker{grid-template-columns:repeat(2,minmax(0,1fr));max-width:320px;margin:0 auto 6px}
.med-time-picker .action{margin:8px 0 0}
.sleep-date-picker .bp-picker{grid-template-columns:repeat(3,minmax(0,1fr));max-width:380px}
.sleep-date-picker .bp-wheel>.sv-unified-wheel-option{font-size:clamp(16px,5vw,25px)}
.sleep-hours-picker .bp-picker{grid-template-columns:minmax(0,1fr);max-width:160px}
.sleep-quality{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;padding:4px;border-radius:999px;background:var(--face);border:var(--edge)}
.sleep-quality button{min-width:0;min-height:44px;padding:6px 2px;border-radius:999px;color:var(--muted);font-size:clamp(11px,3.3vw,13px);line-height:1.2}
.sleep-quality button[aria-pressed=true]{background:var(--paper);color:var(--green);font-weight:600;box-shadow:0 2px 6px #17252212}
.sleep-form .status:empty{display:none}
.sleep-picker-error{margin:6px 0;color:#b45442;font-size:12px;line-height:1.4}
.bp-picker-panel .action:disabled{opacity:.48;cursor:default}
.bp-picker-panel .status:empty{display:none}
@media(max-width:350px){.bp-picker{gap:4px}.bp-column-title{font-size:12px}.bp-wheel>.sv-unified-wheel-option{font-size:23px}}
@media(prefers-reduced-motion:reduce){.bp-wheel{scroll-behavior:auto}}
.health-period{width:100%;margin:5px 0 16px}.health-period button{flex:1;padding:7px 3px;white-space:nowrap;min-width:0;font-size:clamp(10px,2.9vw,13px)}
.pressure-overview{margin:8px 0 16px}.pressure-values{display:grid;grid-template-columns:1fr 1fr;gap:12px}.pressure-stat{min-width:0}.pressure-label{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px}.pressure-label i{width:8px;height:8px;background:var(--ink);border-radius:50%;display:block}.pressure-label i.diastolic{background:var(--green);border-radius:1px;transform:rotate(45deg)}.pressure-number{display:block;font-size:clamp(25px,7vw,38px);font-weight:620;letter-spacing:-1.6px;font-variant-numeric:tabular-nums;white-space:nowrap;margin:5px 0 1px}.pressure-stat small{font-size:11px}.pressure-date{margin:12px 0 5px}
.pressure-chart{width:100%;height:auto;max-height:340px;overflow:visible}.chart-grid{stroke:var(--line);stroke-width:1}.chart-vertical{stroke-dasharray:3 3}.chart-tick{fill:var(--muted);font-size:10px;font-family:inherit}.chart-pair{stroke:var(--green);stroke-width:1.2;opacity:.19}.chart-systolic{fill:var(--ink)}.chart-diastolic{fill:var(--green)}.pressure-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:12px 14px;border-radius:20px;background:var(--soft);font-size:13px}.pressure-empty{padding:24px 0}
.metric-spark{grid-column:2;grid-row:2;align-self:center;justify-self:end;width:100%;max-width:88px;color:var(--metric-accent)}.metric-spark svg{width:100%;height:auto;overflow:visible}.metric-spark .spark-guide{stroke:currentColor;stroke-width:.65;opacity:.13;fill:none}.metric-spark .spark-line{fill:none;stroke:currentColor;stroke-width:1.35;stroke-linecap:round;stroke-linejoin:round}.metric-spark .spark-dot{stroke:var(--paper);stroke-width:1.2;fill:currentColor}.metric .metric-time{grid-column:2;grid-row:1;justify-self:end;align-self:center;color:var(--muted);font-size:11px;font-weight:500;padding-right:17px;white-space:nowrap}.metric-progress{grid-column:2;grid-row:2;align-self:center;justify-self:end;width:34px;height:34px}.metric-progress svg{width:100%;height:100%}.metric .unit{padding-right:4px}
.med-calendar-head{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;text-align:center;margin:0 0 8px}.calendar-arrow{height:44px;display:grid;place-items:center;color:var(--green)}.calendar-arrow:disabled{opacity:.3}.med-calendar-strip{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding:4px 0 10px}.med-calendar-day{display:grid;justify-items:center;gap:6px;min-width:0;padding:7px 0 5px;border-radius:20px;min-height:75px;color:var(--muted)}.med-calendar-day small{font-size:11px}.med-calendar-day[aria-pressed=true]{background:var(--soft);color:var(--green)}.med-calendar-day:disabled{opacity:.45}.med-day-number{font-size:15px;font-weight:600}.med-day-progress{height:7px;width:7px;background:var(--line);border-radius:50%}.med-day-progress.has-dose{background:#83b9aa}.med-day-progress.complete{background:var(--green)}
.med-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;padding:11px 13px;margin:8px 0;border-radius:19px;background:#327c9210}.med-item.is-taken{background:var(--paper);border:1px solid var(--line)}.med-item-time{font-size:12px;color:var(--muted);font-weight:600;grid-column:1/-1}.med-item-info{display:flex;align-items:center;gap:10px;min-width:0;overflow-wrap:anywhere}.med-pill{width:37px;height:37px;display:grid;place-items:center;background:var(--paper);color:var(--green);border-radius:50%;flex:none}.med-item-info strong,.med-item-info small{display:block}.med-item-info strong{font-size:15px}.med-item-info small{font-size:12px}.med-mark{align-self:center;background:var(--paper);max-width:110px}
/* Mood: one responsive vector sculpture, no stacked circular CSS layers. */
.mood-panel{background:transparent;padding:0;max-width:460px;margin:0 auto}
.mood-body{text-align:center}
.mood-question{text-align:center;font-size:clamp(17px,4.6vw,22px);font-weight:620;letter-spacing:-.4px;line-height:1.28;max-width:300px;margin:8px auto 0}
.mood-orb{width:min(68vw,30vh,244px);min-width:132px;aspect-ratio:1;margin:13px auto 9px;display:grid;place-items:center}
.mood-orb svg{width:100%;height:100%;overflow:visible;transform-origin:50% 50%;animation:svMoodBreath 6s ease-in-out 2}
@keyframes svMoodBreath{0%,100%{transform:scale(1)}50%{transform:scale(1.018)}}
.mood-orb:active svg{animation-play-state:paused}
@media(prefers-reduced-motion:reduce){.mood-orb svg{animation:none}}
.mood-orb stop{transition:stop-color .28s ease}
.mood-name{font-size:clamp(19px,5.2vw,24px);font-weight:630;letter-spacing:-.5px;margin:0 0 2px}
.mood-range{appearance:none;-webkit-appearance:none;display:block;width:100%;height:44px;min-height:44px;border:0;background:transparent;padding:0;margin:6px 0 0;cursor:pointer}
.mood-range::-webkit-slider-runnable-track{height:6px;border-radius:999px;border:0;background:linear-gradient(to right,var(--mood-control-color,#216d68) 0%,var(--mood-control-color,#216d68) var(--mood-progress,50%),var(--mood-track,#216d681e) var(--mood-progress,50%),var(--mood-track,#216d681e) 100%)}
.mood-range::-webkit-slider-thumb{appearance:none;-webkit-appearance:none;box-sizing:border-box;width:24px;height:24px;border-radius:50%;border:1px solid #969da5;background:url('assets/seyveo-chrome-slider-thumb.webp') center/100% 100% no-repeat,#eef0f2;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 1px 2px rgba(20,37,49,.35),0 2px 3px rgba(32,43,53,.16);margin-top:-9px}
.mood-range::-moz-range-track{height:6px;border-radius:999px;background:var(--mood-track,#216d681e)}
.mood-range::-moz-range-progress{height:6px;border-radius:999px;background:var(--mood-control-color,#216d68)}
.mood-range::-moz-range-thumb{box-sizing:border-box;width:24px;height:24px;border-radius:50%;border:1px solid #969da5;background:url('assets/seyveo-chrome-slider-thumb.webp') center/100% 100% no-repeat,#eef0f2;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 1px 2px rgba(20,37,49,.35),0 2px 3px rgba(32,43,53,.16)}
.mood-range:focus-visible{outline:2px solid var(--green);outline-offset:-2px;border-radius:999px}
.mood-labels{display:flex;justify-content:space-between;font-size:10px;color:var(--muted);gap:8px}
.mood-note{text-align:left;margin:12px 0 8px}
.mood-note textarea{font:inherit;font-size:16px;color:var(--ink);border:0;border-radius:15px;background:#ffffff75;padding:10px;resize:none;width:100%;min-height:54px}
.mood-note textarea:focus{outline:none;box-shadow:inset 0 0 0 1px var(--green)}
.mood-record-note{white-space:pre-wrap;overflow-wrap:anywhere}
.mood-panel>.action{background:var(--mood-track,#216d681e);border:0;box-shadow:none;border-radius:15px;min-height:44px;margin:8px 0 0;font-size:15px}
.mood-panel>.status:empty{display:none}
.mood-panel>.privacy{margin-top:9px;text-align:center}
.mood-diary{max-width:460px;margin:10px auto 0;border-top:1px solid var(--line)}
.mood-diary>summary{list-style:none;cursor:pointer;min-height:44px;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600;gap:8px}
.mood-diary>summary::-webkit-details-marker{display:none}
.mood-diary>summary::after{content:'›';font-size:19px;color:var(--muted);transition:transform .15s ease}
.mood-diary[open]>summary::after{transform:rotate(90deg)}
:host([dark]) .mood-note textarea{background:var(--soft)}
@media(prefers-reduced-motion:reduce){.mood-orb stop,.mood-diary>summary::after{transition:none}}
.status{color:var(--green);font-size:13px;line-height:1.5;min-height:18px;margin:9px 0}.status.error{color:#b45442}
.alert{padding:12px;border:1px solid #b45442;border-radius:12px;line-height:1.5;font-size:13px;margin-top:12px}.alert[hidden]{display:none}
.period{display:flex;gap:3px;border-radius:999px;background:var(--soft);padding:3px;margin:12px 0;width:max-content;max-width:100%}.period button{border-radius:999px;min-height:40px;padding:8px 13px;font-size:12px}.period button[aria-pressed=true]{background:var(--paper);color:var(--green);font-weight:650}
.plot{display:block;width:100%;height:145px;margin:12px 0;color:var(--green)}.legend{font-size:12px;color:var(--muted);display:flex;gap:14px}
.log{font-variant-numeric:tabular-nums}.mini{border-radius:999px;border:1px solid var(--line);padding:9px 12px;min-height:40px;font-size:12px;color:var(--green);flex:none}
.privacy{font-size:11px;color:var(--muted);line-height:1.55;margin-top:22px}
.search-form{display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:center;gap:8px;margin:12px 0}.search-form input{border-radius:999px;padding-inline:16px;background:var(--face);border:var(--edge);box-shadow:var(--shadow)}.search-form .circle{color:var(--green);touch-action:manipulation;pointer-events:auto!important}.search-form .circle svg{pointer-events:none}.search-form .circle:disabled{opacity:.55;cursor:wait}.search-form .circle[aria-pressed=true]{color:var(--green);outline:2px solid var(--green);outline-offset:2px}.health-search-submit{grid-column:1/-1;justify-self:end}.health-search-submit[hidden]{display:none!important}.search-form input::placeholder{font-size:clamp(13px,3.8vw,16px)}.search-result{display:block;color:var(--ink);text-decoration:none;padding:14px 0;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.search-result strong{display:block;font-size:15px;line-height:1.4}.search-result small{display:block;color:var(--muted);font-size:12px;line-height:1.5;margin-top:4px}.search-result:focus-visible{outline:2px solid var(--green);outline-offset:3px}.search-hint{margin:12px 0}.search-result:hover strong{color:var(--green)}
@media(min-width:650px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}.metric{min-height:78px}.hero{padding:8px 0}.fields.three{max-width:540px}}
@media(max-width:350px){.metric{padding:10px}.metric .value{font-size:21px}.shell{--gutter:12px}}
.health-search-trigger{position:absolute;bottom:var(--dock-bottom);right:var(--health-dock-right);z-index:4}
:host([search-open]) .health-tabs,:host([search-open]) .health-search-trigger{visibility:hidden;opacity:0;pointer-events:none}
/* Single continuous surface; no enclosing card group or extra backdrop layer. */
:host(:not([dark])) #healthScreen[data-view=summary]{background:var(--paper)}
#healthScreen[data-view=summary] .health-header-glass{display:none}
#healthScreen[data-view=summary] header{background:transparent}
#healthScreen[data-view=summary] main{margin-top:0;padding-top:2px;scroll-padding-top:2px}
#healthScreen[data-view=summary] .summary-date{font-size:12px;font-weight:500;line-height:1.4;margin:0 0 6px}
:host(:not([dark])) #healthScreen[data-view=summary] .summary-date{color:#394943}
:host(:not([dark])) #healthScreen[data-view=summary] .hero h3{color:#174c48}
:host(:not([dark])) #healthScreen[data-view=summary] .hero .health-details summary,:host(:not([dark])) #healthScreen[data-view=summary] .hero .health-source{color:#174c48}
#healthScreen[data-view=summary] .hero{margin:0 0 6px;padding:2px 0 0}
#healthScreen[data-view=summary] .hero[data-level=urgent]{row-gap:3px;column-gap:8px}
#healthScreen[data-view=summary] .hero-guidance{color:var(--ink);font-size:13px;line-height:1.45;max-width:70ch}
#healthScreen[data-view=summary] .hero .health-details summary{width:fit-content;padding:3px 4px 3px 0}
#healthScreen[data-view=summary] .health-details summary{min-height:28px;font-size:12px}
#healthScreen[data-view=summary] .sectionHead{margin:12px 0 7px}
#healthScreen[data-view=summary] .sectionHead h3{font-size:17px}
#healthScreen[data-view=summary] .metric{box-shadow:none;padding:9px 12px;border-radius:16px;min-height:65px}
#healthScreen[data-view=summary] .metric .value{font-size:clamp(22px,5.1vw,27px)}
#healthScreen[data-view=summary] .metric[data-empty] .value{font-size:12px;font-weight:400;line-height:1.4}
#healthScreen[data-view=summary] .metric .top{font-size:15px;font-weight:600;letter-spacing:-.15px;line-height:1.25;color:var(--ink);gap:8px}
#healthScreen[data-view=summary] .metric .unit{font-size:12px;font-weight:400}
#healthScreen[data-view=summary] .summary-surface :is(.mood-shortcut,.cycle-shortcut){margin-top:7px;background:var(--paper);border:0;border-radius:16px;min-height:49px;padding:8px 11px}
@media(min-width:650px){#healthScreen[data-view=summary] .metric{min-height:82px}}
#healthScreen[data-view=summary] .summary-grid{gap:7px}
#healthScreen[data-view=summary] .mood-shortcut .symbol{background:#7463a510}
#healthScreen[data-view=summary] .cycle-shortcut .symbol{width:32px;height:32px;color:var(--green)}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .info strong{font-size:15px;font-weight:600;letter-spacing:-.15px;line-height:1.25}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .info small{font-size:12px;line-height:1.4}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut)>svg{width:14px}
/* One icon scale and stroke across all summary cards. No separate icon discs. */
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .symbol{width:18px;height:18px;background:transparent;border-radius:0}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut){gap:8px}
#healthScreen[data-view=summary] :is(.metric .top,.mood-shortcut .symbol,.cycle-shortcut .symbol) svg{width:18px;height:18px;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
#healthScreen[data-view=summary] .metric .top svg{color:var(--metric-accent)}
#healthScreen[data-view=summary] .summary-surface :is(.mood-shortcut,.cycle-shortcut){padding-inline:12px}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .info strong{color:var(--ink)}
#healthScreen[data-view=summary] .metric[data-empty] .value{font-weight:500}
#healthScreen[data-view=summary] .privacy{margin-top:12px}
:host(:not([dark])) #healthScreen[data-view=mood]{background:radial-gradient(ellipse at 50% 34%,var(--mood-glow,#e0ebc9) 0,transparent 56%),linear-gradient(165deg,var(--mood-bg,#e1ece1) 0,#f6f7ef 68%,#fff 100%)}
:host(:not([dark])) #healthScreen[data-view=mood] .health-header-glass{background:#ffffff18}
#healthScreen[data-view=mood] main{padding-top:calc(var(--head-height) + 4px)}
#healthScreen[data-view=mood] .mood-name{color:var(--ink)}
#healthScreen[data-view=meds] .med-calendar-head{margin:0 0 2px}
#healthScreen[data-view=meds] .med-calendar-head h3{font-size:16px}
#healthScreen[data-view=meds] .med-calendar-strip{gap:2px;padding:0 0 6px}
#healthScreen[data-view=meds] .med-calendar-day{min-height:62px;padding:5px 0 4px;gap:8px;position:relative}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true]{background:transparent;color:var(--ink)}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true] small{font-weight:700}
#healthScreen[data-view=meds] .med-day-number{width:30px;height:30px;display:grid;place-items:center;border-radius:50%;background:var(--soft);font-size:13px;font-weight:600;position:relative}
#healthScreen[data-view=meds] .med-day-number.is-complete{background:#087e9d;color:white}
#healthScreen[data-view=meds] .med-day-number.is-partial{background:conic-gradient(#2b9eb6 var(--med-fraction),var(--soft) 0)}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true] .med-day-number{box-shadow:0 0 0 2px var(--paper),0 0 0 3px #327c9270} 
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true]::before{content:'';position:absolute;top:-3px;left:50%;transform:translateX(-50%);border-left:3px solid transparent;border-right:3px solid transparent;border-top:4px solid var(--green)}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true] .med-day-number:not(.is-complete):not(.is-partial){background:#dceff3;color:#216d68}
#healthScreen[data-view=meds] .med-calendar-day:disabled{opacity:.42}
#healthScreen[data-view=meds] .sectionHead{margin:14px 0 8px}
#healthScreen[data-view=meds] .med-item:not(.is-taken){background:#e2f4f8;border:0}
#healthScreen[data-view=meds] .med-item.is-taken{background:#f0f0f4;border:0}
#healthScreen[data-view=meds] .med-item{margin:6px 0;border-radius:16px;padding:10px 12px}
#healthScreen[data-view=meds] .med-item-time{color:var(--ink)}
#healthScreen[data-view=meds] .med-pill{width:32px;height:32px;background:#fff9dd;color:#806723}
#healthScreen[data-view=meds] .med-pill svg{width:19px;height:19px}
#healthScreen[data-view=meds] .med-mark{background:transparent;border:0;min-height:44px;padding:6px;color:#216d68;font-weight:600}
#healthScreen[data-view=meds] .med-group-label{font-size:12px;font-weight:600;color:var(--muted);margin:12px 0 5px}
#healthScreen[data-view=meds] .med-empty{background:#e8f5f8;border-radius:17px;padding:10px 12px;display:grid;grid-template-columns:36px minmax(0,1fr) 44px;align-items:center;text-align:left;gap:9px;min-height:74px}
#healthScreen[data-view=meds] .med-empty-copy{min-width:0}
#healthScreen[data-view=meds] .med-empty-copy h3{font-size:14px;font-weight:650;margin:0 0 3px}
#healthScreen[data-view=meds] .med-empty .med-add-inline{width:44px;padding:0;justify-self:end}
#healthScreen[data-view=meds] .med-empty .med-add-inline svg{width:21px;height:21px}
:host([dark]) #healthScreen[data-view=meds] .med-empty{background:#203d43}
#healthScreen[data-view=meds] .med-empty-icon{width:36px;height:36px;border-radius:50%;background:#d1eaf0;color:#327c92;display:grid;place-items:center}
#healthScreen[data-view=meds] .med-empty-icon svg{width:20px;height:20px}
#healthScreen[data-view=meds] .med-empty p{font-size:11px;line-height:1.45;margin:0}
#healthScreen[data-view=meds] .med-add-inline{display:inline-flex;align-items:center;justify-content:center;gap:5px;color:var(--green);font-size:13px;font-weight:600;min-height:44px;padding:4px 8px;border:0;background:transparent;box-shadow:none}
#healthScreen[data-view=meds] .med-add-inline svg{width:16px;height:16px}
#healthScreen[data-view=meds] .med-day-note{background:var(--soft);border-radius:15px;padding:12px}
#healthScreen[data-view=meds] .med-list-group{background:var(--soft);border-radius:16px;padding:0 12px}
#healthScreen[data-view=meds] .med-list-row{padding:10px 0}
#healthScreen[data-view=meds] .privacy{margin-top:14px}
:host([dark]) #healthScreen[data-view=meds] .med-item:not(.is-taken){background:#203d43}
:host([dark]) #healthScreen[data-view=meds] .med-item.is-taken{background:var(--soft)}
:host([dark]) #healthScreen[data-view=meds] .med-mark{color:var(--green)}
#healthScreen[data-view=meds] .med-editor-intro{margin:4px 0 10px}
#healthScreen[data-view=meds] .med-editor{background:transparent;padding:0;border:0;border-radius:0;margin:0}
#healthScreen[data-view=meds] .med-editor-fields{gap:12px;margin:0 0 10px}
#healthScreen[data-view=meds] .med-editor label,#healthScreen[data-view=meds] .med-field-label,#healthScreen[data-view=meds] .med-frequency legend{font-size:13px;font-weight:600;color:var(--ink)}
#healthScreen[data-view=meds] .med-editor input:not([type=hidden]):not([type=radio]):not([type=checkbox]){background:var(--soft);border:0;border-radius:22px;padding:8px 12px;min-height:44px}
#healthScreen[data-view=meds] .med-editor input:not([type=hidden]):not([type=radio]):not([type=checkbox]):focus{outline:none;box-shadow:inset 0 0 0 1px #216d6855;caret-color:var(--green)}
#healthScreen[data-view=meds] .med-editor input:not([type=hidden]):not([type=radio]):not([type=checkbox]):focus-visible{outline:none;box-shadow:inset 0 0 0 1.5px #216d6890}
:host([dark]) #healthScreen[data-view=meds] .med-editor input:not([type=hidden]):not([type=radio]):not([type=checkbox]):focus{box-shadow:inset 0 0 0 1.5px var(--green)}
#healthScreen[data-view=meds] .med-editor .med-time-trigger{background:var(--face);border:var(--edge);border-radius:999px;box-shadow:0 3px 10px #1725220d;padding:7px 12px;font-size:15px;line-height:1.3}
#healthScreen[data-view=meds] .med-editor .med-field-label{display:block;margin:0 0 6px}
#healthScreen[data-view=meds] .med-frequency{border:0;margin:0;padding:0;min-width:0}
#healthScreen[data-view=meds] .med-frequency legend{padding:0;margin-bottom:6px}
#healthScreen[data-view=meds] .med-frequency-options,#healthScreen[data-view=meds] .med-weekdays{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:5px}
#healthScreen[data-view=meds] .med-frequency-options{padding:2px;gap:2px;background:var(--soft);border-radius:999px}
#healthScreen[data-view=meds] .med-frequency-options label,#healthScreen[data-view=meds] .med-weekdays label{position:relative;display:grid;place-items:center;min-height:44px;cursor:pointer}
#healthScreen[data-view=meds] .med-frequency-options input,#healthScreen[data-view=meds] .med-weekdays input{position:absolute;opacity:0;inset:0;width:100%;height:100%;margin:0;cursor:pointer}
#healthScreen[data-view=meds] .med-frequency-options span,#healthScreen[data-view=meds] .med-weekdays span{display:grid;place-items:center;width:100%;min-height:44px;padding:4px;text-align:center;border-radius:11px;font-size:12px;font-weight:550;pointer-events:none}
#healthScreen[data-view=meds] .med-frequency-options input:checked+span{background:var(--paper);color:var(--green);box-shadow:0 1px 5px #17252212}
#healthScreen[data-view=meds] .med-weekdays{grid-template-columns:repeat(7,minmax(0,1fr));margin-top:7px;gap:3px}
#healthScreen[data-view=meds] .med-weekdays[hidden]{display:none}
#healthScreen[data-view=meds] .med-weekdays span{border-radius:50%;background:var(--soft);min-height:36px;max-width:38px}
#healthScreen[data-view=meds] .med-weekdays input:checked+span{background:#216d68;color:white}
#healthScreen[data-view=meds] .med-editor input:focus-visible+span{outline:2px solid var(--green);outline-offset:1px}
#healthScreen[data-view=meds] .med-editor .action{background:var(--face);border:var(--edge);box-shadow:0 3px 10px #1725220d;border-radius:999px;min-height:44px;padding:7px 12px;margin-top:7px;color:var(--green);font-size:15px;font-weight:550;line-height:1.25}
#healthScreen[data-view=meds] .med-editor .status:empty{display:none}

#healthScreen[data-view=meds] .med-frequency-options{grid-template-columns:repeat(3,minmax(0,1fr))}
#healthScreen[data-view=meds] .med-time-section[hidden]{display:none}
#healthScreen[data-view=meds] .med-times-list{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 5px}
#healthScreen[data-view=meds] .med-times-list:empty{display:none}
#healthScreen[data-view=meds] .med-time-chip{border-radius:999px;background:var(--soft);color:var(--green);padding:6px 12px;min-height:36px;font-size:13px;font-variant-numeric:tabular-nums}
#healthScreen[data-view=meds] .med-reminder-option{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:44px}
#healthScreen[data-view=meds] .med-reminder-option{position:relative;cursor:pointer}
#healthScreen[data-view=meds] .med-reminder-option input{position:absolute;right:0;width:48px;height:44px;min-height:44px;opacity:0;margin:0;cursor:pointer}
#healthScreen[data-view=meds] .med-reminder-switch{width:46px;height:27px;border-radius:999px;background:var(--line);position:relative;flex:none;pointer-events:none}
#healthScreen[data-view=meds] .med-reminder-switch::after{content:'';position:absolute;box-sizing:border-box;top:2.5px;left:3px;width:22px;height:22px;border-radius:50%;border:1px solid #969da5;background:url('assets/seyveo-chrome-slider-thumb.webp') center/100% 100% no-repeat,#eef0f2;box-shadow:inset 0 0 0 .7px rgba(255,255,255,.9),0 1px 2px rgba(20,37,49,.35),0 2px 3px rgba(32,43,53,.16);transition:transform .15s ease}
#healthScreen[data-view=meds] .med-reminder-option input:checked+.med-reminder-switch{background:#216d68}
#healthScreen[data-view=meds] .med-reminder-option input:checked+.med-reminder-switch::after{transform:translateX(19px)}
#healthScreen[data-view=meds] .med-reminder-option input:disabled+.med-reminder-switch{opacity:.45}
@media(prefers-reduced-motion:reduce){#healthScreen[data-view=meds] .med-reminder-switch::after{transition:none}}
#healthScreen[data-view=meds] .med-reminder-help{font-size:12px;margin-top:-6px}
#healthScreen[data-view=meds] .med-archive{display:block;color:#a63b30;font-weight:600;min-height:44px;margin:12px auto 0}
#healthScreen[data-view=meds] .med-list-row{width:100%;text-align:left}
.med-reminder-popup{position:absolute;z-index:8;left:50%;top:calc(65px + env(safe-area-inset-top,0px));transform:translateX(-50%);width:min(360px,calc(100% - 24px));background:var(--paper);color:var(--ink);border:1px solid var(--line);border-radius:18px;padding:12px;box-shadow:0 8px 24px #17252226;font-size:13px}
.med-reminder-popup button{min-height:44px;padding:0 12px;color:var(--green)}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-date-picker{position:fixed;inset:0;z-index:20;display:flex;align-items:center;justify-content:center;padding:16px;background:#17252236;overscroll-behavior:contain;touch-action:manipulation}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-card{width:min(100%,350px);max-height:calc(100vh - 32px);max-height:calc(100dvh - 32px);overflow:auto;overscroll-behavior:contain;background:var(--paper);border:0;border-radius:26px;padding:12px 14px;box-shadow:0 12px 48px #17252229}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-top{display:flex;align-items:center;justify-content:space-between;font-size:15px;gap:8px}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-dismiss{width:44px;height:44px;display:grid;place-items:center;font-size:23px;font-weight:400;color:var(--muted);background:var(--soft);border-radius:50%;padding:0}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day:focus-visible{outline-offset:-3px;border-radius:50%}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-date-picker[hidden]{display:none}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-head{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;align-items:center;text-align:center;font-size:14px}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-week,#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:2px;text-align:center}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-week{font-size:11px;color:var(--muted);padding:4px 0}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day{display:grid;place-items:center;min-height:44px;min-width:0;padding:0;border:0;background:transparent;box-shadow:none;font-size:14px}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day .sv-shared-calendar-number{display:grid;place-items:center;width:32px;height:32px;border-radius:50%}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day.is-today .sv-shared-calendar-number{color:var(--green);font-weight:700}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day.is-selected .sv-shared-calendar-number{background:#216d68;color:white}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-day:disabled{opacity:.3}
#healthScreen:is([data-view=meds],[data-view=cycle]) .med-course-clear{width:100%;min-height:44px;color:var(--green);font-weight:550;font-size:13px;border:0;background:transparent}
/* Compact, consistent history typography and measured-data charts. */
#healthScreen[data-view=history] :is(.history-kinds,.health-period){box-sizing:border-box;width:100%;max-width:100%;gap:2px;padding:2px;border-radius:999px}
#healthScreen[data-view=history] .history-kinds{margin:4px 0 8px}
#healthScreen[data-view=history] :is(.history-kinds,.health-period) button{flex:1 1 0;min-width:0;min-height:32px;padding:4px 2px;line-height:1.2;font-size:12px;font-weight:500;white-space:nowrap;box-shadow:none}
#healthScreen[data-view=history] :is(.history-kinds,.health-period) button[aria-pressed=true]{font-weight:650}
#healthScreen[data-view=history] .health-period{margin:0 0 12px}
#healthScreen[data-view=history] .health-period button{font-size:clamp(10px,2.9vw,12px)}
#healthScreen[data-view=history] :is(.history-kinds,.health-period) button:focus-visible{outline-offset:-2px}
#healthScreen[data-view=history] .history-overview{padding:9px 0 10px;background:transparent}
.history-overview{--history-accent:var(--green)}
.pulse-overview{--history-accent:#93485e}.sleep-overview{--history-accent:#665395}
:host([dark]) .pulse-overview{--history-accent:#e0a1b4}
:host([dark]) .sleep-overview{--history-accent:#bca9ed}
.history-mean-label{font-size:13px;color:var(--muted);font-weight:550}
.history-reading{display:flex;align-items:baseline;gap:7px;margin:4px 0}
.history-reading strong{font-size:clamp(30px,8vw,40px);font-weight:650;letter-spacing:-1px;font-variant-numeric:tabular-nums}
.history-reading span{font-size:13px}
.history-date{font-size:12px;margin:2px 0 7px}
.history-chart{display:block;width:100%;height:auto;max-height:230px;margin:7px 0 4px;overflow:visible}
.history-chart .chart-tick{font-size:10px}
.history-dot{fill:var(--history-accent);stroke:var(--paper);stroke-width:1}
.history-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:12px;background:var(--soft);border-radius:14px;padding:9px 12px;font-variant-numeric:tabular-nums}
#healthScreen[data-view=history] .sectionHead{margin:14px 0 5px}
#healthScreen[data-view=history] .row{padding:10px 0}
#healthScreen[data-view=history] .row strong{font-size:15px;font-variant-numeric:tabular-nums}
#healthScreen[data-view=history] .row small{font-size:12px;line-height:1.45}
/* The selection layer is independent of page layout. Vertical gestures still scroll the journal. */
.health-chart-interactive{position:relative;touch-action:pan-y;cursor:crosshair;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
.health-chart-interactive:focus-visible{outline:1px solid var(--green);outline-offset:2px;border-radius:10px}
.health-chart-selection{pointer-events:none}
.health-chart-guide{stroke:var(--muted);stroke-width:1;opacity:.7;stroke-dasharray:3 2}
.health-chart-halo{fill:none;stroke:var(--history-accent,var(--green));stroke-width:1.6}
.health-chart-live,.health-chart-reset{position:absolute;width:1px;height:1px;padding:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.health-chart-reset:focus-visible{width:auto;height:auto;clip-path:none;right:4px;top:3px;padding:6px 9px;border-radius:9px;background:var(--paper);color:var(--green);font-size:12px;z-index:2}
.health-chart-interactive.has-selection .health-chart-reset{width:auto;height:auto;min-height:32px;clip-path:none;right:36px;top:0;padding:4px 8px;border-radius:8px;background:var(--paper);color:var(--green);font-size:10px;cursor:pointer}
.pressure-date,.history-date{min-height:1.5em;font-variant-numeric:tabular-nums}
.health-chart-interactive svg{animation:svHealthChartEnter .18s ease-out}
@keyframes svHealthChartEnter{from{opacity:.55}to{opacity:1}}
@media(prefers-reduced-motion:reduce){.health-chart-interactive svg{animation:none}}
/* Compact pressure controls; preserve the fixed header grid and dock material. */
#healthScreen[data-view=pressure] .health-period{display:flex;width:100%;max-width:100%;gap:2px;padding:2px;margin:5px 0 12px;border-radius:999px}
#healthScreen[data-view=pressure] .health-period button{flex:1 1 0;min-width:0;min-height:34px;padding:4px 2px;font-size:clamp(11px,3vw,13px);line-height:1.2;font-weight:500;white-space:nowrap;box-shadow:none}
#healthScreen[data-view=pressure] .health-period button[aria-pressed=true]{font-weight:650}
#healthScreen[data-view=pressure] .health-period button:focus-visible{outline-offset:-2px}
#healthScreen[data-view=pressure] .pressure-foot{min-height:34px;padding:6px 12px;border-radius:999px;font-size:13px;line-height:1.35;font-variant-numeric:tabular-nums}
#healthScreen[data-view=pressure] .pressure-foot .muted{font-size:12px;line-height:1.35;white-space:nowrap}
#healthScreen[data-view=pressure] .pressure-overview{margin-bottom:10px}
#healthScreen[data-view=pressure] main>.action{min-height:44px;padding:7px 12px;margin-top:8px;font-size:15px;line-height:1.25;font-weight:550;box-shadow:0 3px 10px #1725220d}
#healthScreen[data-view=pressure] main>.action svg{width:17px;height:17px}
#healthScreen[data-view=pressure] .sectionHead{margin:14px 0 8px}
/* Sleep uses compact controls and the same measured-pitch shared wheel. */
#healthScreen[data-view=sleep] .bp-instructions{margin:4px 0 8px}
#healthScreen[data-view=sleep] .sleep-form{padding:10px 0 0;margin-top:0;background:transparent;border-radius:0}
#healthScreen[data-view=sleep] .sleep-form>.fields{gap:12px;margin:0 0 10px}
#healthScreen[data-view=sleep] .bp-column-title{margin:0 0 6px;font-size:13px;font-weight:550;line-height:1.35}
#healthScreen[data-view=sleep] .med-time-trigger{min-height:44px;padding:7px 12px;font-size:15px;line-height:1.3;box-shadow:0 3px 10px #1725220d}
#healthScreen[data-view=sleep] .med-time-trigger svg{width:17px;height:17px}
#healthScreen[data-view=sleep] .med-time-picker{padding:5px 0 2px;margin-top:4px;border:0;border-radius:0;background:transparent;box-shadow:none}
#healthScreen[data-view=sleep] .med-time-picker .bp-picker{gap:5px;margin:0 auto 4px}
#healthScreen[data-view=sleep] .bp-wheel-frame{height:160px}
#healthScreen[data-view=sleep] .bp-wheel.sv-unified-wheel{height:160px;min-height:160px;max-height:160px;padding:64px 0;scroll-padding:64px 0}
#healthScreen[data-view=sleep] .bp-wheel>.sv-unified-wheel-option{height:32px;min-height:32px;max-height:32px;font-size:23px;border-radius:10px}
#healthScreen[data-view=sleep] .sleep-date-picker .bp-wheel>.sv-unified-wheel-option{font-size:clamp(16px,5vw,23px)}
#healthScreen[data-view=sleep] .sleep-hours-picker .bp-picker{max-width:126px}
#healthScreen[data-view=sleep] .sleep-hours-picker .bp-column-title{display:none}
#healthScreen[data-view=sleep] .sleep-form .med-time-picker .med-time-done{width:min(100%,220px);margin:5px auto 0}
#healthScreen[data-view=sleep] .sleep-picker-error:empty{display:none}
#healthScreen[data-view=sleep] .sleep-form .action{min-height:44px;padding:7px 12px;margin-top:7px;font-size:15px;font-weight:550;line-height:1.25;box-shadow:0 3px 10px #1725220d}
#healthScreen[data-view=sleep] .sleep-quality{gap:2px;padding:2px;background:var(--soft);border:0}
#healthScreen[data-view=sleep] .sleep-quality button{min-height:34px;padding:4px 2px;font-size:clamp(11px,3.3vw,13px);box-shadow:none}
#healthScreen[data-view=sleep] .sleep-quality button:focus-visible{outline-offset:-2px}
/* Medication editor: same compact capsule and open wheel treatment as Sleep. */
#healthScreen[data-view=meds] .med-editor .med-frequency-options label{min-height:40px}
#healthScreen[data-view=meds] .med-editor .med-frequency-options span{min-height:40px;border-radius:999px;padding:3px 2px;font-size:clamp(10px,3vw,12px);line-height:1.2;font-weight:500}
#healthScreen[data-view=meds] .med-editor .med-frequency-options input:checked+span{font-weight:650;box-shadow:none}
#healthScreen[data-view=meds] .med-editor .med-frequency-options input:focus-visible+span{outline-offset:-2px}
#healthScreen[data-view=meds] .med-editor .med-time-trigger svg{width:17px;height:17px}
#healthScreen[data-view=meds] .med-editor .med-time-picker{padding:5px 0 2px;margin-top:4px;border:0;border-radius:0;background:transparent;box-shadow:none}
#healthScreen[data-view=meds] .med-editor .med-time-picker .bp-picker{max-width:250px;gap:8px;margin:0 auto 4px}
#healthScreen[data-view=meds] .med-editor .bp-column-title{margin:0 0 6px;font-size:13px;font-weight:550;line-height:1.35}
#healthScreen[data-view=meds] .med-editor .bp-wheel-frame{height:160px}
#healthScreen[data-view=meds] .med-editor .bp-wheel.sv-unified-wheel{height:160px;min-height:160px;max-height:160px;padding:64px 0;scroll-padding:64px 0}
#healthScreen[data-view=meds] .med-editor .bp-wheel>.sv-unified-wheel-option{height:32px;min-height:32px;max-height:32px;font-size:23px;border-radius:10px}
#healthScreen[data-view=meds] .med-editor .med-time-picker .med-time-done{width:min(100%,220px);margin:5px auto 0}
/* Adaptive translucent material only on the light, colored mood surface. */
@media not all and (prefers-reduced-transparency:reduce){
:host(:not([dark])) #healthScreen[data-view=mood] :is(main,header){--face:linear-gradient(var(--mood-control-tint,#e1ece155),var(--mood-control-tint,#e1ece155)),rgba(255,255,255,.32);--edge:1px solid rgba(255,255,255,.62);--shadow:0 4px 14px #17252212}
:host(:not([dark])) #healthScreen[data-view=mood] :is(header>.circle,.mood-panel>.action){background:var(--face);border:var(--edge);box-shadow:var(--shadow);-webkit-backdrop-filter:blur(14px) saturate(115%);backdrop-filter:blur(14px) saturate(115%)}
:host(:not([dark])) #healthScreen[data-view=mood] .mood-panel>.action{border-radius:999px;color:var(--green)}

}
/* Health shadow DOM uses the same canonical header button tokens as other pages.
   Keep the dock, static summary header and existing navigation behavior. */
:host(:not([dark])) #healthScreen[data-view] header>.circle{
 box-sizing:border-box;appearance:none;-webkit-appearance:none;
 width:var(--sv-header-slot,44px);height:var(--sv-header-slot,44px);
 min-width:var(--sv-header-slot,44px);min-height:var(--sv-header-slot,44px);
 padding:0;margin:0;border-radius:50%;
 background:var(--sv-header-circle,var(--sv-white-pearl-surface,#f7f8fa));
 background-image:none;
 border:var(--sv-header-circle-border,var(--sv-white-pearl-edge,1px solid #d5d9de));
 box-shadow:var(--sv-header-circle-shadow,var(--sv-white-pearl-circle-shadow));
 color:var(--sv-steel-ink,#57636b);
 -webkit-backdrop-filter:var(--sv-header-circle-filter,none);backdrop-filter:var(--sv-header-circle-filter,none);
 transform:none;transition:none;animation:none;filter:none;
}
:host(:not([dark])) #healthScreen[data-view] header>.circle:active{
 background:var(--sv-header-circle,var(--sv-white-pearl-surface,#f7f8fa));
 box-shadow:var(--sv-header-circle-shadow,var(--sv-white-pearl-circle-shadow));
 color:var(--sv-steel-ink,#57636b);transform:none;opacity:1;
}
#healthScreen header>.circle svg{width:var(--sv-header-action-icon,20px);height:var(--sv-header-action-icon,20px);stroke-width:var(--sv-header-action-weight,1.85)}
#healthScreen header>.circle[data-go=back] svg{width:var(--sv-header-back-icon,22px);height:var(--sv-header-back-icon,22px);stroke-width:var(--sv-header-back-weight,1.45)}
:host(:not([dark])) #healthScreen[data-view=summary] :is(.metric,.summary-surface :is(.mood-shortcut,.cycle-shortcut)){
 background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;
}
/* Compact cycle editor: white canvas and the existing shared calendar renderer. */
#healthScreen[data-view=cycle] .intro h2{font-size:23px;font-weight:590}
#healthScreen[data-view=cycle] .cycle-editor{padding:0;background:transparent;border-radius:0;margin:12px 0 0}
.cycle-fields{display:grid;gap:12px}
.cycle-fields .bp-column-title{display:block;text-align:left;margin:0 0 5px}
.cycle-editor .med-time-trigger{min-height:44px;font-size:15px;color:var(--ink);box-shadow:var(--sv-white-pearl-dock-shadow,var(--shadow));background:var(--face);border:var(--edge)}
.cycle-editor>.action,.cycle-length-done{width:min(100%,220px);min-height:44px;margin:12px auto 0;font-size:15px;box-shadow:var(--sv-white-pearl-dock-shadow,var(--shadow))}
.cycle-editor .status:empty{display:none}
.cycle-length-picker[hidden]{display:none}
.cycle-length-picker .bp-picker{grid-template-columns:minmax(0,1fr);max-width:126px;margin:8px auto 0}
.cycle-length-picker .bp-wheel-frame{height:160px}
.cycle-length-picker .bp-wheel.sv-unified-wheel{height:160px;min-height:160px;max-height:160px;padding:64px 0;scroll-padding:64px 0}
.cycle-length-picker .bp-wheel>.sv-unified-wheel-option{height:32px;min-height:32px;max-height:32px}
#healthScreen[data-view=cycle] .med-course-card{border-radius:16px}
#healthScreen[data-view=cycle] .med-course-day{aspect-ratio:1;min-height:0}
#healthScreen[data-view=cycle] .med-course-day .sv-shared-calendar-number,#healthScreen[data-view=cycle] .med-course-day:focus-visible{border-radius:8px}
#healthScreen[data-view=cycle] .cycle-controls{border:0;padding:0}
#healthScreen[data-view=cycle] .cycle-controls summary{display:flex;align-items:center;justify-content:space-between;list-style:none;font-size:15px}
#healthScreen[data-view=cycle] .cycle-controls summary::-webkit-details-marker{display:none}
#healthScreen[data-view=cycle] .cycle-controls summary::after{content:'';width:8px;height:8px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);margin-right:6px}
#healthScreen[data-view=cycle] .cycle-controls[open] summary::after{transform:rotate(225deg)}
/* A single shared number wheel for independently recorded pulse. */
.pulse-picker-panel .bp-picker{grid-template-columns:minmax(0,1fr);max-width:140px;margin:0 auto 12px}
.pulse-picker-panel{max-width:360px;text-align:center}
#healthScreen[data-view=history] main>.action[data-go=pulse-measure]{min-height:44px;margin:8px 0 0;font-size:15px;font-weight:550}
#healthScreen[data-view=history] main>.action[data-go=pulse-measure] svg{width:17px;height:17px}
/* The Health shadow root cannot inherit document-level dock selectors.
   Use the main dock's exact Silver / White Pearl material tokens in every
   Health view, independently of mood gradients and form/card materials. */
:host(:not([dark])) #healthScreen :is(.health-tabs,.health-search-trigger){
 background-color:var(--sv-silver-dock-face,var(--sv-white-pearl-floating-dock,#f7f8fa))!important;
 background-image:var(--sv-silver-dock-glint,none)!important;
 border:var(--sv-silver-dock-edge,var(--sv-white-pearl-edge,1px solid #d5d9de))!important;
 box-shadow:var(--sv-silver-dock-shadow,var(--sv-white-pearl-dock-shadow,0 10px 28px rgba(28,38,48,.082),0 2px 6px rgba(28,38,48,.037),inset 0 1px 0 rgba(255,255,255,.82)))!important;
 -webkit-backdrop-filter:var(--sv-silver-dock-filter,var(--sv-white-pearl-floating-blur,none));
 backdrop-filter:var(--sv-silver-dock-filter,var(--sv-white-pearl-floating-blur,none));
}
:host(:not([dark])) #healthScreen .health-tabs .tab[aria-pressed=true]{
 background:var(--sv-light-dock-pressed-face,#f8f9fa);
 box-shadow:var(--sv-light-dock-pressed-depth,inset 0 2px 5px #17252224,inset 0 -1px 2px #ffffff90);
}
:host(:not([dark])) #healthScreen .health-search-trigger:active{
 box-shadow:var(--sv-silver-dock-shadow,var(--sv-white-pearl-dock-shadow));
 transform:none;filter:none;
}
/* Compact dock labels; retain the existing dock geometry and material. */
.health-tabs .tab{padding-inline:2px;font-size:clamp(10px,2.7vw,11px);white-space:nowrap}
.cycle-consent{display:flex!important;align-items:center;gap:10px;font-size:14px;line-height:1.45;margin:12px 0}.cycle-consent input{width:20px!important;height:20px!important;flex:none;accent-color:var(--green)}.cycle-record{display:flex;align-items:center;justify-content:space-between;min-height:44px;border-bottom:1px solid var(--line);font-size:14px}.cycle-delete{min-height:44px;padding:8px;color:var(--green)}.cycle-controls{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}.cycle-controls summary{cursor:pointer;min-height:44px;padding:12px 0;font-weight:550}.cycle-controls .action{margin-top:8px}
/* Approved jade segmented periods; the bottom Health dock stays unchanged. */
:host(:not([dark])) #healthScreen .health-period{position:relative;isolation:isolate;display:flex;align-items:stretch;box-sizing:border-box;padding:3px!important;gap:3px!important;border:var(--edge)!important;border-radius:999px!important;background:var(--face)!important;box-shadow:var(--shadow)!important;overflow:visible!important}
:host(:not([dark])) #healthScreen .health-period::before{content:"";position:absolute;inset:3px auto 3px 3px;width:calc((100% - 21px)/6);border-radius:999px;background:#216d68;box-shadow:0 3px 7px rgba(20,55,53,.20),0 1px 2px rgba(20,55,53,.10);pointer-events:none;z-index:0;transform:translateX(calc(var(--sv-period-x,0) * (100% + 3px)));transition:transform .32s cubic-bezier(.22,.75,.22,1)}
:host(:not([dark])) #healthScreen .health-period>button{position:relative;z-index:1;flex:1 1 0;min-width:0;box-sizing:border-box;background:transparent!important;box-shadow:none!important;border-color:transparent!important;color:#30363a!important;transform:none!important;transition:color .22s ease}
:host(:not([dark])) #healthScreen .health-period>button[aria-pressed=true]{color:white!important}
@media(prefers-reduced-motion:reduce){:host(:not([dark])) #healthScreen .health-period::before,:host(:not([dark])) #healthScreen .health-period>button{transition:none!important}}

/* SEYVEO Signature Health: a calm clinical reading surface, not a stack
   of bordered tiles. The records, warnings and measured chart paths stay intact. */
#healthScreen[data-view] .shell{position:relative;--health-nav-top:calc(10px + env(safe-area-inset-top,0px));--dock-size:48px;--dock-bottom:max(14px,calc(env(safe-area-inset-bottom,0px) + 6px));--dock-total:192px}
#healthScreen[data-view] header h1{font-size:clamp(19px,5vw,22px);font-weight:650;line-height:1.15;letter-spacing:-.025em}
#healthScreen[data-view] header>.circle[data-go=back],
#healthScreen[data-view] header>.circle[data-go=back]:active{
 width:44px;height:44px;min-width:44px;min-height:44px;padding:0;
 background:transparent!important;background-image:none!important;border:0!important;
 box-shadow:none!important;border-radius:0;color:var(--green)!important;
 backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none;
}
#healthScreen[data-view] header>.circle[data-go=back] svg{width:26px;height:26px;stroke-width:1.55}
#healthScreen[data-view] header>.circle[data-go=back]:focus-visible{outline:1px solid var(--green);outline-offset:-3px;border-radius:12px}
#healthScreen[data-view] header>.circle[data-go=back]:not(:focus-visible){outline:none}
#healthScreen[data-view] .health-header-glass{display:block;position:absolute;inset:0 calc(-1 * var(--gutter)) -16px;background:color-mix(in srgb,var(--paper) 94%,transparent);backdrop-filter:none;-webkit-backdrop-filter:none;opacity:0;pointer-events:none;transition:opacity .18s ease;mask-image:linear-gradient(#000 0,#000 calc(100% - 16px),transparent);-webkit-mask-image:linear-gradient(#000 0,#000 calc(100% - 16px),transparent)}
#healthScreen[data-view][data-scrolled] .health-header-glass{opacity:1}
#healthScreen[data-view] main{
 margin-top:calc(-1 * var(--head-height));padding-top:calc(var(--head-height) + 10px);scroll-padding-top:calc(var(--head-height) + 10px);
 padding-bottom:calc(var(--dock-size) + var(--dock-bottom) + 30px);scroll-padding-bottom:calc(var(--dock-size) + var(--dock-bottom) + 30px);
 mask-image:linear-gradient(#000 0,#000 calc(100% - 78px),#000a calc(100% - 56px),#0001 calc(100% - 28px),transparent 100%);
 -webkit-mask-image:linear-gradient(#000 0,#000 calc(100% - 78px),#000a calc(100% - 56px),#0001 calc(100% - 28px),transparent 100%);
}
.health-glyph .glyph-lit{stop-color:color-mix(in srgb,currentColor 56%,#fff)}
.health-glyph .glyph-mid{stop-color:currentColor}
.health-glyph .glyph-deep{stop-color:color-mix(in srgb,currentColor 76%,#003b30)}
.health-glyph>path{filter:drop-shadow(0 .55px .3px #183e3435);stroke-width:1.55}
:host([dark]) .health-glyph .glyph-deep{stop-color:color-mix(in srgb,currentColor 72%,#71998d)}
:host([dark]) .health-glyph>path{filter:drop-shadow(0 .6px .35px #001c2180)}
#healthScreen[data-view=summary] .summary-date{font-size:12px;line-height:1.4;font-weight:550;margin:0 0 10px;text-transform:none;color:var(--muted)}
#healthScreen[data-view=summary] .hero{margin:0 0 13px;padding:3px 0 12px;border-bottom:1px solid var(--line);align-items:flex-start;gap:12px}
#healthScreen[data-view=summary] .hero .orb{width:48px;height:48px;flex:0 0 48px;background:none;border:0;border-radius:0;overflow:visible;display:grid;place-items:center}
#healthScreen[data-view=summary] .health-sayvi{display:block;width:48px;height:48px;object-fit:contain;filter:drop-shadow(0 5px 3px #244c3c35)}
#healthScreen[data-view=summary] .hero h3{font-size:16px;line-height:1.3;color:var(--green);margin:1px 0 4px;letter-spacing:-.2px;font-weight:650}
#healthScreen[data-view=summary] .hero p{line-height:1.48;font-size:13px;font-weight:420}
#healthScreen[data-view=summary] .hero[data-level=urgent]{grid-template-columns:48px minmax(0,1fr);row-gap:7px;column-gap:12px;padding:4px 0 12px}
#healthScreen[data-view=summary] .hero[data-level=urgent] .urgent-heading{font-size:13px;font-weight:650}
#healthScreen[data-view=summary] .hero .health-details summary{min-height:44px}
#healthScreen[data-view=summary] .sectionHead{margin:10px 0 5px}
#healthScreen[data-view=summary] .sectionHead h3{font-size:18px;font-weight:650;letter-spacing:-.35px}
#healthScreen[data-view=summary] .summary-grid{gap:0}
#healthScreen[data-view=summary] .summary-surface{padding:0;background:transparent;border:0;border-radius:0}
#healthScreen[data-view=summary] .metric,
:host(:not([dark])) #healthScreen[data-view=summary] .metric,
#healthScreen[data-view=summary] .summary-surface :is(.mood-shortcut,.cycle-shortcut),
:host(:not([dark])) #healthScreen[data-view=summary] .summary-surface :is(.mood-shortcut,.cycle-shortcut){
 background:transparent;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;margin:0;padding:10px 2px;
}
#healthScreen[data-view=summary] .metric{min-height:75px;grid-template-columns:minmax(0,1fr) minmax(80px,29%);gap:4px 6px}
#healthScreen[data-view=summary] .metric .top{font-size:15px;gap:10px;font-weight:600;line-height:1.25}
#healthScreen[data-view=summary] .metric .top svg{width:23px;height:23px;stroke-width:1.55}
#healthScreen[data-view=summary] .metric-reading{padding-left:33px;gap:5px;flex-wrap:wrap}
#healthScreen[data-view=summary] .metric .value{font-size:clamp(23px,6.2vw,29px);font-weight:660;letter-spacing:-.7px}
#healthScreen[data-view=summary] .metric[data-empty] .value{font-size:13px;letter-spacing:0;font-weight:500;line-height:1.4}
#healthScreen[data-view=summary] .metric[data-empty]{min-height:66px}
#healthScreen[data-view=summary] .metric-spark{max-width:100px;margin-right:2px}
#healthScreen[data-view=summary] .metric .metric-time{font-size:11px;padding-right:19px}
#healthScreen[data-view=summary] .metric .arrow{color:var(--green)}
#healthScreen[data-view=summary] .metric .arrow svg{width:16px;height:16px}
#healthScreen[data-view=summary] .summary-surface :is(.mood-shortcut,.cycle-shortcut){min-height:58px;gap:10px}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .symbol{width:23px;height:23px;background:transparent;color:var(--green)}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut) .symbol svg{width:23px;height:23px}
#healthScreen[data-view=summary] :is(.mood-shortcut,.cycle-shortcut)>svg{width:16px;height:16px;color:var(--green)}
#healthScreen[data-view=summary] .privacy{font-size:11.5px;line-height:1.55;color:var(--muted);margin:14px 0 4px}
#healthScreen[data-view] :is(.health-tabs,.health-search-trigger),
:host(:not([dark])) #healthScreen[data-view] :is(.health-tabs,.health-search-trigger){
 background:transparent!important;background-image:none!important;border:0!important;box-shadow:none!important;
 -webkit-backdrop-filter:none!important;backdrop-filter:none!important;
}
#healthScreen[data-view] .health-tabs{width:150px;gap:10px;padding:0;min-height:48px}
#healthScreen[data-view] .health-tabs .tab{height:48px;min-height:44px;gap:2px;padding:0 2px;border-radius:0;font-size:10px;line-height:1.15;color:var(--muted)}
#healthScreen[data-view] .health-tabs .tab svg{width:24px;height:24px}
#healthScreen[data-view] .health-tabs .tab[aria-pressed=true],
:host(:not([dark])) #healthScreen[data-view] .health-tabs .tab[aria-pressed=true]{background:none;box-shadow:none;color:var(--green);font-weight:650}
#healthScreen[data-view] .tab[aria-pressed=true]::after{content:'';position:absolute;bottom:0;width:4px;height:4px;border-radius:50%;background:var(--green)}
#healthScreen[data-view] .tab{position:relative}
#healthScreen[data-view] .health-search-trigger{width:48px;height:48px;color:var(--green);border-radius:0}
#healthScreen[data-view] .health-search-trigger svg{width:26px;height:26px}
#healthScreen[data-view] :is(form .action[type=submit],.action[data-go=measure],.action[data-go=pulse-measure]){background:linear-gradient(155deg,#247d68,#07513e)!important;color:#fff!important;border:1px solid #236f5d!important;box-shadow:0 3px 8px #183e3423!important}
#healthScreen[data-view] form .action[type=submit]:disabled{opacity:.48;box-shadow:none!important}
#healthScreen[data-view=meds] .med-empty{background:var(--soft);border:0;border-bottom:1px solid var(--line);border-radius:16px}
:host([dark]) #healthScreen[data-view=meds] .med-empty{background:var(--soft)}
#healthScreen[data-view=meds] .med-empty-icon{background:transparent;color:var(--green)}
#healthScreen[data-view=meds] .med-empty-icon svg{width:24px;height:24px}
#healthScreen[data-view=meds] .med-day-number.is-complete{background:#216d68}
#healthScreen[data-view=meds] .med-day-number.is-partial{background:conic-gradient(#4caa8e var(--med-fraction),var(--soft) 0)}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true] .med-day-number{box-shadow:0 0 0 2px var(--paper),0 0 0 3px var(--green)}
#healthScreen[data-view=meds] .med-calendar-day[aria-pressed=true] .med-day-number:not(.is-complete):not(.is-partial){background:var(--soft);color:var(--green)}
@media(max-width:350px){#healthScreen[data-view=summary] .metric-reading{padding-left:0}#healthScreen[data-view=summary] .metric .value{font-size:24px}#healthScreen[data-view=summary] .metric .unit{font-size:11px}#healthScreen[data-view=summary] .metric{grid-template-columns:minmax(0,1fr) minmax(72px,28%)}}
@media(prefers-reduced-motion:reduce){#healthScreen[data-view] .health-header-glass{transition:none}}
@media(prefers-reduced-transparency:reduce),(forced-colors:active){#healthScreen[data-view] main{mask-image:none;-webkit-mask-image:none}#healthScreen[data-view] .health-header-glass{opacity:1;background:var(--paper);mask-image:none;-webkit-mask-image:none}}
/* Porcelain journal. The three persistent actions remain in the modal's focus scope. */
:host(:not([dark])) #healthScreen[data-view]:not([data-view=sleep-summary]){--paper:#faf7f5;--green:#006045;--ink:#111f1c;--soft:#efece8;--line:#243d3420}
#healthScreen[data-view] .shell{max-width:620px}
#healthScreen[data-view] header h1{font-size:clamp(19px,5.6vw,25px);font-weight:550}
#healthScreen[data-view] .health-tabs{display:none!important}
#healthScreen .pearl-add,#healthScreen .pearl-world,#healthScreen .pearl-assistant{border:0;background:transparent;color:var(--green);box-shadow:none;padding:0;width:48px;height:48px;display:grid;place-items:center}
#healthScreen .pearl-add{position:relative;z-index:1;width:44px;height:44px}
#healthScreen .pearl-add svg{width:26px;height:26px}
#healthScreen .pearl-add[hidden],:host([search-open]) #healthScreen :is(.pearl-world,.pearl-assistant){display:none}
#healthScreen .pearl-assistant,#healthScreen .pearl-world{position:absolute;bottom:var(--dock-bottom);z-index:4;left:50%;transform:translateX(-50%)}
#healthScreen .pearl-assistant img{filter:contrast(1) brightness(.995) sepia(.035) saturate(1.035) drop-shadow(0 8.2px 4.4px #646b687b);object-fit:contain}
:host([dark]) #healthScreen .pearl-assistant img,#healthScreen[data-view=sleep-summary] .pearl-assistant img{content:url("assets/seyveo-2030/sayvi-dock-glossy.png?v=20261225-original-shape-v4-mail-glass-v1");filter:contrast(1.035) saturate(1.06) drop-shadow(0 1.8px 1.05px #0009) drop-shadow(0 5.2px 3.8px #0006)}
#healthScreen .pearl-world{left:16%}
#healthScreen[data-view] .health-search-trigger{right:calc(16% - 24px)}
#healthScreen[data-view=summary] .summary-date{text-align:center;color:var(--green);font-size:clamp(15px,4.35vw,19px);margin:0;text-transform:capitalize}
#healthScreen .pearl-pulse{display:flex;position:relative;isolation:isolate;flex-direction:column;justify-content:center;align-items:center;width:min(99%,40dvh,370px);min-width:min(208px,98%);aspect-ratio:1;margin:0 auto;border:0;border-radius:50%;box-shadow:none;background:none;padding:0 0 5%;font:inherit;color:#003d2d;line-height:1.13}
#healthScreen .pearl-pulse:before{content:'';position:absolute;inset:0;z-index:-1;background:url('assets/seyveo-2030/porcelain/pulse.webp') center/contain no-repeat;mask-image:radial-gradient(closest-side,black 82%,transparent 100%);-webkit-mask-image:radial-gradient(closest-side,black 82%,transparent 100%)}
#healthScreen .pearl-pulse svg{width:14%;height:auto}
:host([dark]) #healthScreen .pearl-pulse{color:#102d25}
:host([dark]) #healthScreen .pearl-pulse:before{mask-image:radial-gradient(closest-side,black 83%,transparent);-webkit-mask-image:radial-gradient(closest-side,black 83%,transparent)}
#healthScreen[data-view=summary] .summary-surface .row[data-go=passport]{min-height:54px;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:9px 2px;box-shadow:none}
#healthScreen[data-view=summary] .row[data-go=passport] .symbol{background:none;color:var(--green);width:23px}
#healthScreen[data-view=summary] .summary-surface .metric .metric-time{padding-right:0}
#healthScreen .pearl-world,#healthScreen .pearl-assistant{min-width:48px;min-height:48px}
#healthScreen .pearl-pulse strong{font-size:clamp(31px,min(12vw,6.6dvh),59px);letter-spacing:-.04em}
#healthScreen .pearl-pulse span{font-size:15px}
#healthScreen .pearl-pulse small{font-size:11px;margin-top:3px}
#healthScreen[data-view=summary] .summary-grid{display:block}
#healthScreen[data-view=summary] .summary-surface .metric{display:grid;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:2px;align-items:center;min-height:clamp(49px,6.6dvh,66px);width:100%;padding:7px 0}
#healthScreen[data-view=summary] .metric .top{grid-area:1/1/3/2;font-size:16px;font-weight:450}
#healthScreen[data-view=summary] .metric .metric-reading{grid-area:1/2;justify-content:flex-end;align-items:baseline;padding:0}
#healthScreen[data-view=summary] .metric .metric-time{grid-area:2/2;position:static;padding:0;text-align:right}
#healthScreen[data-view=summary] .metric .metric-reading .value{font-size:16px;font-weight:500;letter-spacing:0}
#healthScreen[data-view=summary] .metric .unit{font-size:11px}
#healthScreen[data-view=summary] .metric:is([data-empty],[data-go=meds]) .unit,
#healthScreen[data-view=summary] .metric :is(.arrow,.metric-spark,.metric-progress){display:none}
#healthScreen[data-view=summary] .metric[data-empty] .metric-reading .value{font-size:13px;color:var(--muted)}
#healthScreen[data-view=summary] .hero[data-level=none]{margin:14px 0}
#healthScreen .pearl-pressure{text-align:center;display:grid;gap:4px;margin:12px auto;color:var(--muted);font-size:13px}
#healthScreen .pearl-pressure strong{font:600 clamp(32px,10vw,50px)/1.04 system-ui;letter-spacing:-.045em;color:var(--ink)}
#healthScreen .pressure-overview{--sys:var(--green);--dia:#a47936}
:host([dark]) #healthScreen .pressure-overview{--dia:#f6d69d}
#healthScreen .pearl-series{stroke:var(--sys);stroke-width:1.65;stroke-linejoin:round;opacity:.78}
#healthScreen .series-d{stroke:var(--dia)}
#healthScreen .chart-systolic{fill:var(--sys)}
#healthScreen .chart-diastolic{fill:var(--dia)}
#healthScreen .pressure-label i.systolic{background:var(--sys)}
#healthScreen .pressure-label i.diastolic{background:var(--dia)}
#healthScreen .pressure-chart .chart-grid{opacity:.42}
#healthScreen .pressure-chart .chart-pair{opacity:.12}
#healthScreen .log{max-height:min(28dvh,265px);overflow-y:auto}
:host #healthScreen[data-view=sleep-summary]{background:#04203a!important;--paper:#04203a;--ink:#fffefa;--muted:#cedee6;--green:#c0f9e3;--line:#eff9ff38;color:var(--ink)}
#healthScreen[data-view=sleep-summary] .night-landscape{margin:0 calc(-1 * var(--gutter));height:clamp(142px,31dvh,338px);background:url('assets/seyveo-2030/porcelain/night.webp') center/contain no-repeat;-webkit-mask-image:linear-gradient(transparent,#000 9%,#000 85%,transparent);mask-image:linear-gradient(transparent,#000 9%,#000 85%,transparent)}
#healthScreen .night-value{font-size:clamp(31px,9vw,48px);font-weight:430;text-align:center;letter-spacing:-.03em}
#healthScreen .night-day{margin:6px auto 12px;text-align:center;color:var(--muted)}
#healthScreen .night-week{display:grid;grid-template-columns:repeat(7,1fr);height:clamp(85px,15dvh,165px);margin:0 auto 15px}
#healthScreen .night-column{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:8px;font-size:13px;text-transform:capitalize}
#healthScreen .night-column i{width:min(60%,31px);border-radius:8px 8px 2px 2px;background:linear-gradient(#79ceb9,#144459 53%,#308b88);box-shadow:inset 0 1px 2px #effffbea,inset 0 -7px 6px #74edcf42}
#healthScreen .night-column:last-child i{background:linear-gradient(#caffcf,#228e7d 54%,#92eed6);box-shadow:0 0 13px #40ffc946}
#healthScreen[data-view=sleep-summary] button.row{background:none;color:var(--ink);border:0;border-radius:0;box-shadow:none;border-top:1px solid var(--line);min-height:52px}
#healthScreen[data-view=sleep-summary] button.row *{color:inherit}
#healthScreen .pearl-meds{text-align:center;margin:0 auto 16px}
#healthScreen .pearl-meds strong{display:block;font-size:clamp(28px,8.4vw,47px);letter-spacing:-.04em;line-height:1.1}
#healthScreen .pearl-meds span{color:var(--muted);font-size:14px}
#healthScreen .pearl-track{height:9px;border-radius:20px;background:#a591711f;box-shadow:inset 0 1px 3px #362a1f33;margin:16px 9px}
#healthScreen .pearl-track i{height:100%;background:linear-gradient(#55be9d,#008361 45%,#004837);border-radius:inherit;position:relative;display:block}
#healthScreen .pearl-track i:after{content:'';width:18px;height:18px;border-radius:50%;position:absolute;right:-9px;top:-5px;background:radial-gradient(circle at 34% 26%,#fff 10%,#eee5d7 45%,#bdab91 78%,#fff);box-shadow:0 3px 6px #51371745}
#healthScreen .pearl-capsules{height:clamp(122px,24dvh,234px);background:url('assets/seyveo-2030/porcelain/medicine.webp') center/contain no-repeat}
#healthScreen .pearl-capsules,#healthScreen .mood-orb:before{mask-image:radial-gradient(ellipse 52% 56%,black 78%,transparent);-webkit-mask-image:radial-gradient(ellipse 52% 56%,black 78%,transparent)}
:host(:not([dark])) #healthScreen[data-view=mood]{background:var(--paper)!important}
#healthScreen[data-view=mood] .mood-orb{position:relative;width:min(100%,47dvh,445px);aspect-ratio:1.5;min-width:0}
#healthScreen[data-view=mood] .mood-orb:before{content:'';position:absolute;inset:0;background:url('assets/seyveo-2030/porcelain/bloom.webp') center/contain no-repeat;filter:hue-rotate(var(--mood-warmth));transform:scale(var(--mood-bloom))}
#healthScreen[data-view=mood] .mood-orb svg{display:none}
#healthScreen .mood-range::-webkit-slider-thumb{background:radial-gradient(circle at 34% 26%,#fff 10%,#eee5d7 45%,#bdab91 78%,#fff);border:0;box-shadow:0 3px 7px #51371745}
#healthScreen[data-view] :is(.mood-panel>.action[type=submit],.action[data-go=measure]){width:fit-content;min-width:min(65%,320px);max-width:100%;padding-inline:24px;margin:18px auto;border-radius:999px;background:linear-gradient(#1dae85,#007858 55%,#005239)!important;box-shadow:inset 0 1px 2px #fff9,0 6px 12px #164c3c33!important}
@media(max-height:500px){#healthScreen .pearl-pulse{min-width:165px}#healthScreen .pearl-capsules{height:105px}#healthScreen[data-view=mood] .mood-orb{width:210px}}

/* Porcelain V2: final reference geometry in the isolated health shadow tree. */
:host(:not([dark])) #healthScreen[data-view]:not([data-view=sleep-summary]){
 --paper:var(--sv-porcelain-page,#fbf6f4);--ink:#131f1b;--green:#006045;--muted:#59615e;--soft:#efece8;--line:#243d342b;
}
#healthScreen[data-view] .shell{--gutter:clamp(20px,5.5vw,36px);max-width:620px}
#healthScreen[data-view] header h1{font-size:clamp(20px,5.5vw,26px);font-weight:550;letter-spacing:-.025em}
#healthScreen[data-view] .pearl-assistant img{width:48px;height:48px}
#healthScreen[data-view] .pearl-world svg{width:26px;height:26px}
#healthScreen[data-view=summary] .summary-date{font-size:clamp(15px,4.4vw,20px);font-weight:600;line-height:1.35;margin:0 0 7px;text-align:center;color:var(--green)}
#healthScreen[data-view=summary] .pearl-pulse{
 width:min(100%,40dvh,370px);min-width:min(185px,100%);height:auto;padding:0;gap:4px;
 color:#063c2c;margin:0 auto 7px;
}
#healthScreen[data-view=summary] .pearl-pulse:before{
 mask-image:radial-gradient(ellipse 52% 52%,#000 73%,transparent 100%);
 -webkit-mask-image:radial-gradient(ellipse 52% 52%,#000 73%,transparent 100%);
}
:host(:not([dark])) #healthScreen[data-view=summary] .pearl-pulse:before{mix-blend-mode:multiply}
#healthScreen[data-view=summary] .pearl-pulse strong{font-size:clamp(33px,11vw,65px);font-weight:680;line-height:1.03}
#healthScreen[data-view=summary] .pearl-pulse span{font-size:clamp(13px,3.8vw,17px)}
#healthScreen[data-view=summary] .pearl-pulse svg{width:16%;max-width:53px}
#healthScreen[data-view=summary] .summary-surface .metric{
 grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto;gap:3px;min-height:clamp(47px,6.45dvh,61px);padding:7px 0;
}
#healthScreen[data-view=summary] .summary-surface .metric .top{grid-area:1/1;min-width:0;font-size:clamp(14px,4.05vw,19px);font-weight:510;gap:10px}
#healthScreen[data-view=summary] .summary-surface .metric .top svg{width:26px;height:26px}
#healthScreen[data-view=summary] .summary-surface .metric-reading{grid-area:1/2;justify-content:end;white-space:nowrap;gap:4px;padding:0}
#healthScreen[data-view=summary] .summary-surface .metric .metric-time{display:none}
#healthScreen[data-view=summary] .summary-surface .metric .unit{display:none}
#healthScreen[data-view=summary] .summary-surface .metric .value{font-size:clamp(14px,3.9vw,18px);font-weight:500;line-height:1.25;color:var(--ink)}
#healthScreen[data-view=summary] .summary-surface .metric[data-empty] .value{font-size:12px;color:var(--muted)}
#healthScreen[data-view=summary] .summary-surface .row{min-height:clamp(47px,6.45dvh,61px);padding:7px 0;margin:0;border-bottom:1px solid var(--line);border-radius:0;background:transparent;box-shadow:none}
#healthScreen[data-view=summary] .summary-surface .row .info strong{font-size:clamp(14px,4.05vw,19px);font-weight:510}
#healthScreen[data-view=summary] .summary-surface .row .symbol{width:26px;height:26px;background:none;color:var(--green)}
#healthScreen[data-view=summary] .summary-surface .row .symbol svg{width:26px;height:26px}
/* Only these five outline glyphs use the approved uniform emerald line. */
#healthScreen[data-view=summary] .summary-surface .health-reference-glyph{color:#00572f!important}
:host([dark]) #healthScreen[data-view=summary] .summary-surface .health-reference-glyph{color:#a4e5d0!important}
#healthScreen[data-view=summary] .summary-surface .health-reference-glyph>path{stroke:currentColor;stroke-width:1.55;filter:none}
#healthScreen[data-view=summary] .pearl-row-value{font-size:clamp(13px,3.9vw,18px);font-weight:500;text-align:end;max-width:48%}
#healthScreen[data-view=summary] .hero[data-level=none]{margin:14px 0 0;padding:7px 0;border-bottom:none}
#healthScreen[data-view=summary] .hero[data-level=none] .orb{width:36px;height:36px;flex-basis:36px}
#healthScreen[data-view=summary] .hero[data-level=none] .health-sayvi{width:36px;height:36px}
#healthScreen[data-view=summary] .hero[data-level=attention]{margin:12px 0 0}
#healthScreen[data-view=summary] .privacy{margin:8px 0 0}
:host #healthScreen[data-view=pressure] .health-period{
 display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));border:0!important;border-bottom:1px solid var(--line)!important;border-radius:0!important;
 background:none!important;box-shadow:none!important;padding:0!important;gap:0!important;margin:0 0 10px;
}
:host #healthScreen[data-view=pressure] .health-period::before{display:none!important}
:host #healthScreen[data-view=pressure] .health-period>button{padding:9px 3px!important;min-height:43px;border:none!important;border-radius:0!important;color:var(--muted)!important;background:none!important;box-shadow:none!important;font-size:clamp(15px,4.4vw,19px);font-weight:450}
:host #healthScreen[data-view=pressure] .health-period>button[aria-pressed=true]{color:var(--green)!important;box-shadow:inset 0 -3px var(--green)!important;font-weight:650}
#healthScreen[data-view=pressure] .pressure-overview{margin:0 0 clamp(16px,3.3dvh,28px)}
#healthScreen[data-view=pressure] .pearl-pressure{margin:clamp(7px,2dvh,21px) auto 10px;gap:2px}
#healthScreen[data-view=pressure] .pearl-pressure strong{font-size:clamp(42px,12vw,64px);color:var(--green);font-weight:655}
:host(:not([dark])) #healthScreen[data-view=pressure] .pearl-pressure strong{color:#073a29}
#healthScreen[data-view=pressure] .pearl-pressure>span{font-size:clamp(13px,4vw,18px)}
#healthScreen[data-view=pressure] .pearl-reading-date{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
#healthScreen[data-view=pressure] .pressure-overview:has(.health-chart-interactive.has-selection) .pearl-reading-date{position:static;width:auto;height:auto;clip-path:none;font-size:12px;color:var(--muted)}
#healthScreen .pearl-pressure-chart{width:100%;height:auto;max-height:min(27dvh,220px);overflow:visible}
#healthScreen .pearl-pressure-chart .pearl-axis-day{font-size:13px;font-weight:450;fill:var(--muted)}
#healthScreen .pearl-pressure-chart .pearl-series{stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;opacity:1}
#healthScreen .pearl-pressure-chart .series-s{stroke:url(#svBpEmeraldLine);filter:drop-shadow(0 2.5px 2px #006a3f4a)}
#healthScreen .pearl-pressure-chart .series-d{stroke:url(#svBpGoldLine);filter:drop-shadow(0 2.5px 2px #946e3650)}
#healthScreen .pearl-pressure-chart .pearl-series-glint{stroke-width:.7;stroke-linecap:round;stroke-linejoin:round;opacity:.72;transform:translateY(-.55px)}
#healthScreen .pearl-pressure-chart .series-glint-s{stroke:#b0f3cb}
#healthScreen .pearl-pressure-chart .series-glint-d{stroke:#fff4d8}
#healthScreen .pearl-pressure-chart .chart-systolic{fill:url(#svBpEmeraldBead);stroke:#006c44;stroke-width:.65;filter:drop-shadow(0 3px 2.5px #006d414f)}
#healthScreen .pearl-pressure-chart .chart-diastolic{fill:url(#svBpGoldBead);stroke:#ba985e;stroke-width:.65;filter:drop-shadow(0 3px 2.5px #94713754)}
#healthScreen[data-view=pressure] .pearl-pressure-log{--pressure-row-h:clamp(44px,5.7dvh,49px);max-height:calc(3 * var(--pressure-row-h));overflow-y:auto;scrollbar-width:none}
#healthScreen[data-view=pressure] .pearl-pressure-log>.row{display:grid;grid-template-columns:1fr .65fr auto;gap:8px;align-items:center;padding:8px 0;height:var(--pressure-row-h);min-height:var(--pressure-row-h);background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none}
#healthScreen[data-view=pressure] .pearl-pressure-log>.row .info{text-align:end}
#healthScreen[data-view=pressure] .pearl-pressure-log>.row .info strong{font-size:clamp(16px,4.7vw,21px);font-weight:500;line-height:1.2}
#healthScreen[data-view=pressure] .pearl-pressure-log>.row .info small{font-size:11px}
#healthScreen[data-view=pressure] :is(.pearl-log-day,.pearl-log-time){font-variant-numeric:tabular-nums;font-size:clamp(14px,4.4vw,19px)}
#healthScreen[data-view=pressure] .pearl-log-time{font-size:clamp(13px,4vw,18px)}
#healthScreen[data-view=pressure] .sectionHead{margin:12px 0 2px;position:relative}
#healthScreen[data-view=pressure] .sectionHead h3{font-size:clamp(20px,5.4vw,25px)}
#healthScreen[data-view=pressure] main>.action[data-go=measure]{font-size:clamp(17px,4.8vw,22px);min-height:46px;width:min(76%,330px)!important;min-width:0!important;margin:24px auto 16px;padding:10px 24px}
#healthScreen[data-view=pressure] .action[data-go=measure]>svg{display:none}
#healthScreen[data-view=pressure] .pearl-pressure-options{position:relative;margin:0;color:var(--muted)}
#healthScreen[data-view=pressure] .pearl-pressure-options>summary{list-style:none;display:grid;place-items:center;cursor:pointer;width:44px;height:44px;color:var(--green);border-radius:50%}
#healthScreen[data-view=pressure] .pearl-pressure-options>summary::-webkit-details-marker{display:none}
#healthScreen[data-view=pressure] .pearl-pressure-options[open]>summary{background:var(--soft)}
#healthScreen[data-view=pressure] .pearl-pressure-popover{position:absolute;z-index:5;right:0;top:44px;width:min(290px,calc(100vw - 48px));max-height:42dvh;overflow:auto;background:var(--paper);border:1px solid var(--line);box-shadow:0 8px 26px #17252226;padding:12px;border-radius:20px;font-size:13px}
#healthScreen[data-view=pressure] .pearl-pressure-stats{margin:0 0 10px;color:var(--muted);font-size:13px;border-bottom:1px solid var(--line)}
#healthScreen[data-view=pressure] .pearl-pressure-stats>summary{min-height:38px;padding:8px 0;cursor:pointer}
#healthScreen[data-view=pressure] .pearl-other-periods{display:flex;gap:4px;margin:6px 0}
#healthScreen[data-view=pressure] .pearl-other-periods button{min-height:40px;flex:1;background:var(--soft);border-radius:10px}
#healthScreen[data-view=pressure] .pearl-other-periods button[aria-pressed=true]{color:var(--green);font-weight:650}
#healthScreen[data-view=pressure] .pearl-pressure-popover .action{margin:7px 0 0;background:none;color:var(--green);font-size:13px;box-shadow:none}
#healthScreen[data-view=sleep-summary] .night-landscape{height:clamp(145px,32dvh,320px);background-size:cover;background-position:center top;mask-image:linear-gradient(transparent,#000 5%,#000 84%,transparent);-webkit-mask-image:linear-gradient(transparent,#000 5%,#000 84%,transparent);margin-top:-9px}
#healthScreen[data-view=sleep-summary] .night-value{font-size:clamp(28px,10vw,50px)}
#healthScreen[data-view=sleep-summary] .night-column i.is-missing{background:none;box-shadow:none;border-bottom:1px solid var(--line)}
#healthScreen[data-view=sleep-summary] .night-week{padding-bottom:8px;border-bottom:1px solid var(--line);margin:7px 0 15px}
#healthScreen[data-view=sleep-summary] .night-column{height:100%;min-height:0}
#healthScreen[data-view=sleep-summary] .night-column i{flex-shrink:1;min-height:2px}
#healthScreen[data-view=sleep-summary] :is(.health-glyph .glyph-mid,.health-glyph .glyph-lit,.health-glyph .glyph-deep){stop-color:#fffefa}
#healthScreen[data-view=sleep-summary] :is(.pearl-world,.health-search-trigger,.pearl-add,header>.circle[data-go=back]){color:#fffefa!important}
#healthScreen[data-view=mood] .mood-orb{width:min(100%,45dvh,400px);aspect-ratio:1.5;margin:6px auto 4px}
#healthScreen[data-view=mood] .mood-orb:before{filter:hue-rotate(var(--mood-warmth));mask-image:radial-gradient(ellipse 54% 60%,#000 72%,transparent);-webkit-mask-image:radial-gradient(ellipse 54% 60%,#000 72%,transparent)}
#healthScreen[data-view=mood] .mood-question{font-size:clamp(15px,4.45vw,20px);font-weight:560}
#healthScreen[data-view=mood] .mood-name{font-size:clamp(27px,8vw,45px);font-weight:640;color:var(--ink)}
#healthScreen[data-view=mood] .pearl-mood-slider{position:relative;margin:8px 0 0;height:44px}
#healthScreen[data-view=mood] .pearl-mood-beads{position:absolute;inset:0 12px;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
#healthScreen[data-view=mood] .pearl-mood-beads:before{content:'';position:absolute;inset:calc(50% - 1px) 0 auto;height:3px;border-radius:999px;background:linear-gradient(90deg,#d9ba75,#a3c18f,#006b43)}
#healthScreen[data-view=mood] .pearl-mood-beads i{position:relative;width:12px;height:12px;background:radial-gradient(circle at 30% 25%,#fffef5,#d8bb80 55%,#c2a15c);border-radius:50%;border:1px solid #d5bb86;box-shadow:0 1px 2px #51371745}
#healthScreen[data-view=mood] .pearl-mood-beads i:nth-child(n+4){background:radial-gradient(circle at 30% 25%,#f0fff1,#b6d5aa 55%,#8aaf80);border-color:#9abc96}
#healthScreen[data-view=mood] .pearl-mood-beads i:nth-child(7){background:radial-gradient(circle at 30% 25%,#c9ffdd,#13884b 55%,#005a33);border-color:#006c3a}
#healthScreen[data-view=mood] .mood-range{position:absolute;inset:0;margin:0}
#healthScreen[data-view=mood] .mood-range::-webkit-slider-runnable-track{background:transparent}
#healthScreen[data-view=mood] .mood-range::-moz-range-track,#healthScreen[data-view=mood] .mood-range::-moz-range-progress{background:transparent}
#healthScreen[data-view=mood] .mood-range::-moz-range-thumb{background:radial-gradient(circle at 34% 26%,#fff 10%,#eee5d7 45%,#bdab91 78%,#fff);border:0;box-shadow:0 3px 7px #51371745}
#healthScreen[data-view=mood] .mood-note textarea{border-radius:19px;background:var(--paper);box-shadow:inset 0 1px 3px #31292314,0 2px 6px #31292312;padding:11px 15px}
#healthScreen[data-view=meds] .pearl-meds{margin:0 auto 10px}
#healthScreen[data-view=meds] .pearl-capsules{height:clamp(120px,24dvh,240px)}
:host(:not([dark])) #healthScreen[data-view=meds] .pearl-capsules{mix-blend-mode:multiply}
#healthScreen[data-view=meds] .pearl-meds strong{font-size:clamp(34px,10vw,55px);color:var(--ink)}
#healthScreen[data-view=meds] .pearl-track{margin:14px 9px 19px}
#healthScreen[data-view=meds] .pearl-med-history{border-bottom:1px solid var(--line);font-size:13px;color:var(--muted);margin:8px 0}
#healthScreen[data-view=meds] .pearl-med-history>summary{padding:8px 0;min-height:40px;cursor:pointer}
#healthScreen[data-view=meds] .med-group-label{font-size:clamp(17px,4.8vw,21px);font-weight:650;color:var(--ink);margin:10px 0 5px}
:host #healthScreen[data-view=meds] .med-item{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"info time" "info mark";gap:3px 10px;padding:10px 0;margin:0;background:none!important;border:0;border-bottom:1px solid var(--line);border-radius:0;min-height:57px;box-shadow:none}
#healthScreen[data-view=meds] .med-item-time{grid-area:time;align-self:start;color:var(--muted);font-size:14px;font-weight:450}
#healthScreen[data-view=meds] .med-item-info{grid-area:info;align-self:start}
#healthScreen[data-view=meds] .med-item-info .med-pill{width:27px;height:27px;border:1.5px solid var(--green);background:none;position:relative}
#healthScreen[data-view=meds] .med-item-info .med-pill svg{display:none}
#healthScreen[data-view=meds] .med-item.is-taken .med-pill:before{content:'';width:13px;height:7px;transform:translateY(-2px) rotate(-45deg);border:solid var(--green);border-width:0 0 2px 2px}
#healthScreen[data-view=meds] .med-mark{grid-area:mark;border:0;background:none;color:var(--green);font-size:13px;padding:8px 0;min-height:44px;box-shadow:none;text-align:right}
#healthScreen[data-view=meds] .med-list-group{background:none;border-radius:0;padding:0}
#healthScreen[data-view=meds] .med-list-row{background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;box-shadow:none;padding:9px 0}
@media(max-height:650px){#healthScreen[data-view=summary] .pearl-pulse{width:min(100%,34dvh,300px)}#healthScreen[data-view=meds] .pearl-capsules{height:clamp(110px,22dvh,150px)}}

/* Final safe scrollport: no journal text is rendered under its persistent dock. */
#healthScreen[data-view] main{
 margin-bottom:calc(var(--dock-size) + var(--dock-bottom) + 10px);
 padding-bottom:16px;scroll-padding-bottom:16px;
 mask-image:none;-webkit-mask-image:none;
}
#healthScreen[data-view] header h1:focus{outline:none}
#healthScreen[data-view=summary] .metric{--metric-accent:var(--green)}
#healthScreen[data-view=summary] .summary-advice{border-bottom:1px solid var(--line);margin:7px 0;color:var(--muted);font-size:13px}
#healthScreen[data-view=summary] .summary-advice>summary{padding:9px 0;min-height:36px;cursor:pointer}
#healthScreen[data-view=summary] .summary-advice .hero[data-level=none]{margin:0;padding:4px 0 10px}
#healthScreen[data-view=summary] .summary-advice .hero h3{display:none}
#healthScreen[data-view=sleep-summary] main{margin-inline:calc(-1 * var(--gutter));padding-inline:var(--gutter)}
#healthScreen[data-view=sleep-summary] button.row .symbol{background:none!important;color:#fffefa!important;border:0!important;box-shadow:none!important;border-radius:0!important}
#healthScreen[data-view=sleep-summary] button.row .symbol svg{width:26px;height:26px}
#healthScreen[data-view=sleep-summary] button.row .info strong{font-weight:500;font-size:clamp(15px,4.2vw,19px)}
#healthScreen[data-view=meds] .pearl-med-list{margin:8px 0;border-bottom:1px solid var(--line)}
#healthScreen[data-view=meds] .pearl-med-list>summary{font-size:clamp(16px,4.6vw,20px);font-weight:600;cursor:pointer;padding:9px 0;min-height:44px}
#healthScreen[data-view=meds] .med-list-actions{display:flex;justify-content:end}
#healthScreen[data-view=meds] .med-mark{min-height:44px;padding:0;line-height:1.15}
#healthScreen[data-view=meds] .med-item{padding:7px 0}
#healthScreen[data-view=meds] .med-item-info strong{font-weight:550}

</style><div id="healthScreen"><div class="shell"><header><div class="health-header-glass" aria-hidden="true"></div><button class="circle" data-go="back" aria-label="Назад">${ico('back')}</button><h1 tabindex="-1">Здоровье</h1><button type="button" class="pearl-add" hidden>${ico('plus')}</button></header><main></main><button type="button" class="pearl-world" data-go="world" aria-label="Мой мир"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg></button><button type="button" class="pearl-assistant" data-sv-special-dock data-go="sayvi" aria-label="Чат Сэйви"><img src="assets/seyveo-2030/sayvi-dock-matte.png?v=20261225-velvet-emerald-v8" width="48" height="48" alt=""></button><nav class="health-tabs"  aria-label="Разделы здоровья"><button class="tab" data-go="summary">${ico('heart')}Сводка</button><button class="tab" data-go="passport">${ico('file')}Медпаспорт</button></nav><button type="button" class="circle dock-search health-search-trigger" data-go="search" aria-label="Поиск о здоровье" aria-expanded="false">${ico('search')}</button></div></div>`;
const dockMaterialStyles=document.createElement('link');dockMaterialStyles.rel='stylesheet';dockMaterialStyles.href=new URL('assets/seyveo-live-sayvi-docks.css?v=20261225-shared-ground-v27-all-docks-mail-v1',document.baseURI).href;root.append(dockMaterialStyles);
const main=root.querySelector('main'),searchTrigger=root.querySelector('.health-search-trigger');
const syncHealthScroll=()=>root.querySelector('#healthScreen').toggleAttribute('data-scrolled',main.scrollTop>1);main.addEventListener('scroll',syncHealthScroll,{passive:true});
host.dataset.healthBuild='document-modal-v26';
let view='summary',dockView='summary',period='7',historyKind='pressure',origin=null,medDay=day(),medAdding=false,medEditing=null;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
function append(tag,cls,txt,parent=main){const n=el(tag,cls,txt);parent.append(n);return n}
function title(name,sub){const a=append('div','intro');append('h2','',name,a);append('p','muted',sub,a)}
function section(name){const h=append('div','sectionHead');append('h3','',name,h);return h}
function action(label,go,parent=main,icon='plus'){const b=el('button','action');b.type='button';b.dataset.go=go;b.innerHTML=ico(icon);b.append(document.createTextNode(label));parent.append(b);return b}
function row(name,sub,icon,go,parent=main){const b=el('button','row');b.type='button';b.dataset.go=go;const a=el('span','symbol');a.innerHTML=ico(icon);const t=el('span','info');t.append(el('strong','',name),el('small','',sub));b.append(a,t);b.insertAdjacentHTML('beforeend',ico('chevron'));parent.append(b)}
// Miniature charts use the actual measured points and linear segments: no spline overshoot.
function healthSparkSVG(series,kind){
 const dual=kind==='pressure'&&series.every(v=>v.length>1);
 const all=series.flat(),min=Math.min(...all),max=Math.max(...all);
 const minSpan=kind==='pulse'?20:kind==='pressure'?40:2;
 const span=Math.max(minSpan,(max-min)*1.18),mid=(min+max)/2;
 const lo=mid-span/2,hi=mid+span/2;
 const x=i=>5+80*i/(series.length-1);
 const y=v=>4+26*(hi-v)/(hi-lo);
 const fmt=n=>n.toFixed(2);
 const pts=k=>series.map((v,i)=>[fmt(x(i)),fmt(y(v[k]))]);
 const a=pts(0),b=dual?pts(1):null;
 const path=p=>p.map((v,i)=>(i?'L':'M')+v.join(' ')).join(' ');
 const upper=path(a),lower=b?path(b):'';
 const tail=p=>p[p.length-1];
 const dot=(p,opacity,r)=>'<circle class="spark-dot" cx="'+tail(p)[0]+'" cy="'+tail(p)[1]+'" r="'+r+'" opacity="'+opacity+'"/>';
 const fill=dual?upper+' '+b.slice().reverse().map(v=>'L'+v.join(' ')).join(' ')+' Z':upper+' L85 32 L5 32 Z';
 const id='sv-health-spark-'+kind;
 return '<svg viewBox="0 0 90 34" aria-hidden="true" focusable="false"><defs><linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="currentColor" stop-opacity=".16"/><stop offset="100%" stop-color="currentColor" stop-opacity=".025"/></linearGradient></defs><path class="spark-guide" d="M5 17H85 M5 32H85"/><path d="'+fill+'" fill="url(#'+id+')"/><path class="spark-line" d="'+upper+'"/>'+(dual?'<path class="spark-line" d="'+lower+'" opacity=".5"/>'+dot(b,.65,2.4):'')+dot(a,1,2.8)+'</svg>';
}
function metric(parent,name,value,unit,icon,go,trend=[],meta={}){
 const b=el('button','metric');b.type='button';b.dataset.go=go;if(meta.level)b.dataset.level=meta.level;
 const t=el('span','top');t.innerHTML=ico(icon);t.append(document.createTextNode(name));
 const arrow=el('span','arrow');arrow.innerHTML=ico('chevron');
 const reading=el('span','metric-reading');if(value==='—'){b.setAttribute('data-empty','');value=meta.emptyLabel||(go==='meds'?'Нет назначений':'Нет записей')}reading.append(el('span','value',value),el('span','unit',unit));b.append(t,reading,arrow);
 if(meta.date){const text=meta.date===day()?'Сегодня':dateText(meta.date);b.append(el('span','metric-time',text))}
 const series=trend.slice(-12).map(v=>Array.isArray(v)?v:[v]).filter(v=>v.length>0&&v.every(Number.isFinite));
 if(series.length>1){
  const chart=el('span','metric-spark');
  chart.innerHTML=healthSparkSVG(series,go);
  b.append(chart);
 }else if(Number.isFinite(meta.progress)&&meta.progress>=0){
  const ratio=Math.max(0,Math.min(1,meta.progress)),chart=el('span','metric-progress');
  chart.innerHTML='<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19" fill="none" stroke="var(--line)" stroke-width="4"/><circle cx="24" cy="24" r="19" fill="none" stroke="var(--metric-accent)" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+(ratio*119.38)+' 119.38" transform="rotate(-90 24 24)"/></svg>';b.append(chart)
 }
 parent.append(b);return b
}
// Conservative, informational screening only; not a diagnosis.
function pressureInsight(last){
 if(!last)return {level:'none',label:'',message:'Добавьте первое измерение, чтобы начать вести историю здоровья.'};
 const fresh=last.date===day();
 if(last.s>=180||last.d>=120)return {level:'urgent',label:'Очень высокое давление',message:(fresh?'Последнее измерение: ':'Запись от '+dateText(last.date)+': ')+last.s+'/'+last.d+'. При боли в груди, одышке, внезапной слабости, онемении, нарушении речи или зрения немедленно вызовите экстренную помощь. Без этих симптомов повторите измерение после отдыха; если оно остаётся таким высоким, срочно свяжитесь с врачом.'};
 if(last.s>=135||last.d>=85)return {level:'attention',label:'Повышенный показатель',message:'Последняя запись: '+last.s+'/'+last.d+'. Повторите измерение в покое; если такие показатели повторяются, обсудите их с врачом.'};
 if(last.s<90||last.d<60)return {level:'attention',label:'Низкий показатель',message:'Последняя запись: '+last.s+'/'+last.d+'. При выраженной слабости, обмороке или других тревожных симптомах обратитесь за медицинской помощью.'};
 return {level:'none',label:'',message:'Последнее измерение: '+last.s+'/'+last.d+'. Сравните записи в истории; одно измерение не определяет состояние здоровья.'};
}
// A value on the dial always comes from a journal entry. The artwork contains no digits.
function sleepDuration(value){
 const minutes=Math.round(Number(value)*60);
 return Math.floor(minutes/60)+' ч'+(minutes%60?' '+minutes%60+' мин':'');
}
function sleepSeries(entries,now=new Date()){
 const byDate=new Map(entries.filter(r=>r?.date&&Number(r.hours)>0&&Number(r.hours)<=24).map(r=>[r.date,Number(r.hours)]));
 return Array.from({length:7},(_,i)=>{
  const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i-6,12);
  return {date:day(d),label:d.toLocaleDateString('ru-RU',{weekday:'short'}),hours:byDate.get(day(d))};
 });
}
function sleepSummary(){
 const entries=wellness().sleep;
 const week=sleepSeries(entries),last=entries.filter(x=>x?.date&&x.date<=day()&&Number(x.hours)>0&&Number(x.hours)<=24).sort((a,b)=>b.date.localeCompare(a.date))[0];
 const art=append('div','night-landscape');art.setAttribute('aria-hidden','true');
 append('div','night-value',last?sleepDuration(last.hours):'Нет записей');
 append('p','night-day',last?(last.date===day()?'Сегодня':dateText(last.date)):'Добавьте первую запись о сне');
 const peak=Math.max(10,...week.map(d=>d.hours||0));
 const bars=append('div','night-week');
 bars.setAttribute('role','list');bars.setAttribute('aria-label','Сон за последние семь дней');
 for(const item of week){
  const column=append('div','night-column',undefined,bars);
  const info=dateText(item.date)+' · '+(item.hours?sleepDuration(item.hours):'Нет записи');
  column.setAttribute('role','listitem');column.setAttribute('aria-label',info);column.title=info;
  const bar=append('i',item.hours?'':'is-missing',undefined,column);bar.style.height=item.hours?(item.hours/peak*100)+'%':'2px';
  append('span','',item.label,column);
 }
 row('История сна','','moon','sleep-history');
 row('Добавить запись','','plus','sleep');
}
function pulseDial(pulse){
 const button=append('button','pearl-pulse');button.type='button';
 button.dataset.go=pulse?'pulse':'pulse-measure';
 button.innerHTML=ico('pulseHeart');
 append('strong','',pulse?String(pulse.p):'Пульс',button);
 append('span','',pulse?'уд/мин':'Добавить',button);
 if(pulse)append('small','',pulse.date===day()?'Сегодня':dateText(pulse.date),button);
 button.setAttribute('aria-label',pulse?'Пульс · '+pulse.p+' уд/мин · '+dateText(pulse.date):'Добавить пульс');
}
function medicineSummary(w,slots){
 const strip=append('div','pearl-meds');
 append('div','pearl-capsules',undefined,strip).setAttribute('aria-hidden','true');
 if(!slots.length){append('span','','Нет плановых приёмов',strip);return;}
 const count=slots.filter(x=>w.medLogs[x.logKey]==='taken').length;
 append('strong','',count+' из '+slots.length,strip);
 append('span','',medDay===day()?'приёмов сегодня':'приёмов · '+dateText(medDay),strip);
 const bar=append('div','pearl-track',undefined,strip);
 append('i','',undefined,bar).style.width=(count/slots.length*100)+'%';
}
function updateHealthAction(){
 const plus=root.querySelector('.pearl-add');
 const target=({summary:'measure',pressure:'measure','sleep-summary':'sleep',meds:medAdding?'':'med-add'})[view];
 plus.hidden=!target;plus.dataset.go=target||'';
 plus.setAttribute('aria-label',target==='sleep'?'Добавить запись сна':target==='med-add'?'Добавить лекарство':'Добавить измерение давления');
}

function summary(){const bp=bpRows(),w=wellness(),last=bp[0],sleep=w.sleep.filter(x=>x?.date&&x.date<=day()&&Number(x.hours)>0&&Number(x.hours)<=24).slice().sort((a,b)=>b.date.localeCompare(a.date))[0],meds=w.medications.filter(x=>x?.id&&x.name),scheduledMeds=medSlots(meds,day()),done=scheduledMeds.filter(x=>w.medLogs[x.logKey]==='taken').length;
 append('p','muted summary-date',new Date().toLocaleDateString('ru-RU',{weekday:'long',day:'numeric',month:'long'}));
 const hero=append('div','hero'),orb=append('div','orb',undefined,hero);orb.setAttribute('aria-hidden','true');const portrait=append('img','health-sayvi',undefined,orb);portrait.src='assets/seyveo-2030/sayvi-dock-glossy.png?v=20261225-original-shape-v4-mail-glass-v1';portrait.alt='';portrait.decoding='async';const text=append('div','',undefined,hero);const insight=pressureInsight(last);hero.dataset.level=insight.level;append('h3','','Сэйви рядом',text);if(insight.level==='urgent'){append('p','urgent-heading',insight.label+' · '+last.s+'/'+last.d+(last.date===day()?'':' · '+dateText(last.date)),text);append('p','hero-guidance','При боли в груди, одышке, внезапной слабости, онемении, нарушении речи или зрения — немедленно вызовите экстренную помощь. Без симптомов повторите замер в покое. Если давление остаётся таким высоким, срочно свяжитесь с врачом.',hero);const details=append('details','health-details',undefined,hero);append('summary','','Подробнее',details);const source=append('a','health-source','Рекомендации Американской кардиологической ассоциации',details);source.href='https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure';source.target='_blank';source.rel='noopener noreferrer';}else append('p','',insight.message,text);
 const pulse=pulseRows()[0];pulseDial(pulse);
 const surface=append('div','summary-surface'),g=append('div','grid summary-grid',undefined,surface);
 metric(g,'Давление',last?last.s+'/'+last.d:'—','мм рт. ст.','summary-pressure','pressure',bp.slice(0,12).reverse().map(x=>[x.s,x.d]),{date:last?.date,level:insight.level});
 metric(g,'Сон',sleep?sleepDuration(sleep.hours):'—','','summary-sleep','sleep-summary',[],{date:sleep?.date});
 metric(g,'Лекарства',scheduledMeds.length?done+' / '+scheduledMeds.length:'—','приёмов сегодня','summary-meds','meds',[],{date:day(),emptyLabel:meds.some(x=>medActive(x,day()))?'Нет плановых приёмов':'Нет назначений',progress:scheduledMeds.length?done/scheduledMeds.length:-1});
 const mood=moodRows()[0],moodRow=el('button','row mood-shortcut');moodRow.type='button';moodRow.dataset.go='mood';const moodIcon=append('span','symbol',undefined,moodRow);moodIcon.innerHTML=ico('summary-mood');const moodCopy=append('span','info',undefined,moodRow);append('strong','','Самочувствие',moodCopy);const moodReading=append('span','pearl-row-value',mood?moodNames[mood.level-1]:'Нет записи',moodRow);if(mood)moodReading.title=dateText(mood.date);surface.append(moodRow);
 if(w.cycleEnabled===true){row('Отслеживание цикла','Личный календарь','cycle','cycle',surface);surface.lastElementChild.classList.add('cycle-shortcut');}
 row('Медпаспорт','','summary-passport','passport',surface);
 if(insight.level==='none'){const advice=append('details','summary-advice');append('summary','','Сэйви рядом',advice);advice.append(hero);}
 append('p','privacy','Ручной ввод. Записи хранятся в этом браузере без шифрования. Сводка не заменяет консультацию врача.');
}
function form(type,html,label){const f=append('form','panel');f.dataset.form=type;f.innerHTML=html;const b=el('button','action',label);b.type='submit';f.append(b);const s=append('p','status','',f);s.setAttribute('role','status');return f}
function pressureWheels(f,last){
 const grid=f.querySelector('.bp-picker'),save=f.querySelector('button[type=submit]'),status=f.querySelector('.status'),alert=f.querySelector('.alert');
 const defaults=[['s','Верхнее','мм рт. ст.',50,300,last?.s??120],['d','Нижнее','мм рт. ст.',30,200,last?.d??80],['p','Пульс','уд/мин',30,240,last?.p??72]];
 const controllers=[];
 function validate(){const values=controllers.map(c=>Number(c.input.value));const valid=values.length===3&&values[0]>values[1];save.disabled=!valid;if(values.length===3&&!valid){status.classList.add('error');status.textContent='Верхнее давление должно быть выше нижнего.'}else if(status.classList.contains('error')){status.classList.remove('error');status.textContent=''}return valid}
 function changed(){status.classList.remove('error');status.textContent='';alert.hidden=true;validate()}
 const shared=window.SEYVEO_WHEEL;
 if(!shared?.mount){save.disabled=true;status.classList.add('error');status.textContent='Барабан недоступен. Обновите страницу.';return}
 for(const [name,label,unit,min,max,initial] of defaults){
  const column=append('div','bp-column',undefined,grid);append('span','bp-column-title',label,column);
  const frame=append('div','bp-wheel-frame',undefined,column),wheel=append('div','bp-wheel',undefined,frame);wheel.setAttribute('aria-label',label+', '+unit);
  const input=el('input');input.type='hidden';input.name=name;column.append(input);append('span','bp-column-unit',unit,column);
  const choices=Array.from({length:max-min+1},(_,i)=>({value:min+i,label:String(min+i)}));
  const value=Math.min(max,Math.max(min,Math.round(Number(initial))));
  input.value=String(value);
  const controller=shared.mount(wheel,choices,value,next=>{if(input.value!==String(next)){input.value=String(next);changed()}});
  controllers.push({input,sync(){const next=String(controller.value);if(input.value!==next){input.value=next;changed()}}});
 }
 f.addEventListener('submit',e=>{controllers.forEach(c=>c.sync());if(save.disabled||!validate()){e.preventDefault();e.stopPropagation()}});
 validate();
}
function measure(){append('p','muted bp-instructions','Прокрутите барабаны и выставьте показания тонометра.');const last=bpRows()[0];
 const picker=form('bp','<div class="bp-picker" role="group" aria-label="Показания тонометра"></div><p class="muted">Дата и время сохраняются автоматически.</p><div class="alert" hidden></div>','Сохранить измерение');picker.classList.add('bp-picker-panel');pressureWheels(picker,last);
 if(last){section('Последняя запись');append('p','muted',last.s+'/'+last.d+' мм рт. ст. · '+dateText(last.date));}
 action('Открыть график давления','pressure',main,'chart');
}
function pulseMeasure(){
 append('p','muted bp-instructions','Укажите измеренный пульс.');
 const f=form('pulse','<div class="bp-picker" role="group" aria-label="Измеренный пульс"></div><p class="muted">Дата и время сохраняются автоматически.</p>','Сохранить измерение');
 f.classList.add('bp-picker-panel','pulse-picker-panel');
 const shared=window.SEYVEO_WHEEL,save=f.querySelector('button[type=submit]'),status=f.querySelector('.status');
 if(!shared?.mount){save.disabled=true;status.textContent='Барабан недоступен. Обновите страницу.';return}
 const column=append('div','bp-column',undefined,f.querySelector('.bp-picker'));
 const frame=append('div','bp-wheel-frame',undefined,column),wheel=append('div','bp-wheel',undefined,frame);
 wheel.setAttribute('aria-label','Пульс, ударов в минуту');
 const input=el('input');input.type='hidden';input.name='p';column.append(input);append('span','bp-column-unit','уд/мин',column);
 const choices=Array.from({length:211},(_,i)=>({value:30+i,label:String(30+i)}));
 const initial=pulseRows()[0]?.p??72;input.value=String(initial);
 const controller=shared.mount(wheel,choices,initial,next=>{input.value=String(next);status.textContent='';status.classList.remove('error')});
 f.addEventListener('submit',e=>{input.value=String(controller.value);if(save.disabled){e.preventDefault();e.stopPropagation()}});
}
function rangeStart(){
 const now=new Date(),start=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 if(period==='all')return null;
 if(period==='180'){const d=start.getDate(),m=start.getMonth()-6;start.setDate(1);start.setMonth(m);start.setDate(Math.min(d,new Date(start.getFullYear(),start.getMonth()+1,0).getDate()));return day(start)}
 if(period==='365'){const d=start.getDate(),m=start.getMonth(),y=start.getFullYear()-1;start.setDate(1);start.setFullYear(y);start.setMonth(m);start.setDate(Math.min(d,new Date(y,m+1,0).getDate()));return day(start)}
 start.setDate(start.getDate()-Math.max(1,Number(period)||7)+1);return day(start);
}
function inPeriod(x){const start=rangeStart();return typeof x?.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&Number.isFinite(Date.parse(x.date+'T00:00:00Z'))&&x.date<=day()&&(!start||x.date>=start)}
function selectedRows(){return bpRows().filter(inPeriod)}
let previousPeriod=null;
function periodControl(parent=main){const b=append('div','period health-period',undefined,parent);b.setAttribute('aria-label','Период');const options=view==='pressure'?[['7','Неделя'],['30','Месяц'],['365','Год']]:[['1','ДН'],['7','НЕД'],['30','МЕС'],['180','6 МЕС'],['365','ГОД'],['all','ВСЁ']],target=Math.max(0,options.findIndex(([v])=>v===period)),from=previousPeriod===null?target:Math.max(0,options.findIndex(([v])=>v===previousPeriod));previousPeriod=null;b.style.setProperty('--sv-period-x',String(from));for(const [v,t] of options){const n=append('button','',t,b);n.type='button';n.dataset.period=v;n.setAttribute('aria-pressed',String(period===v))}if(from!==target)requestAnimationFrame(()=>{if(b.isConnected){void b.offsetWidth;requestAnimationFrame(()=>{if(b.isConnected)b.style.setProperty('--sv-period-x',String(target))})}});return b}
function rangeCaption(rows){const start=rangeStart()||rows.at(-1)?.date;if(!start)return 'За всё время';const end=day();return start===end?dateText(start)+' '+end.slice(0,4):dateText(start)+' — '+dateText(end)+' '+end.slice(0,4)}
// A shared selector for manually recorded measurements. It never writes to the journal.
function nearestHealthPoint(points,x,y){
 let best=0,score=Infinity;
 for(let i=0;i<points.length;i++){const p=points[i],dx=Math.abs(p.x-x),dy=Math.min(...p.ys.map(v=>Math.abs(v-y))),s=dx*dx+dy*dy*.045;if(s<score){score=s;best=i}}
 return best;
}
function chartRecordDate(row){
 const d=new Date(row.recordedAt||0);
 return dateText(row.date)+' '+row.date.slice(0,4)+(row.recordedAt&&Number.isFinite(d.getTime())&&day(d)===row.date?' · '+d.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'');
}
function attachHealthChart(svg,parent,points,options){
 if(!points.length)return;
 const ns='http://www.w3.org/2000/svg',wrap=el('div','health-chart-interactive');
 wrap.tabIndex=0;wrap.setAttribute('role','slider');wrap.setAttribute('aria-label','Выбор измерения на графике. Стрелки переключают записи, Escape сбрасывает выбор.');wrap.setAttribute('aria-valuemin','1');wrap.setAttribute('aria-valuemax',String(points.length));wrap.setAttribute('aria-valuenow',String(points.length));wrap.setAttribute('aria-valuetext','Обзор периода. '+points.length+' записей.');
 const live=el('span','health-chart-live');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');
 svg.replaceWith(wrap);wrap.append(svg,live);
 const make=(tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));svg.append(n);return n};
 const marker=make('g',{class:'health-chart-selection',visibility:'hidden','aria-hidden':'true'});
 const guide=make('line',{class:'health-chart-guide',y1:options.top,y2:options.bottom});marker.append(guide);
 const dots=Array.from({length:Math.max(...points.map(p=>p.ys.length))},()=>{const n=make('circle',{class:'health-chart-halo',r:6});marker.append(n);return n});
 let selected=-1,active=null;
 function choose(i){
  i=Math.max(0,Math.min(points.length-1,i));if(i===selected)return;
  selected=i;const p=points[i];wrap.classList.add('has-selection');marker.setAttribute('visibility','visible');guide.setAttribute('x1',p.x);guide.setAttribute('x2',p.x);
  dots.forEach((dot,j)=>{dot.setAttribute('visibility',j<p.ys.length?'visible':'hidden');if(j<p.ys.length){dot.setAttribute('cx',p.x);dot.setAttribute('cy',p.ys[j])}});
  options.show(p.row);const label=options.describe(p.row)+' · '+chartRecordDate(p.row);wrap.setAttribute('aria-valuenow',String(i+1));wrap.setAttribute('aria-valuetext',label);live.textContent=label;
 }
 function reset(){selected=-1;wrap.classList.remove('has-selection');marker.setAttribute('visibility','hidden');options.restore();wrap.setAttribute('aria-valuenow',String(points.length));wrap.setAttribute('aria-valuetext','Обзор периода. '+points.length+' записей.');live.textContent='Обзор периода'}
 function locate(e){const matrix=svg.getScreenCTM();if(!matrix)return;const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const q=p.matrixTransform(matrix.inverse());choose(nearestHealthPoint(points,q.x,q.y))}
 wrap.addEventListener('pointerdown',e=>{if(e.button!==0||active!==null||e.target.closest?.('button'))return;active=e.pointerId;try{wrap.setPointerCapture(active)}catch{}locate(e)});
 wrap.addEventListener('pointermove',e=>{if(e.pointerId===active)locate(e)});
 const finish=e=>{if(e.pointerId===active)active=null};
 wrap.addEventListener('pointerup',finish);wrap.addEventListener('pointercancel',finish);wrap.addEventListener('lostpointercapture',finish);
 wrap.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Home','End','Escape'].includes(e.key))return;e.preventDefault();e.stopPropagation();if(e.key==='Escape'){reset();return}if(e.key==='Home')choose(0);else if(e.key==='End')choose(points.length-1);else choose(selected<0?points.length-1:selected+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1))});
 const clear=el('button','health-chart-reset','Сбросить выбор');clear.type='button';clear.setAttribute('aria-label','Вернуться к средним значениям за период');clear.addEventListener('click',reset);wrap.append(clear);
}
// Draw only recorded measurements. Smooth joins stay inside each adjacent
// pair's value range; no artificial points, duplicate days or invented data.
function pressurePlot(rows,parent){
 if(!rows.length)return;
 const end=Date.parse(day()+'T00:00:00Z'),begin=Date.parse((rangeStart()||rows.at(-1).date)+'T00:00:00Z');
 const span=Math.max(86400000,end-begin+86400000),min=Math.min(...rows.map(x=>x.d)),max=Math.max(...rows.map(x=>x.s)),step=max-min>160?40:20,lo=Math.max(0,Math.floor((min-8)/step)*step),hi=Math.max(lo+step*3,Math.ceil((max+8)/step)*step);
 const W=340,H=166,L=12,R=12,T=10,B=29,ww=W-L-R,hh=H-T-B;
 const yy=n=>T+(hi-n)*hh/(hi-lo);
 const xx=x=>{const base=Date.parse(x.date+'T00:00:00Z');let fraction=.5;if(x.recordedAt&&day(new Date(x.recordedAt))===x.date){const d=new Date(x.recordedAt);fraction=(d.getHours()*60+d.getMinutes())/1440}return L+Math.min(1,Math.max(0,(base-begin+fraction*86400000)/span))*ww};
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label','Верхнее и нижнее давление. '+rows.length+' записей. Нажмите на точку, чтобы увидеть замер.');svg.classList.add('pressure-chart','pearl-pressure-chart');
 function node(tag,attrs,label,into=svg){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;into.append(n);return n}
 const defs=node('defs',{}),dark=host.hasAttribute('dark');
 // A single shaded emerald and champagne pearl per recorded value.
 function gradient(id,tag,attrs,stops){const g=node(tag,{id,...attrs},undefined,defs);for(const [offset,color] of stops)node('stop',{offset,'stop-color':color},undefined,g)}
 gradient('svBpEmeraldBead','radialGradient',{cx:'30%',cy:'21%',r:'83%'},[['0%','#f4ffed'],['25%','#7cf2b6'],['49%','#12a56f'],['77%','#006c44'],['100%','#00351f']]);
 gradient('svBpGoldBead','radialGradient',{cx:'30%',cy:'21%',r:'83%'},[['0%','#fffef7'],['30%','#fff0d4'],['58%','#e0bf83'],['82%','#b18a46'],['100%','#8f682c']]);
 gradient('svBpEmeraldLine','linearGradient',{gradientUnits:'userSpaceOnUse',x1:'0',y1:String(T),x2:'0',y2:String(H-B)},[['0%',dark?'#81dcb8':'#38b78a'],['50%','#008859'],['100%','#005b35']]);
 gradient('svBpGoldLine','linearGradient',{gradientUnits:'userSpaceOnUse',x1:'0',y1:String(T),x2:'0',y2:String(H-B)},[['0%','#f8eaca'],['50%','#d4b277'],['100%','#a57c36']]);
 const ticks=period==='7'?7:5;
 for(let i=0;i<ticks;i++){const fraction=period==='7'?(i+.5)/7:i/(ticks-1),x=L+fraction*ww;const date=new Date(begin+Math.min(span-86400000,Math.floor(fraction*span/86400000)*86400000));const raw=period==='1'?String(i*6).padStart(2,'0')+':00':period==='7'?date.toLocaleDateString('ru-RU',{weekday:'short',timeZone:'UTC'}):date.toLocaleDateString('ru-RU',{day:'numeric',month:'numeric',timeZone:'UTC'});const label=raw.charAt(0).toUpperCase()+raw.slice(1);node('text',{x,y:H-8,'text-anchor':i===0&&period!=='7'?'start':i===ticks-1&&period!=='7'?'end':'middle',class:'chart-tick pearl-axis-day'},label)}
 const sorted=rows.slice().sort((a,b)=>xx(a)-xx(b)||(a.recordedAt||0)-(b.recordedAt||0));
 if(sorted.length>1){
  for(const key of ['s','d']){
   const pts=sorted.map(row=>[xx(row),yy(row[key])]);let d='M '+pts[0].join(' ');
   for(let i=1;i<pts.length;i++){const [x0,y0]=pts[i-1],[x1,y1]=pts[i],dx=(x1-x0)*.39;d+=' C '+[x0+dx,y0,x1-dx,y1,x1,y1].join(' ')}
   node('path',{d,fill:'none',class:'pearl-series series-'+key,'data-measurement-count':pts.length});
   node('path',{d,fill:'none',class:'pearl-series-glint series-glint-'+key,'aria-hidden':'true'});
  }
 }
 for(const x of sorted){const pos=xx(x),top=yy(x.s),bottom=yy(x.d);for(const [value,y,cls] of [[x.s,top,'chart-systolic'],[x.d,bottom,'chart-diastolic']]){const c=node('circle',{cx:pos,cy:y,r:5.15,class:cls});node('title',{},value+' мм рт. ст. · '+chartRecordDate(x),c)}}
 parent.append(svg);
 const nums=[...parent.querySelectorAll('.pressure-number')],caption=parent.querySelector('.pressure-date'),original=nums.map(n=>n.textContent),originalDate=caption.textContent,latest=parent.querySelector('.pearl-pressure strong'),latestDate=parent.querySelector('.pearl-reading-date'),originalLatest=latest?.textContent,originalLatestDate=latestDate?.textContent;
 const points=rows.map(row=>({row,x:xx(row),ys:[yy(row.s),yy(row.d)]})).sort((a,b)=>a.x-b.x||(a.row.recordedAt||0)-(b.row.recordedAt||0));
 attachHealthChart(svg,parent,points,{top:T,bottom:H-B,describe:row=>row.s+'/'+row.d+' мм рт. ст.',show:row=>{nums[0].textContent=String(row.s);nums[1].textContent=String(row.d);caption.textContent=chartRecordDate(row);if(latest)latest.textContent=row.s+'/'+row.d;if(latestDate)latestDate.textContent=chartRecordDate(row)},restore:()=>{nums.forEach((n,i)=>n.textContent=original[i]);caption.textContent=originalDate;if(latest)latest.textContent=originalLatest;if(latestDate)latestDate.textContent=originalLatestDate}});
}
function pressureOverview(parent=main){const rows=selectedRows();periodControl(parent);const panel=append('div','pressure-overview',undefined,parent);
 if(rows.length){
  const latest=append('div','pearl-pressure',undefined,panel);
  append('strong','',rows[0].s+'/'+rows[0].d,latest);
  append('span','', 'мм рт. ст.',latest);
  append('small','pearl-reading-date',chartRecordDate(rows[0]),latest);
 }
 const stats=append('details','pearl-pressure-stats',undefined,panel);append('summary','','Диапазон и средние значения',stats);const values=append('div','pressure-values',undefined,stats);const range=k=>{if(!rows.length)return '—';const v=rows.map(x=>x[k]),low=Math.min(...v),high=Math.max(...v);return low===high?String(low):low+'—'+high};
 for(const [k,label,cls] of [['s','Верхнее','systolic'],['d','Нижнее','diastolic']]){const group=append('div','pressure-stat',undefined,values);const caption=append('div','pressure-label',undefined,group);append('i',cls,undefined,caption);append('span','',label,caption);append('strong','pressure-number',range(k),group);append('small','muted','мм рт. ст.',group)}
 append('p','muted pressure-date',rangeCaption(rows),stats);
 if(rows.length){pressurePlot(rows,panel);const avg=k=>Math.round(rows.reduce((a,x)=>a+x[k],0)/rows.length);const foot=append('div','pressure-foot',undefined,stats);append('span','','Среднее '+avg('s')+'/'+avg('d'),foot);append('span','muted',rows.length+' измер.',foot)}else {const empty=append('div','pearl-pressure',undefined,panel);append('strong','','— / —',empty);append('span','','мм рт. ст.',empty);append('p','muted pressure-empty','Нет измерений за выбранный период.',panel);}
 panel.append(stats);return rows;
}
function pressure(){
 const rows=pressureOverview(),head=section('История');
 const extra=append('details','pearl-pressure-options',undefined,head);extra.open=['1','180','all'].includes(period);
 const toggle=append('summary','','',extra);toggle.setAttribute('aria-label','Другие периоды, статистика и отчёт');toggle.title='Другие периоды, статистика и отчёт';
 toggle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>';
 const pop=append('div','pearl-pressure-popover',undefined,extra),stats=main.querySelector('.pearl-pressure-stats');if(stats)pop.append(stats);
 append('strong','','Другие периоды',pop);const buttons=append('div','pearl-other-periods',undefined,pop);
 for(const [v,label] of [['1','День'],['180','6 месяцев'],['all','Всё время']]){const b=append('button','',label,buttons);b.type='button';b.dataset.period=v;b.setAttribute('aria-pressed',String(period===v));}
 if(rows.length)action('Скачать отчёт CSV','export',pop,'share');
 pressureLog(rows);action('Добавить замер','measure');
}
function pressureLog(rows){if(!rows.length){append('p','muted','Пока нет записей.');return}const log=append('div','log pearl-pressure-log');const yesterday=new Date();yesterday.setDate(yesterday.getDate()-1);for(const x of rows){const a=append('div','row',undefined,log),label=x.date===day()?'Сегодня':x.date===day(yesterday)?'Вчера':dateText(x.date);append('span','pearl-log-day',label,a);append('span','muted pearl-log-time',x.recordedAt?new Date(x.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'—',a);const info=append('div','info',undefined,a);append('strong','',x.s+'/'+x.d,info);if(Number.isInteger(x.p)){if(view!=='pressure')append('small','',x.p+' уд/мин',info);else a.setAttribute('aria-label',label+' · '+x.s+'/'+x.d+' мм рт. ст. · '+x.p+' уд/мин')}}}
// Use a real time axis and a padded, labelled value axis rather than sample index.
function historyScale(values,isPulse){
 const min=Math.min(...values),max=Math.max(...values);
 const step=isPulse?(max-min>100?40:max-min>40?20:10):(max-min>12?4:2);
 const floor=Math.max(0,Math.floor((min-step*.5)/step)*step);
 const ceil=Math.max(floor+step*(isPulse?4:3),Math.ceil((max+step*.5)/step)*step);
 return {lo:floor,hi:ceil,step};
}
function historyValuePlot(rows,parent,isPulse){
 if(!rows.length)return;
 const key=isPulse?'p':'hours',unit=isPulse?'уд/мин':'ч',W=340,H=166,L=12,R=38,T=10,B=25,ww=W-L-R,hh=H-T-B;
 const begin=Date.parse((rangeStart()||rows.at(-1).date)+'T00:00:00Z'),end=Date.parse(day()+'T00:00:00Z'),span=Math.max(86400000,end-begin+86400000);
 const {lo,hi,step}=historyScale(rows.map(x=>Number(x[key])),isPulse);
 const yy=v=>T+(hi-v)*hh/(hi-lo);
 const xx=x=>{let fraction=.5;if(x.recordedAt&&day(new Date(x.recordedAt))===x.date){const d=new Date(x.recordedAt);fraction=(d.getHours()*60+d.getMinutes()+d.getSeconds()/60)/1440}return L+Math.min(1,Math.max(0,(Date.parse(x.date+'T00:00:00Z')-begin+fraction*86400000)/span))*ww};
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.setAttribute('role','img');svg.setAttribute('aria-label',(isPulse?'Пульс':'Сон')+' по времени, шкала '+lo+'–'+hi+' '+unit);svg.classList.add('history-chart');
 const node=(tag,attrs,label)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(label!==undefined)n.textContent=label;svg.append(n);return n};
 for(let v=lo;v<=hi;v+=step){const y=yy(v);node('line',{x1:L,x2:W-R,y1:y,y2:y,class:'chart-grid'});node('text',{x:W-R+5,y:y+4,class:'chart-tick'},String(v))}
 const ticks=period==='7'?7:5;
 for(let i=0;i<ticks;i++){const fraction=period==='7'?(i+.5)/7:i/(ticks-1),x=L+fraction*ww,d=new Date(begin+Math.min(span-86400000,Math.floor(fraction*span/86400000)*86400000));const label=period==='1'?String(i*6).padStart(2,'0')+':00':d.toLocaleDateString('ru-RU',{day:'numeric',month:'numeric',timeZone:'UTC'});node('line',{x1:x,x2:x,y1:T,y2:H-B,class:'chart-grid chart-vertical'});node('text',{x,y:H-7,'text-anchor':i===0&&period!=='7'?'start':i===ticks-1&&period!=='7'?'end':'middle',class:'chart-tick'},label)}
 const points=rows.map(x=>({x:xx(x),y:yy(Number(x[key])),row:x})).sort((a,b)=>a.x-b.x);
 // Points only: do not imply continuous monitoring between manual measurements.
 for(const p of points){const dot=node('circle',{cx:p.x,cy:p.y,r:points.length>60?2.3:3.6,class:'history-dot'});const title=document.createElementNS(ns,'title');title.textContent=String(p.row[key]).replace('.',',')+' '+unit+' · '+dateText(p.row.date)+(p.row.recordedAt?' · '+new Date(p.row.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'');dot.append(title)}
 parent.append(svg);
 const label=parent.querySelector('.history-mean-label'),number=parent.querySelector('.history-reading strong'),caption=parent.querySelector('.history-date'),original=[label.textContent,number.textContent,caption.textContent];
 attachHealthChart(svg,parent,points.map(p=>({row:p.row,x:p.x,ys:[p.y]})),{top:T,bottom:H-B,describe:row=>String(row[key]).replace('.',',')+' '+unit,show:row=>{label.textContent='Выбранное измерение';number.textContent=String(row[key]).replace('.',',');caption.textContent=chartRecordDate(row)},restore:()=>{[label.textContent,number.textContent,caption.textContent]=original}});
}
function history(){

 if(historyKind==='pulse'||historyKind==='sleep'){
  periodControl();const isPulse=historyKind==='pulse',list=(isPulse?pulseRows():wellness().sleep.filter(x=>x?.date&&Number.isFinite(Number(x.hours))&&Number(x.hours)>0&&Number(x.hours)<=24).slice().sort((a,b)=>b.date.localeCompare(a.date))).filter(inPeriod),key=isPulse?'p':'hours',unit=isPulse?'уд/мин':'ч';
  const panel=append('div','history-overview '+(isPulse?'pulse-overview':'sleep-overview'));
  append('p','history-mean-label','Среднее за период',panel);
  if(list.length){
   const values=list.map(x=>Number(x[key])),mean=values.reduce((a,x)=>a+x,0)/values.length,number=v=>String(isPulse?Math.round(v):Math.round(v*10)/10).replace('.',',');
   const reading=append('div','history-reading',undefined,panel);append('strong','',number(mean),reading);append('span','muted',unit,reading);
   append('p','muted history-date',rangeCaption(list),panel);
   historyValuePlot(list,panel,isPulse);
   const foot=append('div','history-foot',undefined,panel);append('span','','Мин. '+number(Math.min(...values))+' · Макс. '+number(Math.max(...values)),foot);append('span','muted',list.length+' зап.',foot);
  }else{append('p','muted history-date','Нет записей за выбранный период.',panel)}
  if(isPulse)action('Добавить измерение','pulse-measure');
  section('Записи');if(!list.length)append('p','muted','Пока нет записей.');
  const group=append('div','history-records');
  for(const x of list){const a=append('div','row',undefined,group),i=append('div','info',undefined,a);append('strong','',String(x[key]).replace('.',',')+' '+unit,i);append('small','',dateText(x.date)+(x.recordedAt?' · '+new Date(x.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'')+' · '+(isPulse?x.source:({good:'Хорошо',normal:'Обычно',poor:'Беспокойно'}[x.quality]||'Не указано')),i)}
  return;
 }
 const rows=pressureOverview();section('Записи');pressureLog(rows);if(rows.length)action('Скачать отчёт о давлении CSV','export',main,'share');
}
function mountSleepPickers(f){
 const shared=window.SEYVEO_WHEEL,status=f.querySelector('.status'),save=f.querySelector('button[type=submit]');
 if(!shared?.mount){save.disabled=true;f.querySelectorAll('.med-time-trigger').forEach(b=>b.disabled=true);status.textContent='Выбор недоступен. Обновите страницу.';return}
 const two=n=>String(n).padStart(2,'0'),today=day(),parts=today.split('-').map(Number);
 const dateLabel=v=>v.split('-').reverse().join('.');
 const hoursLabel=v=>String(v).replace('.',',')+' ч';
 const formatDate=values=>String(values[2]).padStart(4,'0')+'-'+two(values[1])+'-'+two(values[0]);
 const openPickers=[];
 function setup(name,columns,initial,format,check){
  const area=f.querySelector('[data-sleep-picker="'+name+'"]'),trigger=area.querySelector('.med-time-trigger'),picker=area.querySelector('.med-time-picker'),field=area.querySelector('input'),label=trigger.querySelector('span'),grid=picker.querySelector('.bp-picker'),error=picker.querySelector('.sleep-picker-error');let committed=initial.slice();
  const controllers=columns.map((col,i)=>{const column=append('div','bp-column',undefined,grid);append('span','bp-column-title',col.label,column);const frame=append('div','bp-wheel-frame',undefined,column),wheel=append('div','bp-wheel',undefined,frame);wheel.setAttribute('aria-label',col.label);return shared.mount(wheel,col.items,initial[i],()=>{error.textContent=''})});
  function toggle(open){if(open){for(const other of openPickers)if(other!==api)other.close();}picker.hidden=!open;trigger.setAttribute('aria-expanded',String(open));error.textContent='';if(open){controllers.forEach((c,i)=>c.set(committed[i]));requestAnimationFrame(()=>{if(!picker.hidden)controllers.forEach(c=>c.center())})}}
  const api={close:()=>toggle(false),open:()=>toggle(true),get active(){return !picker.hidden},field};openPickers.push(api);
  trigger.addEventListener('click',()=>toggle(picker.hidden));
  picker.querySelector('.med-time-done').addEventListener('click',()=>{const values=controllers.map(c=>Number(c.value)),issue=check?.(values);if(issue){error.textContent=issue;return}committed=values;field.value=format(values);label.textContent=name==='date'?dateLabel(field.value):hoursLabel(field.value);status.classList.remove('error');status.textContent='';toggle(false);trigger.focus({preventScroll:true})});
  return api;
 }
 const list=(start,end,fn=n=>String(n))=>Array.from({length:end-start+1},(_,i)=>({value:start+i,label:fn(start+i)}));
 const datePicker=setup('date',[{label:'День',items:list(1,31,two)},{label:'Месяц',items:list(1,12,two)},{label:'Год',items:list(1900,parts[0])}],[parts[2],parts[1],parts[0]],formatDate,values=>{const [d,m,y]=values;const max=new Date(y,m,0).getDate();if(d>max)return 'В этом месяце только '+max+' дней.';if(formatDate(values)>today)return 'Выберите дату не позднее сегодняшней.';return ''});
 datePicker.field.value=today;f.querySelector('[data-sleep-picker="date"] .med-time-trigger span').textContent=dateLabel(today);
 const hoursPicker=setup('hours',[{label:'Часы',items:Array.from({length:48},(_,i)=>({value:(i+1)/2,label:String((i+1)/2).replace('.',',')}))}],[8],v=>String(v[0]));
 const quality=f.querySelector('[name=quality]');f.querySelectorAll('[data-quality]').forEach(button=>button.addEventListener('click',()=>{quality.value=button.dataset.quality;f.querySelectorAll('[data-quality]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)))}));
 f.addEventListener('submit',e=>{const pending=openPickers.find(p=>p.active||!p.field.value);if(pending){e.preventDefault();e.stopPropagation();status.classList.add('error');status.textContent='Выберите и подтвердите дату и продолжительность сна.';if(!pending.active)pending.open()}});
}
function sleep(){append('p','muted bp-instructions','Личный дневник сна.');const f=form('sleep','<div class="fields"><div data-sleep-picker="date"><span class="bp-column-title">Дата пробуждения</span><button type="button" class="med-time-trigger" aria-expanded="false" aria-label="Выбрать дату пробуждения"><span>Выбрать дату</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 3v6m8-6v6M4 11h16"/></svg></button><input type="hidden" name="date"><div class="med-time-picker sleep-date-picker" hidden><div class="bp-picker" role="group" aria-label="Дата пробуждения"></div><p class="sleep-picker-error" role="status"></p><button type="button" class="action med-time-done">Готово</button></div></div><div data-sleep-picker="hours"><span class="bp-column-title">Часов сна</span><button type="button" class="med-time-trigger" aria-expanded="false" aria-label="Выбрать продолжительность сна"><span>Указать часы сна</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/></svg></button><input type="hidden" name="hours"><div class="med-time-picker sleep-hours-picker" hidden><div class="bp-picker" role="group" aria-label="Продолжительность сна"></div><p class="sleep-picker-error" role="status"></p><button type="button" class="action med-time-done">Готово</button></div></div><div><span class="bp-column-title">Самочувствие после сна</span><div class="sleep-quality" role="group" aria-label="Самочувствие после сна"><button type="button" data-quality="poor" aria-pressed="false">Беспокойно</button><button type="button" data-quality="normal" aria-pressed="true">Обычно</button><button type="button" data-quality="good" aria-pressed="false">Хорошо</button></div><input type="hidden" name="quality" value="normal"></div></div>','Записать сон');f.classList.add('sleep-form');mountSleepPickers(f);action('История сна','sleep-history',main,'chart');}
function mountMedTime(f,initial=[]){
 const trigger=f.querySelector('.med-time-trigger'),picker=f.querySelector('.med-time-picker'),value=f.querySelector('.med-time-value'),status=f.querySelector('.status'),container=f.querySelector('.med-times-list'),shared=window.SEYVEO_WHEEL;
 let times=initial.slice(),controllers=[],hour=new Date().getHours(),minute=new Date().getMinutes();
 const paint=()=>{container.replaceChildren();for(const time of times){const chip=append('button','med-time-chip',time,container);chip.type='button';chip.append(document.createTextNode(' ×'));chip.setAttribute('aria-label','Удалить время '+time);chip.addEventListener('click',()=>{times=times.filter(t=>t!==time);paint()})}value.textContent=times.length?'Добавить время':'Выбрать время';f.querySelector('[name=times]').value=JSON.stringify(times)};
 paint();
 if(!shared?.mount){trigger.disabled=true;status.textContent='Выбор времени недоступен. Обновите страницу.';return}
 const two=n=>String(n).padStart(2,'0'),grid=picker.querySelector('.bp-picker');
 for(const [label,max,initial] of [['Часы',23,hour],['Минуты',59,minute]]){const column=append('div','bp-column',undefined,grid);append('span','bp-column-title',label,column);const frame=append('div','bp-wheel-frame',undefined,column),wheel=append('div','bp-wheel',undefined,frame);wheel.setAttribute('aria-label',label);controllers.push(shared.mount(wheel,Array.from({length:max+1},(_,i)=>({value:i,label:two(i)})),initial,()=>{}))}
 function toggle(open){picker.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open){controllers[0].set(hour);controllers[1].set(minute);requestAnimationFrame(()=>controllers.forEach(c=>c.center()))}}
 trigger.addEventListener('click',()=>toggle(picker.hidden));
 picker.querySelector('.med-time-done').addEventListener('click',()=>{hour=Number(controllers[0].value);minute=Number(controllers[1].value);const time=two(hour)+':'+two(minute);if(!times.includes(time)&&times.length>=12){status.textContent='Не более 12 времён приёма.';return}times=[...new Set([...times,time])].sort();paint();status.textContent='';status.classList.remove('error');toggle(false);trigger.focus({preventScroll:true})});
 f.addEventListener('change',()=>{if(f.querySelector('[name=frequency]:checked')?.value==='prn')toggle(false)});
 f.addEventListener('submit',e=>{if(f.querySelector('[name=frequency]:checked')?.value!=='prn'&&(!picker.hidden||!times.length)){e.preventDefault();e.stopPropagation();status.classList.add('error');status.textContent='Выберите и подтвердите время приёма.';if(picker.hidden)toggle(true)}});
}
const moodNames=['Очень плохо','Плохо','Немного плохо','Нейтрально','Неплохо','Хорошо','Очень хорошо'];
function moodRows(){return wellness().mood.filter(x=>x?.date&&Number.isInteger(x.level)&&x.level>=1&&x.level<=7).slice().sort((a,b)=>(b.recordedAt||0)-(a.recordedAt||0))}
const moodPalettes=[
 ['#e7d6de','#e9c2c8','#f4e3e4','#bf8093','#a45171','#824762','#ac697a25'],
 ['#eadedc','#efd4c5','#f8e9de','#d9a18b','#b87562','#9d6459','#c4867025'],
 ['#f0e5d6','#f4e2b9','#fff1d2','#e1bf76','#bd9b52','#9f8446','#b99b5428'],
 ['#e2ece4','#e0ead1','#f5fae7','#b8d2ac','#86ac7e','#6a9365','#75966a28'],
 ['#e1ebce','#d3e6ab','#f5ffdb','#c0db85','#98ba52','#749b38','#91b34d28'],
 ['#d6ecdf','#c4e7b5','#eaffdf','#8dd3a2','#5caf79','#438b5b','#58ad7628'],
 ['#d3ebe6','#b9e8d0','#e3fff0','#7dd6b6','#4bad89','#368b71','#4bad8928']
];
function moodOutline(level,layer){
 const points=[],n=60,radii=[105,87,68,49,28],r=radii[layer],v=level-4;
 const amplitude=.043+Math.abs(v)*.021, lobes=v<0?6:5,rotation=-Math.PI/2+layer*.045;
 for(let i=0;i<n;i++){const t=2*Math.PI*i/n,rad=r*(1+amplitude*Math.cos(lobes*t)+.024*Math.sin(3*t+.35*layer));points.push([120+rad*Math.cos(t+rotation),120+rad*Math.sin(t+rotation)])}
 return points;
}
function moodCurve(p){const n=p.length,f=x=>x.toFixed(2);let d='M'+p[0].map(f).join(' ');for(let i=0;i<n;i++){const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],e=p[(i+2)%n];d+=' C'+f(b[0]+(c[0]-a[0])/6)+' '+f(b[1]+(c[1]-a[1])/6)+' '+f(c[0]-(e[0]-b[0])/6)+' '+f(c[1]-(e[1]-b[1])/6)+' '+c.map(f).join(' ')}return d+' Z'}
function mood(){
 const f=form('mood','<div class="mood-body"><h2 class="mood-question">Как вы себя чувствуете сейчас?</h2><div class="mood-orb" aria-hidden="true"></div><h2 class="mood-name">Нейтрально</h2><div class="pearl-mood-slider"><div class="pearl-mood-beads" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><input class="mood-range" type="range" min="1" max="7" step="1" value="4" name="level" aria-label="Самочувствие"></div><div class="mood-labels"><span>Очень плохо</span><span>Очень хорошо</span></div><label class="mood-note">Заметка (необязательно)<textarea name="note" rows="2" maxlength="500" placeholder="Что повлияло на ваше самочувствие?"></textarea></label></div>','Сохранить');f.classList.add('mood-panel');
 const range=f.querySelector('.mood-range'),orb=f.querySelector('.mood-orb'),name=f.querySelector('.mood-name'),screen=root.querySelector('#healthScreen');
 const id='svMoodPaint',gradients=[0,1,2,3,4].map(i=>'<radialGradient id="'+id+i+'" cx="36%" cy="28%" r="82%"><stop offset="0%" stop-color="#fff" stop-opacity="'+(.83-i*.11)+'"/><stop data-mood-mid="'+i+'" offset="43%" stop-color="#b8d2ac" stop-opacity="'+(.29+i*.14)+'"/><stop data-mood-deep="'+i+'" offset="80%" stop-color="#86ac7e" stop-opacity="'+(.19+i*.16)+'"/><stop data-mood-edge="'+i+'" offset="100%" stop-color="#fff" stop-opacity="'+(.30+i*.085)+'"/></radialGradient>').join('');
 orb.innerHTML='<svg viewBox="0 0 240 240" aria-hidden="true" focusable="false"><defs>'+gradients+'<radialGradient id="svMoodAura"><stop offset="0" stop-color="#fff" stop-opacity=".65"/><stop data-mood-aura offset="55%" stop-color="#b8d2ac" stop-opacity=".32"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="svMoodRim" x1="0%" y1="0%" x2="95%" y2="100%"><stop offset="0%" stop-color="#fff" stop-opacity=".98"/><stop data-mood-rim offset="45%" stop-color="#86ac7e" stop-opacity=".46"/><stop offset="72%" stop-color="#fff" stop-opacity=".86"/><stop offset="100%" stop-color="#fff" stop-opacity=".45"/></linearGradient><radialGradient id="svMoodCore"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle cx="120" cy="120" r="118" fill="url(#svMoodAura)"/>'+[0,1,2,3,4].map(i=>'<path data-mood-layer="'+i+'" fill="url(#'+id+i+')" stroke="url(#svMoodRim)" stroke-width="'+(i===0?1.25:1.05)+'"/>').join('')+'<circle cx="120" cy="120" r="13" fill="url(#svMoodCore)" opacity=".55"/><circle cx="120" cy="120" r="2.7" fill="#fff" opacity=".92"/></svg>';
 const layers=[...orb.querySelectorAll('[data-mood-layer]')];let current=null,frame=0;
 function paint(animate=false){
  const v=Number(range.value);range.closest('.pearl-mood-slider').style.setProperty('--mood-index',String(v-1));orb.style.setProperty('--mood-bloom',String(.81+.032*v));orb.style.setProperty('--mood-warmth',String((v-6)*11)+'deg');const palette=moodPalettes[v-1],target=layers.map((_,i)=>moodOutline(v,i));
  screen.style.setProperty('--mood-bg',palette[0]);screen.style.setProperty('--mood-glow',palette[1]);screen.style.setProperty('--mood-control-tint',palette[0]+'55');f.style.setProperty('--mood-track',palette[6]);range.style.setProperty('--mood-progress',((v-1)/6*100)+'%');range.style.setProperty('--mood-control-color',palette[5]);
  orb.querySelectorAll('[data-mood-mid]').forEach((el,i)=>el.setAttribute('stop-color',i<2?palette[2]:palette[3]));
  orb.querySelectorAll('[data-mood-deep]').forEach((el,i)=>el.setAttribute('stop-color',i<2?palette[3]:i<4?palette[4]:palette[5]));
  orb.querySelectorAll('[data-mood-edge]').forEach((el,i)=>el.setAttribute('stop-color',i<2?palette[2]:palette[4]));orb.querySelector('[data-mood-rim]').setAttribute('stop-color',palette[5]);orb.querySelector('[data-mood-aura]').setAttribute('stop-color',palette[3]);name.textContent=moodNames[v-1];range.setAttribute('aria-valuetext',moodNames[v-1]);
  cancelAnimationFrame(frame);
  const draw=p=>{current=p;layers.forEach((el,i)=>el.setAttribute('d',moodCurve(p[i])))};
  if(!animate||!current||window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){draw(target);return}
  const from=current,start=performance.now();function step(now){if(!orb.isConnected)return;const t=Math.min(1,(now-start)/260),ease=1-Math.pow(1-t,3);draw(from.map((p,i)=>p.map((q,j)=>q.map((n,k)=>n+(target[i][j][k]-n)*ease))));if(t<1)frame=requestAnimationFrame(step)}frame=requestAnimationFrame(step);
 }
 range.addEventListener('input',()=>paint(true));paint();
 append('p','privacy','Личная запись, а не медицинская оценка.',f);
 const entries=moodRows(),diary=append('details','mood-diary');append('summary','','Дневник самочувствия · '+entries.length,diary);
 if(!entries.length)append('p','muted','Пока нет записей.',diary);
 for(const x of entries.slice(0,40)){const r=append('div','row',undefined,diary),info=append('div','info',undefined,r);append('strong','',moodNames[x.level-1],info);append('small','',dateText(x.date)+(x.recordedAt?' · '+new Date(x.recordedAt).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):''),info);if(x.note)append('p','muted mood-record-note',String(x.note).slice(0,500),info)}
}
// Legacy prescriptions retain their existing daily schedule. Weekdays follow the locally selected calendar date.
const MED_TIME=/^([01]\d|2[0-3]):[0-5]\d$/;
function medActive(m,key){return (!m.createdDate||m.createdDate<=key)&&(!m.inactiveFrom||key<m.inactiveFrom)&&(!m.endDate||key<=m.endDate)}
function medScheduled(m,key){
 if(!medActive(m,key)||m.frequency==='prn')return false;
 if(m.frequency!=='weekdays')return true;
 const weekday=(new Date(key+'T12:00:00').getDay()+6)%7;
 return Array.isArray(m.weekdays)&&m.weekdays.includes(weekday);
}
function medTimes(m){return [...new Set((Array.isArray(m.times)?m.times:[m.time]).filter(t=>MED_TIME.test(String(t))))].sort()}
function medSlotKey(m,key,time){return Array.isArray(m.times)?m.id+'|'+key+'|'+time:m.id+'|'+key}
function medSlots(list,key){return list.filter(m=>medScheduled(m,key)).flatMap(m=>medTimes(m).map(time=>({...m,time,logKey:medSlotKey(m,key,time)}))).sort((a,b)=>a.time.localeCompare(b.time))}
function medTaken(w,list,key){
 const rows=[];
 for(const m of list){
  const prefix=m.id+'|'+key;
  for(const [k,v] of Object.entries(w.medLogs)){
   if(v!=='taken'||!(k===prefix||k.startsWith(prefix+'|')))continue;
   const suffix=k===prefix?'':k.slice(prefix.length+1),at=w.medTakenAt[k];
   rows.push({...m,time:suffix.startsWith('prn-')?(Number.isFinite(at)?new Date(at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}):'По необходимости'):(MED_TIME.test(suffix)?suffix:String(m.time||'—')),logKey:k,at,prn:suffix.startsWith('prn-')});
  }
 }
 return rows.sort((a,b)=>(a.at||0)-(b.at||0)||String(a.time).localeCompare(String(b.time)));
}
function medCourseEnd(start,length){if(!length)return '';const d=new Date(start+'T12:00:00');d.setDate(d.getDate()+length-1);return day(d)}
function medCalendar(w,list){
 const header=append('div','med-calendar-head'),prev=append('button','calendar-arrow',undefined,header);prev.type='button';prev.innerHTML=ico('back');prev.setAttribute('aria-label','Предыдущая неделя');prev.dataset.medShift='-7';
 append('h3','',medDay===day()?'Сегодня, '+dateText(medDay):dateText(medDay),header);
 const next=append('button','calendar-arrow',undefined,header);next.type='button';next.innerHTML=ico('chevron');next.setAttribute('aria-label','Следующая неделя');next.dataset.medShift='7';
 const today=day(),base=new Date(medDay+'T12:00:00');base.setDate(base.getDate()-((base.getDay()+6)%7));const weekEnd=new Date(base);weekEnd.setDate(weekEnd.getDate()+6);next.disabled=day(weekEnd)>=today;
 const strip=append('div','med-calendar-strip');strip.setAttribute('aria-label','Дни недели');
 for(let i=0;i<7;i++){
  const d=new Date(base);d.setDate(d.getDate()+i);const key=day(d),b=append('button','med-calendar-day',undefined,strip);b.type='button';b.dataset.medDay=key;b.disabled=key>today;
  const slots=medSlots(list,key),scheduled=slots.length,count=slots.filter(m=>w.medLogs[m.logKey]==='taken').length;
  b.setAttribute('aria-label',d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',weekday:'long'})+(key<=today&&scheduled?', отмечено '+count+' из '+scheduled:''));
  b.setAttribute('aria-pressed',String(key===medDay));if(key===today)b.setAttribute('aria-current','date');
  append('small','',d.toLocaleDateString('ru-RU',{weekday:'short'}),b);
  const number=append('span','med-day-number',String(d.getDate()),b);
  if(key<=today&&scheduled&&count){number.classList.add(count>=scheduled?'is-complete':'is-partial');number.style.setProperty('--med-fraction',Math.min(1,count/scheduled)*100+'%')}
 }
}
function medAddLink(parent,label='Добавить'){
 const b=append('button','med-add-inline',undefined,parent);b.type='button';b.dataset.go='med-add';b.innerHTML=ico('plus');b.append(document.createTextNode(label));return b
}
function medSchedule(w,list){
 const today=medDay===day(),active=list.filter(m=>medActive(m,day())),slots=medSlots(list,medDay),taken=medTaken(w,list,medDay),due=today?slots.filter(m=>w.medLogs[m.logKey]!=='taken'):[];
 medicineSummary(w,slots);const medHistory=append('details','pearl-med-history');medHistory.open=!today;append('summary','','Календарь приёмов',medHistory);medCalendar(w,list);const calendarParts=[...main.children].slice([...main.children].indexOf(medHistory)+1);calendarParts.forEach(n=>medHistory.append(n));
 if(!active.length&&!taken.length&&today){const empty=append('div','med-empty'),symbol=append('span','med-empty-icon',undefined,empty);symbol.innerHTML=ico('pill');const copy=append('div','med-empty-copy',undefined,empty);append('h3','','Добавить лекарство',copy);append('p','muted','По назначению врача',copy);const add=medAddLink(empty,'');add.setAttribute('aria-label','Добавить лекарство');}
 if(today&&due.length){append('p','med-group-label','По расписанию');for(const x of due)medItem(x,false,true)}
 if(today&&active.length&&!due.length&&slots.length){const empty=append('div','med-day-note');append('strong','','Все плановые приёмы отмечены',empty)}
 const prn=today?active.filter(m=>m.frequency==='prn'):[];
 if(prn.length){append('p','med-group-label','По необходимости');for(const x of prn){const item=medItem({...x,time:'По необходимости'},false,false);const btn=append('button','mini med-mark','Отметить приём',item);btn.type='button';btn.dataset.medPrn=x.id;}}
 if(taken.length){append('p','med-group-label','Принято');for(const x of taken)medItem(x,true,today,x.at)}
 else if(!today){const empty=append('div','med-day-note');append('p','muted','Нет отметок о приёме за этот день.',empty)}
 if(today&&active.length&&!slots.length&&!prn.length){const empty=append('div','med-day-note');append('p','muted','На сегодня нет запланированных приёмов.',empty)}
 const manageable=list.filter(m=>!m.inactiveFrom&&(!m.endDate||m.endDate>=day()));
 if(today&&manageable.length){const listDetails=append('details','pearl-med-list');append('summary','','Мои лекарства',listDetails);const h=append('div','med-list-actions',undefined,listDetails);medAddLink(h);const group=append('div','med-list-group',undefined,listDetails);for(const x of manageable){const r=append('button','row med-list-row',undefined,group);r.type='button';r.dataset.medEdit=x.id;const symbol=append('span','med-pill',undefined,r),i=append('div','info',undefined,r);symbol.innerHTML=ico('pill');append('strong','',x.name,i);append('small','',String(x.dose||'')+' · '+(x.frequency==='prn'?'По необходимости':medTimes(x).join(', ')+' · '+(x.frequency==='weekdays'?'По дням недели':'Ежедневно'))+(x.endDate?' · до '+dateText(x.endDate):'')+(x.createdDate>day()?' · с '+dateText(x.createdDate):''),i);r.insertAdjacentHTML('beforeend',ico('chevron'))}}
 if(today)main.append(medHistory);
}
function medItem(x,done,editable,at){const a=append('div','med-item'+(done?' is-taken':''));append('div','med-item-time',String(x.time||'—'),a);const info=append('div','med-item-info',undefined,a);const mark=append('span','med-pill',undefined,info);mark.innerHTML=ico('pill');const text=append('div','',undefined,info);append('strong','',x.name,text);append('small','muted',String(x.dose||''),text);if(done&&Number.isFinite(at))append('small','muted','Отмечено '+new Date(at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),text);if(editable){const b=append('button','mini med-mark',done?'✓ Принято':'Отметить',a);b.type='button';b.dataset.med=x.logKey;b.setAttribute('aria-pressed',String(done));b.setAttribute('aria-label',done?'Отменить отметку о приёме':'Отметить фактический приём')}return a}
function mountMedEndDate(f,isCycle=false){
 const caption=isCycle?'Дата начала':'Дата окончания курса';
 const input=f.elements.namedItem(isCycle?'date':'endDate'),trigger=f.querySelector('.med-date-trigger'),panel=f.querySelector('.med-date-picker'),label=trigger.querySelector('span'),shared=window.SEYVEO_SHARED_DATE_CALENDAR;
 const display=()=>{label.textContent=input.value?new Date(input.value+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}):(isCycle?'Выбрать дату':'Без даты')};
 display();
 if(!shared?.render){trigger.disabled=true;f.querySelector('.status').textContent='Календарь недоступен. Обновите страницу.';return}
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label',caption);const card=append('div','med-course-card',undefined,panel);const top=append('div','med-course-top',undefined,card);append('strong','',isCycle?'Дата начала':'Окончание курса',top);const dismiss=append('button','med-course-dismiss','×',top);dismiss.type='button';dismiss.setAttribute('aria-label','Закрыть календарь');const head=append('div','med-course-head',undefined,card),prev=append('button','calendar-arrow',undefined,head),title=append('strong','',undefined,head),next=append('button','calendar-arrow',undefined,head);
 prev.type=next.type='button';prev.innerHTML=ico('back');next.innerHTML=ico('chevron');prev.setAttribute('aria-label','Предыдущий месяц');next.setAttribute('aria-label','Следующий месяц');
 const week=append('div','med-course-week',undefined,card);for(const d of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'])append('span','',d,week);
 const grid=append('div','med-course-grid',undefined,card);grid.setAttribute('role','group');grid.setAttribute('aria-label',caption);
 const clear=append('button','med-course-clear','Без даты окончания',card);clear.type='button';if(isCycle)clear.textContent='Сегодня';let month=new Date();
 function toggle(on){panel.hidden=!on;trigger.setAttribute('aria-expanded',String(on));if(on){const date=input.value?new Date(input.value+'T12:00:00'):new Date();month=new Date(date.getFullYear(),date.getMonth(),1);paint();dismiss.focus({preventScroll:true})}else trigger.focus({preventScroll:true})}
 function commit(key){if(isCycle?(!cycleDateValid(key)||key>day()):(key&&key<day()))return;input.value=key;display();toggle(false);trigger.focus({preventScroll:true})}
 function paint(){const now=new Date();prev.disabled=!isCycle&&month.getFullYear()*12+month.getMonth()<=now.getFullYear()*12+now.getMonth();next.disabled=isCycle&&month.getFullYear()*12+month.getMonth()>=now.getFullYear()*12+now.getMonth();shared.render(month,isCycle?{value:input.value,max:day()}:{value:input.value,min:day()},title,grid,{dayClass:'med-course-day',blankClass:'med-course-blank',scope:'health',onSelect:commit});for(const button of grid.querySelectorAll('button')){button.querySelector('.sv-shared-calendar-dots')?.remove();const d=new Date(button.dataset.calPickDay+'T12:00:00');button.setAttribute('aria-label',d.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}))}}
 trigger.addEventListener('click',()=>toggle(panel.hidden));prev.addEventListener('click',()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);paint()});next.addEventListener('click',()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);paint()});clear.addEventListener('click',()=>commit(isCycle?day():''));dismiss.addEventListener('click',()=>toggle(false));panel.addEventListener('click',e=>{if(e.target===panel)toggle(false)});panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();toggle(false);return}if(e.key==='Tab'){const buttons=[...panel.querySelectorAll('button:not(:disabled)')];const first=buttons[0],last=buttons[buttons.length-1],active=root.activeElement;if(e.shiftKey&&active===first){e.preventDefault();last?.focus()}else if(!e.shiftKey&&active===last){e.preventDefault();first?.focus()}}});
}
function meds(){
 const w=wellness(),list=w.medications.filter(x=>x?.id&&x.name).slice().sort((a,b)=>String(a.time).localeCompare(String(b.time)));
 if(!medAdding){medSchedule(w,list);append('p','privacy','Отмечайте только фактический приём назначенных врачом лекарств.');return}
 const old=list.find(x=>x.id===medEditing),days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
 append('p','muted med-editor-intro','Укажите только назначение врача.');
 const f=form('med','<div class="fields med-editor-fields"><label>Название лекарства<input name="name" maxlength="90" placeholder="Название" required></label><label>Доза по назначению<input name="dose" maxlength="80" placeholder="Доза и единицы" required></label><fieldset class="med-frequency"><legend>Периодичность</legend><div class="med-frequency-options"><label><input type="radio" name="frequency" value="daily" required><span>Ежедневно</span></label><label><input type="radio" name="frequency" value="weekdays" required><span>По дням недели</span></label><label><input type="radio" name="frequency" value="prn" required><span>По необходимости</span></label></div><div class="med-weekdays" hidden>'+days.map((d,i)=>'<label><input type="checkbox" name="weekday" value="'+i+'"><span>'+d+'</span></label>').join('')+'</div></fieldset><div class="med-time-section"><span class="med-field-label">Время приёма</span><div class="med-times-list"></div><button type="button" class="med-time-trigger" aria-expanded="false" aria-label="Добавить время приёма"><span class="med-time-value">Выбрать время</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/></svg></button><input type="hidden" name="times"><div class="med-time-picker" hidden><div class="bp-picker" role="group" aria-label="Время приёма"></div><button type="button" class="action med-time-done">Готово</button></div></div><div class="med-end-date"><span class="med-field-label">Окончание курса (необязательно)</span><button type="button" class="med-time-trigger med-date-trigger" aria-expanded="false" aria-label="Выбрать дату окончания курса"><span>Без даты</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="6" width="16" height="15" rx="3"/><path d="M8 3v6m8-6v6M4 11h16"/></svg></button><input name="endDate" type="hidden"><div class="med-date-picker" hidden></div></div><label class="med-reminder-option"><span>Напоминать в приложении</span><input type="checkbox" name="remind" role="switch"><span class="med-reminder-switch" aria-hidden="true"></span></label><p class="muted med-reminder-help">Только пока приложение открыто. Не заменяет будильник.</p></div>','Сохранить лекарство');
 f.classList.add('med-editor');const weekdays=f.querySelector('.med-weekdays'),timeSection=f.querySelector('.med-time-section'),remind=f.querySelector('[name=remind]');
 const field=n=>f.elements.namedItem(n);
 if(old){field('name').value=old.name;field('dose').value=old.dose;field('frequency').value=old.frequency||'daily';field('endDate').value=old.endDate||'';remind.checked=!!old.remind;f.querySelectorAll('[name=weekday]').forEach(x=>x.checked=(old.weekdays||[]).includes(Number(x.value)))}
 mountMedEndDate(f);
 function paint(){const frequency=field('frequency').value;weekdays.hidden=frequency!=='weekdays';timeSection.hidden=frequency==='prn';remind.disabled=frequency==='prn';if(remind.disabled)remind.checked=false}
 f.addEventListener('change',paint);paint();mountMedTime(f,old?medTimes(old):[]);
 if(old){const stop=append('button','med-archive','Удалить из расписания');stop.type='button';stop.dataset.medArchive=old.id;append('p','privacy','Сохранённые отметки о приёме останутся в истории. Изменения действуют с сегодняшнего дня, а если сегодня уже отмечен приём — с завтрашнего.')}
}
function access(){section('Дополнительные функции');row('Отслеживание цикла',wellness().cycleEnabled===true?'Включено · управление данными':'По желанию · включить','cycle','cycle');section('Конфиденциальность');append('p','muted','Данные хранятся локально в браузере без шифрования. Apple Health и облачная синхронизация не подключены. Отчёт скачивается только по вашему действию.')}
function cycleDateValid(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(new Date(s+'T12:00:00').getTime())&&day(new Date(s+'T12:00:00'))===s}
function mountCycleLength(f,initial){
 const input=f.elements.namedItem('length'),trigger=f.querySelector('.cycle-length-trigger'),label=trigger.querySelector('span'),panel=f.querySelector('.cycle-length-picker'),save=f.querySelector('button[type=submit]'),shared=window.SEYVEO_WHEEL;
 label.textContent=initial+' дн.';
 if(!shared?.mount){trigger.disabled=true;save.disabled=true;f.querySelector('.status').textContent='Барабан недоступен. Обновите страницу.';return}
 const column=append('div','bp-column',undefined,panel.querySelector('.bp-picker')),frame=append('div','bp-wheel-frame',undefined,column),wheel=append('div','bp-wheel',undefined,frame);
 wheel.setAttribute('aria-label','Длина цикла, дней');
 const controller=shared.mount(wheel,Array.from({length:25},(_,i)=>({value:21+i,label:String(21+i)})),initial,()=>{});
 function toggle(on){panel.hidden=!on;trigger.setAttribute('aria-expanded',String(on));save.disabled=on;if(on){controller.set(Number(input.value));requestAnimationFrame(()=>{if(!panel.hidden)controller.center()})}}
 trigger.addEventListener('click',()=>toggle(panel.hidden));
 panel.querySelector('.cycle-length-done').addEventListener('click',()=>{input.value=String(controller.value);label.textContent=input.value+' дн.';toggle(false);trigger.focus({preventScroll:true})});
 f.addEventListener('submit',e=>{if(!panel.hidden){e.preventDefault();e.stopPropagation()}});
}
function cycle(){
 const w=wellness(),enabled=w.cycleEnabled===true;
 if(!enabled){
  title('Личный календарь','Включается только по вашему желанию.');
  const f=form('cycle-enable','<p class="muted">Даты цикла — чувствительные данные. Они хранятся без шифрования только в этом браузере. На общем устройстве их могут увидеть другие люди.</p><label class="cycle-consent"><input type="checkbox" name="consent" required> Я понимаю и хочу включить календарь</label>','Включить');
  f.querySelector('[name=consent]').addEventListener('change',e=>f.querySelector('[type=submit]').disabled=!e.target.checked);f.querySelector('[type=submit]').disabled=true;
  if(Array.isArray(w.cycles)&&w.cycles.length){action('Удалить сохранённые даты','cycle-erase',main,'lock')}
  return;
 }
 const dates=(Array.isArray(w.cycles)?w.cycles:[]).filter(x=>x&&cycleDateValid(x.date)).slice().sort((a,b)=>b.date.localeCompare(a.date));
 const length=Number.isInteger(w.cycleLength)&&w.cycleLength>=21&&w.cycleLength<=45?w.cycleLength:28;
 let next='Пока нет данных';if(dates.length){const d=new Date(dates[0].date+'T12:00:00');d.setDate(d.getDate()+length);next=dateText(day(d))}
 title(next,'Ориентировочное следующее начало');
 const f=form('cycle-record','<div class="cycle-fields"><div><span class="bp-column-title">Дата начала</span><button type="button" class="med-time-trigger med-date-trigger" aria-expanded="false" aria-label="Выбрать дату начала"><span>Выбрать дату</span>'+ico('cycle')+'</button><input type="hidden" name="date"><div class="med-date-picker" hidden></div></div><div><span class="bp-column-title">Обычная длина цикла</span><button type="button" class="med-time-trigger cycle-length-trigger" aria-expanded="false" aria-label="Выбрать длину цикла"><span></span>'+ico('chevron')+'</button><input type="hidden" name="length"><div class="cycle-length-picker" hidden><div class="bp-picker" role="group" aria-label="Длина цикла"></div><button type="button" class="action cycle-length-done">Готово</button></div></div></div>','Сохранить');
 f.classList.add('cycle-editor');f.elements.namedItem('date').value=day();f.elements.namedItem('length').value=length;mountMedEndDate(f,true);mountCycleLength(f,length);
 append('p','privacy','Прогноз приблизительный. Не использовать для контрацепции или диагноза.');
 section('История');if(!dates.length)append('p','muted','Нет записей');
 for(const record of dates){const line=append('div','cycle-record');append('span','',dateText(record.date)+' · '+record.date.slice(0,4),line);const b=append('button','cycle-delete','Удалить',line);b.type='button';b.dataset.cycleDelete=record.date}
 const controls=append('details','cycle-controls');append('summary','','Управление данными',controls);
 append('p','muted','Можно отключить календарь без удаления истории или удалить все даты с этого устройства.',controls);
 action('Отключить календарь','cycle-disable',controls,'lock');action('Удалить историю','cycle-erase',controls,'lock');
}

function resetSearch(){if(window.SEYVEO_GLOBAL_SEARCH?.isMedicalOpen?.())window.SEYVEO_GLOBAL_SEARCH.close();host.removeAttribute('search-open');searchTrigger.setAttribute('aria-expanded','false')}
function openHealthSearch(){const api=window.SEYVEO_GLOBAL_SEARCH;if(!api?.open){append('p','status error','Поиск недоступен. Обновите страницу.');return}if(api.isMedicalOpen?.()){resetSearch();return}const ok=api.open({studioDialog:dialog,scope:'health',source:searchTrigger,onClose:()=>{host.removeAttribute('search-open');searchTrigger.setAttribute('aria-expanded','false')}});if(ok&&api.isMedicalOpen?.()){host.setAttribute('search-open','');searchTrigger.setAttribute('aria-expanded','true')}}
function render(next=view){resetSearch();if(next==='med-add'){medEditing=null;medAdding=true;medDay=day();next='meds'}else if(next==='med-edit'){medAdding=true;medDay=day();next='meds'}else if(next==='med-list'){medEditing=null;medAdding=false;next='meds'}else if(next==='meds'&&view!=='meds'){medEditing=null;medAdding=false;medDay=day()}if(next==='pulse'||next==='sleep-history'){historyKind=next==='pulse'?'pulse':'sleep';next='history'}view=next;root.querySelector('#healthScreen').dataset.view=view;if(dialog.open)paintHealthViewport(true);dockView='summary';main.replaceChildren();root.querySelector('h1').textContent=view==='meds'&&medAdding?(medEditing?'Изменить лекарство':'Новое лекарство'):({summary:'Здоровье',pressure:'Давление',measure:'Измерение давления',mood:'Самочувствие',pulse:'Пульс','pulse-measure':'Измерение пульса',history:historyKind==='pulse'?'Пульс':historyKind==='sleep'?'История сна':'Давление','sleep-summary':'Сон',sleep:'Запись сна',meds:'Лекарства',access:'Настройки здоровья',cycle:'Отслеживание цикла'})[view]||'Здоровье';root.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.go===dockView)));main.scrollTop=0;syncHealthScroll();updateHealthAction();try{({summary,pressure,measure,'pulse-measure':pulseMeasure,history,'sleep-summary':sleepSummary,sleep,meds,mood,access,cycle}[view]||summary)()}catch(e){title('Записи недоступны','Не удалось прочитать локальное хранилище. Данные не изменены.');action('Повторить','summary',main,'heart')}}
/* Use the actual parent-route axis, not another independently guessed gutter.
   Only the header moves; Health content and dock keep their own layout. */
const healthShell=root.querySelector('.shell');
function worldHeaderAxis(){
 const page=document.getElementById('lifePage'),back=document.getElementById('lifeBack');
 const bar=back?.closest('.sv-continuity-titlebar');
 if(!page||page.hidden||!back||!bar||!back.getClientRects().length)return null;
 const button=back.getBoundingClientRect(),row=bar.getBoundingClientRect();
 if(button.width<1||button.height<1||row.width<button.width*2||button.top<0||button.bottom>window.innerHeight)return null;
 return {left:button.left,top:button.top,right:row.right};
}
function syncHealthHeaderAxis(axis){
 for(const prop of ['--health-nav-top','--health-nav-left','--health-nav-right'])healthShell.style.removeProperty(prop);
 if(!axis)return;
 const rect=healthShell.getBoundingClientRect(),css=getComputedStyle(healthShell);
 if(rect.width<1)return;
 const left=rect.left+(parseFloat(css.paddingLeft)||0);
 const right=rect.right-(parseFloat(css.paddingRight)||0);
 healthShell.style.setProperty('--health-nav-left',(axis.left-left)+'px');
 healthShell.style.setProperty('--health-nav-right',(right-axis.right)+'px');
 healthShell.style.setProperty('--health-nav-top',Math.max(0,axis.top-rect.top)+'px');
}
window.addEventListener('resize',()=>{if(dialog.open)syncHealthHeaderAxis(worldHeaderAxis())});
function open(){if(dialog.open)return;const parentAxis=worldHeaderAxis();origin=document.activeElement;window.SEYVEO_CLOSE_WORLD_MENU?.();host.toggleAttribute('dark',document.documentElement.dataset.theme==='dark');dialog.toggleAttribute('data-health-dark',host.hasAttribute('dark'));dialog.style.setProperty('background',host.hasAttribute('dark')?'#102b2c':(getComputedStyle(document.documentElement).getPropertyValue('--sv-porcelain-page').trim()||'#fbf6f4'),'important');render('summary');paintHealthViewport(true);dialog.hidden=false;dialog.style.setProperty('display','block','important');try{dialog.showModal()}catch(error){paintHealthViewport(false);dialog.hidden=true;dialog.style.setProperty('display','none','important');console.error('SEYVEO Health: open failed',error);return;}syncHealthHeaderAxis(parentAxis);root.querySelector('h1')?.focus({preventScroll:true});}
function close(){resetSearch();if(dialog.open)dialog.close();paintHealthViewport(false);dialog.hidden=true;dialog.style.setProperty('display','none','important');if(origin?.isConnected)origin.focus({preventScroll:true})}
function exportCSV(){const rows=selectedRows();const csv='\uFEFFДата;Верхнее;Нижнее;Пульс\n'+rows.map(x=>[x.date,x.s,x.d,x.p??''].join(';')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='SEYVEO-health-pressure.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
root.addEventListener('click',e=>{const b=e.composedPath().find(n=>n instanceof HTMLButtonElement&&root.contains(n));if(!b)return;e.stopPropagation();if(b.dataset.period){previousPeriod=period;period=b.dataset.period;render(view==='pressure'?'pressure':'history');return}if(b.dataset.medDay){if(b.dataset.medDay<=day()){medDay=b.dataset.medDay;render('meds')}return}if(b.dataset.medShift){const d=new Date(medDay+'T12:00:00');d.setDate(d.getDate()+Number(b.dataset.medShift));medDay=day(d)>day()?day():day(d);render('meds');return}if(b.dataset.medEdit){medEditing=b.dataset.medEdit;render('med-edit');return}
 if(b.dataset.medArchive){if(!window.confirm('Удалить назначение из расписания? История приёма сохранится.'))return;try{writeWell(w=>{const m=w.medications.find(x=>x.id===b.dataset.medArchive);if(m)m.inactiveFrom=day()});render('med-list')}catch{append('p','status error','Не удалось изменить назначение.')}return}
 if(b.dataset.medPrn){if(medDay!==day()||!window.confirm('Подтвердить уже состоявшийся приём по назначению врача?'))return;try{writeWell(w=>{const m=w.medications.find(x=>x.id===b.dataset.medPrn);if(!m||m.frequency!=='prn'||!medActive(m,day()))return;const k=m.id+'|'+day()+'|prn-'+uid('log');w.medLogs[k]='taken';w.medTakenAt[k]=Date.now()});render('meds')}catch{append('p','status error','Не удалось сохранить отметку.')}return}
 if(b.dataset.med){if(medDay!==day())return;try{writeWell(w=>{const k=b.dataset.med;if(w.medLogs[k]==='taken'){if(!window.confirm('Отменить отметку о приёме?'))return;delete w.medLogs[k];delete w.medTakenAt[k]}else if(medSlots(w.medications,day()).some(x=>x.logKey===k)){w.medLogs[k]='taken';w.medTakenAt[k]=Date.now()}});render('meds')}catch{append('p','status error','Не удалось сохранить отметку.')}return}if(b.dataset.cycleDelete){if(!confirm('Удалить дату цикла?'))return;try{writeWell(w=>{w.cycles=(Array.isArray(w.cycles)?w.cycles:[]).filter(x=>x?.date!==b.dataset.cycleDelete)});render('cycle')}catch{append('p','status error','Не удалось удалить дату.')}return}const go=b.dataset.go;
 if(go==='sayvi'){if(window.SEYVEO_CONVERSATION?.open){close();window.SEYVEO_CONVERSATION.open()}return}
 if(go==='world'){const nav=document.getElementById('navPicture');if(nav){close();nav.click()}return}
 if(go==='cycle-disable'||go==='cycle-erase'){if(go==='cycle-erase'&&!confirm('Удалить все даты цикла на этом устройстве? Без резервной копии восстановить их не получится.'))return;try{writeWell(w=>{w.cycleEnabled=false;if(go==='cycle-erase')w.cycles=[]});render('access')}catch{append('p','status error','Не удалось изменить календарь.')}return}if(go==='search'){openHealthSearch()}else if(go==='back'){view==='summary'?close():view==='measure'?render('pressure'):view==='pulse-measure'?render('pulse'):(view==='sleep'||view==='history'&&historyKind==='sleep')?render('sleep-summary'):view==='meds'&&medAdding?render('med-list'):render('summary')}else if(go==='passport'){const entry=document.getElementById('svMedicalEntry');if(entry)entry.click();else append('p','status error','Медпаспорт недоступен.')}else if(go==='export'){try{exportCSV()}catch{append('p','status error','Не удалось создать отчёт.')}}else if(go)render(go)});
root.addEventListener('submit',e=>{const f=e.target;if(!f.dataset.form)return;e.preventDefault();const d=new FormData(f),status=f.querySelector('.status');const fail=msg=>{status.classList.add('error');status.textContent=msg};try{if(f.dataset.form==='pulse'){
 const p=Number(d.get('p'));
 if(!Number.isInteger(p)||p<30||p>240)return fail('Проверьте значение пульса.');
 writeWell(w=>{if(w.pulse.length>=3000)throw Error('limit');w.pulse.push({id:uid('pulse'),date:day(),p,recordedAt:Date.now()})});
 render('pulse');return;
 }if(f.dataset.form==='cycle-enable'){if(d.get('consent')!=='on')return fail('Подтвердите согласие.');writeWell(w=>{w.cycleEnabled=true;if(!Array.isArray(w.cycles))w.cycles=[]});render('cycle');return}if(f.dataset.form==='cycle-record'){const date=String(d.get('date')),length=Number(d.get('length'));if(!cycleDateValid(date)||date>day()||!Number.isInteger(length)||length<21||length>45)return fail('Проверьте дату и длину цикла.');writeWell(w=>{if(w.cycleEnabled!==true)throw Error('disabled');w.cycleLength=length;if(!Array.isArray(w.cycles))w.cycles=[];if(!w.cycles.some(x=>x?.date===date)){if(w.cycles.length>=180)throw Error('limit');w.cycles.push({id:uid('cycle'),date})}});render('cycle');return}if(f.dataset.form==='bp'){const s=Number(d.get('s')),di=Number(d.get('d')),p=Number(d.get('p'));if(![s,di,p].every(Number.isInteger)||s<50||s>300||di<30||di>200||s<=di||p<30||p>240)return fail('Проверьте три числа: верхнее должно быть выше нижнего.');writeBP(s,di,p);f.querySelector('button[type=submit]').disabled=true;status.textContent='Измерение сохранено.';status.classList.remove('error');const warning=f.querySelector('.alert');warning.hidden=!(s>=180||di>=120);warning.textContent=warning.hidden?'':'Очень высокие показатели. При боли в груди, одышке, нарушении речи, зрения, слабости или онемении немедленно вызовите экстренную помощь. Если симптомов нет, повторите измерение после короткого отдыха; при сохраняющихся очень высоких значениях срочно обратитесь за медицинской помощью.';return}

 if(f.dataset.form==='mood'){const level=Number(d.get('level')),note=String(d.get('note')||'').trim().slice(0,500);if(!Number.isInteger(level)||level<1||level>7)return fail('Выберите самочувствие.');writeWell(w=>{if(w.mood.length>=3000)throw Error('limit');w.mood.push({id:uid('mood'),date:day(),level,note,recordedAt:Date.now()})});render('mood');const saved=main.querySelector('.mood-panel .status');if(saved)saved.textContent='Самочувствие сохранено.';const diary=main.querySelector('.mood-diary');if(diary)diary.open=true;return}
 if(f.dataset.form==='sleep'){const date=String(d.get('date')),hours=Number(d.get('hours')),quality=String(d.get('quality'));if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>day()||!Number.isFinite(hours)||hours<.5||hours>24||hours*2%1||!['normal','good','poor'].includes(quality))return fail('Проверьте дату и часы сна.');writeWell(w=>{const x=w.sleep.find(x=>x.date===date);if(x){x.hours=hours;x.quality=quality}else w.sleep.push({id:uid('sleep'),date,hours,quality})});render('sleep-summary');return}
 if(f.dataset.form==='med'){
 const name=String(d.get('name')).trim(),dose=String(d.get('dose')).trim(),frequency=String(d.get('frequency')||''),weekdays=[...new Set(d.getAll('weekday').map(Number))].filter(n=>Number.isInteger(n)&&n>=0&&n<=6),endDate=String(d.get('endDate')||'');
 let times=JSON.parse(String(d.get('times')||'[]'));if(!Array.isArray(times)||times.length>12||times.some(t=>!MED_TIME.test(t)))return fail('Проверьте время приёма.');times=[...new Set(times)].sort();
 if(!['daily','weekdays','prn'].includes(frequency)||(frequency==='weekdays'&&!weekdays.length))return fail('Укажите периодичность приёма по назначению врача.');
 if(!name||!dose||(frequency!=='prn'&&!times.length))return fail('Заполните название, дозу по назначению и время.');
 if(endDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(endDate)||endDate<day()))return fail('Проверьте дату окончания курса.');
 const current=wellness(),old=current.medications.find(x=>x.id===medEditing);let start=day();
 if(old&&medTaken(current,[old],start).length){const next=new Date(start+'T12:00:00');next.setDate(next.getDate()+1);start=day(next)}
 if(endDate&&endDate<start)return fail('Дата окончания не может быть раньше начала нового расписания.');
 writeWell(w=>{if(w.medications.length>=300||(!old&&w.medications.filter(x=>!x.inactiveFrom&&(!x.endDate||x.endDate>=day())).length>=60))throw Error('limit');if(old){const prior=w.medications.find(x=>x.id===old.id);if(prior)prior.inactiveFrom=start}w.medications.push({id:uid('med'),name,dose,time:frequency==='prn'?'':times[0],times:frequency==='prn'?[]:times,frequency,weekdays:frequency==='weekdays'?weekdays:[],endDate,remind:frequency!=='prn'&&d.get('remind')==='on',createdDate:start})});
 medEditing=null;medAdding=false;medDay=day();render('meds');return}
 }catch{fail('Не удалось сохранить запись. Проверьте доступ к хранилищу и количество записей.')}});
dialog.addEventListener('cancel',e=>{e.preventDefault();const calendar=root.querySelector('.med-date-picker:not([hidden])');if(calendar){calendar.querySelector('.med-course-dismiss')?.click();return}if(window.SEYVEO_GLOBAL_SEARCH?.isMedicalOpen?.()){resetSearch();return}view==='summary'?close():view==='measure'?render('pressure'):view==='pulse-measure'?render('pulse'):(view==='sleep'||view==='history'&&historyKind==='sleep')?render('sleep-summary'):view==='meds'&&medAdding?render('med-list'):render('summary')});
dialog.addEventListener('close',()=>{if(dialog.open)return;resetSearch();paintHealthViewport(false);dialog.hidden=true;dialog.style.setProperty('display','none','important')});
document.addEventListener('click',e=>{const b=e.target.closest?.('[data-calendar-space="health"],[data-world-space="health"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();open()},true);
window.addEventListener('seyveo:space-edit',e=>{if(e.detail?.space==='health'&&!e.detail?.id)open()});
// Foreground-only reminders; sensitive medication names never leave the Health journal.
const MED_SEEN='seyveo-private-med-reminders-v1';let medPopup=null,medPopupTimer=0;
function closeMedPopup(){if(medPopup)medPopup.remove();medPopup=null;clearTimeout(medPopupTimer)}
function checkMedReminder(){
 if(document.hidden||window.SEYVEO_PREMIERE?.isActive?.()||medPopup||document.querySelector('.seyveo-reminder')||(!dialog.open&&document.querySelector('dialog[open]')))return;
 try{
  const w=wellness(),now=new Date(),date=day(now),saved=read(MED_SEEN,{}),seen=saved&&typeof saved==='object'&&!Array.isArray(saved)?saved:{};
  const due=medSlots(w.medications,date).find(m=>{if(!m.remind||w.medLogs[m.logKey]==='taken'||seen[m.logKey])return false;const at=new Date(date+'T'+m.time+':00').getTime(),delta=now.getTime()-at;return delta>=0&&delta<30*60000});
  if(!due)return;
  const fresh=Object.fromEntries(Object.entries(seen).filter(([,at])=>Number(at)>Date.now()-14*86400000));fresh[due.logKey]=Date.now();localStorage.setItem(MED_SEEN,JSON.stringify(fresh));
  const box=el('section',dialog.open?'med-reminder-popup':'seyveo-reminder');box.setAttribute('role','status');box.setAttribute('aria-live','polite');medPopup=box;
  append('strong','seyveo-reminder-title','Напоминание о здоровье',box);append('p','seyveo-reminder-copy','Проверьте расписание лекарств. Отмечайте только фактический приём.',box);
  const controls=append('div','seyveo-reminder-actions',undefined,box),go=append('button','','Открыть',controls),dismiss=append('button','','Закрыть',controls);go.type=dismiss.type='button';
  go.addEventListener('click',e=>{e.stopPropagation();closeMedPopup();if(!dialog.open)open();if(dialog.open)render('med-list')});dismiss.addEventListener('click',e=>{e.stopPropagation();closeMedPopup()});
  (dialog.open?root.querySelector('#healthScreen'):document.body).append(box);medPopupTimer=setTimeout(closeMedPopup,45000);
 }catch{}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)closeMedPopup();else checkMedReminder()});window.addEventListener('focus',checkMedReminder);window.addEventListener('seyveo:wellness-changed',()=>setTimeout(checkMedReminder,100));dialog.addEventListener('close',closeMedPopup);setInterval(checkMedReminder,15000);setTimeout(checkMedReminder,1500);
window.SEYVEO_HEALTH=Object.freeze({open,close,openSettings(){if(!dialog.open)open();if(dialog.open)render('access')},openMedicationSchedule(){if(!dialog.open)open();if(dialog.open)render('med-list')},openSearch(){if(!dialog.open)open();if(dialog.open)openHealthSearch()},build:'health-signature-pearl-v3'});
})();
